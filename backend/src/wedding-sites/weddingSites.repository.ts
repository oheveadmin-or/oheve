import { randomBytes } from 'crypto';

import { pool } from '../config/database';

export interface WeddingSiteRow {
  id: string;
  user_id: number | null;
  slug: string;
  couple_name: string;
  groom_name: string;
  bride_name: string;
  date: string;
  time: string;
  city: string;
  venue: string;
  welcome_text: string;
  main_text: string;
  language: string;
  theme: unknown;
  sections: unknown;
  content: unknown;
  rsvp_form: unknown;
  invite_links: unknown;
  access_key: string | null;
  hide_signature: boolean;
  /** users.event_type du propriétaire (lu à chaque lecture, jamais stocké sur le site) */
  owner_event_type?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Type d'événement du compte propriétaire (mariage, bar_mitsva, bat_mitsva,
 * brit_mila). Lu via to_jsonb pour ne pas casser si la colonne n'existe pas
 * encore (migration pas encore passée) : on obtient alors NULL = mariage.
 */
const OWNER_EVENT_TYPE = `(SELECT to_jsonb(u) ->> 'event_type' FROM users u WHERE u.id = wedding_sites.user_id) AS owner_event_type`;

export const weddingSitesRepo = {
  async findBySlug(slug: string): Promise<WeddingSiteRow | null> {
    const { rows } = await pool.query(
      `SELECT wedding_sites.*, ${OWNER_EVENT_TYPE} FROM wedding_sites WHERE slug = $1 LIMIT 1`,
      [slug.toLowerCase()]
    );
    return rows[0] ?? null;
  },

  async checkSlugExists(slug: string, excludeId?: string): Promise<boolean> {
    const { rows } = await pool.query(
      `SELECT id FROM wedding_sites WHERE slug = $1 ${excludeId ? 'AND id != $2' : ''} LIMIT 1`,
      excludeId ? [slug.toLowerCase(), excludeId] : [slug.toLowerCase()]
    );
    return rows.length > 0;
  },

  async create(data: {
    userId?: number;
    slug: string;
    coupleName: string;
    groomName: string;
    brideName: string;
    date: string;
    time: string;
    city: string;
    venue: string;
    welcomeText: string;
    mainText: string;
    language: string;
    theme: unknown;
    sections: unknown;
    content: unknown;
    rsvpForm: unknown;
    inviteLinks: unknown;
    hideSignature?: boolean;
  }): Promise<WeddingSiteRow> {
    const { rows } = await pool.query(
      `INSERT INTO wedding_sites
        (user_id, slug, couple_name, groom_name, bride_name, date, time, city, venue,
         welcome_text, main_text, language, theme, sections, content, rsvp_form, invite_links, access_key, hide_signature)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18,$19)
       RETURNING *, ${OWNER_EVENT_TYPE}`,
      [
        data.userId ?? null,
        data.slug.toLowerCase(),
        data.coupleName,
        data.groomName,
        data.brideName,
        data.date,
        data.time ?? '',
        data.city ?? '',
        data.venue ?? '',
        data.welcomeText ?? '',
        data.mainText ?? '',
        data.language ?? 'fr',
        JSON.stringify(data.theme ?? {}),
        JSON.stringify(data.sections ?? {}),
        JSON.stringify(data.content ?? {}),
        JSON.stringify(data.rsvpForm ?? null),
        JSON.stringify(data.inviteLinks ?? []),
        // Clé d'accès secrète : requise pour consulter la page publique (?k=)
        randomBytes(8).toString('hex'),
        data.hideSignature ?? false,
      ]
    );
    return rows[0];
  },

  async findByUserId(userId: number): Promise<WeddingSiteRow[]> {
    const { rows } = await pool.query(
      `SELECT wedding_sites.*, ${OWNER_EVENT_TYPE} FROM wedding_sites WHERE user_id = $1 ORDER BY updated_at DESC`,
      [userId]
    );
    return rows;
  },

  async countByUserId(userId: number): Promise<number> {
    const { rows } = await pool.query(
      `SELECT COUNT(*) AS n FROM wedding_sites WHERE user_id = $1`,
      [userId]
    );
    return Number(rows[0]?.n ?? 0);
  },

  async update(id: string, userId: number | null, data: Partial<{
    slug: string;
    coupleName: string;
    groomName: string;
    brideName: string;
    date: string;
    time: string;
    city: string;
    venue: string;
    welcomeText: string;
    mainText: string;
    language: string;
    theme: unknown;
    sections: unknown;
    content: unknown;
    rsvpForm: unknown;
    inviteLinks: unknown;
    hideSignature: boolean;
  }>): Promise<WeddingSiteRow | null> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    let i = 1;

    const add = (col: string, val: unknown, json = false) => {
      sets.push(`${col} = $${i++}${json ? '::jsonb' : ''}`);
      vals.push(json ? JSON.stringify(val) : val);
    };

    if (data.slug !== undefined) add('slug', data.slug.toLowerCase());
    if (data.coupleName !== undefined) add('couple_name', data.coupleName);
    if (data.groomName !== undefined) add('groom_name', data.groomName);
    if (data.brideName !== undefined) add('bride_name', data.brideName);
    if (data.date !== undefined) add('date', data.date);
    if (data.time !== undefined) add('time', data.time);
    if (data.city !== undefined) add('city', data.city);
    if (data.venue !== undefined) add('venue', data.venue);
    if (data.welcomeText !== undefined) add('welcome_text', data.welcomeText);
    if (data.mainText !== undefined) add('main_text', data.mainText);
    if (data.language !== undefined) add('language', data.language);
    if (data.theme !== undefined) add('theme', data.theme, true);
    if (data.sections !== undefined) add('sections', data.sections, true);
    if (data.content !== undefined) add('content', data.content, true);
    if (data.rsvpForm !== undefined) add('rsvp_form', data.rsvpForm, true);
    if (data.inviteLinks !== undefined) add('invite_links', data.inviteLinks, true);
    if (data.hideSignature !== undefined) add('hide_signature', data.hideSignature);

    if (sets.length === 0) return this.findBySlug(id);

    sets.push(`updated_at = NOW()`);

    // Contrôle de propriété : seul le propriétaire peut modifier son site.
    // Les anciens sites créés sans compte (user_id NULL) sont "réclamés" par
    // le premier utilisateur authentifié qui les modifie.
    if (userId == null) return null;
    sets.push(`user_id = COALESCE(user_id, $${i++})`);
    vals.push(userId);

    const whereClause = `WHERE id = $${i++} AND (user_id = $${i++} OR user_id IS NULL)`;
    const params = [...vals, id, userId];

    const { rows } = await pool.query(
      `UPDATE wedding_sites SET ${sets.join(', ')} ${whereClause} RETURNING *, ${OWNER_EVENT_TYPE}`,
      params
    );
    return rows[0] ?? null;
  },

  /** Modèle (theme.style) enregistré sur un site que ce compte peut modifier, sinon null. */
  async currentStyle(id: string, userId: number | null): Promise<string | null> {
    if (userId == null) return null;
    const { rows } = await pool.query(
      `SELECT theme ->> 'style' AS style FROM wedding_sites WHERE id = $1 AND (user_id = $2 OR user_id IS NULL) LIMIT 1`,
      [id, userId]
    );
    return (rows[0] as { style?: string | null } | undefined)?.style ?? null;
  },

  /** Type d'événement et noms saisis à l'inscription, pour préremplir le builder. */
  async ownerAccount(userId: number): Promise<{ eventType: string | null; brideName: string; groomName: string }> {
    const { rows } = await pool.query(
      `SELECT to_jsonb(u) ->> 'event_type' AS event_type, bride_name, groom_name FROM users u WHERE id = $1`,
      [userId]
    );
    const r = rows[0] as { event_type?: string | null; bride_name?: string | null; groom_name?: string | null } | undefined;
    return { eventType: r?.event_type ?? null, brideName: r?.bride_name ?? '', groomName: r?.groom_name ?? '' };
  },

  /** true si le propriétaire du site a payé Oheve Premium (ou site sans compte legacy). */
  async isOwnerPremium(row: WeddingSiteRow): Promise<boolean> {
    if (row.user_id == null) return true; // sites legacy sans compte : non bloqués
    const { rows } = await pool.query(
      `SELECT premium, role FROM users WHERE id = $1`,
      [row.user_id]
    );
    const u = rows[0] as { premium?: boolean; role?: string } | undefined;
    return !!u && (u.premium === true || u.role === 'admin');
  },
};
