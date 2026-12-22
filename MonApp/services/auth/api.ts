import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { API_ENDPOINTS } from '@/constants/config';
import { shrinkImageBlob, shrinkImageForUpload } from '@/lib/shrink-image';

// ── Requêtes robustes ─────────────────────────────────────────────────────────
// Toutes les requêtes passent par request() : jamais de throw vers les écrans,
// toujours un objet { success, message?, data?, status?, networkError? } avec
// un message en français exploitable directement dans une Alert.

const REQUEST_TIMEOUT_MS = 20000;
// Réessais automatiques : le serveur (Railway) peut être en « cold start » et
// mettre quelques secondes à répondre à la 1re requête. Sans réessai, l'app
// affichait « erreur de connexion » alors que le réseau était bon (cause du
// rejet Apple 2.1(a) : « login flow prompted a connection error »).
const MAX_ATTEMPTS = 3; // 1 tentative + 2 réessais
const RETRY_BASE_DELAY_MS = 800;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Codes « passerelle indisponible / temporisation » = serveur qui se réveille.
function isTransientStatus(status: number): boolean {
  return status === 408 || status === 502 || status === 503 || status === 504;
}

function httpMessage(status: number): string {
  if (status === 401) return 'Votre session a expiré. Reconnectez-vous.';
  if (status === 403) return 'Accès refusé. Vérifiez votre compte.';
  if (status === 404) return 'Introuvable sur le serveur.';
  if (status === 413) return 'Fichier trop volumineux pour être envoyé.';
  if (status === 429) return 'Trop de tentatives. Patientez un instant.';
  if (status >= 500) return `Le serveur rencontre un problème (erreur ${status}). Réessayez dans un instant.`;
  return `Une erreur est survenue (code ${status}).`;
}

/**
 * Requête robuste : timeout + réessais automatiques sur erreur réseau,
 * temporisation, et passerelle indisponible (cold start). Ne throw jamais :
 * renvoie toujours { success, message?, data?, status?, networkError? }.
 */
export async function request(url: string, options: RequestInit = {}): Promise<any> {
  let aborted = false;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(url, { ...options, signal: controller.signal });
    } catch (e) {
      aborted = e instanceof Error && e.name === 'AbortError';
      // Erreur réseau / temporisation : on réessaie tant qu'il reste des essais.
      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_BASE_DELAY_MS * attempt);
        continue;
      }
      return {
        success: false,
        networkError: true,
        message: aborted
          ? 'Le serveur met trop de temps à répondre. Vérifiez votre connexion et réessayez.'
          : 'Pas de connexion internet. Vérifiez votre réseau et réessayez.',
      };
    } finally {
      clearTimeout(timer);
    }

    // Passerelle momentanément indisponible (Railway en train de démarrer) : réessai.
    if (isTransientStatus(res.status) && attempt < MAX_ATTEMPTS) {
      await sleep(RETRY_BASE_DELAY_MS * attempt);
      continue;
    }

    let json: any = null;
    try {
      json = await res.json();
    } catch {
      // Réponse non-JSON (page d'erreur Railway, proxy…)
    }
    if (json && typeof json === 'object' && !Array.isArray(json)) {
      if (json.success === undefined) json.success = res.ok;
      if (!res.ok && !json.message) json.message = httpMessage(res.status);
      json.status = res.status;
      return json;
    }
    return {
      success: res.ok,
      status: res.status,
      data: json ?? undefined,
      message: res.ok ? undefined : httpMessage(res.status),
    };
  }

  // Inatteignable en pratique (les branches ci-dessus renvoient au dernier essai).
  return {
    success: false,
    networkError: true,
    message: aborted
      ? 'Le serveur met trop de temps à répondre. Vérifiez votre connexion et réessayez.'
      : 'Pas de connexion internet. Vérifiez votre réseau et réessayez.',
  };
}

/**
 * « Réveille » le serveur en tâche de fond (health check) sans bloquer l'UI.
 * Appelé à l'ouverture de l'écran d'accueil pour que la 1re connexion soit
 * rapide même après une longue inactivité (cold start Railway).
 */
export function warmupServer(): void {
  fetch(API_ENDPOINTS.health).catch(() => {});
}

/**
 * Upload multipart via FileSystem.uploadAsync — seule méthode fiable sur Expo
 * pour envoyer un fichier (contourne l'erreur "Unsupported FormDataPart").
 */
export async function uploadFile(
  url: string,
  accessToken: string,
  fileUri: string,
  fieldName = 'photo',
  extraFields?: Record<string, string>,
): Promise<{ success: boolean; data?: Record<string, unknown>; message?: string }> {
  // Navigateur : FileSystem.uploadAsync n'existe pas, on envoie le blob via fetch.
  if (Platform.OS === 'web') {
    try {
      const blob = await shrinkImageBlob(await (await fetch(fileUri)).blob());
      const ext = (blob.type.split('/')[1] || 'bin').replace('quicktime', 'mov').replace('jpeg', 'jpg');
      const fd = new FormData();
      fd.append(fieldName, blob, `upload.${ext}`);
      for (const [k, v] of Object.entries(extraFields ?? {})) fd.append(k, v);
      const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: fd });
      const json = await r.json().catch(() => ({}));
      return { ...json, success: json.success ?? r.ok, message: json.message ?? (r.ok ? undefined : httpMessage(r.status)) };
    } catch {
      return { success: false, message: 'Envoi impossible : vérifiez votre connexion internet, puis réessayez.' };
    }
  }
  // Photo réduite à 2560 px sur le téléphone : ~5× moins de données à envoyer.
  fileUri = await shrinkImageForUpload(fileUri);
  let result: FileSystem.FileSystemUploadResult;
  // Serveur momentanément indisponible (Railway redémarre pendant un
  // déploiement → 502 « Application failed to respond ») : on renvoie le
  // fichier jusqu'à 2 fois après une courte pause au lieu d'échouer.
  for (let attempt = 1; ; attempt++) {
    try {
      result = await FileSystem.uploadAsync(url, fileUri, {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName,
        headers: { Authorization: `Bearer ${accessToken}` },
        parameters: extraFields,
      });
    } catch {
      return {
        success: false,
        message: 'Envoi impossible : vérifiez votre connexion internet, puis réessayez.',
      };
    }
    if (!isTransientStatus(result.status) || attempt >= 3) break;
    await sleep(8000 * attempt);
  }
  if (isTransientStatus(result.status)) {
    return { success: false, message: 'Le serveur redémarre (mise à jour en cours). Réessayez dans une minute.' };
  }
  try {
    const json = JSON.parse(result.body);
    if (json && typeof json === 'object') {
      if (json.success === undefined) json.success = result.status < 400;
      if (result.status >= 400 && !json.message) json.message = httpMessage(result.status);
      return json;
    }
  } catch {
    // corps non-JSON
  }
  return {
    success: result.status < 400,
    message: result.status >= 400 ? httpMessage(result.status) : undefined,
  };
}

export type UserRole = 'client' | 'prestataire' | 'boutique' | 'admin';
export type SubscriptionPlan = 'basic' | 'plus';

export interface AuthUser {
  id: number;
  email: string;
  nom: string;
  prenom: string;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string;
  phone?: string;
  accessToken: string;
  refreshToken: string;
  date_mariage?: string;
  budget_total?: number;
  budget_mode?: string;
  budget_global?: number;
  budget_categories?: object;
  wedding_location_type?: 'city' | 'address' | 'unknown';
  wedding_city?: string;
  wedding_country?: string;
  wedding_address?: string;
  subscription_plan?: SubscriptionPlan;
  subscription_status?: string;
  subscription_expires_at?: string;
}

async function post(url: string, body: object, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return request(url, { method: 'POST', headers, body: JSON.stringify(body) });
}

async function get(url: string, token: string) {
  return request(url, { headers: { Authorization: `Bearer ${token}` } });
}

async function patch(url: string, body: object, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return request(url, { method: 'PATCH', headers, body: JSON.stringify(body) });
}

async function del(url: string, token: string, body?: object) {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers['Content-Type'] = 'application/json';
  return request(url, { method: 'DELETE', headers, body: body ? JSON.stringify(body) : undefined });
}

export const authApi = {
  inscription: (data: { email: string; nom: string; prenom: string; mot_de_passe: string; role?: UserRole }) =>
    post(API_ENDPOINTS.inscription, data),

  connexion: (data: { email: string; mot_de_passe: string }) =>
    post(API_ENDPOINTS.connexion, data),

  refresh: (refreshToken: string) =>
    post(API_ENDPOINTS.refresh, { refreshToken }),

  logout: (accessToken: string, refreshToken: string, allDevices = false) =>
    post(API_ENDPOINTS.logout, { refreshToken, allDevices }, accessToken),

  me: (accessToken: string) =>
    get(API_ENDPOINTS.me, accessToken),

  updateProfile: (accessToken: string, data: {
    nom?: string; prenom?: string; phone?: string; avatar_url?: string;
    bride_name?: string; groom_name?: string; event_type?: string; needed_providers?: string[];
  }) =>
    patch(API_ENDPOINTS.profile, data, accessToken),

  uploadAvatar: (accessToken: string, formData: FormData) =>
    request(API_ENDPOINTS.avatar, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    }),

  updateRole: (accessToken: string, role: string) =>
    patch(API_ENDPOINTS.profile, { role }, accessToken),

  // ── Méthodes de connexion (email / Google / Apple) ──────────────────────────
  getAuthMethods: (accessToken: string) =>
    get(API_ENDPOINTS.authMethods, accessToken),

  unlinkProvider: (accessToken: string, provider: 'google' | 'apple') =>
    del(API_ENDPOINTS.unlinkProvider(provider), accessToken),

  setPassword: (accessToken: string, new_password: string) =>
    post(API_ENDPOINTS.setPassword, { new_password }, accessToken),

  /** Première connexion d'un compte créé par l'admin : son mot de passe + son email. */
  firstLogin: (accessToken: string, data: { new_password: string; email?: string }) =>
    post(API_ENDPOINTS.firstLogin, data, accessToken),

  // Suppression définitive du compte + toutes les données (Guideline 5.1.1).
  deleteAccount: (accessToken: string) =>
    del(API_ENDPOINTS.deleteAccount, accessToken),
};

// ── Prestataires ──────────────────────────────────────────────────────────────
async function getPublic(url: string, token?: string) {
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return request(url, { headers });
}

export const prestatairesApi = {
  /** PDF publics d'un prestataire (fiche annuaire). */
  listDocuments: (userId: number, accessToken?: string) =>
    getPublic(`${API_ENDPOINTS.prestataires}/${userId}/documents`, accessToken),
  /** Mes PDF (compte prestataire). */
  myDocuments: (accessToken: string) =>
    get(`${API_ENDPOINTS.prestataires}/me/documents`, accessToken),
  uploadMyDocument: (accessToken: string, fileUri: string, title?: string) =>
    uploadFile(`${API_ENDPOINTS.prestataires}/me/documents`, accessToken, fileUri, 'document', title ? { title } : undefined),
  deleteMyDocument: (accessToken: string, docId: number) =>
    request(`${API_ENDPOINTS.prestataires}/me/documents/${docId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }),

  list: (accessToken?: string, params?: { category?: string; city?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.city) q.set('city', params.city);
    // Le serveur renvoie 50 fiches par défaut : l'annuaire en compte bien plus
    // (726 en 2026-11), d'où une liste quasi « que Paris » sans limite explicite.
    if (params?.limit) q.set('limit', String(params.limit));
    const url = `${API_ENDPOINTS.prestataires}?${q.toString()}`;
    return getPublic(url, accessToken);
  },

  getById: (accessToken?: string, userId?: number) =>
    getPublic(`${API_ENDPOINTS.prestataires}/${userId}`, accessToken),

  upsertProfile: (accessToken: string, data: object) => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };
    return request(API_ENDPOINTS.prestataires + '/me', {
      method: 'PUT', headers, body: JSON.stringify(data),
    });
  },

  /** Plusieurs établissements sous un même compte : liste du groupe. */
  listEstablishments: (accessToken: string) =>
    get(`${API_ENDPOINTS.prestataires}/establishments`, accessToken),
  /** Ajoute un établissement (nouvelle fiche rattachée au compte principal). */
  createEstablishment: (accessToken: string, data: { business_name: string; category: string; location_city: string }) =>
    request(`${API_ENDPOINTS.prestataires}/establishments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(data),
    }),
  /** Session sur un autre établissement du groupe (bascule). */
  establishmentSession: (accessToken: string, id: number) =>
    request(`${API_ENDPOINTS.prestataires}/establishments/${id}/session`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  /** Fiche déjà créée par l'équipe qui ressemble à ce que le prestataire saisit ? */
  claimCheck: (accessToken: string, data: { business_name: string; city: string; phone?: string }) =>
    request(`${API_ENDPOINTS.prestataires}/claim/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(data),
    }),

  /** « C'est ma fiche » : identifiants renvoyés à l'email connu (ou demande à l'équipe). */
  claimSend: (accessToken: string, data: {
    target_id: number; email_confirmed: boolean; business_name: string; city: string; phone?: string;
  }) =>
    request(`${API_ENDPOINTS.prestataires}/claim/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(data),
    }),

  getPhotos: (accessToken: string | undefined, userId?: number) => {
    // Portfolio d'un prestataire = public (jeton facultatif) ; /me = privé.
    if (userId) return getPublic(`${API_ENDPOINTS.prestataires}/${userId}/photos`, accessToken);
    return get(`${API_ENDPOINTS.prestataires}/me/photos`, accessToken ?? '');
  },

  uploadPhoto: (accessToken: string, formData: FormData) =>
    request(`${API_ENDPOINTS.prestataires}/me/photos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    }),

  /** `inFeed` : publier aussi la couverture dans les reels (omis = inchangé). */
  setCoverPhoto: (accessToken: string, photoId: number, inFeed?: boolean) => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };
    return request(`${API_ENDPOINTS.prestataires}/me/photos/${photoId}/cover`, {
      method: 'PUT', headers, body: JSON.stringify(inFeed === undefined ? {} : { inFeed }),
    });
  },

  /** Publie (true) ou retire (false) une photo des reels — elle reste sur la fiche. */
  setPhotoInFeed: (accessToken: string, photoId: number, inFeed: boolean) => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };
    return request(`${API_ENDPOINTS.prestataires}/me/photos/${photoId}/feed`, {
      method: 'PUT', headers, body: JSON.stringify({ inFeed }),
    });
  },

  deletePhoto: (accessToken: string, photoId: number) =>
    del(`${API_ENDPOINTS.prestataires}/me/photos/${photoId}`, accessToken),

  updatePhotoCaption: (accessToken: string, photoId: number, caption: string) => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };
    return request(`${API_ENDPOINTS.prestataires}/me/photos/${photoId}/caption`, {
      method: 'PUT', headers, body: JSON.stringify({ caption }),
    });
  },

  // Enregistre une vue du profil (appelé quand un client ouvre la fiche)
  recordView: (userId: number, accessToken?: string) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return request(`${API_ENDPOINTS.prestataires}/${userId}/view`, {
      method: 'POST', headers,
    });
  },
};

// ── Messagerie ────────────────────────────────────────────────────────────────
export const messagingApi = {
  listConversations: (accessToken: string) =>
    get(API_ENDPOINTS.conversations, accessToken),

  startConversation: (accessToken: string, prestataire_id: number) =>
    post(API_ENDPOINTS.conversations, { prestataire_id }, accessToken),

  getMessages: (accessToken: string, conversationId: number, before?: number) => {
    const q = before ? `?before=${before}` : '';
    return get(`${API_ENDPOINTS.conversations}/${conversationId}/messages${q}`, accessToken);
  },

  sendMessage: (accessToken: string, conversationId: number, content: string) =>
    post(`${API_ENDPOINTS.conversations}/${conversationId}/messages`, { content }, accessToken),

  // ⚠️ On passe par FileSystem.uploadAsync (comme les photos portfolio) : le
  // couple fetch + FormData échoue sur Expo ("Unsupported FormDataPart"), ce qui
  // rendait l'envoi de fichiers en message impossible dans les deux sens.
  uploadAttachment: (
    accessToken: string,
    conversationId: number,
    file: { uri: string; name: string; type: string },
    caption?: string,
  ) =>
    uploadFile(
      `${API_ENDPOINTS.conversations}/${conversationId}/attachments`,
      accessToken,
      file.uri,
      'file',
      caption ? { caption } : undefined,
    ),

  registerPushToken: (accessToken: string, token: string, platform: string) =>
    post(API_ENDPOINTS.pushToken, { token, platform }, accessToken),

  deletePushToken: (accessToken: string, token: string) =>
    del(API_ENDPOINTS.pushToken, accessToken, { token }),
};

// ── Admin ─────────────────────────────────────────────────────────────────────
function adminFetch(accessToken: string, url: string, method: string, body?: object) {
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
  if (body) headers['Content-Type'] = 'application/json';
  return request(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

// ── Communauté Oheve (salon commun des mariés) ────────────────────────────────
export const communityApi = {
  getMessages: (accessToken: string, before?: number) =>
    get(`${API_ENDPOINTS.community}/messages${before ? `?before=${before}` : ''}`, accessToken),
  sendMessage: (accessToken: string, content: string, replyToId?: number | null) =>
    post(`${API_ENDPOINTS.community}/messages`, { content, reply_to_id: replyToId ?? null }, accessToken),
  /** Photo ou vidéo (légende facultative). */
  sendMedia: (accessToken: string, fileUri: string, caption?: string, replyToId?: number | null) => {
    const fields: Record<string, string> = {};
    if (caption) fields.content = caption;
    if (replyToId) fields.reply_to_id = String(replyToId);
    return uploadFile(`${API_ENDPOINTS.community}/messages/media`, accessToken, fileUri, 'file', fields);
  },
  deleteMessage: (accessToken: string, id: number) =>
    del(`${API_ENDPOINTS.community}/messages/${id}`, accessToken),
  report: (accessToken: string, data: { message_id?: number; user_id?: number; reason?: string }) =>
    post(`${API_ENDPOINTS.community}/reports`, data, accessToken),
  listBlocks: (accessToken: string) =>
    get(`${API_ENDPOINTS.community}/blocks`, accessToken),
  block: (accessToken: string, userId: number) =>
    post(`${API_ENDPOINTS.community}/blocks`, { user_id: userId }, accessToken),
  unblock: (accessToken: string, userId: number) =>
    del(`${API_ENDPOINTS.community}/blocks/${userId}`, accessToken),

  // Administration
  adminReports: (accessToken: string, status: 'open' | 'resolved' | 'dismissed' | 'all' = 'open') =>
    get(`${API_ENDPOINTS.community}/admin/reports?status=${status}`, accessToken),
  adminSetReportStatus: (accessToken: string, id: number, status: 'resolved' | 'dismissed' | 'open') =>
    patch(`${API_ENDPOINTS.community}/admin/reports/${id}`, { status }, accessToken),
  adminMembers: (accessToken: string) =>
    get(`${API_ENDPOINTS.community}/admin/members`, accessToken),
  adminBan: (accessToken: string, userId: number, reason: string, deleteMessages = false) =>
    post(`${API_ENDPOINTS.community}/admin/bans`, { user_id: userId, reason, delete_messages: deleteMessages }, accessToken),
  adminUnban: (accessToken: string, userId: number) =>
    del(`${API_ENDPOINTS.community}/admin/bans/${userId}`, accessToken),
};

// ── Shopping mariage (catalogue admin + liste du couple) ──────────────────────
export const shoppingApi = {
  /** { items, custom } : catalogue avec mon statut + mes articles perso. */
  list: (accessToken: string) => get(API_ENDPOINTS.shopping, accessToken),
  setStatus: (accessToken: string, itemId: number, status: 'wanted' | 'bought' | null) =>
    request(`${API_ENDPOINTS.shopping}/items/${itemId}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),
  setFavorite: (accessToken: string, itemId: number, favorite: boolean) =>
    request(`${API_ENDPOINTS.shopping}/items/${itemId}/favorite`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorite }),
    }),
  addCustom: (accessToken: string, data: { category: string; title: string; url?: string }) =>
    post(`${API_ENDPOINTS.shopping}/custom`, data, accessToken),
  updateCustom: (accessToken: string, id: number, data: { title?: string; url?: string; bought?: boolean; category?: string }) =>
    patch(`${API_ENDPOINTS.shopping}/custom/${id}`, data, accessToken),
  deleteCustom: (accessToken: string, id: number) =>
    del(`${API_ENDPOINTS.shopping}/custom/${id}`, accessToken),

  // Administration
  adminList: (accessToken: string) => get(`${API_ENDPOINTS.shopping}/admin/items`, accessToken),
  adminCreate: (accessToken: string, data: Record<string, unknown>) =>
    post(`${API_ENDPOINTS.shopping}/admin/items`, data, accessToken),
  adminUpdate: (accessToken: string, id: number, data: Record<string, unknown>) =>
    patch(`${API_ENDPOINTS.shopping}/admin/items/${id}`, data, accessToken),
  adminDelete: (accessToken: string, id: number) =>
    del(`${API_ENDPOINTS.shopping}/admin/items/${id}`, accessToken),
  adminUploadImage: (accessToken: string, fileUri: string) =>
    uploadFile(`${API_ENDPOINTS.shopping}/admin/image`, accessToken, fileUri, 'file'),
  // Catégories (créées par l'équipe, visibles côté couples)
  // Admin : importateur de produits (liens AliExpress, SHEIN, Amazon, Temu…)
  adminImports: (accessToken: string) => get(`${API_ENDPOINTS.shopping}/admin/imports`, accessToken),
  adminImport: (accessToken: string, id: number) => get(`${API_ENDPOINTS.shopping}/admin/imports/${id}`, accessToken),
  adminImportAdd: (accessToken: string, text: string, category: string | null) =>
    post(`${API_ENDPOINTS.shopping}/admin/imports`, { text, category }, accessToken),
  adminImportPage: (accessToken: string, id: number, page: object) =>
    post(`${API_ENDPOINTS.shopping}/admin/imports/${id}/page`, page, accessToken),
  adminImportFail: (accessToken: string, id: number, message: string) =>
    post(`${API_ENDPOINTS.shopping}/admin/imports/${id}/fail`, { message }, accessToken),
  adminImportRetry: (accessToken: string, id: number, phone: boolean) =>
    post(`${API_ENDPOINTS.shopping}/admin/imports/${id}/retry`, { phone }, accessToken),
  adminImportUpdate: (accessToken: string, id: number, data: object) =>
    patch(`${API_ENDPOINTS.shopping}/admin/imports/${id}`, data, accessToken),
  adminImportRun: (accessToken: string, ids: number[] | undefined, publish: boolean) =>
    post(`${API_ENDPOINTS.shopping}/admin/imports/import`, { ids, publish }, accessToken),
  adminImportClear: (accessToken: string, scope: 'finished' | 'all') =>
    post(`${API_ENDPOINTS.shopping}/admin/imports/clear`, { scope }, accessToken),
  adminImportDelete: (accessToken: string, id: number) =>
    del(`${API_ENDPOINTS.shopping}/admin/imports/${id}`, accessToken),
  adminCategories: (accessToken: string) => get(`${API_ENDPOINTS.shopping}/admin/categories`, accessToken),
  adminCreateCategory: (accessToken: string, data: { label: string; emoji?: string; hint?: string }) =>
    post(`${API_ENDPOINTS.shopping}/admin/categories`, data, accessToken),
  adminUpdateCategory: (accessToken: string, key: string, data: Record<string, unknown>) =>
    patch(`${API_ENDPOINTS.shopping}/admin/categories/${encodeURIComponent(key)}`, data, accessToken),
  adminDeleteCategory: (accessToken: string, key: string) =>
    del(`${API_ENDPOINTS.shopping}/admin/categories/${encodeURIComponent(key)}`, accessToken),
};

export const adminApi = {
  /** Lignes des exports Excel (tous les onglets si `sheets` est vide). */
  getExport: (accessToken: string, sheets?: string[]) =>
    get(`${API_ENDPOINTS.adminExport}${sheets?.length ? `?sheets=${sheets.join(',')}` : ''}`, accessToken),

  getStats: (accessToken: string) =>
    get(API_ENDPOINTS.adminStats, accessToken),

  getPaymentStats: (accessToken: string) =>
    get(API_ENDPOINTS.adminPaymentsStats, accessToken),

  listUsers: (accessToken: string, params?: { role?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.role) q.set('role', params.role);
    if (params?.search) q.set('search', params.search);
    return get(`${API_ENDPOINTS.adminUsers}?${q.toString()}`, accessToken);
  },

  getUser: (accessToken: string, userId: number) =>
    get(`${API_ENDPOINTS.adminUsers}/${userId}`, accessToken),

  updateUser: (accessToken: string, userId: number, data: {
    role?: UserRole; is_active?: boolean; nom?: string; prenom?: string; phone?: string;
  }) => adminFetch(accessToken, `${API_ENDPOINTS.adminUsers}/${userId}`, 'PATCH', data),

  deleteUser: (accessToken: string, userId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminUsers}/${userId}`, 'DELETE'),

  /** Tous les comptes prestataires/boutiques avec identifiant, mot de passe admin et ID. */
  listCredentials: (accessToken: string) =>
    get(API_ENDPOINTS.adminCredentials, accessToken),

  /** Tous les événements (mariage, Bar/Bat Mitsva, Brit Mila) + résumé par type. */
  listEvents: (accessToken: string, params?: { type?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.type) q.set('type', params.type);
    if (params?.search) q.set('search', params.search);
    return get(`${API_ENDPOINTS.adminEvents}?${q.toString()}`, accessToken);
  },

  listPrestataires: (accessToken: string, search?: string) => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    return get(`${API_ENDPOINTS.adminPrestataires}${q}`, accessToken);
  },

  verifyPrestataire: (accessToken: string, userId: number, is_verified: boolean) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPrestataires}/${userId}/verify`, 'PATCH', { is_verified }),

  suspendPrestataire: (accessToken: string, userId: number, is_suspended: boolean) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPrestataires}/${userId}/suspend`, 'PATCH', { is_suspended }),

  deletePrestataire: (accessToken: string, userId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPrestataires}/${userId}`, 'DELETE'),

  /** Crée le compte d'un prestataire (identifiants + fiche + mode offert/payant). */
  createPrestataire: (accessToken: string, data: {
    username: string; email?: string; mot_de_passe: string; prenom?: string; nom?: string;
    business_name: string; category: string; location_city?: string; phone?: string;
    instagram_url?: string; mode: 'offert' | 'payant'; offert_until?: string | null;
  }) => adminFetch(accessToken, API_ENDPOINTS.adminPrestataires, 'POST', data),

  /** Photo de couverture d'un prestataire (envoyée par l'admin). */
  uploadPrestataireCover: (accessToken: string, userId: number, fileUri: string, inFeed = false) =>
    uploadFile(`${API_ENDPOINTS.prestataires}/${userId}/cover`, accessToken, fileUri, 'photo', { inFeed: String(inFeed) }),

  /** Portfolio d'un prestataire (photos + vidéos, couverture en premier). */
  listPrestatairePhotos: (accessToken: string, userId: number) =>
    get(`${API_ENDPOINTS.prestataires}/${userId}/photos`, accessToken),

  /** Ajoute une photo/vidéo au portfolio d'un prestataire (409 si déjà présente). */
  uploadPrestatairePhoto: (accessToken: string, userId: number, fileUri: string, opts?: { caption?: string; inFeed?: boolean }) =>
    uploadFile(`${API_ENDPOINTS.prestataires}/${userId}/photos`, accessToken, fileUri, 'photo', {
      ...(opts?.caption?.trim() ? { caption: opts.caption.trim() } : {}),
      ...(opts?.inFeed === undefined ? {} : { inFeed: String(opts.inFeed) }),
    }),

  setPrestatairePhotoCover: (accessToken: string, userId: number, photoId: number, inFeed?: boolean) =>
    adminFetch(accessToken, `${API_ENDPOINTS.prestataires}/${userId}/photos/${photoId}/cover`, 'PUT', inFeed === undefined ? undefined : { inFeed }),

  /** Publie (true) ou retire (false) une photo du prestataire des reels. */
  setPrestatairePhotoInFeed: (accessToken: string, userId: number, photoId: number, inFeed: boolean) =>
    adminFetch(accessToken, `${API_ENDPOINTS.prestataires}/${userId}/photos/${photoId}/feed`, 'PUT', { inFeed }),

  deletePrestatairePhoto: (accessToken: string, userId: number, photoId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.prestataires}/${userId}/photos/${photoId}`, 'DELETE'),

  /** Session du prestataire pour que l'admin gère son compte à sa place. */
  openPrestataireSession: (accessToken: string, userId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPrestataires}/${userId}/session`, 'POST'),

  /** Email du prestataire (vide = retiré, il garde son identifiant). */
  setPrestataireEmail: (accessToken: string, userId: number, email: string) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPrestataires}/${userId}/email`, 'PATCH', { email }),

  /** PDF d'un prestataire (brochure, menu, tarifs…). */
  listPrestataireDocuments: (accessToken: string, userId: number) =>
    get(`${API_ENDPOINTS.prestataires}/${userId}/documents`, accessToken),
  uploadPrestataireDocument: (accessToken: string, userId: number, fileUri: string, title?: string) =>
    uploadFile(`${API_ENDPOINTS.prestataires}/${userId}/documents`, accessToken, fileUri, 'document', title ? { title } : undefined),
  deletePrestataireDocument: (accessToken: string, userId: number, docId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.prestataires}/${userId}/documents/${docId}`, 'DELETE'),

  setPrestataireMode: (accessToken: string, userId: number, mode: 'offert' | 'payant', offert_until?: string | null) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPrestataires}/${userId}/mode`, 'PATCH', { mode, offert_until }),

  setUserPassword: (accessToken: string, userId: number, mot_de_passe: string) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminUsers}/${userId}/password`, 'PATCH', { mot_de_passe }),

  listBoutiques: (accessToken: string, search?: string) => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    return get(`${API_ENDPOINTS.adminBoutiques}${q}`, accessToken);
  },

  updateBoutique: (accessToken: string, userId: number, data: object) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminBoutiques}/${userId}`, 'PATCH', data),

  deleteBoutique: (accessToken: string, userId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminBoutiques}/${userId}`, 'DELETE'),

  listPublicSites: (accessToken: string) =>
    get(API_ENDPOINTS.adminPublicSites, accessToken),

  updatePublicSite: (accessToken: string, siteId: number, data: object) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPublicSites}/${siteId}`, 'PATCH', data),

  deletePublicSite: (accessToken: string, siteId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminPublicSites}/${siteId}`, 'DELETE'),

  updateAnnonce: (accessToken: string, profileId: number, data: object) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminAnnonces}/${profileId}`, 'PATCH', data),

  listReservations: (accessToken: string, status?: string) => {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return get(`${API_ENDPOINTS.adminReservations}${q}`, accessToken);
  },

  updateReservation: (accessToken: string, resId: number, data: object) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminReservations}/${resId}`, 'PATCH', data),

  deleteReservation: (accessToken: string, resId: number) =>
    adminFetch(accessToken, `${API_ENDPOINTS.adminReservations}/${resId}`, 'DELETE'),

  listPayments: (accessToken: string) =>
    get(API_ENDPOINTS.adminPayments, accessToken),

  setSubscription: (accessToken: string, userId: number, data: { plan?: string | null; status?: string }) =>
    patch(`${API_ENDPOINTS.subscriptionPlans.replace('/plans', '')}/${userId}`, data, accessToken),

  listSubscriptions: (accessToken: string) =>
    get(API_ENDPOINTS.adminSubscriptions, accessToken),
};

// ── Calendrier ────────────────────────────────────────────────────────────────
export type CalendarEventType = 'appointment' | 'task' | 'event';

export interface CalendarEvent {
  id: number;
  user_id: number;
  type: CalendarEventType;
  title: string;
  description?: string | null;
  event_date?: string | null;
  event_time?: string | null;
  prestataire_id?: number | null;
  appointment_request_id?: number | null;
}

export interface AppointmentRequest {
  id: number;
  client_id: number;
  prestataire_id: number;
  title: string;
  requested_date: string;
  requested_time: string;
  proposed_date?: string | null;
  proposed_time?: string | null;
  notes?: string | null;
  status: 'pending' | 'accepted' | 'refused' | 'counter_proposed';
  client_prenom?: string;
  client_nom?: string;
  prestataire_name?: string;
}

export const calendarApi = {
  listEvents: (accessToken: string) =>
    get(API_ENDPOINTS.calendarEvents, accessToken),

  createEvent: (accessToken: string, data: {
    type: CalendarEventType;
    title: string;
    description?: string;
    event_date?: string;
    event_time?: string;
  }) => post(API_ENDPOINTS.calendarEvents, data, accessToken),

  updateEvent: (accessToken: string, id: number, data: object) =>
    patch(API_ENDPOINTS.calendarEvent(id), data, accessToken),

  deleteEvent: (accessToken: string, id: number) =>
    del(API_ENDPOINTS.calendarEvent(id), accessToken),

  getUpcoming: (accessToken: string) =>
    get(API_ENDPOINTS.calendarUpcoming, accessToken),

  getMyAvailability: (accessToken: string) =>
    get(API_ENDPOINTS.calendarAvailabilityMe, accessToken),

  updateMyAvailability: (accessToken: string, data: {
    working_days: number[];
    work_start: string;
    work_end: string;
    slot_duration_minutes?: number;
  }) => {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };
    return request(API_ENDPOINTS.calendarAvailabilityMe, {
      method: 'PUT', headers, body: JSON.stringify(data),
    });
  },

  addBlockedPeriod: (accessToken: string, data: { start_date: string; end_date: string; reason?: string }) =>
    post(API_ENDPOINTS.calendarAvailabilityBlocks, data, accessToken),

  deleteBlockedPeriod: (accessToken: string, id: number) =>
    del(API_ENDPOINTS.calendarAvailabilityBlock(id), accessToken),

  getProviderSlots: (accessToken: string, prestataireId: number, from?: string, to?: string) => {
    const q = new URLSearchParams();
    if (from) q.set('from', from);
    if (to) q.set('to', to);
    const qs = q.toString();
    return get(`${API_ENDPOINTS.calendarProviderSlots(prestataireId)}${qs ? `?${qs}` : ''}`, accessToken);
  },

  listAppointments: (accessToken: string) =>
    get(API_ENDPOINTS.calendarAppointments, accessToken),

  requestAppointment: (accessToken: string, data: {
    prestataire_id?: number;
    client_id?: number; // renseigné quand c'est le prestataire qui fixe le RDV
    title: string;
    requested_date: string;
    requested_time: string;
    notes?: string;
  }) => post(API_ENDPOINTS.calendarAppointments, data, accessToken),

  respondToAppointment: (accessToken: string, id: number, data: {
    action: 'accept' | 'refuse' | 'counter';
    proposed_date?: string;
    proposed_time?: string;
  }) => patch(API_ENDPOINTS.calendarAppointmentRespond(id), data, accessToken),

  // Déplace un RDV (prestataire) — le client est notifié par push.
  rescheduleAppointment: (accessToken: string, id: number, data: { new_date: string; new_time: string }) =>
    patch(API_ENDPOINTS.calendarAppointment(id), data, accessToken),

  // Annule un RDV (prestataire ou client) — l'autre partie est notifiée par push.
  cancelAppointment: (accessToken: string, id: number) =>
    post(API_ENDPOINTS.calendarAppointmentCancel(id), {}, accessToken),
};

// ── Oheve Premium ─────────────────────────────────────────────────────────────
export const premiumApi = {
  purchase: (accessToken: string) =>
    post(API_ENDPOINTS.premiumPurchase, {}, accessToken),

  // Persiste le premium côté serveur juste après un paiement réussi, sans
  // dépendre du webhook Stripe (source des sites publiés bloqués « activer Premium »).
  confirm: (accessToken: string, paymentIntentId: string) =>
    post(API_ENDPOINTS.premiumConfirm, { payment_intent_id: paymentIntentId }, accessToken),

  status: (accessToken: string) =>
    get(API_ENDPOINTS.premiumStatus, accessToken),

  // Android : crée la page de paiement Stripe Checkout (ouverte dans le
  // navigateur) puis vérifie la session une fois le client revenu dans l'app.
  checkout: (accessToken: string) =>
    post(API_ENDPOINTS.premiumCheckout, {}, accessToken),

  confirmCheckout: (accessToken: string, sessionId: string) =>
    post(API_ENDPOINTS.premiumCheckoutConfirm, { session_id: sessionId }, accessToken),
};

// ── Achats Apple In-App Purchase (iOS — Guideline 3.1.1) ─────────────────────
export const iapApi = {
  // Envoie le jeton JWS signé par Apple (purchase.purchaseToken d'expo-iap) au
  // serveur, qui vérifie la signature et active le droit (premium / abo presta).
  verify: (accessToken: string, jws: string) =>
    post(API_ENDPOINTS.iapVerify, { jws }, accessToken),
  // Android : purchaseToken Google Play, vérifié par le serveur via la Play
  // Developer API (puis « acknowledge » de l'achat).
  verifyGoogle: (accessToken: string, productId: string, purchaseToken: string) =>
    post(API_ENDPOINTS.iapVerifyGoogle, { productId, purchaseToken }, accessToken),
  /** Vérifie un achat du store de la plateforme courante. */
  verifyPurchase: (accessToken: string, purchase: { productId?: string | null; purchaseToken?: string | null }) =>
    Platform.OS === 'android'
      ? post(API_ENDPOINTS.iapVerifyGoogle, { productId: purchase.productId, purchaseToken: purchase.purchaseToken }, accessToken)
      : post(API_ENDPOINTS.iapVerify, { jws: purchase.purchaseToken }, accessToken),
};

// ── Abonnement Prestataire (39,99€/mois, 6 mois offerts aux 200 premiers) ─────
export const prestataireSubApi = {
  // Offre en cours : durée d'essai due à ce compte et places restantes sur les
  // 200 de l'offre de lancement. C'est la source des « 6 mois offerts » affichés.
  offer: (accessToken?: string) =>
    getPublic(API_ENDPOINTS.prestaSubOffer, accessToken),

  // Démarre l'abonnement (essai 180 j fondateur, sinon 90 j) et renvoie le
  // SetupIntent pour saisir la CB.
  start: (accessToken: string) =>
    post(API_ENDPOINTS.prestaSubStart, {}, accessToken),

  // Débloque l'accès après confirmSetupIntent réussi côté app.
  confirm: (accessToken: string, subscriptionId: string) =>
    post(API_ENDPOINTS.prestaSubConfirm, { subscription_id: subscriptionId }, accessToken),

  status: (accessToken: string) =>
    get(API_ENDPOINTS.prestaSubStatus, accessToken),

  cancel: (accessToken: string) =>
    post(API_ENDPOINTS.prestaSubCancel, {}, accessToken),
};

// ── Abonnements (boutiques prestataires) ──────────────────────────────────────
export const subscriptionApi = {
  getPlans: () =>
    request(API_ENDPOINTS.subscriptionPlans),

  getMySubscription: (accessToken: string) =>
    get(API_ENDPOINTS.subscriptionMe, accessToken),

  subscribe: (accessToken: string, plan: SubscriptionPlan) =>
    post(API_ENDPOINTS.subscriptionSubscribe, { plan }, accessToken),

  cancel: (accessToken: string) =>
    del(API_ENDPOINTS.subscriptionMe, accessToken),
};

// ── Demandes aux prestataires (« Contacter ce prestataire ») ─────────────────
const DEMANDES_URL = `${API_ENDPOINTS.prestataires.replace(/\/prestataires$/, '')}/demandes`;

export const demandesApi = {
  /** Envoi depuis la fiche : 10 à 2000 caractères + consentement obligatoire. */
  envoyer: (accessToken: string, prestataireId: number, contenu: string) =>
    post(`${API_ENDPOINTS.prestataires}/${prestataireId}/demande`, { contenu, consentement_contact: true }, accessToken),

  liste: (accessToken: string) => get(DEMANDES_URL, accessToken),

  detail: (accessToken: string, demandeId: number) => get(`${DEMANDES_URL}/${demandeId}`, accessToken),

  repondre: (accessToken: string, demandeId: number, contenu: string) =>
    post(`${DEMANDES_URL}/${demandeId}/messages`, { contenu }, accessToken),

  similaires: (accessToken: string, demandeId: number) => get(`${DEMANDES_URL}/${demandeId}/similaires`, accessToken),

  checkout: (accessToken: string, demandeId: number, type: 'deblocage' | 'abonnement') =>
    post(`${DEMANDES_URL}/${demandeId}/checkout`, { type }, accessToken),
};
