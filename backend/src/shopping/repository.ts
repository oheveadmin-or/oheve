import { pool } from '../config/database';
import { parseLink } from './import/links';
import type { Variant } from './import/normalize';
import { IMPORT_SCHEMA } from './import/store';

// ── Shopping mariage ──────────────────────────────────────────────────────────
// Catalogue d'articles à acheter (liens, photos, prix) choisi par l'équipe
// Oheve, rangé par catégorie. Chaque couple marque les articles « Il me le
// faut » / « Acheté » et peut ajouter ses propres articles : l'onglet « Ma
// liste » montre ce qu'il lui manque encore. Réservé aux comptes mariage.

// Catégories : table shopping_categories, gérée par l'admin (ajout, nom,
// emoji, ordre, masquage). Les 5 d'origine sont créées au démarrage.
export const DEFAULT_SHOPPING_CATEGORIES: { key: string; label: string; emoji: string; hint: string }[] = [
  { key: 'evjf', label: 'EVJF', emoji: '🥂', hint: 'Tenues, déco et jeux pour l\'enterrement de vie de jeune fille' },
  { key: 'robes_soiree', label: 'Robes de soirée', emoji: '👗', hint: 'Pour la mariée, les mamans et les sœurs' },
  { key: 'cocktail_henne', label: 'Cocktail & Henné', emoji: '🌿', hint: 'Tenues, plateaux, déco et cadeaux du henné' },
  { key: 'deco', label: 'Déco à acheter', emoji: '💐', hint: 'Centres de table, bougies, panneaux, ballons…' },
  { key: 'accessoires_jour_j', label: 'Accessoires Jour J', emoji: '💍', hint: 'Voile, chaussures, bijoux, kit d\'urgence…' },
];
export type ShoppingCategory = string;

export interface CategoryRow {
  key: string;
  label: string;
  emoji: string;
  hint: string;
  sort_order: number;
  is_active: boolean;
  item_count?: number;
}

/** « Robes de soirée » → « robes_de_soiree » (clé technique d'une catégorie). */
export function categoryKeyFromLabel(label: string): string {
  const k = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return k || 'categorie';
}

export const SHOPPING_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS shopping_items (
     id          SERIAL PRIMARY KEY,
     category    VARCHAR(40) NOT NULL,
     title       TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     price_label TEXT NOT NULL DEFAULT '',
     url         TEXT NOT NULL DEFAULT '',
     image_url   TEXT,
     is_active   BOOLEAN NOT NULL DEFAULT TRUE,
     sort_order  INTEGER NOT NULL DEFAULT 0,
     created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_shopping_items_cat ON shopping_items(category, is_active)`,
  // Statut d'un article du catalogue pour un couple.
  `CREATE TABLE IF NOT EXISTS shopping_user_items (
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     item_id    INTEGER NOT NULL REFERENCES shopping_items(id) ON DELETE CASCADE,
     status     VARCHAR(10) NOT NULL,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     PRIMARY KEY (user_id, item_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_shopping_user_items_item ON shopping_user_items(item_id)`,
  // Favoris (cœur), indépendants de « Ma liste » : une ligne peut être favori
  // sans statut (status NULL), ou dans la liste sans être favori.
  `ALTER TABLE shopping_user_items ADD COLUMN IF NOT EXISTS favorite BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE shopping_user_items ALTER COLUMN status DROP NOT NULL`,
  // Articles ajoutés par le couple lui-même (hors catalogue).
  `CREATE TABLE IF NOT EXISTS shopping_custom_items (
     id         SERIAL PRIMARY KEY,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     category   VARCHAR(40) NOT NULL,
     title      TEXT NOT NULL,
     url        TEXT NOT NULL DEFAULT '',
     bought     BOOLEAN NOT NULL DEFAULT FALSE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_shopping_custom_user ON shopping_custom_items(user_id)`,
  // Catégories gérées par l'admin.
  `CREATE TABLE IF NOT EXISTS shopping_categories (
     key        VARCHAR(40) PRIMARY KEY,
     label      TEXT NOT NULL,
     emoji      TEXT NOT NULL DEFAULT '🛍️',
     hint       TEXT NOT NULL DEFAULT '',
     sort_order INTEGER NOT NULL DEFAULT 0,
     is_active  BOOLEAN NOT NULL DEFAULT TRUE,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
];

export async function ensureShoppingSchema(): Promise<void> {
  for (const sql of [...SHOPPING_SCHEMA, ...IMPORT_SCHEMA]) await pool.query(sql);
  // Articles ajoutés à la main avant l'importateur : on retient leur lien pour
  // ne pas les importer une seconde fois.
  const old = await pool.query(`SELECT id, url FROM shopping_items WHERE source_key IS NULL AND url <> ''`);
  for (const row of old.rows) {
    const key = parseLink(row.url)?.key;
    if (key) await pool.query('UPDATE shopping_items SET source_key=$2 WHERE id=$1', [row.id, key]);
  }
  // Les 5 catégories d'origine (une catégorie supprimée par l'admin n'est pas
  // recréée : seulement si la table est encore vide).
  const n = await pool.query('SELECT COUNT(*)::int AS n FROM shopping_categories');
  if (n.rows[0].n === 0) {
    for (const [i, c] of DEFAULT_SHOPPING_CATEGORIES.entries()) {
      await pool.query(
        `INSERT INTO shopping_categories (key, label, emoji, hint, sort_order) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (key) DO NOTHING`,
        [c.key, c.label, c.emoji, c.hint, (i + 1) * 10],
      );
    }
  }
}

export type ItemStatus = 'wanted' | 'bought';

export interface ShoppingItem {
  id: number;
  category: ShoppingCategory;
  title: string;
  description: string;
  price_label: string;
  url: string;
  image_url: string | null;
  old_price_label: string;
  images: string[];
  colors: string[];
  sizes: string[];
  variants: Variant[];
  is_active: boolean;
  sort_order: number;
  created_at: string;
  my_status?: ItemStatus | null;
  my_favorite?: boolean;
  favorite_count?: number;
  wanted_count?: number;
  bought_count?: number;
}

export interface CustomItem {
  id: number;
  category: ShoppingCategory;
  title: string;
  url: string;
  bought: boolean;
  created_at: string;
}

export type ItemInput = {
  category: ShoppingCategory;
  title: string;
  description: string;
  price_label: string;
  url: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  old_price_label?: string;
  images?: string[];
  colors?: string[];
  sizes?: string[];
};

const RETURNING = 'id, category, title, description, price_label, url, image_url, is_active, sort_order, created_at, old_price_label, images, colors, sizes, variants';
const ITEM_COLS = 'i.id, i.category, i.title, i.description, i.price_label, i.url, i.image_url, i.is_active, i.sort_order, i.created_at, i.old_price_label, i.images, i.colors, i.sizes, i.variants';

export class ShoppingRepository {
  // ── Catégories ──────────────────────────────────────────────────────────────
  /** Catégories visibles par les couples, dans l'ordre choisi par l'admin. */
  async listCategories(): Promise<CategoryRow[]> {
    const r = await pool.query(
      `SELECT key, label, emoji, hint, sort_order, is_active FROM shopping_categories
        WHERE is_active ORDER BY sort_order ASC, created_at ASC`,
    );
    return r.rows;
  }

  /** Toutes les catégories (masquées comprises) + nombre d'articles. */
  async listCategoriesForAdmin(): Promise<CategoryRow[]> {
    const r = await pool.query(
      `SELECT c.key, c.label, c.emoji, c.hint, c.sort_order, c.is_active,
              (SELECT COUNT(*)::int FROM shopping_items i WHERE i.category = c.key) AS item_count
         FROM shopping_categories c
        ORDER BY c.sort_order ASC, c.created_at ASC`,
    );
    return r.rows;
  }

  async categoryExists(key: unknown): Promise<boolean> {
    if (typeof key !== 'string' || !key) return false;
    const r = await pool.query('SELECT 1 FROM shopping_categories WHERE key=$1', [key]);
    return r.rowCount! > 0;
  }

  /** Nouvelle catégorie, placée en dernier ; clé unique dérivée du nom. */
  async createCategory(data: { label: string; emoji: string; hint: string }): Promise<CategoryRow> {
    const base = categoryKeyFromLabel(data.label);
    let key = base;
    for (let n = 2; await this.categoryExists(key); n++) key = `${base}_${n}`;
    const r = await pool.query(
      `INSERT INTO shopping_categories (key, label, emoji, hint, sort_order)
       VALUES ($1,$2,$3,$4,(SELECT COALESCE(MAX(sort_order),0) + 10 FROM shopping_categories))
       RETURNING key, label, emoji, hint, sort_order, is_active`,
      [key, data.label, data.emoji, data.hint],
    );
    return { ...r.rows[0], item_count: 0 };
  }

  async updateCategory(key: string, data: { label?: string; emoji?: string; hint?: string; is_active?: boolean; sort_order?: number }): Promise<CategoryRow | null> {
    const r = await pool.query(
      `UPDATE shopping_categories SET
          label      = COALESCE($2, label),
          emoji      = COALESCE($3, emoji),
          hint       = COALESCE($4, hint),
          is_active  = COALESCE($5, is_active),
          sort_order = COALESCE($6, sort_order)
        WHERE key=$1
        RETURNING key, label, emoji, hint, sort_order, is_active`,
      [key, data.label ?? null, data.emoji ?? null, data.hint ?? null, data.is_active ?? null, data.sort_order ?? null],
    );
    return r.rows[0] ?? null;
  }

  /** Supprime une catégorie VIDE. 'not_empty' si des articles y sont encore. */
  async deleteCategory(key: string): Promise<'ok' | 'not_found' | 'not_empty'> {
    const used = await pool.query('SELECT COUNT(*)::int AS n FROM shopping_items WHERE category=$1', [key]);
    if (used.rows[0].n > 0) return 'not_empty';
    const r = await pool.query('DELETE FROM shopping_categories WHERE key=$1', [key]);
    return r.rowCount! > 0 ? 'ok' : 'not_found';
  }

  async isWeddingAccount(id: number): Promise<boolean> {
    const r = await pool.query(`SELECT to_jsonb(u) ->> 'event_type' AS event_type FROM users u WHERE id=$1`, [id]);
    if (!r.rows[0]) return false;
    const t = r.rows[0].event_type as string | null | undefined;
    return !t || t === 'mariage';
  }

  /** Catalogue visible par les couples (articles actifs) + statut du couple. */
  async listForUser(userId: number): Promise<ShoppingItem[]> {
    const r = await pool.query(
      `SELECT ${ITEM_COLS}, s.status AS my_status, COALESCE(s.favorite, FALSE) AS my_favorite
         FROM shopping_items i
         LEFT JOIN shopping_user_items s ON s.item_id = i.id AND s.user_id = $1
        WHERE i.is_active
        ORDER BY i.sort_order ASC, i.created_at DESC`,
      [userId],
    );
    return r.rows;
  }

  /** Tout le catalogue (y compris masqué) + nombre de couples par statut. */
  async listForAdmin(): Promise<ShoppingItem[]> {
    const r = await pool.query(
      `SELECT ${ITEM_COLS},
              COUNT(s.*) FILTER (WHERE s.status = 'wanted')::int AS wanted_count,
              COUNT(s.*) FILTER (WHERE s.status = 'bought')::int AS bought_count,
              COUNT(s.*) FILTER (WHERE s.favorite)::int AS favorite_count
         FROM shopping_items i
         LEFT JOIN shopping_user_items s ON s.item_id = i.id
        GROUP BY i.id
        ORDER BY i.sort_order ASC, i.created_at DESC`,
    );
    return r.rows;
  }

  async activeItemExists(id: number): Promise<boolean> {
    const r = await pool.query('SELECT 1 FROM shopping_items WHERE id=$1 AND is_active', [id]);
    return r.rowCount! > 0;
  }

  async setStatus(userId: number, itemId: number, status: ItemStatus | null): Promise<void> {
    await pool.query(
      `INSERT INTO shopping_user_items (user_id, item_id, status) VALUES ($1,$2,$3)
       ON CONFLICT (user_id, item_id) DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()`,
      [userId, itemId, status],
    );
    await this.cleanup(userId, itemId);
  }

  async setFavorite(userId: number, itemId: number, favorite: boolean): Promise<void> {
    await pool.query(
      `INSERT INTO shopping_user_items (user_id, item_id, status, favorite) VALUES ($1,$2,NULL,$3)
       ON CONFLICT (user_id, item_id) DO UPDATE SET favorite = EXCLUDED.favorite, updated_at = NOW()`,
      [userId, itemId, favorite],
    );
    await this.cleanup(userId, itemId);
  }

  /** Ni dans la liste ni favori : la ligne ne sert plus. */
  private async cleanup(userId: number, itemId: number): Promise<void> {
    await pool.query(
      'DELETE FROM shopping_user_items WHERE user_id=$1 AND item_id=$2 AND status IS NULL AND NOT favorite',
      [userId, itemId],
    );
  }

  async createItem(input: ItemInput, adminId: number): Promise<ShoppingItem> {
    const r = await pool.query(
      `INSERT INTO shopping_items (category, title, description, price_label, url, image_url, is_active, sort_order, created_by, old_price_label, images, colors, sizes, source_key)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING ${RETURNING}`,
      [input.category, input.title, input.description, input.price_label, input.url, input.image_url, input.is_active, input.sort_order, adminId,
        input.old_price_label ?? '', JSON.stringify(input.images ?? []), JSON.stringify(input.colors ?? []), JSON.stringify(input.sizes ?? []), parseLink(input.url)?.key ?? null],
    );
    return r.rows[0];
  }

  async updateItem(id: number, input: Partial<ItemInput>): Promise<ShoppingItem | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    for (const [k, v] of Object.entries(input)) {
      if (v === undefined) continue;
      values.push(Array.isArray(v) ? JSON.stringify(v) : v);
      fields.push(`${k} = $${values.length}`);
      if (k === 'url') {
        values.push(parseLink(String(v))?.key ?? null);
        fields.push(`source_key = $${values.length}`);
      }
    }
    if (!fields.length) {
      const cur = await pool.query(`SELECT ${ITEM_COLS} FROM shopping_items i WHERE i.id=$1`, [id]);
      return cur.rows[0] ?? null;
    }
    values.push(id);
    const r = await pool.query(
      `UPDATE shopping_items SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${values.length}
       RETURNING ${RETURNING}`,
      values,
    );
    return r.rows[0] ?? null;
  }

  async deleteItem(id: number): Promise<boolean> {
    const r = await pool.query('DELETE FROM shopping_items WHERE id=$1', [id]);
    return r.rowCount! > 0;
  }

  // ── Articles perso du couple ────────────────────────────────────────────────
  async listCustom(userId: number): Promise<CustomItem[]> {
    const r = await pool.query(
      `SELECT id, category, title, url, bought, created_at FROM shopping_custom_items
        WHERE user_id=$1 ORDER BY created_at ASC`,
      [userId],
    );
    return r.rows;
  }

  async countCustom(userId: number): Promise<number> {
    const r = await pool.query('SELECT COUNT(*)::int AS n FROM shopping_custom_items WHERE user_id=$1', [userId]);
    return r.rows[0].n;
  }

  async createCustom(userId: number, data: { category: ShoppingCategory; title: string; url: string }): Promise<CustomItem> {
    const r = await pool.query(
      `INSERT INTO shopping_custom_items (user_id, category, title, url) VALUES ($1,$2,$3,$4)
       RETURNING id, category, title, url, bought, created_at`,
      [userId, data.category, data.title, data.url],
    );
    return r.rows[0];
  }

  async updateCustom(userId: number, id: number, data: { title?: string; url?: string; bought?: boolean; category?: ShoppingCategory }): Promise<CustomItem | null> {
    const r = await pool.query(
      `UPDATE shopping_custom_items SET
          title    = COALESCE($3, title),
          url      = COALESCE($4, url),
          bought   = COALESCE($5, bought),
          category = COALESCE($6, category)
        WHERE id=$1 AND user_id=$2
        RETURNING id, category, title, url, bought, created_at`,
      [id, userId, data.title ?? null, data.url ?? null, data.bought ?? null, data.category ?? null],
    );
    return r.rows[0] ?? null;
  }

  async deleteCustom(userId: number, id: number): Promise<boolean> {
    const r = await pool.query('DELETE FROM shopping_custom_items WHERE id=$1 AND user_id=$2', [id, userId]);
    return r.rowCount! > 0;
  }
}
