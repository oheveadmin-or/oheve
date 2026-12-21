/**
 * Assistant Oheve — outils que le modèle peut appeler.
 *
 * - search_prestataires / get_prestataire : lecture seule, en base.
 * - get_my_data : lecture seule des données du compte connecté.
 * - propose_action : n'écrit RIEN. L'appli affiche une carte
 *   « Ajouter / Pas maintenant » ; c'est l'appli qui écrit ensuite via ses
 *   stores habituels (to-do, budget, invités), après confirmation.
 * - open_screen : affiche un bouton « Ouvrir » vers un écran de l'appli.
 *
 * Les entrées viennent du modèle (eager_input_streaming : non validées par
 * l'API) : chaque outil valide lui-même ce qu'il reçoit.
 */
import type Anthropic from '@anthropic-ai/sdk';

import { pool } from '../config/database';
import { sqlIsPartner } from '../prestataire-subscription/partner-sql';
import { sqlIsPhotolessProspect } from '../prestataires/prospect-visibility';
import { sqlCoversEvent } from '../prestataires/repository';
import { MY_DATA_SECTIONS, loadMyData, type MyDataSection } from './context';
import { APP_SCREENS, PRESTA_CATEGORIES } from './prompt';

const BUDGET_KEYS = ['salle', 'traiteur', 'rabbin', 'dj', 'photo', 'video', 'deco', 'tenues', 'beaute', 'patisserie', 'animation', 'fairepart'];

export const ASSISTANT_TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  {
    name: 'search_prestataires',
    description:
      "Cherche des prestataires inscrits sur Oheve. À utiliser dès que l'utilisateur veut trouver, comparer ou connaître les mieux notés d'une catégorie. Seule source autorisée pour citer un prestataire, une note ou un prix. Les résultats s'affichent en cartes cliquables dans l'appli.",
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: PRESTA_CATEGORIES,
          description:
            'salle = lieu de réception ; photo = photo et vidéo ; musique = DJ, orchestre ; fleuriste = déco et fleurs ; juif = rabbin, sofer, mohel… ; tenues = robes et costumes ; beaute = coiffure et maquillage ; planner = wedding planner.',
        },
        city: { type: 'string', description: "Ville. Par défaut, celle de l'événement si elle est connue. Vide = partout." },
        sort: { type: 'string', enum: ['rating', 'price_asc', 'recommended'], description: "rating = mieux notés ; price_asc = moins chers ; recommended = ordre de l'annuaire (partenaires d'abord)." },
        budget_max: { type: 'number', description: 'Prix minimum du prestataire au plus égal à ce montant, en euros.' },
        min_reviews: { type: 'integer', description: "Nombre d'avis minimum. Mets 3 pour « les mieux notés »." },
        query: { type: 'string', description: 'Mot à chercher dans le nom ou la description (ex. « glatt », « loubavitch », « vegan »).' },
        limit: { type: 'integer', minimum: 1, maximum: 8 },
      },
      required: ['category'],
    },
  },
  {
    name: 'get_prestataire',
    description: "Détail d'une fiche prestataire (description, prix, ville, note, avis, site, prestations). À utiliser avant de comparer précisément deux prestataires.",
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { id: { type: 'integer', description: 'Champ id renvoyé par search_prestataires.' } },
      required: ['id'],
    },
  },
  {
    name: 'get_my_data',
    description:
      "Lit le détail des données de l'utilisateur connecté : taches (to-do complète), budget (postes et lignes), invites (liste, groupes, tables), plan_de_table (tables et qui est assis où), prestataires (épinglés et conversations), rendez_vous, site (site / invitation en ligne), demarches (papiers du mariage : parcours, étapes en retard, prochaines dates). À appeler dès qu'une réponse dépend du détail d'une de ces listes.",
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { section: { type: 'string', enum: [...MY_DATA_SECTIONS] } },
      required: ['section'],
    },
  },
  {
    name: 'propose_action',
    description:
      "Propose à l'utilisateur d'ajouter des tâches, des dépenses ou des invités dans son espace. Rien n'est enregistré : l'appli lui demande de confirmer.",
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['add_todo', 'add_expense', 'add_guest'] },
        items: {
          type: 'array',
          maxItems: 10,
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: "Tâche, libellé de la dépense, ou nom de l'invité." },
              due_date: { type: 'string', description: 'AAAA-MM-JJ, pour une tâche.' },
              amount: { type: 'number', description: 'En euros, pour une dépense.' },
              category: {
                type: 'string',
                description: `Tâche : catégorie libre (ex. « Prestataires », « Cérémonie »). Dépense : un poste du budget parmi ${BUDGET_KEYS.join(', ')}. Invité : groupe (ex. « Famille de la mariée », « Amis »).`,
              },
              guest_count: { type: 'integer', description: "Invité : nombre de personnes (lui compris). 1 par défaut." },
            },
            required: ['title'],
          },
        },
      },
      required: ['type', 'items'],
    },
  },
  {
    name: 'open_screen',
    description: "Affiche sous ta réponse un bouton qui ouvre un écran de l'appli. À utiliser quand l'utilisateur demande où trouver ou comment faire quelque chose dans Oheve.",
    eager_input_streaming: true,
    input_schema: {
      type: 'object',
      properties: { screen: { type: 'string', enum: Object.keys(APP_SCREENS) } },
      required: ['screen'],
    },
  },
];

// ── Catégories : même normalisation que l'appli (MonApp/lib/presta-categories.ts)
// Les fiches anciennes ou importées ont des libellés variés (« Photographe »,
// « traiteur casher »…) : un filtre SQL exact les raterait.
const ALIASES: Record<string, string> = {
  lieu: 'salle', 'salle / lieu': 'salle', 'salle/lieu': 'salle', reception: 'salle',
  'lieux de reception': 'salle', 'lieu de reception': 'salle', domaine: 'salle', 'salle de reception': 'salle',
  traiteurs: 'traiteur', 'traiteur casher': 'traiteur',
  photos: 'photo', photographe: 'photo', video: 'photo', videaste: 'photo',
  'photo & video': 'photo', 'photo et video': 'photo', 'photo / video': 'photo',
  musicien: 'musique', dj: 'musique', 'musique / dj': 'musique', 'musique & animation': 'musique', orchestre: 'musique',
  fleurs: 'fleuriste', decoration: 'fleuriste', deco: 'fleuriste', 'deco & fleurs': 'fleuriste',
  'decoration & fleurs': 'fleuriste', decorateur: 'fleuriste', decoratrice: 'fleuriste',
  coiffure: 'beaute', maquillage: 'beaute', coiffeur: 'beaute', maquilleuse: 'beaute',
  tenue: 'tenues', robe: 'tenues', robes: 'tenues', costume: 'tenues', costumes: 'tenues',
  'mariage juif': 'juif', rabbin: 'juif', casher: 'juif',
  'chabbat hattan': 'chabbat-hattan', chabbat: 'chabbat-hattan',
  gateau: 'patisserie', gateaux: 'patisserie', patissier: 'patisserie',
  'wedding planner': 'planner', organisateur: 'planner', organisatrice: 'planner', 'event planner': 'planner',
  photobooth: 'animation', magicien: 'animation',
  autres: 'autre',
};

export function normalizeCategory(raw?: string | null): string {
  const v = (raw ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  if (!v) return 'autre';
  if (PRESTA_CATEGORIES.includes(v)) return v;
  return ALIASES[v] ?? 'autre';
}

const VISIBLE = `COALESCE(p.is_hidden,false)=false AND COALESCE(p.is_suspended,false)=false
  AND u.is_active=true AND NOT ${sqlIsPhotolessProspect('p')}`;

export interface PrestataireCard {
  id: number;
  user_id: number;
  business_name: string;
  category: string;
  location_city: string | null;
  price_min: number | null;
  price_max: number | null;
  rating: number | null;
  reviews_count: number;
  is_verified: boolean;
  is_partner: boolean;
  cover_url: string | null;
}

interface SearchRow extends PrestataireCard {
  description: string | null;
  raw_category: string;
  created_at: string;
}

function str(v: unknown, max = 120): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
}
function posNum(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function searchPrestataires(input: Record<string, unknown>, eventType: string | null) {
  const category = str(input.category, 40);
  if (!category || !PRESTA_CATEGORIES.includes(category)) return { error: `catégorie inconnue, choisir parmi : ${PRESTA_CATEGORIES.join(', ')}` };
  const vals: unknown[] = [];
  const where = [VISIBLE];
  const city = str(input.city, 80);
  if (city) { vals.push(`%${city}%`); where.push(`p.location_city ILIKE $${vals.length}`); }
  const budgetMax = posNum(input.budget_max);
  if (budgetMax) { vals.push(budgetMax); where.push(`(p.price_min IS NULL OR p.price_min <= $${vals.length})`); }
  const minReviews = posNum(input.min_reviews);
  if (minReviews) { vals.push(Math.floor(minReviews)); where.push(`COALESCE(p.reviews_count,0) >= $${vals.length}`); }
  const q = str(input.query, 60);
  if (q) { vals.push(`%${q}%`); where.push(`(p.business_name ILIKE $${vals.length} OR p.description ILIKE $${vals.length})`); }
  // Compte Bar Mitsva → seulement les prestataires qui font les Bar Mitsva (comme l'annuaire).
  if (eventType) { vals.push(eventType); where.push(sqlCoversEvent('p', `$${vals.length}`)); }

  const r = await pool.query(
    `SELECT p.id, p.user_id, p.business_name, p.category AS raw_category, p.location_city,
            p.price_min::float AS price_min, p.price_max::float AS price_max,
            NULLIF(p.rating,0)::float AS rating, COALESCE(p.reviews_count,0)::int AS reviews_count,
            p.is_verified, ${sqlIsPartner('u')} AS is_partner, p.created_at,
            LEFT(p.description, 220) AS description,
            COALESCE(ph.url, u.avatar_url) AS cover_url
       FROM prestataire_profiles p
       JOIN users u ON u.id=p.user_id
       LEFT JOIN LATERAL (
         SELECT url FROM prestataire_photos
          WHERE prestataire_id=p.id AND COALESCE(media_type,'image')='image'
          ORDER BY is_cover DESC, created_at ASC LIMIT 1
       ) ph ON true
      WHERE ${where.join(' AND ')}`,
    vals,
  );
  const rows = (r.rows as SearchRow[])
    .filter((x) => normalizeCategory(x.raw_category) === category)
    .map((x) => ({ ...x, category }));

  const sort = input.sort;
  rows.sort((a, b) => {
    if (sort === 'price_asc') return (a.price_min ?? Infinity) - (b.price_min ?? Infinity);
    if (sort === 'rating') return (b.rating ?? 0) - (a.rating ?? 0) || b.reviews_count - a.reviews_count;
    // recommended : partenaires d'abord, puis note, puis plus récents (= ordre de l'annuaire)
    return Number(b.is_partner) - Number(a.is_partner) || (b.rating ?? 0) - (a.rating ?? 0)
      || Date.parse(b.created_at) - Date.parse(a.created_at);
  });
  const limit = Math.min(Math.max(Math.floor(Number(input.limit)) || 5, 1), 8);
  const top = rows.slice(0, limit);
  return {
    total_trouves: rows.length,
    prestataires: top.map(({ raw_category: _r, created_at: _c, ...rest }) => rest),
  };
}

async function getPrestataire(input: Record<string, unknown>) {
  const id = Number(input.id);
  if (!Number.isInteger(id) || id <= 0) return { error: 'id invalide' };
  const r = await pool.query(
    `SELECT p.id, p.user_id, p.business_name, p.category, p.description, p.location_city, p.location_country,
            p.price_min::float AS price_min, p.price_max::float AS price_max, p.price_range,
            NULLIF(p.rating,0)::float AS rating, COALESCE(p.reviews_count,0)::int AS reviews_count,
            p.is_verified, ${sqlIsPartner('u')} AS is_partner, p.website_url, p.instagram_url,
            p.wedding_services, p.event_types,
            (SELECT COUNT(*)::int FROM prestataire_photos ph WHERE ph.prestataire_id=p.id) AS nb_photos_videos
       FROM prestataire_profiles p JOIN users u ON u.id=p.user_id
      WHERE p.id=$1 AND ${VISIBLE}`,
    [id],
  );
  const row = r.rows[0];
  if (!row) return { error: 'prestataire introuvable' };
  return { ...row, category: normalizeCategory(row.category) };
}

// ── Validation de propose_action ────────────────────────────────────────────

export interface ProposedItem {
  title: string;
  due_date?: string;
  amount?: number;
  category?: string;
  guest_count?: number;
}
export interface ProposedAction {
  type: 'add_todo' | 'add_expense' | 'add_guest';
  items: ProposedItem[];
}

function validateAction(input: Record<string, unknown>): ProposedAction | string {
  const type = input.type;
  if (type !== 'add_todo' && type !== 'add_expense' && type !== 'add_guest') return 'type invalide';
  if (!Array.isArray(input.items) || input.items.length === 0) return 'items vide';
  const items: ProposedItem[] = [];
  for (const raw of input.items.slice(0, 10)) {
    const it = (raw ?? {}) as Record<string, unknown>;
    const title = str(it.title, 160);
    if (!title) return 'chaque élément doit avoir un title';
    const item: ProposedItem = { title };
    if (type === 'add_todo') {
      const d = str(it.due_date, 10);
      if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) item.due_date = d;
      const c = str(it.category, 40);
      if (c) item.category = c;
    } else if (type === 'add_expense') {
      const amount = posNum(it.amount);
      if (!amount) return `montant manquant pour « ${title} »`;
      item.amount = Math.round(amount * 100) / 100;
      const c = str(it.category, 40);
      if (!c || !BUDGET_KEYS.includes(c)) return `poste de budget invalide pour « ${title} » : choisir parmi ${BUDGET_KEYS.join(', ')}`;
      item.category = c;
    } else {
      const c = str(it.category, 60);
      if (c) item.category = c;
      const n = Math.floor(Number(it.guest_count));
      item.guest_count = Number.isFinite(n) && n >= 1 && n <= 30 ? n : 1;
    }
    items.push(item);
  }
  return { type, items };
}

// ── Exécution ───────────────────────────────────────────────────────────────

/** Événements envoyés à l'appli pendant la réponse (et gardés avec le message). */
export type UiEvent =
  | { type: 'prestataire_cards'; items: PrestataireCard[] }
  | { type: 'action_proposal'; action: ProposedAction; status: 'pending' | 'done' | 'dismissed' }
  | { type: 'open_screen'; screen: string; route: string; label: string };

export interface ToolContext {
  userId: number;
  eventType: string | null;
}

/** Libellé court affiché pendant que l'outil tourne. */
export function toolStatusLabel(name: string, input: Record<string, unknown>): string | null {
  if (name === 'search_prestataires') return 'Je cherche dans les prestataires Oheve…';
  if (name === 'get_prestataire') return 'Je lis la fiche…';
  if (name === 'get_my_data') {
    const s = String(input.section ?? '');
    const lib: Record<string, string> = {
      taches: 'vos tâches', budget: 'votre budget', invites: 'vos invités', plan_de_table: 'votre plan de table',
      prestataires: 'vos prestataires', rendez_vous: 'vos rendez-vous', site: 'votre site', demarches: 'vos démarches',
    };
    return `Je regarde ${lib[s] ?? 'vos données'}…`;
  }
  return null;
}

/** Exécute un appel d'outil. `ui` reçoit ce que l'appli doit afficher (cartes, confirmation, bouton). */
export async function runTool(
  name: string,
  rawInput: unknown,
  ctx: ToolContext,
  ui: (event: UiEvent) => void,
): Promise<{ content: string; isError?: boolean }> {
  const input = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<string, unknown>;
  const ok = (v: unknown) => ({ content: JSON.stringify(v) });
  const err = (m: string) => ({ content: JSON.stringify({ error: m }), isError: true });

  switch (name) {
    case 'search_prestataires': {
      const res = await searchPrestataires(input, ctx.eventType);
      if ('error' in res) return err(res.error as string);
      if (res.prestataires.length) {
        ui({
          type: 'prestataire_cards',
          items: res.prestataires.map(({ description: _d, ...card }) => card),
        });
      }
      return ok(res);
    }
    case 'get_prestataire': {
      const res = await getPrestataire(input);
      return 'error' in res ? err(res.error as string) : ok(res);
    }
    case 'get_my_data': {
      const section = String(input.section ?? '');
      if (!(MY_DATA_SECTIONS as readonly string[]).includes(section)) return err(`section inconnue, choisir parmi : ${MY_DATA_SECTIONS.join(', ')}`);
      return ok(await loadMyData(ctx.userId, section as MyDataSection));
    }
    case 'propose_action': {
      const action = validateAction(input);
      if (typeof action === 'string') return err(action);
      ui({ type: 'action_proposal', action, status: 'pending' });
      return ok({ status: "proposé à l'utilisateur, en attente de sa confirmation sur la carte" });
    }
    case 'open_screen': {
      const key = String(input.screen ?? '');
      const s = APP_SCREENS[key];
      if (!s) return err(`écran inconnu, choisir parmi : ${Object.keys(APP_SCREENS).join(', ')}`);
      ui({ type: 'open_screen', screen: key, route: s.route, label: s.label });
      return ok({ status: 'bouton affiché' });
    }
    default:
      return err('outil inconnu');
  }
}
