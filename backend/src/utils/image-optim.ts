import fs from 'fs';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import type SharpType from 'sharp';
import { logger } from './logger';
import { ensureLocalFile } from './persistent-uploads';

// sharp est un module natif : si son binaire ne se charge pas sur la plateforme
// (ex. binaire Linux absent du déploiement), un import classique ferait crasher
// TOUT le serveur au démarrage. Chargement paresseux : en cas d'échec on log
// l'erreur et l'app tourne sans optimisation d'images plutôt que pas du tout.
let sharpModule: typeof SharpType | null | undefined;
function getSharp(): typeof SharpType | null {
  if (sharpModule === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      sharpModule = require('sharp') as typeof SharpType;
    } catch (err) {
      sharpModule = null;
      logger.error({ err }, "sharp indisponible — les images ne seront pas compressées");
    }
  }
  return sharpModule;
}

// Les photos iPhone font 3–8 Mo : servies telles quelles, le feed et les
// portfolios téléchargent des dizaines de Mo → app très lente. On les
// redimensionne à l'upload (aucun écran n'affiche plus grand que ~1600px).
const MAX_DIM = 1600;
const AVATAR_MAX_DIM = 800;
const JPEG_QUALITY = 80;
// Photos des prestataires et du site de mariage : gardées en HD (affichées en
// plein écran). Les grilles utilisent la miniature « _thumb.jpg » (voir
// serveThumbnails) : la HD ne ralentit donc pas les listes.
const PHOTO_HD_DIM = 2560;
const PHOTO_HD_QUALITY = 86;
const THUMB_DIM = 720;
const THUMB_QUALITY = 78;

// En dessous de ce poids, une image est considérée déjà optimisée (utile pour
// le passage sur les fichiers existants au démarrage).
const ALREADY_SMALL_BYTES = 400 * 1024;
// Une photo dans les dimensions et sous ce poids est gardée telle quelle à l'upload.
const ALREADY_OPTIMIZED_BYTES = 1.5 * 1024 * 1024;

const OPTIMIZABLE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);

function isOptimizableImage(filePath: string, mimetype?: string): boolean {
  if (mimetype && !mimetype.startsWith('image/')) return false;
  if (mimetype === 'image/gif') return false; // ne pas casser les GIF animés
  const ext = path.extname(filePath).toLowerCase();
  return OPTIMIZABLE_EXT.has(ext);
}

/**
 * Recompresse une image sur place : max 1600px (côté le plus long), JPEG/PNG/WebP
 * selon le format d'origine (le nom de fichier ne change pas, donc le
 * Content-Type servi par express.static reste cohérent). L'orientation EXIF est
 * appliquée. Ne réécrit le fichier que si le résultat est plus léger.
 * Toute erreur (format exotique, fichier corrompu) laisse l'original intact.
 */
export async function optimizeImageFile(filePath: string, maxDim: number = MAX_DIM, quality: number = JPEG_QUALITY): Promise<void> {
  const sharp = getSharp();
  if (!sharp) return;
  try {
    const original = await fs.promises.stat(filePath);
    const ext0 = path.extname(filePath).toLowerCase();
    // Déjà réduite par l'app (2560 px, JPEG ~0,7 Mo) : rien à gagner à la
    // recompresser — on évite ~0,5–1 s de CPU et une 2e perte de qualité.
    if ((ext0 === '.jpg' || ext0 === '.jpeg') && original.size <= ALREADY_OPTIMIZED_BYTES) {
      const meta = await sharp(filePath).metadata();
      if (
        (meta.width ?? Infinity) <= maxDim &&
        (meta.height ?? Infinity) <= maxDim &&
        (!meta.orientation || meta.orientation === 1)
      ) return;
    }
    const img = sharp(filePath).rotate().resize(maxDim, maxDim, {
      fit: 'inside',
      withoutEnlargement: true,
    });

    const ext = path.extname(filePath).toLowerCase();
    let out: Buffer;
    if (ext === '.png') {
      out = await img.png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer();
    } else if (ext === '.webp') {
      out = await img.webp({ quality }).toBuffer();
    } else {
      // .jpg/.jpeg — et .heic/.heif si le libvips embarqué sait les lire
      out = await img.jpeg({ quality, mozjpeg: true }).toBuffer();
    }

    if (out.length < original.size) {
      await fs.promises.writeFile(filePath, out);
    }
  } catch (err) {
    logger.warn({ err, filePath }, 'Optimisation image ignorée');
  }
}

/**
 * Middleware à placer juste après multer : compresse req.file s'il s'agit
 * d'une image. Les vidéos, PDF, GIF… passent tels quels.
 */
export function optimizeUploadedImage(maxDim: number = MAX_DIM, quality: number = JPEG_QUALITY) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (req.file?.path && isOptimizableImage(req.file.path, req.file.mimetype)) {
      await optimizeImageFile(req.file.path, maxDim, quality);
      try {
        req.file.size = (await fs.promises.stat(req.file.path)).size;
      } catch { /* taille d'origine conservée */ }
    }
    next();
  };
}

export const optimizeAvatarUpload = () => optimizeUploadedImage(AVATAR_MAX_DIM);
/** Photos portfolio / reels / site de mariage : version HD conservée. */
export const optimizePhotoUpload = () => optimizeUploadedImage(PHOTO_HD_DIM, PHOTO_HD_QUALITY);

// ── Miniatures à la demande ─────────────────────────────────────────────────
// « photos/abc.jpg » → « photos/abc_thumb.jpg » (720 px). Fabriquée au premier
// appel depuis l'original (anciennes photos comprises), puis servie depuis le
// disque. Non sauvegardée en base : après un redéploiement elle est simplement
// refabriquée (≈50 ms), sans alourdir la base.
const THUMB_RE = /^photos\/([^/]+)_thumb\.jpg$/;
const THUMB_SOURCE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.JPG', '.JPEG', '.PNG', '.WEBP', '.AVIF'];
const thumbJobs = new Map<string, Promise<void>>();

async function buildThumb(base: string, dest: string): Promise<void> {
  const sharp = getSharp();
  if (!sharp) return;
  for (const ext of THUMB_SOURCE_EXTS) {
    const src = await ensureLocalFile(`photos/${base}${ext}`);
    if (!src) continue;
    const out = await sharp(src).rotate()
      .resize(THUMB_DIM, THUMB_DIM, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: THUMB_QUALITY, mozjpeg: true })
      .toBuffer();
    const tmp = `${dest}.tmp_${process.pid}_${Date.now()}`;
    await fs.promises.writeFile(tmp, out);
    await fs.promises.rename(tmp, dest);
    return;
  }
}

/** Middleware monté sur /uploads AVANT restoreMissingUploads/express.static. */
export function serveThumbnails() {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    let rel: string;
    try {
      rel = decodeURIComponent(req.path).replace(/^\/+/, '');
    } catch {
      return next();
    }
    const m = THUMB_RE.exec(rel);
    if (!m || rel.includes('..')) return next();
    const dest = path.join(process.cwd(), 'uploads', rel);
    if (fs.existsSync(dest)) return next();
    let job = thumbJobs.get(rel);
    if (!job) {
      job = buildThumb(m[1], dest).finally(() => thumbJobs.delete(rel));
      thumbJobs.set(rel, job);
    }
    try {
      await job;
    } catch (err) {
      logger.warn({ err, rel }, 'Miniature impossible à fabriquer');
    }
    next(); // fichier créé → servi par express.static ; sinon 404 normal
  };
}

function isHeic(filePath: string, mimetype?: string): boolean {
  if (mimetype === 'image/heic' || mimetype === 'image/heif') return true;
  const ext = path.extname(filePath).toLowerCase();
  return ext === '.heic' || ext === '.heif';
}

/**
 * Middleware à placer juste après multer (avant optimizeUploadedImage) :
 * convertit une photo HEIC/HEIF (format iPhone/Mac) en JPEG. Chrome, Firefox et
 * Android ne savent pas afficher le HEIC → image cassée sur le site. Le sharp
 * précompilé ne décode pas le HEVC, d'où heic-convert (décodeur WASM pur JS).
 * req.file pointe ensuite vers le .jpg ; en cas d'échec l'original est gardé.
 */
export function convertHeicUpload() {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const file = req.file;
    if (!file?.path || !isHeic(file.path, file.mimetype)) return next();
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const heicConvert = require('heic-convert') as (opts: {
        buffer: Buffer;
        format: 'JPEG' | 'PNG';
        quality?: number;
      }) => Promise<ArrayBuffer>;
      const input = await fs.promises.readFile(file.path);
      const out = Buffer.from(await heicConvert({ buffer: input, format: 'JPEG', quality: 0.9 }));
      const jpgPath = file.path.replace(/\.[^./\\]*$/, '') + '.jpg';
      await fs.promises.writeFile(jpgPath, out);
      if (jpgPath !== file.path) await fs.promises.unlink(file.path).catch(() => {});
      file.path = jpgPath;
      file.filename = path.basename(jpgPath);
      file.mimetype = 'image/jpeg';
      file.size = out.length;
    } catch (err) {
      logger.warn({ err, filePath: file.path }, 'Conversion HEIC → JPEG échouée');
    }
    next();
  };
}

/**
 * Passage unique sur les images déjà uploadées (avant l'ajout de la
 * compression) : lancé en tâche de fond au démarrage. Un manifeste évite de
 * retraiter les mêmes fichiers à chaque boot ; les petits fichiers (<400 Ko)
 * sont considérés déjà bons.
 */
export async function optimizeExistingUploads(): Promise<void> {
  // Sans sharp, ne rien marquer comme traité : le passage se fera au prochain
  // démarrage où sharp sera disponible.
  if (!getSharp()) return;
  const base = path.join(process.cwd(), 'uploads');
  const manifestPath = path.join(base, '.optim-manifest.json');
  let done: Set<string>;
  try {
    done = new Set(JSON.parse(await fs.promises.readFile(manifestPath, 'utf8')) as string[]);
  } catch {
    done = new Set();
  }

  const dirs: Array<{ dir: string; maxDim: number }> = [
    { dir: path.join(base, 'photos'), maxDim: PHOTO_HD_DIM },
    { dir: path.join(base, 'avatars'), maxDim: AVATAR_MAX_DIM },
    { dir: path.join(base, 'chat'), maxDim: MAX_DIM },
  ];

  let processed = 0;
  for (const { dir, maxDim } of dirs) {
    let files: string[];
    try {
      files = await fs.promises.readdir(dir);
    } catch {
      continue; // dossier absent
    }
    for (const name of files) {
      const key = `${path.basename(dir)}/${name}`;
      if (done.has(key)) continue;
      const filePath = path.join(dir, name);
      if (!isOptimizableImage(filePath)) { done.add(key); continue; }
      try {
        const stat = await fs.promises.stat(filePath);
        if (stat.isFile() && stat.size > ALREADY_SMALL_BYTES) {
          await optimizeImageFile(filePath, maxDim, maxDim === PHOTO_HD_DIM ? PHOTO_HD_QUALITY : JPEG_QUALITY);
          processed++;
        }
        done.add(key);
      } catch { /* fichier disparu entre-temps */ }
      // Sauvegarde périodique du manifeste pour survivre à un redéploiement
      if (processed > 0 && processed % 20 === 0) {
        await fs.promises.writeFile(manifestPath, JSON.stringify([...done]));
      }
    }
  }

  try {
    await fs.promises.writeFile(manifestPath, JSON.stringify([...done]));
  } catch { /* uploads/ absent en dev sans volume */ }
  if (processed > 0) {
    logger.info(`🖼️  ${processed} images existantes recompressées`);
  }
}
