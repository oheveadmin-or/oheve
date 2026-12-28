import { pool } from '../../config/database';
import type { ParsedLink, ShopSource } from './links';
import type { ProductData } from './normalize';

/**
 * File d'attente des imports, gardée en base : on peut fermer l'app, ou le
 * serveur peut redémarrer, sans rien perdre.
 *
 * pending   → le serveur va lire la page          reading   → lecture en cours
 * phone     → ce site se lit depuis l'app admin   ready     → fiche prête, à importer
 * queued    → import demandé                      importing → photos + création de l'article
 * imported  → dans le catalogue                   duplicate → déjà au catalogue
 * failed    → n'a pas fonctionné (voir error)
 */
export type ImportStatus = 'pending' | 'reading' | 'phone' | 'ready' | 'queued' | 'importing' | 'imported' | 'duplicate' | 'failed';

export interface ImportRow {
  id: number;
  url: string;
  source: ShopSource;
  source_key: string;
  status: ImportStatus;
  error: string;
  category: string | null;
  category_locked: boolean;
  publish: boolean;
  data: ProductData | null;
  item_id: number | null;
  base_url: string;
  created_by: number | null;
}

export const IMPORT_SCHEMA = [
  `ALTER TABLE shopping_items ADD COLUMN IF NOT EXISTS old_price_label TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE shopping_items ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE shopping_items ADD COLUMN IF NOT EXISTS colors JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE shopping_items ADD COLUMN IF NOT EXISTS sizes JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE shopping_items ADD COLUMN IF NOT EXISTS variants JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE shopping_items ADD COLUMN IF NOT EXISTS source_key TEXT`,
  `CREATE INDEX IF NOT EXISTS idx_shopping_items_source ON shopping_items(source_key)`,
  `CREATE TABLE IF NOT EXISTS shopping_imports (
     id              SERIAL PRIMARY KEY,
     url             TEXT NOT NULL,
     source          VARCHAR(20) NOT NULL,
     source_key      TEXT NOT NULL,
     status          VARCHAR(12) NOT NULL DEFAULT 'pending',
     error           TEXT NOT NULL DEFAULT '',
     category        VARCHAR(40),
     category_locked BOOLEAN NOT NULL DEFAULT FALSE,
     publish         BOOLEAN NOT NULL DEFAULT TRUE,
     data            JSONB,
     item_id         INTEGER REFERENCES shopping_items(id) ON DELETE SET NULL,
     base_url        TEXT NOT NULL DEFAULT '',
     created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
     created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  // Un même article n'est qu'une fois dans la file.
  `CREATE UNIQUE INDEX IF NOT EXISTS uq_shopping_imports_key ON shopping_imports(source_key)`,
  `CREATE INDEX IF NOT EXISTS idx_shopping_imports_status ON shopping_imports(status)`,
];

export const MAX_QUEUE = 1000;

export async function queueSize(): Promise<number> {
  return (await pool.query('SELECT COUNT(*)::int AS n FROM shopping_imports')).rows[0].n;
}

/** Ajoute des liens ; renvoie ceux qui étaient déjà au catalogue ou dans la file. */
export async function addLinks(links: ParsedLink[], opts: { category: string | null; baseUrl: string; adminId: number }): Promise<{ added: number; duplicates: string[] }> {
  if (!links.length) return { added: 0, duplicates: [] };
  const keys = links.map((l) => l.key);
  // Une ligne finie ou ratée peut être relancée en recollant son lien.
  await pool.query(
    `DELETE FROM shopping_imports i WHERE source_key = ANY($1) AND (status IN ('failed','duplicate') OR (status = 'imported' AND item_id IS NULL))`, [keys]);
  const taken = await pool.query(
    `SELECT source_key FROM shopping_items WHERE source_key = ANY($1) UNION SELECT source_key FROM shopping_imports WHERE source_key = ANY($1)`, [keys]);
  const known = new Set(taken.rows.map((r) => r.source_key as string));
  const fresh = links.filter((l) => !known.has(l.key));
  const r = await pool.query(
    `INSERT INTO shopping_imports (url, source, source_key, category, category_locked, base_url, created_by)
     SELECT u, s, k, $4::text, $4::text IS NOT NULL, $5, $6 FROM UNNEST($1::text[], $2::text[], $3::text[]) WITH ORDINALITY AS t(u, s, k, n) ORDER BY n
     ON CONFLICT (source_key) DO NOTHING RETURNING id`,
    [fresh.map((l) => l.url), fresh.map((l) => l.source), fresh.map((l) => l.key), opts.category, opts.baseUrl, opts.adminId]);
  return { added: r.rowCount ?? 0, duplicates: links.filter((l) => known.has(l.key)).map((l) => l.url) };
}

/** Résumé léger de la file (interrogé toutes les 2 s pendant un import). */
export async function listImports(): Promise<unknown[]> {
  const r = await pool.query(
    `SELECT id, url, source, status, error, category, item_id,
            data->>'title' AS title, data->>'price_label' AS price_label, data->>'old_price_label' AS old_price_label,
            data->>'currency' AS currency, data->'images'->>0 AS image,
            COALESCE(jsonb_array_length(data->'images'),0) AS image_count,
            COALESCE(jsonb_array_length(data->'colors'),0) AS color_count,
            COALESCE(jsonb_array_length(data->'sizes'),0) AS size_count
       FROM shopping_imports ORDER BY id ASC`);
  return r.rows;
}

export async function getImport(id: number): Promise<ImportRow | null> {
  return (await pool.query('SELECT * FROM shopping_imports WHERE id=$1', [id])).rows[0] ?? null;
}

/**
 * Prend la prochaine ligne à traiter. Une ligne « en cours » depuis plus de
 * 4 minutes appartenait à un serveur arrêté : elle est reprise.
 */
export async function claimNext(from: 'pending' | 'queued', to: 'reading' | 'importing'): Promise<ImportRow | null> {
  const r = await pool.query(
    `UPDATE shopping_imports SET status=$2, updated_at=NOW() WHERE id = (
       SELECT id FROM shopping_imports
        WHERE status=$1 OR (status=$2 AND updated_at < NOW() - INTERVAL '4 minutes')
        ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`, [from, to]);
  return r.rows[0] ?? null;
}

export async function updateImport(id: number, patch: Partial<Pick<ImportRow, 'status' | 'error' | 'category' | 'category_locked' | 'publish' | 'item_id' | 'url' | 'source' | 'source_key'>> & { data?: ProductData }, onlyIf?: ImportStatus[]): Promise<boolean> {
  const sets: string[] = []; const values: unknown[] = [id];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    values.push(k === 'data' ? JSON.stringify(v) : v);
    sets.push(`${k}=$${values.length}`);
  }
  let where = '';
  if (onlyIf) { values.push(onlyIf); where = ` AND status = ANY($${values.length})`; }
  const r = await pool.query(`UPDATE shopping_imports SET ${[...sets, 'updated_at=NOW()'].join(', ')} WHERE id=$1${where}`, values);
  return (r.rowCount ?? 0) > 0;
}

/** Demande l'import des fiches prêtes (toutes, ou une sélection). */
export async function queueReady(ids: number[] | null, publish: boolean): Promise<number> {
  const r = await pool.query(
    `UPDATE shopping_imports SET status='queued', publish=$2, error='', updated_at=NOW()
      WHERE status='ready' AND ($1::int[] IS NULL OR id = ANY($1))`, [ids, publish]);
  return r.rowCount ?? 0;
}

export async function removeImports(where: { id: number } | 'finished' | 'all'): Promise<number> {
  const r = where === 'all' ? await pool.query(`DELETE FROM shopping_imports WHERE status <> 'importing'`)
    : where === 'finished' ? await pool.query(`DELETE FROM shopping_imports WHERE status IN ('imported','duplicate')`)
    : await pool.query(`DELETE FROM shopping_imports WHERE id=$1 AND status <> 'importing'`, [where.id]);
  return r.rowCount ?? 0;
}

/** Article déjà au catalogue pour cette clé ? */
export async function findItemByKey(key: string): Promise<number | null> {
  return (await pool.query('SELECT id FROM shopping_items WHERE source_key=$1 LIMIT 1', [key])).rows[0]?.id ?? null;
}

/** Crée l'article et clôt la ligne en une seule opération : jamais de doublon. */
export async function createItemFromImport(row: ImportRow, data: ProductData, images: string[]): Promise<number | null> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [row.source_key]);
    const cur = await c.query(`SELECT status FROM shopping_imports WHERE id=$1 FOR UPDATE`, [row.id]);
    const dup = await c.query('SELECT id FROM shopping_items WHERE source_key=$1 LIMIT 1', [row.source_key]);
    if (cur.rows[0]?.status !== 'importing') { await c.query('ROLLBACK'); return null; }
    if (dup.rows[0]) {
      await c.query(`UPDATE shopping_imports SET status='duplicate', item_id=$2, updated_at=NOW() WHERE id=$1`, [row.id, dup.rows[0].id]);
      await c.query('COMMIT');
      return null;
    }
    const r = await c.query(
      `INSERT INTO shopping_items (category, title, description, price_label, old_price_label, url, image_url, images, colors, sizes, variants, source_key, is_active, sort_order, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,0,$14) RETURNING id`,
      [row.category, data.title, data.description, data.price_label, data.old_price_label, row.url, images[0] ?? null,
        JSON.stringify(images), JSON.stringify(data.colors), JSON.stringify(data.sizes), JSON.stringify(data.variants), row.source_key, row.publish, row.created_by]);
    await c.query(`UPDATE shopping_imports SET status='imported', error='', item_id=$2, updated_at=NOW() WHERE id=$1`, [row.id, r.rows[0].id]);
    await c.query('COMMIT');
    return r.rows[0].id;
  } catch (err) {
    await c.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    c.release();
  }
}
