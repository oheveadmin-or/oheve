import { Request, Response, Router } from 'express';

import { ShoppingRepository } from '../repository';
import { extractLinks, parseLink } from './links';
import { cleanText, isUsable, normalizePage, readRawBody, type ProductData } from './normalize';
import {
  addLinks, getImport, listImports, MAX_QUEUE, queueReady, queueSize, removeImports, updateImport,
} from './store';
import { kickImports, saveProduct } from './worker';

/** Importateur de produits — monté sous /api/shopping/admin/imports (admin seulement). */
export const importRoutes = Router();
const repo = new ShoppingRepository();
const MAX_LINKS_PER_CALL = 500;

const fail = (res: Response, status: number, message: string) => res.status(status).json({ success: false, message });
const safe = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => {
  fn(req, res).catch((err) => {
    console.error('[shopping-import] route:', err);
    if (!res.headersSent) fail(res, 500, 'Erreur serveur');
  });
};
const idOf = (req: Request): number => {
  const n = Number(req.params.id);
  return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : 0;
};

function baseUrl(req: Request): string {
  const first = (v: unknown) => String(Array.isArray(v) ? v[0] : v ?? '').split(',')[0].trim();
  return `${first(req.headers['x-forwarded-proto']) || req.protocol}://${first(req.headers['x-forwarded-host']) || req.get('host')}`;
}

importRoutes.get('/', safe(async (_req, res) => {
  kickImports();
  res.json({ success: true, data: await listImports() });
}));

/** Coller un ou plusieurs liens (texte libre, une liste, ou le contenu d'un fichier Excel). */
importRoutes.post('/', safe(async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, 1_500_000) : '';
  const category = req.body?.category ?? null;
  if (category !== null && !(await repo.categoryExists(category))) return fail(res, 400, 'Catégorie invalide');
  const { links, invalid } = extractLinks(text);
  if (!links.length) return fail(res, 400, 'Aucun lien trouvé. Collez des adresses qui commencent par https://');
  if (links.length > MAX_LINKS_PER_CALL) return fail(res, 400, `${links.length} liens d’un coup, c’est trop : ${MAX_LINKS_PER_CALL} maximum à la fois.`);
  if (await queueSize() + links.length > MAX_QUEUE) return fail(res, 400, 'La liste d’import est pleine. Videz les produits déjà importés, puis recommencez.');
  const r = await addLinks(links, { category, baseUrl: baseUrl(req), adminId: req.auth!.sub });
  kickImports();
  return res.status(201).json({ success: true, data: { ...r, found: links.length, invalid } });
}));

importRoutes.post('/import', safe(async (req, res) => {
  const raw = req.body?.ids;
  const ids = Array.isArray(raw) ? raw.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 2 ** 31).slice(0, MAX_QUEUE) : null;
  if (raw !== undefined && !Array.isArray(raw)) return fail(res, 400, 'Sélection invalide');
  const queued = await queueReady(ids, req.body?.publish !== false);
  kickImports();
  return res.json({ success: true, data: { queued } });
}));

importRoutes.post('/clear', safe(async (req, res) => {
  res.json({ success: true, data: { removed: await removeImports(req.body?.scope === 'all' ? 'all' : 'finished') } });
}));

importRoutes.get('/:id', safe(async (req, res) => {
  const row = await getImport(idOf(req));
  return row ? res.json({ success: true, data: row }) : fail(res, 404, 'Produit introuvable');
}));

/** L'app a ouvert la page du vendeur et envoie ce qu'elle y a lu. */
importRoutes.post('/:id/page', safe(async (req, res) => {
  const row = await getImport(idOf(req));
  if (!row) return fail(res, 404, 'Produit introuvable');
  if (!['phone', 'failed', 'ready'].includes(row.status)) return res.json({ success: true, data: { status: row.status } });
  const raw = readRawBody(req.body);
  if (!raw) return fail(res, 400, 'Page illisible');
  const link = parseLink(raw.url);
  // Garde-fou : une redirection vers un AUTRE article ne doit pas remplir cette fiche.
  const wanted = parseLink(row.url);
  if (wanted?.productId && link?.productId && link.source === wanted.source && link.productId !== wanted.productId) {
    return fail(res, 422, 'Le vendeur a affiché un autre article : celui-ci n’est peut-être plus en vente.');
  }
  const data = normalizePage(raw);
  if (!isUsable(data)) return fail(res, 422, 'Le nom, le prix ou la photo n’est pas encore visible sur la page.');
  if (row.status === 'ready') await updateImport(row.id, { status: 'phone' });
  await saveProduct({ ...row, status: 'phone' }, data, link);
  return res.json({ success: true, data: { status: (await getImport(row.id))?.status ?? 'ready' } });
}));

/** L'app n'a pas réussi à lire la page. */
importRoutes.post('/:id/fail', safe(async (req, res) => {
  const error = cleanText(req.body?.message, 200) || 'La page n’a pas pu être lue.';
  await updateImport(idOf(req), { status: 'failed', error }, ['phone']);
  res.json({ success: true });
}));

/** Réessayer : relecture par le serveur, ou directement par l'app (`phone: true`). */
importRoutes.post('/:id/retry', safe(async (req, res) => {
  const ok = await updateImport(idOf(req), { status: req.body?.phone === true ? 'phone' : 'pending', error: '' }, ['failed', 'phone', 'ready']);
  kickImports();
  return ok ? res.json({ success: true }) : fail(res, 409, 'Ce produit est déjà en cours de traitement');
}));

importRoutes.patch('/:id', safe(async (req, res) => {
  const row = await getImport(idOf(req));
  if (!row) return fail(res, 404, 'Produit introuvable');
  const b = (req.body ?? {}) as Record<string, unknown>;
  if (b.category !== undefined && !(await repo.categoryExists(b.category))) return fail(res, 400, 'Catégorie invalide');
  let data: ProductData | undefined;
  if (row.data) {
    data = { ...row.data };
    if (b.title !== undefined) {
      data.title = cleanText(b.title, 160);
      if (!data.title) return fail(res, 400, 'Le nom est obligatoire');
    }
    if (b.price_label !== undefined) data.price_label = cleanText(b.price_label, 60);
    if (b.old_price_label !== undefined) data.old_price_label = cleanText(b.old_price_label, 60);
    if (b.description !== undefined) data.description = cleanText(b.description, 5000, true);
    // Photos : seulement un tri / retrait parmi celles déjà trouvées.
    if (Array.isArray(b.images)) data.images = [...new Set(b.images)].filter((u): u is string => typeof u === 'string' && row.data!.images.includes(u));
  }
  const ok = await updateImport(row.id, {
    data, error: '',
    ...(b.category !== undefined ? { category: b.category as string, category_locked: true } : {}),
  }, ['ready', 'phone', 'pending', 'failed']);
  return ok ? res.json({ success: true, data: await getImport(row.id) }) : fail(res, 409, 'Ce produit est déjà en cours d’import');
}));

importRoutes.delete('/:id', safe(async (req, res) => {
  const n = await removeImports({ id: idOf(req) });
  return n ? res.json({ success: true }) : fail(res, 409, 'Ce produit est en cours d’import : attendez un instant.');
}));
