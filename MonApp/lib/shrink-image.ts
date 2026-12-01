/**
 * Réduit une photo AVANT l'envoi : 2560 px max (côté le plus long), JPEG 82 %.
 *
 * Pourquoi : un iPhone produit des photos de 3 à 12 Mo (12–48 Mpx). Envoyées
 * telles quelles en 4G, un lot de 30 photos = 100–200 Mo → plusieurs minutes.
 * Le serveur les ramène de toute façon à 2560 px (image-optim.ts) : réduire ici
 * ne perd rien en qualité et divise le poids envoyé par ~5.
 *
 * Tolérant : si le module natif est absent (binaire installé avant son ajout,
 * mise à jour OTA) ou si la lecture échoue, on renvoie l'image d'origine —
 * l'envoi marche comme avant, juste plus lentement.
 */
import { Platform } from 'react-native';

export const UPLOAD_MAX_DIM = 2560;
const JPEG_QUALITY = 0.82;
const IMAGE_EXT = /\.(jpe?g|png|heic|heif|webp)(\?.*)?$/i;

type ManipulatorModule = typeof import('expo-image-manipulator');
let manipulator: ManipulatorModule | null | undefined;
function getManipulator(): ManipulatorModule | null {
  if (manipulator === undefined) {
    try {
      // require paresseux : l'import classique planterait au chargement sur un
      // binaire qui n'embarque pas encore le module natif.
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      manipulator = require('expo-image-manipulator') as ManipulatorModule;
    } catch {
      manipulator = null;
    }
  }
  return manipulator;
}

/** Vrai si l'URI désigne une image (pas une vidéo ni un PDF). */
export function isImageUri(uri: string): boolean {
  return IMAGE_EXT.test(uri);
}

/** iOS / Android : renvoie l'URI d'une copie réduite, ou l'URI d'origine. */
export async function shrinkImageForUpload(uri: string): Promise<string> {
  if (Platform.OS === 'web' || !isImageUri(uri)) return uri;
  const mod = getManipulator();
  if (!mod?.ImageManipulator) return uri;
  try {
    const ctx = mod.ImageManipulator.manipulate(uri);
    const probe = await ctx.renderAsync();
    const { width, height } = probe;
    const longest = Math.max(width, height);
    if (longest > UPLOAD_MAX_DIM) {
      ctx.resize(width >= height ? { width: UPLOAD_MAX_DIM } : { height: UPLOAD_MAX_DIM });
    }
    // Ré-encodage JPEG même sans redimensionnement : convertit les HEIC/PNG
    // lourds et applique l'orientation EXIF une fois pour toutes.
    const ref = longest > UPLOAD_MAX_DIM ? await ctx.renderAsync() : probe;
    const out = await ref.saveAsync({ compress: JPEG_QUALITY, format: mod.SaveFormat.JPEG });
    try { probe.release(); if (ref !== probe) ref.release(); ctx.release(); } catch { /* ignoré */ }
    return out.uri || uri;
  } catch {
    return uri;
  }
}

/** Navigateur : réduit un Blob image via un canvas (même règle 2560 px / 82 %). */
export async function shrinkImageBlob(blob: Blob): Promise<Blob> {
  if (!blob.type.startsWith('image/') || blob.type === 'image/gif') return blob;
  try {
    const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    const scale = Math.min(1, UPLOAD_MAX_DIM / Math.max(bmp.width, bmp.height));
    if (scale === 1 && blob.size < 1.5 * 1024 * 1024) { bmp.close(); return blob; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', JPEG_QUALITY));
    return out && out.size < blob.size ? out : blob;
  } catch {
    return blob;
  }
}
