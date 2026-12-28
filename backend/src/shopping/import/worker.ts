import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

import { optimizeImageFile } from '../../utils/image-optim';
import { persistFile } from '../../utils/persistent-uploads';
import { ShoppingRepository } from '../repository';
import { aliexpressEnabled, fetchAliexpress } from './aliexpress';
import { parseLink, type ParsedLink } from './links';
import { isUsable, largestImage, normalizePage, readHtml, type ProductData } from './normalize';
import { organize } from './organize';
import { safeFetch } from './safe-fetch';
import { claimNext, createItemFromImport, findItemByKey, updateImport, type ImportRow } from './store';

const repo = new ShoppingRepository();
const CONCURRENCY = 3;
/** Photos gardées par article : assez pour bien voir, sans remplir la base. */
export const MAX_SAVED_IMAGES = 5;
const IMAGE_DIR = path.join(process.cwd(), 'uploads', 'shopping');

let running = 0;
let timer: NodeJS.Timeout | null = null;

/** Lance le traitement s'il y a du travail. Sans effet si déjà au maximum. */
export function kickImports(): void {
  while (running < CONCURRENCY) { running++; void loop(); }
}

export function startShoppingImports(): void {
  kickImports();
  // Filet de sécurité : reprend ce qu'un redémarrage aurait laissé en plan.
  timer ??= setInterval(kickImports, 60_000);
  timer.unref();
}

async function loop(): Promise<void> {
  try {
    for (;;) {
      const toImport = await claimNext('queued', 'importing');
      if (toImport) { await guard(toImport, importRow); continue; }
      const toRead = await claimNext('pending', 'reading');
      if (!toRead) return;
      await guard(toRead, readRow);
    }
  } catch (err) {
    console.error('[shopping-import] file:', (err as Error).message);
  } finally {
    running--;
  }
}

async function guard(row: ImportRow, fn: (r: ImportRow) => Promise<void>): Promise<void> {
  try { await fn(row); } catch (err) {
    console.error(`[shopping-import] #${row.id}:`, (err as Error).message);
    await updateImport(row.id, { status: 'failed', error: 'Une erreur est survenue. Touchez « Réessayer ».' });
  }
}

// ── Lecture ───────────────────────────────────────────────────────────────────
async function readRow(row: ImportRow): Promise<void> {
  const link = parseLink(row.url);
  if (row.source === 'aliexpress' && link?.productId && aliexpressEnabled()) {
    const data = await fetchAliexpress(link.productId).catch((err) => { console.error('[shopping-import]', (err as Error).message); return null; });
    if (data && isUsable(data)) { await saveProduct(row, data, link); return; }
  }
  // AliExpress, SHEIN, Amazon et Temu ne laissent pas un serveur lire leurs
  // pages : l'app de l'admin les ouvre elle-même, comme un visiteur.
  if (row.source !== 'autre') { await updateImport(row.id, { status: 'phone' }); return; }
  try {
    const page = await safeFetch(row.url, { maxBytes: 6 * 1024 * 1024, accept: 'text/html,application/xhtml+xml' });
    if (page.status === 404 || page.status === 410) {
      await updateImport(row.id, { status: 'failed', error: 'Cette page n’existe plus chez le vendeur.' });
      return;
    }
    if (page.status === 200 && page.type.includes('html')) {
      const data = normalizePage(readHtml(page.body.toString('utf8'), page.url));
      if (isUsable(data)) { await saveProduct(row, data, parseLink(page.url) ?? link); return; }
    }
  } catch (err) {
    const msg = (err as Error).message;
    if (msg === 'Adresse refusée' || /ENOTFOUND/.test(msg)) {
      await updateImport(row.id, { status: 'failed', error: 'Site introuvable : vérifiez le lien.' });
      return;
    }
  }
  await updateImport(row.id, { status: 'phone' });
}

/**
 * Enregistre la fiche lue. `link` = adresse finale : un lien court
 * (a.aliexpress.com, amzn.eu…) n'y révèle son vrai numéro d'article qu'ici.
 */
export async function saveProduct(row: ImportRow, data: ProductData, link: ParsedLink | null): Promise<void> {
  const final = link && (link.productId || !parseLink(row.url)?.productId) ? link : null;
  if (final && final.key !== row.source_key) {
    const existing = await findItemByKey(final.key);
    if (existing) { await updateImport(row.id, { status: 'duplicate', item_id: existing, data }); return; }
    try {
      await updateImport(row.id, { url: final.url, source: final.source, source_key: final.key });
    } catch (err) {
      if ((err as { code?: string }).code !== '23505') throw err;
      await updateImport(row.id, { status: 'duplicate', error: 'Cet article est déjà dans la liste d’import.', data });
      return;
    }
  }
  const sorted = await organize(data, await repo.listCategoriesForAdmin());
  await updateImport(row.id, {
    status: 'ready', error: '', data: sorted.data,
    category: row.category_locked && row.category ? row.category : sorted.category,
  }, ['reading', 'phone', 'failed']);
}

// ── Import : photos puis article ──────────────────────────────────────────────
const EXT: [RegExp, string][] = [[/jpe?g/, '.jpg'], [/png/, '.png'], [/webp/, '.webp']];

async function saveImage(url: string, baseUrl: string): Promise<string | null> {
  for (const candidate of [...new Set([largestImage(url), url])]) {
    try {
      const f = await safeFetch(candidate, { maxBytes: 15 * 1024 * 1024, accept: 'image/jpeg,image/webp,image/png,image/*;q=0.8' });
      const ext = EXT.find(([re]) => re.test(f.type.replace('image/', '')))?.[1];
      if (f.status !== 200 || !f.type.startsWith('image/') || !ext || f.body.length < 1000) continue;
      const file = path.join(IMAGE_DIR, `shop_${Date.now()}_${crypto.randomBytes(5).toString('hex')}${ext}`);
      await fs.promises.mkdir(IMAGE_DIR, { recursive: true });
      await fs.promises.writeFile(file, f.body);
      await optimizeImageFile(file, 1200);
      await persistFile(file);
      return `${baseUrl}/uploads/shopping/${path.basename(file)}`;
    } catch { /* version suivante */ }
  }
  return null;
}

async function importRow(row: ImportRow): Promise<void> {
  const existing = await findItemByKey(row.source_key);
  if (existing) { await updateImport(row.id, { status: 'duplicate', item_id: existing }); return; }
  if (!row.data?.title) { await updateImport(row.id, { status: 'failed', error: 'Fiche vide : touchez « Réessayer ».' }); return; }
  if (!(await repo.categoryExists(row.category))) {
    await updateImport(row.id, { status: 'ready', error: 'Choisissez une catégorie avant d’importer.' });
    return;
  }
  const images = (await Promise.all(row.data.images.slice(0, MAX_SAVED_IMAGES).map((u) => saveImage(u, row.base_url)))).filter((u): u is string => !!u);
  if (!images.length && row.data.images.length) {
    await updateImport(row.id, { status: 'ready', error: 'Les photos n’ont pas pu être téléchargées. Réessayez l’import.' });
    return;
  }
  await createItemFromImport(row, row.data, images);
}
