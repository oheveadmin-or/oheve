/**
 * Budget Store — source de vérité du budget (mariage, Bar/Bat Mitsva, Brit
 * Mila, Halaké). Les catégories suivent l'événement du compte, synchronisées depuis l'onboarding
 * et les paiements prestataires.
 */
import { createContext, createElement, useContext, useEffect, useReducer, type ReactNode } from 'react';
import { budgetRatios, eventConfig, EVENT_TYPES, isWedding, selectedProviders } from './event-type';
import { bootstrapScope, hasPlanningAccount, pushScope, readCache, readLegacyCache } from './planning-sync';

const BUDGET_STORAGE_KEY = '@oheve_budget_v1';

/** Forme partagée avec le serveur (`/api/planning/budget`). */
type BudgetDoc = { totalBudget: number; categories: BudgetCategory[] };

export type BudgetEntry = {
  id: string;
  amount: number;
  type: 'acompte' | 'solde' | 'depense';
  note?: string;
  providerName?: string;
  providerCategory?: string;
  date: string;
};

export type BudgetCategory = {
  key: string;
  label: string;
  icon: string;
  planned: number;
  entries: BudgetEntry[];
};

export type BudgetState = {
  version: number;
  categories: BudgetCategory[];
  totalBudget: number;
  totalSpent: number;
  totalAcomptes: number;
  totalSoldes: number;
};

export const PROVIDER_CATEGORY_MAP: Record<string, string> = {
  salle:         'salle',
  'lieu de réception': 'salle',
  traiteur:      'traiteur',
  buffet:        'traiteur',
  rabbin:        'rabbin',
  cérémonie:     'rabbin',
  dj:            'dj',
  orchestre:     'dj',
  'dj / orchestre': 'dj',
  photographe:   'photo',
  photo:         'photo',
  vidéaste:      'video',
  video:         'video',
  décoration:    'deco',
  fleuriste:     'deco',
  tenues:        'tenues',
  couture:       'tenues',
  coiffure:      'beaute',
  maquillage:    'beaute',
  'coiffure & maquillage': 'beaute',
  mohel:         'rabbin',
  animation:     'animation',
  animateur:     'animation',
  'faire-part':  'fairepart',
  papeterie:     'fairepart',
  pâtisserie:    'patisserie',
  gâteau:        'patisserie',
};

const DEFAULT_CATEGORIES: Omit<BudgetCategory, 'entries'>[] = [
  { key: 'salle',      label: 'Salle de réception',      icon: '🏛️', planned: 0 },
  { key: 'traiteur',   label: 'Traiteur / Buffet',        icon: '🍽️', planned: 0 },
  { key: 'rabbin',     label: 'Rabbin / Cérémonie',       icon: '✡️', planned: 0 },
  { key: 'dj',         label: 'DJ / Orchestre',           icon: '🎵', planned: 0 },
  { key: 'photo',      label: 'Photographe',              icon: '📸', planned: 0 },
  { key: 'video',      label: 'Vidéaste',                 icon: '🎬', planned: 0 },
  { key: 'deco',       label: 'Décoration & Fleurs',      icon: '💐', planned: 0 },
  { key: 'tenues',     label: 'Tenues',                   icon: '👗', planned: 0 },
  { key: 'beaute',     label: 'Coiffure & Maquillage',    icon: '💄', planned: 0 },
  { key: 'patisserie', label: 'Pâtisserie / Gâteau',      icon: '🎂', planned: 0 },
];

/** Catégories propres aux Bar/Bat Mitsva et Brit Mila (cf. lib/event-type). */
const EXTRA_CATEGORIES: Omit<BudgetCategory, 'entries'>[] = [
  { key: 'animation', label: 'Animation / Danseurs',   icon: '🎉', planned: 0 },
  { key: 'fairepart', label: 'Faire-part / Papeterie', icon: '💌', planned: 0 },
];

const GLOBAL_RATIOS: Record<string, number> = {
  salle:      0.32,
  traiteur:   0.25,
  rabbin:     0.03,
  dj:         0.08,
  photo:      0.07,
  video:      0.05,
  deco:       0.08,
  tenues:     0.06,
  beaute:     0.03,
  patisserie: 0.03,
  animation:  0.05,
  fairepart:  0.02,
};

// ── État interne ──────────────────────────────────────────────────────────────
type Listener = () => void;
const listeners = new Set<Listener>();
let version = 0;
let totalBudget = 0;
let categories: BudgetCategory[] = DEFAULT_CATEGORIES.map(c => ({ ...c, entries: [] }));
let _eventType: string | null | undefined;
let _needed: string[] | null | undefined;
/** Change à chaque compte : un chargement lancé pour l'ancien est ignoré. */
let _generation = 0;
/** Budget du compte lu (cache ou serveur) : avant, rien à corriger ni à envoyer. */
let _ready = false;

/** Événement connu et autre que mariage (inconnu = on ne touche à rien). */
function isOtherEvent(): boolean {
  return !!_eventType && (EVENT_TYPES as string[]).includes(_eventType) && !isWedding(_eventType);
}

/** Catégories de départ du compte : celles de son événement. */
function startingCategories(): BudgetCategory[] {
  const defs = isOtherEvent() ? selectedProviders(_eventType, _needed) : DEFAULT_CATEGORIES;
  return defs.map(d => ({ key: d.key, label: d.label, icon: d.icon, planned: 0, entries: [] }));
}

/**
 * Accorde les catégories à l'événement du compte : « Rabbin / Cérémonie »
 * devient « Mohel » pour une Brit Mila, et les catégories du mariage qui n'ont
 * pas lieu d'être (DJ, coiffure…) disparaissent. Une catégorie qui contient une
 * dépense n'est jamais retirée, et le budget total ne bouge pas : la part des
 * catégories retirées est répartie sur les autres.
 * Renvoie la même référence si rien n'est à corriger.
 */
export function adaptCategories(
  cats: BudgetCategory[],
  eventType?: string | null,
  needed?: string[] | null,
): BudgetCategory[] {
  if (!eventType || !(EVENT_TYPES as string[]).includes(eventType) || isWedding(eventType)) return cats;
  const all = eventConfig(eventType).providers;
  const historic = new Set([...DEFAULT_CATEGORIES, ...EXTRA_CATEGORIES].map(c => c.key));
  const misplaced = (c: BudgetCategory) =>
    historic.has(c.key) && !all.some(p => p.key === c.key) && (c.entries?.length ?? 0) === 0;

  const removed = cats.filter(misplaced);
  let changed = removed.length > 0;
  let next = cats.filter(c => !misplaced(c)).map(c => {
    const def = all.find(p => p.key === c.key);
    if (!def || (def.label === c.label && def.icon === c.icon)) return c;
    changed = true;
    return { ...c, label: def.label, icon: def.icon };
  });
  if (removed.length > 0) {
    const missing = selectedProviders(eventType, needed).filter(p => !next.some(c => c.key === p.key));
    next = [...next, ...missing.map(p => ({ key: p.key, label: p.label, icon: p.icon, planned: 0, entries: [] }))];
    const freed = removed.reduce((sum, c) => sum + c.planned, 0);
    const targets = all.filter(p => next.some(c => c.key === p.key));
    if (freed > 0 && targets.length > 0) {
      const ratios = budgetRatios(targets);
      let left = freed;
      targets.forEach((p, i) => {
        const part = i === targets.length - 1 ? left : Math.round(freed * ratios[p.key]);
        left -= part;
        next = next.map(c => (c.key === p.key ? { ...c, planned: c.planned + part } : c));
      });
    }
  }
  return changed ? next : cats;
}

function sumSpent(cats: BudgetCategory[]) {
  return cats.reduce((sum, c) => sum + c.entries.reduce((s, e) => s + e.amount, 0), 0);
}

function sumAcomptes(cats: BudgetCategory[]) {
  return cats.reduce((sum, c) =>
    sum + c.entries.filter(e => e.type === 'acompte').reduce((s, e) => s + e.amount, 0), 0);
}

function sumSoldes(cats: BudgetCategory[]) {
  return cats.reduce((sum, c) =>
    sum + c.entries.filter(e => e.type === 'solde').reduce((s, e) => s + e.amount, 0), 0);
}

function cloneCategories(): BudgetCategory[] {
  return categories.map(c => ({ ...c, entries: [...c.entries] }));
}

function buildSnapshot(): BudgetState {
  const cats = cloneCategories();
  return {
    version,
    categories: cats,
    totalBudget,
    totalSpent: sumSpent(cats),
    totalAcomptes: sumAcomptes(cats),
    totalSoldes: sumSoldes(cats),
  };
}

let snapshot: BudgetState = buildSnapshot();

function notifyListeners() {
  version += 1;
  snapshot = buildSnapshot();
  listeners.forEach(fn => fn());
}

function saveBudget() {
  notifyListeners();
  const doc: BudgetDoc = { totalBudget, categories };
  // Le budget suit le compte, pas le téléphone : les deux conjoints voient
  // les mêmes dépenses et le même total.
  pushScope<BudgetDoc>('budget', doc, applyServerBudget);
}

/** Applique la version serveur (l'autre appareil a écrit entre-temps). */
function applyServerBudget(doc: BudgetDoc): void {
  if (!doc) return;
  if (typeof doc.totalBudget === 'number') totalBudget = doc.totalBudget;
  if (Array.isArray(doc.categories)) categories = doc.categories;
  notifyListeners();
}

/**
 * Première rencontre entre cet appareil et le compte : aucune dépense ne doit
 * disparaître, d'où l'union des écritures par identifiant. Ensuite, le serveur
 * fait foi (supprimer une dépense doit pouvoir se propager).
 */
export function mergeBudget(local: BudgetDoc, serveur: BudgetDoc): BudgetDoc {
  const parCle = new Map<string, BudgetCategory>();
  for (const c of serveur.categories ?? []) parCle.set(c.key, { ...c, entries: [...(c.entries ?? [])] });
  for (const c of local.categories ?? []) {
    const existante = parCle.get(c.key);
    if (!existante) {
      parCle.set(c.key, { ...c, entries: [...(c.entries ?? [])] });
      continue;
    }
    const vues = new Set(existante.entries.map((e) => e.id));
    existante.entries.push(...(c.entries ?? []).filter((e) => !vues.has(e.id)));
    existante.planned = existante.planned > 0 ? existante.planned : c.planned;
  }
  return {
    totalBudget: serveur.totalBudget > 0 ? serveur.totalBudget : local.totalBudget,
    categories: Array.from(parCle.values()),
  };
}

// ── Subscriptions & React ─────────────────────────────────────────────────────
export function subscribeBudget(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const BudgetContext = createContext<BudgetState>(snapshot);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => subscribeBudget(() => bump()), []);
  return createElement(BudgetContext.Provider, { value: snapshot }, children);
}

export function useBudgetState(): BudgetState {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => subscribeBudget(() => bump()), []);
  return snapshot;
}

export function useBudget(): number {
  return useBudgetState().version;
}

// ── Persistance ───────────────────────────────────────────────────────────────
/** Changement de compte : on oublie tout ce qui venait du précédent. */
export function resetBudgetStore(): void {
  _generation += 1;
  _ready = false;
  _eventType = undefined;
  _needed = undefined;
  totalBudget = 0;
  categories = startingCategories();
  notifyListeners();
}

/** Événement du compte ; s'il change (ou s'il arrive tard), les catégories suivent. */
export function setBudgetEvent(eventType?: string | null, needed?: string[] | null): void {
  const sameEvent = _eventType === eventType;
  _eventType = eventType;
  _needed = needed;
  if (!_ready) {
    if (!sameEvent) {
      categories = startingCategories();
      notifyListeners();
    }
    return;
  }
  const adapted = adaptCategories(categories, eventType, needed);
  if (adapted !== categories) {
    categories = adapted;
    saveBudget();
  }
}

export async function loadPersistedBudget(): Promise<boolean> {
  if (!hasPlanningAccount()) return false;
  const generation = _generation;
  const stale = () => generation !== _generation;
  const versionAtStart = version;
  let charge = false;

  // Cache du compte d'abord, sinon l'ancien stockage propre au téléphone.
  const local = await readCache<BudgetDoc>('budget')
    ?? await readLegacyCache<BudgetDoc>('budget', BUDGET_STORAGE_KEY);
  if (stale()) return false;
  if (local && versionAtStart === version) {
    if (typeof local.totalBudget === 'number') totalBudget = local.totalBudget;
    if (Array.isArray(local.categories)) categories = adaptCategories(local.categories, _eventType, _needed);
    notifyListeners();
    charge = true;
  }

  // Serveur : source de vérité partagée entre les appareils du compte. Rien sur
  // ce téléphone → pas de fusion : fusionner les catégories de départ ferait
  // revenir celles que le compte n'utilise pas.
  const versionBeforeServer = version;
  try {
    const doc = await bootstrapScope<BudgetDoc>(
      'budget',
      { totalBudget, categories },
      local ? mergeBudget : undefined,
    );
    if (stale()) return false;
    // Dépense saisie pendant le chargement : elle est déjà partie au serveur.
    if (doc && version === versionBeforeServer
      && (doc.totalBudget !== totalBudget || doc.categories !== categories)) {
      applyServerBudget(doc);
    }
    charge = true;
  } catch {
    // hors-ligne : on reste sur le cache
  }
  if (stale()) return false;

  _ready = true;
  const adapted = adaptCategories(categories, _eventType, _needed);
  if (adapted !== categories) {
    categories = adapted;
    saveBudget();
  }
  return charge;
}

/** Synchronise le total profil sans effacer les dépenses ou budgets déjà saisis. */
export function syncBudgetTotal(total: number) {
  if (total <= 0) return;

  // Si l'utilisateur a déjà défini des budgets par catégorie, on ne touche pas au total.
  const plannedSum = categories.reduce((sum, c) => sum + c.planned, 0);
  if (plannedSum > 0) return;

  if (totalBudget === 0) {
    if (isOtherEvent()) {
      const defs = selectedProviders(_eventType, _needed);
      initBudget({ total, mode: 'global', categoryDefs: defs, ratios: budgetRatios(defs) });
    } else {
      initBudget({ total, mode: 'global' });
    }
    return;
  }

  if (totalBudget !== total) {
    totalBudget = total;
    saveBudget();
  }
}

// ── Init depuis l'onboarding ──────────────────────────────────────────────────
export function initBudget(params: {
  total: number;
  mode: 'global' | 'categories';
  categoryAmounts?: Record<string, number>;
  /**
   * Catégories propres à l'événement (Bar Mitsva, Brit Mila…) avec leur part
   * du budget global. Absent = les 10 catégories historiques du mariage.
   */
  categoryDefs?: { key: string; label: string; icon: string }[];
  ratios?: Record<string, number>;
}) {
  totalBudget = params.total;
  const defs = params.categoryDefs?.length
    ? params.categoryDefs.map(d => ({ key: d.key, label: d.label, icon: d.icon, planned: 0 }))
    : DEFAULT_CATEGORIES;
  const ratios = params.ratios ?? GLOBAL_RATIOS;
  categories = defs.map(c => {
    const existing = categories.find(e => e.key === c.key);
    let planned = 0;
    if (params.mode === 'categories' && params.categoryAmounts) {
      planned = params.categoryAmounts[c.key] ?? 0;
    } else if (params.mode === 'global' && params.total > 0) {
      planned = Math.round(params.total * (ratios[c.key] ?? 0));
    }
    return {
      ...c,
      planned,
      entries: existing?.entries ?? [],
    };
  });
  saveBudget();
}

// ── Lecture ───────────────────────────────────────────────────────────────────
export function getCategories(): BudgetCategory[] {
  return cloneCategories();
}

export function getTotalBudget(): number {
  return totalBudget;
}

export function getTotalSpent(): number {
  return sumSpent(categories);
}

export function getCategorySpent(key: string): number {
  const cat = categories.find(c => c.key === key);
  return cat ? cat.entries.reduce((s, e) => s + e.amount, 0) : 0;
}

export function getTotalAcomptes(): number {
  return sumAcomptes(categories);
}

export function getTotalSoldes(): number {
  return sumSoldes(categories);
}

export function getCategoryAcomptes(key: string): number {
  const cat = categories.find(c => c.key === key);
  return cat ? cat.entries.filter(e => e.type === 'acompte').reduce((s, e) => s + e.amount, 0) : 0;
}

// ── Mutations ─────────────────────────────────────────────────────────────────
export function addExpense(params: {
  categoryKey: string;
  amount: number;
  type?: 'acompte' | 'solde' | 'depense';
  note?: string;
  providerName?: string;
  providerCategory?: string;
}) {
  let idx = categories.findIndex(c => c.key === params.categoryKey);
  if (idx === -1) {
    // Catégorie décochée à l'onboarding (ex. DJ pour une Brit Mila) : on la
    // recrée plutôt que de perdre silencieusement la dépense.
    const known = (isOtherEvent() ? eventConfig(_eventType).providers.find(c => c.key === params.categoryKey) : undefined)
      ?? DEFAULT_CATEGORIES.find(c => c.key === params.categoryKey)
      ?? EXTRA_CATEGORIES.find(c => c.key === params.categoryKey);
    categories = [...categories, {
      key: params.categoryKey,
      label: known?.label ?? params.providerCategory ?? params.categoryKey,
      icon: known?.icon ?? '📌',
      planned: 0,
      entries: [],
    }];
    idx = categories.length - 1;
  }
  const entry: BudgetEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    amount: params.amount,
    type: params.type ?? 'depense',
    note: params.note,
    providerName: params.providerName,
    providerCategory: params.providerCategory,
    date: new Date().toISOString(),
  };
  categories = categories.map((c, i) =>
    i === idx ? { ...c, entries: [...c.entries, entry] } : c,
  );
  saveBudget();
}

export function removeExpense(categoryKey: string, entryId: string) {
  const idx = categories.findIndex(c => c.key === categoryKey);
  if (idx === -1) return;
  categories = categories.map((c, i) =>
    i === idx ? { ...c, entries: c.entries.filter(e => e.id !== entryId) } : c,
  );
  saveBudget();
}

export function setTotalBudget(total: number) {
  if (total === totalBudget) return;
  totalBudget = total;
  saveBudget();
}

export function updatePlanned(categoryKey: string, planned: number) {
  const idx = categories.findIndex(c => c.key === categoryKey);
  if (idx === -1) return;
  categories = categories.map((c, i) =>
    i === idx ? { ...c, planned } : c,
  );
  totalBudget = categories.reduce((sum, c) => sum + c.planned, 0);
  saveBudget();
}

export function resetBudget() {
  categories = categories.map(c => ({ ...c, entries: [] }));
  saveBudget();
}

export function resolveCategoryKey(providerCategory: string): string {
  const normalized = providerCategory.toLowerCase().trim();
  return PROVIDER_CATEGORY_MAP[normalized] ?? 'salle';
}
