/**
 * Store de « Mes démarches » : un document par compte, synchronisé par le
 * domaine de planification `demarches` (même mécanique que la to-do : cache
 * par compte, révision, 409 rejoué si l'autre téléphone a écrit).
 */
import { bootstrapScope, hasPlanningAccount, pushScope, readCache } from '../planning-sync';
import { todayLocal } from './dates';
import { calculer, resumePourAssistant } from './engine';
import { emptyDoc, type DemarchesDoc, type Profil } from './types';

let _doc: DemarchesDoc = emptyDoc();
let _loaded = false;
let _loading: Promise<DemarchesDoc> | null = null;
let _generation = 0;
let _edits = 0;
let _profil: Profil = {};
const _subs = new Set<() => void>();

function _notify(): void {
  _subs.forEach((fn) => fn());
}

export function subscribeDemarches(fn: () => void): () => void {
  _subs.add(fn);
  return () => {
    _subs.delete(fn);
  };
}

/** Normalise un document venu du cache ou du serveur (format inconnu → vide). */
export function normaliserDoc(v: unknown): DemarchesDoc {
  if (!v || typeof v !== 'object' || (v as DemarchesDoc).version !== 1) return emptyDoc();
  const d = v as DemarchesDoc;
  return {
    ...d,
    reponses: d.reponses && typeof d.reponses === 'object' ? d.reponses : {},
    avancement: d.avancement && typeof d.avancement === 'object' ? d.avancement : {},
    persos: Array.isArray(d.persos) ? d.persos : [],
    surcharges: d.surcharges && typeof d.surcharges === 'object' ? d.surcharges : {},
  };
}

/**
 * Première rencontre entre ce téléphone et le compte : rien ne se perd.
 * Le serveur l'emporte, sauf pour ce qu'il n'a pas encore (statuts, demandes
 * de la mairie, réponses si le questionnaire n'y a jamais été fini).
 */
export function mergeDemarches(local: DemarchesDoc, serveur: DemarchesDoc): DemarchesDoc {
  const l = normaliserDoc(local);
  const s = normaliserDoc(serveur);
  const persosIds = new Set(s.persos.map((p) => p.id));
  return {
    ...s,
    reponses: s.questionnaireFini || !l.questionnaireFini ? s.reponses : l.reponses,
    questionnaireFini: s.questionnaireFini || l.questionnaireFini,
    avancement: { ...l.avancement, ...s.avancement },
    persos: [...s.persos, ...l.persos.filter((p) => !persosIds.has(p.id))],
    surcharges: { ...l.surcharges, ...s.surcharges },
    notesAppels: { ...(l.notesAppels ?? {}), ...(s.notesAppels ?? {}) },
    nomsVerifies: { ...(l.nomsVerifies ?? {}), ...(s.nomsVerifies ?? {}) },
    dossierCoche: { ...(l.dossierCoche ?? {}), ...(s.dossierCoche ?? {}) },
  };
}

export function resetDemarchesStore(): void {
  _generation += 1;
  _loaded = false;
  _loading = null;
  _doc = emptyDoc();
  _notify();
}

/** Date et prénoms du profil : servent au calcul et au résumé de l'assistant. */
export function setDemarchesProfil(profil: Profil): void {
  _profil = profil;
}

export function getDemarchesDoc(): DemarchesDoc {
  return _doc;
}

export function isDemarchesLoaded(): boolean {
  return _loaded;
}

export function loadDemarches(): Promise<DemarchesDoc> {
  if (_loaded || !hasPlanningAccount()) return Promise.resolve(_doc);
  if (!_loading) _loading = _load();
  return _loading;
}

async function _load(): Promise<DemarchesDoc> {
  const generation = _generation;
  const editsAtStart = _edits;
  const stale = () => generation !== _generation;

  const cache = await readCache<DemarchesDoc>('demarches');
  if (stale()) return _doc;
  const local = cache ? normaliserDoc(cache) : null;
  if (local && _edits === editsAtStart) {
    _doc = local;
    _notify();
  }

  let doc = local ?? emptyDoc();
  try {
    const serveur = await bootstrapScope<DemarchesDoc>('demarches', doc, local ? mergeDemarches : undefined);
    doc = normaliserDoc(serveur);
  } catch {
    // hors-ligne : on garde le cache
  }
  if (stale()) return _doc;
  _loaded = true;
  _loading = null;
  if (_edits === editsAtStart) {
    _doc = doc;
    _notify();
  }
  return _doc;
}

function avecResume(doc: DemarchesDoc): DemarchesDoc {
  const auj = todayLocal();
  return { ...doc, resume: resumePourAssistant(calculer(doc, auj, _profil), auj) };
}

/** Applique une modification et la synchronise. */
export function updateDemarches(mutator: (doc: DemarchesDoc) => DemarchesDoc): void {
  _doc = avecResume(mutator(_doc));
  _edits += 1;
  pushScope<DemarchesDoc>('demarches', _doc, (serveur) => {
    _doc = normaliserDoc(serveur);
    _notify();
  });
  _notify();
}

/** « Effacer mes réponses » : questionnaire, statuts, notes et demandes. */
export function effacerDemarches(): void {
  updateDemarches(() => emptyDoc());
}
