import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';

import { requireAdmin } from '../middleware/requireAdmin';
import { requireAuth } from '../middleware/requireAuth';
import { optimizeUploadedImage } from '../utils/image-optim';
import { persistUploadedFile } from '../utils/persistent-uploads';
import { cleanText as cleanProductText } from './import/normalize';
import { importRoutes } from './import/routes';
import {
  ItemInput, ItemStatus, ShoppingCategory, ShoppingRepository,
} from './repository';

export { ensureShoppingSchema } from './repository';
export { startShoppingImports } from './import/worker';

// ── Shopping mariage ──────────────────────────────────────────────────────────
// Couples (rôle « client », événement mariage) : lecture du catalogue, statut
// « Il me le faut » / « Acheté », articles perso.
// Admin : gestion du catalogue (+ photo) sous /admin.

export const shoppingRoutes = Router();
const repo = new ShoppingRepository();

const MAX_CUSTOM = 300;

function parseId(v: unknown): number | null {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function cleanText(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

/**
 * Lien http(s) propre, ou '' si vide. « amazon.fr/xyz » → « https://amazon.fr/xyz ».
 * Renvoie null si le texte n'est pas un lien web (javascript:, mailto:, etc.).
 */
export function normalizeUrl(v: unknown): string | null {
  const raw = cleanText(v, 2000);
  if (!raw) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname.includes('.') && u.hostname !== 'localhost') return null;
    return u.toString();
  } catch {
    return null;
  }
}

// ── Photo d'un article (admin) ────────────────────────────────────────────────
const imageDir = path.join(process.cwd(), 'uploads', 'shopping');
if (!fs.existsSync(imageDir)) fs.mkdirSync(imageDir, { recursive: true });
const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif'];
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: imageDir,
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
      cb(null, `shop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype.startsWith('image/') || IMAGE_EXT.includes(ext)) cb(null, true);
    else cb(new Error('Seules les photos sont acceptées'));
  },
});

function handleImageUpload(req: Request, res: Response, next: NextFunction) {
  imageUpload.single('file')(req, res, (err: unknown) => {
    if (!err) return next();
    const tooBig = (err as { code?: string }).code === 'LIMIT_FILE_SIZE';
    res.status(400).json({
      success: false,
      message: tooBig ? 'Photo trop lourde (25 Mo maximum)' : (err as Error).message || 'Fichier refusé',
    });
  });
}

/** Champs d'un article envoyés par l'admin. `partial` = modification. */
async function readItemInput(body: Record<string, unknown>, partial: boolean): Promise<{ data?: Partial<ItemInput>; error?: string }> {
  const data: Partial<ItemInput> = {};
  if (!partial || body.category !== undefined) {
    if (!(await repo.categoryExists(body.category))) return { error: 'Catégorie invalide' };
    data.category = body.category as string;
  }
  if (!partial || body.title !== undefined) {
    const title = cleanText(body.title, 160);
    if (!title) return { error: 'Le nom de l\'article est obligatoire' };
    data.title = title;
  }
  if (!partial || body.description !== undefined) data.description = cleanText(body.description, 5000);
  if (!partial || body.price_label !== undefined) data.price_label = cleanText(body.price_label, 60);
  if (body.old_price_label !== undefined) data.old_price_label = cleanText(body.old_price_label, 60);
  if (Array.isArray(body.images)) {
    data.images = body.images.slice(0, 12).map(normalizeUrl).filter((u): u is string => !!u);
  }
  for (const k of ['colors', 'sizes'] as const) {
    if (Array.isArray(body[k])) data[k] = (body[k] as unknown[]).slice(0, 40).map((v) => cleanProductText(v, 60)).filter(Boolean);
  }
  if (!partial || body.url !== undefined) {
    const url = normalizeUrl(body.url);
    if (url === null) return { error: 'Lien invalide : collez une adresse qui commence par https://' };
    data.url = url;
  }
  if (!partial || body.image_url !== undefined) {
    const img = body.image_url == null || body.image_url === '' ? null : normalizeUrl(body.image_url);
    if (img === null && body.image_url) return { error: 'Photo invalide' };
    data.image_url = img || null;
  }
  if (!partial || body.is_active !== undefined) data.is_active = body.is_active === undefined ? true : body.is_active === true;
  if (!partial || body.sort_order !== undefined) {
    const n = Number(body.sort_order ?? 0);
    data.sort_order = Number.isFinite(n) ? Math.max(-100000, Math.min(100000, Math.round(n))) : 0;
  }
  return { data };
}

// ── Administration (déclarée AVANT le middleware des couples) ─────────────────
const admin = Router();
admin.use(requireAdmin);
admin.use('/imports', importRoutes);

admin.get('/items', async (_req, res) => {
  try {
    res.json({ success: true, data: await repo.listForAdmin() });
  } catch (err) {
    console.error('[shopping] admin list:', err);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.post('/items', async (req, res) => {
  let input: Awaited<ReturnType<typeof readItemInput>>;
  try { input = await readItemInput(req.body ?? {}, false); } catch (err) {
    console.error('[shopping] create input:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
  const { data, error } = input;
  if (error || !data) return res.status(400).json({ success: false, message: error });
  try {
    const item = await repo.createItem(data as ItemInput, req.auth!.sub);
    return res.status(201).json({ success: true, data: item });
  } catch (err) {
    console.error('[shopping] create:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.patch('/items/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Article invalide' });
  let input: Awaited<ReturnType<typeof readItemInput>>;
  try { input = await readItemInput(req.body ?? {}, true); } catch (err) {
    console.error('[shopping] update input:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
  const { data, error } = input;
  if (error || !data) return res.status(400).json({ success: false, message: error });
  try {
    const item = await repo.updateItem(id, data);
    return item ? res.json({ success: true, data: item }) : res.status(404).json({ success: false, message: 'Article introuvable' });
  } catch (err) {
    console.error('[shopping] update:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.delete('/items/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Article invalide' });
  try {
    const ok = await repo.deleteItem(id);
    return ok ? res.json({ success: true }) : res.status(404).json({ success: false, message: 'Article introuvable' });
  } catch (err) {
    console.error('[shopping] delete:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// ── Catégories (admin) ────────────────────────────────────────────────────────
function readCategoryInput(body: Record<string, unknown>, partial: boolean): { data?: { label?: string; emoji?: string; hint?: string; is_active?: boolean; sort_order?: number }; error?: string } {
  const data: { label?: string; emoji?: string; hint?: string; is_active?: boolean; sort_order?: number } = {};
  if (!partial || body.label !== undefined) {
    const label = cleanText(body.label, 40);
    if (!label) return { error: 'Donnez un nom à la catégorie' };
    data.label = label;
  }
  if (!partial || body.emoji !== undefined) data.emoji = cleanText(body.emoji, 16) || '🛍️';
  if (!partial || body.hint !== undefined) data.hint = cleanText(body.hint, 160);
  if (body.is_active !== undefined) data.is_active = body.is_active === true;
  if (body.sort_order !== undefined) {
    const n = Number(body.sort_order);
    if (Number.isFinite(n)) data.sort_order = Math.max(-100000, Math.min(100000, Math.round(n)));
  }
  return { data };
}

admin.get('/categories', async (_req, res) => {
  try {
    res.json({ success: true, data: await repo.listCategoriesForAdmin() });
  } catch (err) {
    console.error('[shopping] admin categories:', err);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.post('/categories', async (req, res) => {
  const { data, error } = readCategoryInput(req.body ?? {}, false);
  if (error || !data) return res.status(400).json({ success: false, message: error });
  try {
    const cat = await repo.createCategory({ label: data.label!, emoji: data.emoji!, hint: data.hint ?? '' });
    return res.status(201).json({ success: true, data: cat });
  } catch (err) {
    console.error('[shopping] category create:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.patch('/categories/:key', async (req, res) => {
  const key = String(req.params.key ?? '').slice(0, 40);
  const { data, error } = readCategoryInput(req.body ?? {}, true);
  if (error || !data) return res.status(400).json({ success: false, message: error });
  try {
    const cat = await repo.updateCategory(key, data);
    return cat ? res.json({ success: true, data: cat }) : res.status(404).json({ success: false, message: 'Catégorie introuvable' });
  } catch (err) {
    console.error('[shopping] category update:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.delete('/categories/:key', async (req, res) => {
  const key = String(req.params.key ?? '').slice(0, 40);
  try {
    const r = await repo.deleteCategory(key);
    if (r === 'not_empty') {
      return res.status(409).json({ success: false, message: 'Cette catégorie contient encore des articles : déplacez-les ou supprimez-les d\'abord (ou masquez la catégorie).' });
    }
    return r === 'ok' ? res.json({ success: true }) : res.status(404).json({ success: false, message: 'Catégorie introuvable' });
  } catch (err) {
    console.error('[shopping] category delete:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

admin.post('/image', handleImageUpload, optimizeUploadedImage(1600), persistUploadedFile(), (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ success: false, message: 'Aucune photo reçue' });
  const protocol = req.headers['x-forwarded-proto'] ?? req.protocol;
  const host = req.headers['x-forwarded-host'] ?? req.get('host');
  return res.status(201).json({ success: true, data: { url: `${protocol}://${host}/uploads/shopping/${file.filename}` } });
});

shoppingRoutes.use('/admin', admin);

// ── Couples (mariage uniquement) ──────────────────────────────────────────────
async function requireWeddingCouple(req: Request, res: Response, next: NextFunction) {
  const role = req.auth!.role;
  if (role === 'admin') return next();
  try {
    if (role !== 'client' || !(await repo.isWeddingAccount(req.auth!.sub))) {
      res.status(403).json({ success: false, message: 'Le Shopping mariage est réservé aux futurs mariés.' });
      return;
    }
  } catch (err) {
    console.error('[shopping] access:', err);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
    return;
  }
  next();
}

shoppingRoutes.use(requireAuth, requireWeddingCouple);

/** Catalogue + articles perso du couple, en un seul appel. */
shoppingRoutes.get('/', async (req, res) => {
  try {
    const me = req.auth!.sub;
    const [items, custom, categories] = await Promise.all([repo.listForUser(me), repo.listCustom(me), repo.listCategories()]);
    // Catégorie masquée : ses articles sortent de la sélection, mais restent
    // dans les favoris et « Ma liste » des couples qui les y avaient mis.
    const visible = new Set(categories.map((c) => c.key));
    const shown = items.filter((i) => visible.has(i.category) || i.my_status || i.my_favorite);
    res.json({ success: true, data: { items: shown, custom, categories } });
  } catch (err) {
    console.error('[shopping] list:', err);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

shoppingRoutes.put('/items/:id/status', async (req, res) => {
  const id = parseId(req.params.id);
  const raw = req.body?.status;
  const status: ItemStatus | null = raw === 'wanted' || raw === 'bought' ? raw : null;
  if (!id) return res.status(400).json({ success: false, message: 'Article invalide' });
  if (raw != null && raw !== '' && !status) return res.status(400).json({ success: false, message: 'Statut invalide' });
  try {
    if (status && !(await repo.activeItemExists(id))) {
      return res.status(404).json({ success: false, message: 'Cet article n\'est plus disponible' });
    }
    await repo.setStatus(req.auth!.sub, id, status);
    return res.json({ success: true, data: { id, status } });
  } catch (err) {
    console.error('[shopping] status:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

shoppingRoutes.put('/items/:id/favorite', async (req, res) => {
  const id = parseId(req.params.id);
  const favorite = req.body?.favorite === true;
  if (!id) return res.status(400).json({ success: false, message: 'Article invalide' });
  try {
    if (favorite && !(await repo.activeItemExists(id))) {
      return res.status(404).json({ success: false, message: 'Cet article n\'est plus disponible' });
    }
    await repo.setFavorite(req.auth!.sub, id, favorite);
    return res.json({ success: true, data: { id, favorite } });
  } catch (err) {
    console.error('[shopping] favorite:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

shoppingRoutes.post('/custom', async (req, res) => {
  const title = cleanText(req.body?.title, 160);
  const url = normalizeUrl(req.body?.url);
  if (!title) return res.status(400).json({ success: false, message: 'Donnez un nom à l\'article' });
  if (url === null) return res.status(400).json({ success: false, message: 'Lien invalide : collez une adresse web (https://…)' });
  try {
    if (!(await repo.categoryExists(req.body?.category))) return res.status(400).json({ success: false, message: 'Choisissez une catégorie' });
    if (await repo.countCustom(req.auth!.sub) >= MAX_CUSTOM) {
      return res.status(400).json({ success: false, message: `Vous avez atteint ${MAX_CUSTOM} articles perso` });
    }
    const item = await repo.createCustom(req.auth!.sub, { category: req.body.category, title, url });
    return res.status(201).json({ success: true, data: item });
  } catch (err) {
    console.error('[shopping] custom create:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

shoppingRoutes.patch('/custom/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Article invalide' });
  const body = req.body ?? {};
  const patch: { title?: string; url?: string; bought?: boolean; category?: ShoppingCategory } = {};
  if (body.title !== undefined) {
    const t = cleanText(body.title, 160);
    if (!t) return res.status(400).json({ success: false, message: 'Donnez un nom à l\'article' });
    patch.title = t;
  }
  if (body.url !== undefined) {
    const u = normalizeUrl(body.url);
    if (u === null) return res.status(400).json({ success: false, message: 'Lien invalide' });
    patch.url = u;
  }
  if (body.bought !== undefined) patch.bought = body.bought === true;
  try {
    if (body.category !== undefined) {
      if (!(await repo.categoryExists(body.category))) return res.status(400).json({ success: false, message: 'Catégorie invalide' });
      patch.category = body.category;
    }
    const item = await repo.updateCustom(req.auth!.sub, id, patch);
    return item ? res.json({ success: true, data: item }) : res.status(404).json({ success: false, message: 'Article introuvable' });
  } catch (err) {
    console.error('[shopping] custom update:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

shoppingRoutes.delete('/custom/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ success: false, message: 'Article invalide' });
  try {
    const ok = await repo.deleteCustom(req.auth!.sub, id);
    return ok ? res.json({ success: true }) : res.status(404).json({ success: false, message: 'Article introuvable' });
  } catch (err) {
    console.error('[shopping] custom delete:', err);
    return res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});
