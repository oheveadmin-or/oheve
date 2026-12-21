/**
 * Assistant Oheve — lecture des données du couple.
 *
 * loadWeddingContext() est appelé à CHAQUE message : le bot voit toujours
 * l'état à jour (tâches cochées sur l'autre téléphone, dépense ajoutée il y a
 * une minute…). loadMyData() sert l'outil get_my_data quand le bot a besoin
 * du détail complet d'un domaine.
 *
 * Tout est lu pour l'utilisateur connecté seulement (user_id du jeton).
 */
import { pool } from '../config/database';
import type { WeddingContext } from './prompt';

const EVENT_LABELS: Record<string, string> = {
  mariage: 'Mariage',
  bar_mitsva: 'Bar Mitsva',
  bat_mitsva: 'Bat Mitsva',
  brit_mila: 'Brit Mila',
  halake: 'Coupe de cheveux (Halaké / Upsherin)',
};

type TodoTask = { id?: string; title?: string; category?: string; done?: boolean; status?: string; dueDate?: string };
type BudgetEntry = { amount?: number; type?: string; note?: string; providerName?: string; date?: string };
type BudgetCategory = { key?: string; label?: string; planned?: number; entries?: BudgetEntry[] };
type BudgetDoc = { totalBudget?: number; categories?: BudgetCategory[] };
type PinnedProvider = { id?: string; nom?: string; categorie?: string; ville?: string };
/**
 * « Mes démarches » : le document contient des réponses très sensibles
 * (divorce, guet, situation personnelle). L'assistant n'en lit QUE le champ
 * `resume`, calculé par l'app sans aucune donnée sensible.
 */
type DemarchesResume = { parcours?: string; enRetard?: string[]; prochaines?: string[]; calculeLe?: string };
function demarchesResume(doc: unknown): DemarchesResume | null {
  const r = (doc as { resume?: unknown } | null)?.resume;
  if (!r || typeof r !== 'object') return null;
  const x = r as DemarchesResume;
  const liste = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, 5) : []);
  return {
    parcours: typeof x.parcours === 'string' ? x.parcours : undefined,
    enRetard: liste(x.enRetard),
    prochaines: liste(x.prochaines),
    calculeLe: typeof x.calculeLe === 'string' ? x.calculeLe : undefined,
  };
}

type SeatingDoc = {
  tables?: { name?: string; seats?: number; guestIds?: string[] }[];
  guests?: { id?: string; name?: string; guestCount?: number }[];
};

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Date du jour en France (le serveur tourne en UTC). */
function todayParis(): string {
  return new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

function taskDone(t: TodoTask): boolean {
  return t.done === true || t.status === 'done';
}

function spentOf(c: BudgetCategory): number {
  return (c.entries ?? []).reduce((s, e) => s + num(e.amount), 0);
}

async function planningDocs(userId: number): Promise<Record<string, unknown>> {
  const r = await pool.query(`SELECT scope, data FROM wedding_planning WHERE user_id=$1`, [userId]);
  const out: Record<string, unknown> = {};
  for (const row of r.rows as { scope: string; data: unknown }[]) out[row.scope] = row.data;
  return out;
}

interface UserRow {
  prenom: string | null;
  nom: string | null;
  bride_name: string | null;
  groom_name: string | null;
  date_mariage: string | null;
  wedding_city: string | null;
  wedding_country: string | null;
  wedding_address: string | null;
  budget_global: string | null;
  event_type: string | null;
  premium: boolean | null;
  needed_providers: string[] | null;
}

async function loadUser(userId: number): Promise<UserRow | null> {
  const r = await pool.query(
    `SELECT prenom, nom, bride_name, groom_name,
            to_char(date_mariage, 'YYYY-MM-DD') AS date_mariage,
            wedding_city, wedding_country, wedding_address, budget_global,
            event_type, premium, needed_providers
       FROM users WHERE id=$1`,
    [userId],
  );
  return (r.rows[0] as UserRow) ?? null;
}

export async function loadWeddingContext(userId: number, screen?: string | null): Promise<WeddingContext> {
  const today = todayParis();
  const [user, docs, guests, site, rdv] = await Promise.all([
    loadUser(userId),
    planningDocs(userId),
    pool.query(
      `SELECT COUNT(*)::int AS lignes,
              COALESCE(SUM(guest_count),0)::int AS personnes,
              COALESCE(SUM(guest_count) FILTER (WHERE status='confirmed'),0)::int AS confirmes,
              COALESCE(SUM(guest_count) FILTER (WHERE status='declined'),0)::int AS declines,
              COUNT(*) FILTER (WHERE from_rsvp)::int AS via_rsvp
         FROM wedding_guests WHERE user_id=$1`,
      [userId],
    ),
    pool.query(
      `SELECT slug, theme->>'style' AS template, updated_at
         FROM wedding_sites WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 1`,
      [userId],
    ),
    pool.query(
      `SELECT title, to_char(event_date,'YYYY-MM-DD') AS d, to_char(event_time,'HH24:MI') AS t
         FROM calendar_events
        WHERE user_id=$1 AND event_date >= $2::date
        ORDER BY event_date, event_time NULLS LAST LIMIT 5`,
      [userId, today],
    ),
  ]);

  const eventType = user?.event_type && EVENT_LABELS[user.event_type] ? user.event_type : 'mariage';

  // ── Tâches ──
  const tasks = Array.isArray(docs.todo) ? (docs.todo as TodoTask[]) : [];
  const open = tasks.filter((t) => !taskDone(t));
  const late = open.filter((t) => t.dueDate && t.dueDate < today);
  const soon = open
    .filter((t) => t.dueDate && t.dueDate >= today && daysBetween(today, t.dueDate) <= 14)
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));

  // ── Budget ── (le document de planification fait foi ; sinon la valeur de l'onboarding)
  const budget = (docs.budget ?? null) as BudgetDoc | null;
  const cats = Array.isArray(budget?.categories) ? budget!.categories! : [];
  const budgetGlobal = num(budget?.totalBudget) || num(user?.budget_global) || null;
  const budgetDepense = cats.reduce((s, c) => s + spentOf(c), 0);
  const budgetParPoste = cats
    .filter((c) => num(c.planned) > 0 || spentOf(c) > 0)
    .map((c) => `${c.label ?? c.key} : ${spentOf(c)} € engagés / ${num(c.planned)} € prévus`);

  // ── Prestataires épinglés ──
  const pinned = Array.isArray(docs.providers) ? (docs.providers as PinnedProvider[]) : [];
  const prestatairesReserves = pinned
    .filter((p) => p.nom)
    .slice(0, 12)
    .map((p) => `${p.categorie ?? 'prestataire'} : ${p.nom}${p.ville ? ` (${p.ville})` : ''}`);

  // ── Plan de table ──
  const seating = (docs.seating ?? null) as SeatingDoc | null;
  const tables = Array.isArray(seating?.tables) ? seating!.tables! : [];
  const placed = new Set(tables.flatMap((t) => t.guestIds ?? []));
  const planTable = tables.length
    ? `${tables.length} tables, ${placed.size} invités placés sur ${(seating?.guests ?? []).length}`
    : null;

  const g = guests.rows[0] as { lignes: number; personnes: number; confirmes: number; declines: number; via_rsvp: number };
  const s = site.rows[0] as { slug: string; template: string | null } | undefined;

  const prenomA = (eventType === 'mariage' ? user?.bride_name : null)?.trim() || user?.prenom?.trim() || '';
  const prenomB = (eventType === 'mariage' ? user?.groom_name : null)?.trim() || null;

  return {
    prenom: prenomA || 'vous',
    partnerPrenom: prenomB && prenomB !== prenomA ? prenomB : null,
    evenement: EVENT_LABELS[eventType],
    nomFamille: eventType !== 'mariage' ? (user?.groom_name?.trim() || user?.nom?.trim() || null) : null,
    enfant: eventType !== 'mariage' ? (user?.bride_name?.trim() || null) : null,
    today,
    dateMariage: user?.date_mariage ?? null,
    joursRestants: user?.date_mariage ? daysBetween(today, user.date_mariage) : null,
    ville: user?.wedding_city ?? null,
    pays: user?.wedding_country ?? null,
    adresse: user?.wedding_address ?? null,
    budgetGlobal,
    budgetDepense,
    budgetParPoste,
    nbInvites: g.lignes > 0 ? g.personnes : null,
    nbConfirmes: g.lignes > 0 ? g.confirmes : null,
    nbDeclines: g.declines || null,
    nbReponsesRsvp: g.via_rsvp || null,
    tachesTotal: tasks.length,
    tachesFaites: tasks.length - open.length,
    tachesEnRetard: late.slice(0, 5).map((t) => `${t.title} (prévue le ${t.dueDate})`),
    tachesProchaines: soon.slice(0, 5).map((t) => `${t.title} (${t.dueDate})`),
    prestatairesReserves,
    prestatairesSouhaites: Array.isArray(user?.needed_providers) ? user!.needed_providers! : [],
    planTable,
    siteMariage: s ? `créé (thème ${s.template ?? 'classique'})` : 'pas encore créé',
    demarches: (() => {
      const d = demarchesResume(docs.demarches);
      if (!d?.parcours) return null;
      const parts = [d.parcours];
      if (d.enRetard?.length) parts.push(`en retard : ${d.enRetard.join(' ; ')}`);
      if (d.prochaines?.length) parts.push(`prochaines : ${d.prochaines.join(' ; ')}`);
      return parts.join(' · ');
    })(),
    prochainsRdv: (rdv.rows as { title: string; d: string; t: string | null }[]).map(
      (r) => `${r.d}${r.t ? ` ${r.t}` : ''} — ${r.title}`,
    ),
    ecranActuel: screen ?? null,
    premium: user?.premium === true,
  };
}

// ── Détail complet pour l'outil get_my_data ─────────────────────────────────

export const MY_DATA_SECTIONS = ['taches', 'budget', 'invites', 'plan_de_table', 'prestataires', 'rendez_vous', 'site', 'demarches'] as const;
export type MyDataSection = (typeof MY_DATA_SECTIONS)[number];

export async function loadMyData(userId: number, section: MyDataSection): Promise<unknown> {
  switch (section) {
    case 'taches': {
      const docs = await planningDocs(userId);
      const tasks = Array.isArray(docs.todo) ? (docs.todo as TodoTask[]) : [];
      return {
        total: tasks.length,
        taches: tasks.slice(0, 200).map((t) => ({
          titre: t.title,
          categorie: t.category,
          faite: taskDone(t),
          en_cours: t.status === 'in_progress',
          echeance: t.dueDate ?? null,
        })),
      };
    }
    case 'budget': {
      const docs = await planningDocs(userId);
      const b = (docs.budget ?? null) as BudgetDoc | null;
      const cats = Array.isArray(b?.categories) ? b!.categories! : [];
      return {
        budget_total: num(b?.totalBudget),
        engage_total: cats.reduce((s, c) => s + spentOf(c), 0),
        postes: cats.map((c) => ({
          cle: c.key,
          poste: c.label,
          prevu: num(c.planned),
          engage: spentOf(c),
          lignes: (c.entries ?? []).slice(0, 30).map((e) => ({
            montant: num(e.amount),
            type: e.type,
            note: e.note ?? null,
            prestataire: e.providerName ?? null,
            date: e.date ? String(e.date).slice(0, 10) : null,
          })),
        })),
      };
    }
    case 'invites': {
      const r = await pool.query(
        `SELECT name, guest_count, status, guest_group, table_name, from_rsvp
           FROM wedding_guests WHERE user_id=$1 ORDER BY created_at ASC, id ASC LIMIT 600`,
        [userId],
      );
      const rows = r.rows as { name: string; guest_count: number; status: string; guest_group: string; table_name: string | null; from_rsvp: boolean }[];
      const parGroupe: Record<string, number> = {};
      for (const x of rows) parGroupe[x.guest_group || 'sans groupe'] = (parGroupe[x.guest_group || 'sans groupe'] ?? 0) + x.guest_count;
      return {
        lignes: rows.length,
        personnes: rows.reduce((s, x) => s + x.guest_count, 0),
        par_groupe: parGroupe,
        invites: rows.map((x) => ({
          nom: x.name,
          personnes: x.guest_count,
          statut: x.status === 'declined' ? 'ne vient pas' : 'confirmé',
          groupe: x.guest_group || null,
          table: x.table_name,
          via_rsvp: x.from_rsvp,
        })),
      };
    }
    case 'plan_de_table': {
      const docs = await planningDocs(userId);
      const seating = (docs.seating ?? null) as SeatingDoc | null;
      if (!seating || !Array.isArray(seating.tables) || seating.tables.length === 0) return { plan: 'pas encore commencé' };
      const names = new Map((seating.guests ?? []).map((x) => [x.id, `${x.name}${num(x.guestCount) > 1 ? ` (${x.guestCount})` : ''}`]));
      const placed = new Set(seating.tables.flatMap((t) => t.guestIds ?? []));
      return {
        tables: seating.tables.map((t) => ({
          table: t.name,
          places: t.seats,
          invites: (t.guestIds ?? []).map((id) => names.get(id) ?? '?'),
        })),
        non_places: (seating.guests ?? []).filter((x) => !placed.has(x.id as string)).map((x) => x.name),
      };
    }
    case 'prestataires': {
      const [docs, convs] = await Promise.all([
        planningDocs(userId),
        pool.query(
          `SELECT p.business_name, p.category, c.last_message_at
             FROM conversations c
             JOIN prestataire_profiles p ON p.user_id = c.prestataire_id
            WHERE c.client_id=$1
            ORDER BY c.last_message_at DESC NULLS LAST LIMIT 20`,
          [userId],
        ),
      ]);
      const pinned = Array.isArray(docs.providers) ? (docs.providers as PinnedProvider[]) : [];
      return {
        epingles_sur_accueil: pinned.map((p) => ({ nom: p.nom, categorie: p.categorie, ville: p.ville })),
        conversations: (convs.rows as { business_name: string; category: string; last_message_at: string | null }[]).map((c) => ({
          prestataire: c.business_name,
          categorie: c.category,
          dernier_message: c.last_message_at ? isoDay(new Date(c.last_message_at)) : null,
        })),
      };
    }
    case 'rendez_vous': {
      const r = await pool.query(
        `SELECT title, type, to_char(event_date,'YYYY-MM-DD') AS d, to_char(event_time,'HH24:MI') AS t, description
           FROM calendar_events WHERE user_id=$1 AND event_date >= CURRENT_DATE - 1
          ORDER BY event_date, event_time NULLS LAST LIMIT 30`,
        [userId],
      );
      const a = await pool.query(
        `SELECT ar.title, ar.status, to_char(ar.requested_date,'YYYY-MM-DD') AS d, to_char(ar.requested_time,'HH24:MI') AS t,
                p.business_name
           FROM appointment_requests ar
           LEFT JOIN prestataire_profiles p ON p.user_id = ar.prestataire_id
          WHERE ar.client_id=$1 AND ar.requested_date >= CURRENT_DATE - 1
          ORDER BY ar.requested_date LIMIT 20`,
        [userId],
      );
      return { agenda: r.rows, demandes_de_rendez_vous: a.rows };
    }
    case 'site': {
      const r = await pool.query(
        `SELECT slug, couple_name, date, time, city, venue, theme->>'style' AS theme,
                jsonb_array_length(COALESCE(invite_links,'[]'::jsonb)) AS liens_invites, updated_at
           FROM wedding_sites WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 1`,
        [userId],
      );
      return r.rows[0] ? { site: r.rows[0] } : { site: 'pas encore créé' };
    }
    case 'demarches': {
      const docs = await planningDocs(userId);
      const d = demarchesResume(docs.demarches);
      if (!d?.parcours) return { demarches: 'questionnaire pas encore rempli', ecran: 'demarches' };
      return {
        parcours: d.parcours,
        etapes_en_retard: d.enRetard,
        prochaines_dates: d.prochaines,
        calcule_le: d.calculeLe ?? null,
        ecran: 'demarches',
        rappel: 'La mairie, le consulat, le notaire ou le rabbin a le dernier mot.',
      };
    }
    default:
      return { error: 'section inconnue' };
  }
}
