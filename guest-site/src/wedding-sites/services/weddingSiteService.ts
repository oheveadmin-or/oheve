/**
 * Couche persistance — hybride : API backend si VITE_API_BASE_URL est défini, localStorage sinon.
 *
 * En production (Railway + Cloudflare Pages) : toutes les opérations vont au backend.
 * En dev local sans backend : fallback localStorage pour ne pas bloquer le dev.
 */

import type { WeddingSite } from '../types';
import { generateSlugFromDisplayName, ensureUniqueSlug } from '../utils/slug';

// ─── Auth token (optionnel — injecté via ?token= depuis l'app mobile) ─────────

const TOKEN_STORAGE_KEY = 'oheve_builder_token';

/** Le token d'auth arrive via `?token=` depuis l'app mobile. On le persiste en
 *  sessionStorage pour qu'il survive aux rechargements / navigations internes du
 *  builder (sinon un reload de la WebView perdait la session → upload en 401). */
let _authToken: string | null = (() => {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
})();

export function setAuthToken(token: string | null) {
  _authToken = token;
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (token) sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* sessionStorage indisponible (navigation privée) — token gardé en mémoire */
  }
}

function authHeaders(): Record<string, string> {
  return _authToken ? { Authorization: `Bearer ${_authToken}` } : {};
}

export function hasAuthToken(): boolean {
  return !!_authToken;
}

/** Abonnés prévenus quand la session est perdue (absente, expirée, révoquée) :
 *  le builder réaffiche alors son bandeau de connexion. */
const authLostListeners = new Set<() => void>();
export function onAuthLost(cb: () => void): () => void {
  authLostListeners.add(cb);
  return () => { authLostListeners.delete(cb); };
}
/** Session refusée par le serveur (401/403) : on oublie le jeton et on prévient le builder. */
function authLost() {
  setAuthToken(null);
  authLostListeners.forEach((cb) => cb());
}

export type BuilderLoginResult = { ok: true } | { ok: false; message: string };

/**
 * Connexion directe dans le builder web (ouvert sur ordinateur, hors de l'app).
 * Même parcours que l'app : /api/auth/connexion, puis échange de l'access
 * token (1 h) contre le jeton builder 30 j, gardé en sessionStorage comme le
 * ?token= de l'app. Le mot de passe n'est ni stocké ni journalisé ; le refresh
 * token renvoyé par le serveur n'est pas conservé.
 * Message identique pour e-mail inconnu / mauvais mot de passe (pas
 * d'énumération des comptes).
 */
export async function loginForBuilder(login: string, password: string): Promise<BuilderLoginResult> {
  const loginUrl = apiUrl('/api/auth/connexion');
  const tokenUrl = apiUrl('/api/wedding-sites/builder-token');
  if (loginUrl === null || tokenUrl === null) return { ok: false, message: 'Connexion indisponible dans cet environnement.' };
  const generic = 'E-mail (ou identifiant) ou mot de passe incorrect. Si vous vous êtes inscrit avec Google ou Apple, ouvrez le créateur depuis l\'application Oheve.';
  let res: Response;
  try {
    res = await fetch(loginUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: login.trim(), mot_de_passe: password }),
    });
  } catch {
    return { ok: false, message: 'Connexion au serveur impossible — vérifiez votre réseau et réessayez.' };
  }
  if (res.status === 429) return { ok: false, message: 'Trop de tentatives — patientez quelques minutes puis réessayez.' };
  if (res.status === 400 || res.status === 401) return { ok: false, message: generic };
  if (!res.ok) return { ok: false, message: `Erreur serveur (${res.status}) — réessayez dans un instant.` };
  const json = (await res.json().catch(() => null)) as { data?: { accessToken?: string } } | null;
  const access = json?.data?.accessToken;
  if (!access) return { ok: false, message: 'Réponse du serveur inattendue — réessayez.' };
  // Jeton longue durée pour la session du builder ; repli sur l'access token
  let token = access;
  try {
    const t = await fetch(tokenUrl, { headers: { Authorization: `Bearer ${access}` } });
    if (t.ok) {
      const tj = (await t.json()) as { token?: string };
      if (tj.token) token = tj.token;
    }
  } catch { /* garde l'access token */ }
  setAuthToken(token);
  return { ok: true };
}

// ─── Clé d'accès du site (?k= dans le lien partagé aux invités) ───────────────
// Les pages publiques sont privées : le backend exige la clé du site (ou un
// token d'invitation) pour renvoyer les données. On la capte depuis l'URL et on
// la garde en sessionStorage pour survivre aux navigations internes (ex: → /rsvp).

const SITE_KEY_STORAGE = 'oheve_site_access_key';

let _siteAccessKey: string | null = (() => {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SITE_KEY_STORAGE) : null;
  } catch {
    return null;
  }
})();

export function setSiteAccessKey(key: string | null) {
  if (!key) return; // on ne remplace jamais une clé valide par du vide
  _siteAccessKey = key;
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SITE_KEY_STORAGE, key);
  } catch {
    /* navigation privée — clé gardée en mémoire */
  }
}

export function getSiteAccessKey(): string | null {
  return _siteAccessKey;
}

/** Message d'auth clair : 401/403 signifient toujours « reconnecte-toi », quelle
 *  que soit la lisibilité du corps de la réponse (le body peut être masqué par
 *  CORS → readApiError retombe alors sur un « Erreur serveur (401) » cryptique). */
const AUTH_REQUIRED_MSG =
  'Vous n\'êtes pas connecté — connectez-vous avec le bandeau « Se connecter » en haut du créateur, puis réessayez.';

/** Même cause pour tout enregistrement (couleurs, textes, réglages…) : un 401/403
 *  signifie que la session a expiré. Rouvrir le site depuis l'app régénère un
 *  jeton frais (longue durée). Message actionnable plutôt que le « reconnecte-toi »
 *  brut du serveur, inutilisable dans la WebView. */
const SESSION_EXPIRED_SAVE_MSG =
  'Session expirée — reconnectez-vous avec le bandeau « Se connecter » en haut du créateur : vos modifications sont conservées, il suffira de réenregistrer.';

// ─── Helpers API ─────────────────────────────────────────────────────────────

function apiBase(): string | null {
  if (import.meta.env.DEV) return ''; // proxy Vite → /api
  const base = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') ?? '';
  return base || null;
}

function apiUrl(path: string): string | null {
  const base = apiBase();
  if (base === null) return null;
  return `${base}${path}`;
}

async function readApiError(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as { message?: string };
    return json.message?.trim() || `Erreur serveur (${res.status})`;
  } catch {
    return `Erreur serveur (${res.status})`;
  }
}

// ─── localStorage fallback (dev sans backend uniquement) ─────────────────────

const LS_KEY = 'guestsite_wedding_sites_v2';

function readAll(): WeddingSite[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(sites: WeddingSite[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(sites));
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function getWeddingSiteBySlug(slug: string): Promise<WeddingSite | null> {
  const s = slug.trim().toLowerCase();

  const key = _siteAccessKey ? `?k=${encodeURIComponent(_siteAccessKey)}` : '';
  const url = apiUrl(`/api/wedding-sites/${encodeURIComponent(s)}${key}`);
  if (url !== null) {
    // Le token (builder ouvert depuis l'app) permet au propriétaire de charger
    // son site même si l'accès public est bloqué (premium impayé).
    const res = await fetch(url, { headers: authHeaders() });
    if (res.ok) {
      const json = (await res.json()) as { success: boolean; data?: WeddingSite };
      if (json.success && json.data) return json.data;
    }
    if (res.status === 404) return null;
    throw new Error(await readApiError(res));
  }

  return readAll().find((w) => w.slug.toLowerCase() === s) ?? null;
}

/**
 * Site tel que le voit un invité : SANS le jeton du propriétaire, pour que le
 * serveur applique ses règles (Premium payé, clé ?k=). Sert aux exports réservés
 * aux comptes Premium (Save the Date) : le propriétaire non Premium est refusé
 * par le serveur (403 PREMIUM_REQUIRED), pas par un bouton caché.
 */
export async function getGuestViewOfSite(slug: string): Promise<
  { ok: true; site: WeddingSite } | { ok: false; premiumRequired: boolean; message: string }
> {
  const s = slug.trim().toLowerCase();
  const key = _siteAccessKey ? `?k=${encodeURIComponent(_siteAccessKey)}` : '';
  const url = apiUrl(`/api/wedding-sites/${encodeURIComponent(s)}${key}`);
  if (url === null) {
    const local = readAll().find((w) => w.slug.toLowerCase() === s);
    return local ? { ok: true, site: local } : { ok: false, premiumRequired: false, message: 'Site introuvable.' };
  }
  const res = await fetch(url);
  const json = (await res.json().catch(() => ({}))) as { success?: boolean; data?: WeddingSite; code?: string; message?: string };
  if (res.ok && json.success && json.data) return { ok: true, site: json.data };
  return {
    ok: false,
    premiumRequired: json.code === 'PREMIUM_REQUIRED',
    message: json.message?.trim() || (res.status === 404 ? 'Site introuvable.' : `Erreur serveur (${res.status})`),
  };
}

/** Compte connecté (builder ouvert depuis l'app) : type d'événement et noms
 *  saisis à l'inscription. null sans jeton, sans backend ou en cas d'erreur. */
export async function getMyAccount(): Promise<{ eventType: string | null; brideName: string; groomName: string } | null> {
  const url = apiUrl('/api/wedding-sites/me');
  if (url === null || !_authToken) return null;
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json', ...authHeaders() } });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    success?: boolean;
    account?: { eventType?: string | null; brideName?: string | null; groomName?: string | null };
  };
  if (!json.success || !json.account) return null;
  return {
    eventType: json.account.eventType ?? null,
    brideName: json.account.brideName ?? '',
    groomName: json.account.groomName ?? '',
  };
}

export async function checkSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
  const s = slug.trim().toLowerCase();

  const url = apiUrl(`/api/wedding-sites/check-slug?slug=${encodeURIComponent(s)}${excludeId ? `&excludeId=${excludeId}` : ''}`);
  if (url !== null) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json() as { available: boolean };
        return json.available;
      }
    } catch {
      // fallback
    }
  }

  return !readAll().some((w) => w.slug.toLowerCase() === s && w.id !== excludeId);
}

export type CreateWeddingSiteInput = Omit<WeddingSite, 'id' | 'slug' | 'createdAt' | 'updatedAt'> & {
  slug?: string;
};

export async function createWeddingSite(data: CreateWeddingSiteInput): Promise<WeddingSite> {
  const url = apiUrl('/api/wedding-sites');
  if (url !== null) {
    // Si l'utilisateur a déjà un site (token valide), mettre à jour ce site plutôt que d'en créer un nouveau
    if (_authToken) {
      try {
        const meRes = await fetch(apiUrl('/api/wedding-sites/me')!, {
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
        });
        if (meRes.ok) {
          const meJson = (await meRes.json()) as { success: boolean; data?: WeddingSite[] };
          if (meJson.success && meJson.data && meJson.data.length > 0) {
            const existing = meJson.data[0];
            const updated = await updateWeddingSite(existing.id, data);
            if (updated) return updated;
          }
        }
      } catch {
        // Silently fall through to create
      }
    }

    const baseSlug =
      data.slug?.trim() ||
      generateSlugFromDisplayName(data.coupleName || `${data.brideName}-${data.groomName}`) ||
      'mariage';

    const slug = slugifySafe(baseSlug);
    let lastError = 'Impossible de publier le site sur le serveur.';

    for (let attempt = 0; attempt < 5; attempt++) {
      const candidateSlug = attempt === 0 ? slug : `${slug}-${attempt}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ ...data, slug: candidateSlug }),
      });
      if (res.ok) {
        const json = (await res.json()) as { success: boolean; data?: WeddingSite };
        if (json.success && json.data) return json.data;
      }
      if (res.status === 401) { authLost(); throw new Error(SESSION_EXPIRED_SAVE_MSG); }
      if (res.status === 403) throw new Error(await readApiError(res));
      lastError = await readApiError(res);
      if (res.status !== 409) break;
    }

    throw new Error(lastError);
  }

  // localStorage fallback (dev sans backend)
  const now = new Date().toISOString();
  const sites = readAll();

  const baseSlug =
    data.slug?.trim() ||
    generateSlugFromDisplayName(data.coupleName || `${data.brideName}-${data.groomName}`);

  const unique = ensureUniqueSlug(slugifySafe(baseSlug), (sl) => sites.some((w) => w.slug.toLowerCase() === sl));

  const { rsvpForm: rsvpIncoming, ...rest } = data;

  const row: WeddingSite = {
    ...rest,
    id: crypto.randomUUID(),
    slug: unique,
    createdAt: now,
    updatedAt: now,
  };

  if (rsvpIncoming) {
    row.rsvpForm = {
      ...rsvpIncoming,
      weddingId: row.id,
      id: rsvpIncoming.id || crypto.randomUUID(),
      updatedAt: now,
    };
  }

  sites.push(row);
  writeAll(sites);
  return row;
}

export async function updateWeddingSite(id: string, data: Partial<WeddingSite>): Promise<WeddingSite | null> {
  const url = apiUrl(`/api/wedding-sites/${encodeURIComponent(id)}`);
  if (url !== null) {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const json = (await res.json()) as { success: boolean; data?: WeddingSite };
      if (json.success && json.data) return json.data;
    }
    if (res.status === 404) return null;
    if (res.status === 401) { authLost(); throw new Error(SESSION_EXPIRED_SAVE_MSG); }
    if (res.status === 403) throw new Error(await readApiError(res));
    throw new Error(await readApiError(res));
  }

  // localStorage fallback (dev sans backend)
  const sites = readAll();
  const i = sites.findIndex((w) => w.id === id);
  if (i < 0) return null;

  const next = {
    ...sites[i],
    ...data,
    id: sites[i].id,
    updatedAt: new Date().toISOString(),
  };

  if (data.slug && data.slug !== sites[i].slug) {
    const available = await checkSlugAvailable(data.slug, id);
    if (!available) throw new Error('Slug déjà utilisé');
    next.slug = data.slug.trim().toLowerCase();
  }

  sites[i] = next;
  writeAll(sites);
  return next;
}

function slugifySafe(s: string) {
  const t = generateSlugFromDisplayName(s.replace(/\s+/g, ' '));
  return t || 'mariage';
}

// ─── Upload de photos (galerie) ───────────────────────────────────────────────

/**
 * Redimensionne une image côté client (max 1600px, JPEG qualité 0.85)
 * pour éviter d'envoyer des photos de 10 Mo depuis un téléphone.
 */
async function compressImage(file: File, maxDim = 1600, quality = 0.85): Promise<Blob> {
  // Les SVG/GIF ne passent pas par canvas
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    if (scale >= 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return blob ?? file;
  } catch {
    return file;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Upload une photo de galerie et retourne son URL publique.
 * Backend indisponible (dev localStorage) → data URL compressée en fallback.
 */
export async function uploadGalleryPhoto(file: File): Promise<string> {
  const compressed = await compressImage(file);

  const url = apiUrl('/api/wedding-sites/upload-photo');
  if (url !== null) {
    // Sans jeton d'auth, l'upload renverra un 401 → autant prévenir clairement
    // et tout de suite (sauf en dev où le fallback data-URL prend le relais).
    if (!import.meta.env.DEV && !_authToken) {
      throw new Error(AUTH_REQUIRED_MSG);
    }
    const form = new FormData();
    const name = file.name.replace(/\.[^.]*$/, '') || 'photo';
    form.append('photo', compressed, compressed.type === 'image/jpeg' ? `${name}.jpg` : file.name);
    const res = await fetch(url, { method: 'POST', headers: authHeaders(), body: form }).catch(() => null);
    if (res?.ok) {
      const json = (await res.json()) as { success: boolean; data?: { url: string } };
      if (json.success && json.data?.url) return json.data.url;
    }
    // En dev le proxy peut être présent sans backend → on tente le fallback local
    if (!import.meta.env.DEV) {
      if (res && res.status === 401) { authLost(); throw new Error(AUTH_REQUIRED_MSG); }
      if (res && res.status === 403) throw new Error(await readApiError(res));
      throw new Error(res ? await readApiError(res) : 'Connexion au serveur impossible');
    }
  }

  // Fallback dev : data URL compressée (aperçu local uniquement)
  return blobToDataUrl(await compressImage(file, 1280, 0.8));
}

/**
 * Upload la musique de fond (morceau complet MP3/M4A) et retourne son URL
 * publique — les extraits Deezer, eux, sont limités à 30 s.
 */
export async function uploadWeddingMusic(file: File): Promise<string> {
  const url = apiUrl('/api/wedding-sites/upload-music');
  if (url === null) throw new Error('Connexion au serveur impossible');
  if (!import.meta.env.DEV && !_authToken) throw new Error(AUTH_REQUIRED_MSG);
  const form = new FormData();
  form.append('music', file, file.name);
  const res = await fetch(url, { method: 'POST', headers: authHeaders(), body: form }).catch(() => null);
  if (res?.ok) {
    const json = (await res.json()) as { success: boolean; data?: { url: string } };
    if (json.success && json.data?.url) return json.data.url;
  }
  if (res && res.status === 401) { authLost(); throw new Error(AUTH_REQUIRED_MSG); }
  if (res && res.status === 403) throw new Error(await readApiError(res));
  throw new Error(res ? await readApiError(res) : 'Connexion au serveur impossible');
}

export type AdaptPalette = { background?: string; text?: string; accent?: string };

/**
 * Ré-adapte une photo existante à l'ambiance d'un thème via l'IA (Gemini côté
 * serveur). On récupère le blob de la photo (URL /uploads ou data-URL), on
 * l'envoie au backend avec le style + la palette du thème, et on retourne l'URL
 * de la nouvelle photo adaptée. Nécessite une session authentifiée.
 */
export async function adaptPhotoToTheme(
  imageUrl: string,
  style: string,
  palette?: AdaptPalette,
): Promise<string> {
  const url = apiUrl('/api/wedding-sites/adapt-photo');
  if (url === null) {
    throw new Error("Adaptation IA disponible uniquement sur le site publié (pas en dev local).");
  }
  if (!_authToken) throw new Error(AUTH_REQUIRED_MSG);

  // Récupère les octets de la photo (URL hébergée ou data-URL de secours).
  const blob = await fetch(imageUrl).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  if (!blob) throw new Error("Impossible de charger la photo à adapter.");

  const form = new FormData();
  form.append('photo', blob, 'source.jpg');
  form.append('style', style);
  if (palette) form.append('palette', JSON.stringify(palette));

  const res = await fetch(url, { method: 'POST', headers: authHeaders(), body: form }).catch(() => null);
  if (res?.ok) {
    const json = (await res.json()) as { success: boolean; data?: { url: string } };
    if (json.success && json.data?.url) return json.data.url;
  }
  if (res && res.status === 401) { authLost(); throw new Error(AUTH_REQUIRED_MSG); }
  if (res && res.status === 403) throw new Error(await readApiError(res));
  throw new Error(res ? await readApiError(res) : 'Connexion au serveur impossible');
}

/**
 * Invités du compte connecté (liste tenue dans l'app), pour leur créer une
 * enveloppe à leur nom. Seuls l'id, le nom et le groupe sont gardés : le reste
 * (téléphone, email, réponses) n'est pas utile ici. Liste vide sans session.
 */
export async function listOwnerGuests(): Promise<{ id: string; name: string; group: string }[]> {
  const url = apiUrl('/api/guests');
  if (url === null || !_authToken) return [];
  const res = await fetch(url, { headers: authHeaders() }).catch(() => null);
  if (!res?.ok) return [];
  try {
    const json = (await res.json()) as { success?: boolean; data?: { id?: unknown; name?: unknown; group?: unknown }[] };
    return (json.data ?? [])
      .filter((g) => typeof g.name === 'string' && g.name.trim())
      .map((g) => ({ id: String(g.id), name: String(g.name).trim(), group: typeof g.group === 'string' ? g.group : '' }));
  } catch {
    return [];
  }
}
