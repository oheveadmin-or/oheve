/**
 * Configuration de l'application
 * Séparation dev / prod.
 *
 * Sur un téléphone physique, `localhost` pointe vers le téléphone : il faut l’IP du Mac sur le même réseau.
 * Surcharge possible : EXPO_PUBLIC_API_BASE_URL dans .env ou .env.local (voir .env.example).
 */

const DEV_API_ORIGIN =
  process.env.EXPO_PUBLIC_API_BASE_URL?.trim() || 'http://172.20.10.4:3003';

/** Uniquement si tu as un vrai TLS en local (rare) ; sinon le mini-site dev est en http://…:5173 */
const DEV_GUEST_SITE_USE_HTTPS = process.env.EXPO_PUBLIC_GUEST_SITE_HTTPS === '1';

export const API_BASE_URL = __DEV__ ? DEV_API_ORIGIN : 'https://oheve-production.up.railway.app';

/**
 * URL du générateur web (`guest-site`, Vite :5173) — prévisualisation thème / sections étendues.
 * Surcharge : EXPO_PUBLIC_GUEST_SITE_ORIGIN (sans slash final).
 */
export function guessGuestSiteBuilderUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_GUEST_SITE_ORIGIN?.trim().replace(/\/+$/, '');
  if (explicit) return `${explicit}/wedding/build`;
  try {
    const api = new URL(DEV_API_ORIGIN);
    const scheme = DEV_GUEST_SITE_USE_HTTPS ? 'https' : 'http';
    return `${scheme}://${api.hostname}:5173/wedding/build`;
  } catch {
    return 'http://localhost:5173/wedding/build';
  }
}

/**
 * Sur téléphone physique, le serveur peut encore renvoyer 127.0.0.1/localhost pour le mini-site.
 * On réécrit avec la même machine que l’API (EXPO_PUBLIC_API_BASE_URL / IP par défaut).
 */
export function rewriteLoopbackPublicUrl(publicUrl: string): string {
  if (!__DEV__) return publicUrl;
  try {
    const pub = new URL(publicUrl);
    if (pub.hostname !== '127.0.0.1' && pub.hostname !== 'localhost') return publicUrl;
    const api = new URL(DEV_API_ORIGIN);
    pub.hostname = api.hostname;
    return pub.toString().replace(/\/+$/, '');
  } catch {
    return publicUrl;
  }
}

/**
 * Lien ouvrable sur iPhone en dev : http:// + IP + :5173 + slug (pas de TLS sans mkcert / déploiement).
 * Corrige les collages du type « 172.20.10.4 » sans schéma ni port.
 */
export function normalizeMiniSiteUrlForDevice(publicUrl: string, slug: string): string {
  let raw = publicUrl.trim();
  if (!raw) {
    raw = `${DEV_API_ORIGIN.replace(/\/+$/, '')}`; // fallback minimal
  }
  if (!/^https?:\/\//i.test(raw)) {
    raw = `http://${raw.replace(/^\/+/, '')}`;
  }

  try {
    const u = new URL(rewriteLoopbackPublicUrl(raw));
    const api = new URL(DEV_API_ORIGIN);

    if (__DEV__ && u.hostname === api.hostname) {
      if (!u.port || u.port === '80') {
        u.port = '5173';
      }
      const path = u.pathname.replace(/\/+$/, '') || '/';
      if (path === '/' || path === '') {
        u.pathname = `/${encodeURIComponent(slug)}`;
      }
      if (u.port === '5173') {
        u.protocol = DEV_GUEST_SITE_USE_HTTPS ? 'https:' : 'http:';
      }
    }

    return u.toString().replace(/\/+$/, '');
  } catch {
    try {
      const api = new URL(DEV_API_ORIGIN);
      const scheme = DEV_GUEST_SITE_USE_HTTPS ? 'https' : 'http';
      return `${scheme}://${api.hostname}:5173/${encodeURIComponent(slug)}`;
    } catch {
      return raw;
    }
  }
}

// Google OAuth client IDs — à configurer dans .env.local
// EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=xxx.apps.googleusercontent.com
// EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=xxx.apps.googleusercontent.com

export const GOOGLE_CLIENT_IDS = {
  web: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
} as const;

/**
 * Base des liens de partage publics (page /p/:photoId sur le site Oheve) :
 * la page affiche le post, ouvre l'app si elle est installée, sinon propose
 * de la télécharger.
 */
export const SHARE_BASE_URL = 'https://oheve.pages.dev';

/**
 * Liens légaux publics — requis par Apple sur tout écran d'abonnement
 * auto-renouvelable (Guideline 3.1.2 : liens FONCTIONNELS vers les CGU/EULA
 * et la politique de confidentialité, dans le binaire ET les métadonnées).
 * `terms` sert d'EULA (conditions d'utilisation). Ces mêmes URLs doivent
 * figurer dans la description App Store Connect.
 */
export const LEGAL_URLS = {
  terms: 'https://oheve.pages.dev/cgu',
  privacy: 'https://oheve.pages.dev/privacy',
} as const;

/**
 * Identifiants des produits Apple In-App Purchase (iOS uniquement).
 * ⚠️ Doivent exister À L'IDENTIQUE dans App Store Connect (Fonctionnalités →
 * Achats intégrés / Abonnements) et dans backend/src/iap (IAP_PRODUCTS).
 * Sur iOS, Apple impose son propre système de paiement pour les biens
 * numériques (Guideline 3.1.1) — Stripe reste utilisé sur Android/web et pour
 * les paiements de services physiques aux prestataires.
 */
export const IAP_SKUS = {
  premium: 'com.oheve.wedding.couple.premium',        // non-consommable 50 €
  prestaMonthly: 'com.oheve.wedding.presta.sub', // abonnement 39,99 €/mois (mois offerts = offre d'introduction ASC)
} as const;

export const API_ENDPOINTS = {
  health: `${API_BASE_URL}/api/health`,
  appConfig: `${API_BASE_URL}/api/health/app-config`,
  // Auth
  sendOtp: `${API_BASE_URL}/api/auth/send-otp`,
  inscription: `${API_BASE_URL}/api/auth/inscription`,
  connexion: `${API_BASE_URL}/api/auth/connexion`,
  refresh: `${API_BASE_URL}/api/auth/refresh`,
  logout: `${API_BASE_URL}/api/auth/logout`,
  me: `${API_BASE_URL}/api/auth/me`,
  profile: `${API_BASE_URL}/api/auth/profile`,
  avatar: `${API_BASE_URL}/api/auth/avatar`,
  forgotPassword: `${API_BASE_URL}/api/auth/forgot-password`,
  resetPassword: `${API_BASE_URL}/api/auth/reset-password`,
  changePassword: `${API_BASE_URL}/api/auth/change-password`,
  deleteAccount: `${API_BASE_URL}/api/auth/me`,
  exportData: `${API_BASE_URL}/api/auth/export`,
  // Onboarding
  dateMariage: `${API_BASE_URL}/api/auth/date-mariage`,
  budget: `${API_BASE_URL}/api/auth/budget`,
  weddingLocation: `${API_BASE_URL}/api/auth/wedding-location`,
  // Features
  publicSites: `${API_BASE_URL}/api/public-sites`,
  myPublicSite: `${API_BASE_URL}/api/public-sites/me`,
  weddingSites: `${API_BASE_URL}/api/wedding-sites`,
  mySites: `${API_BASE_URL}/api/wedding-sites/me`,
  weddingBuilderToken: `${API_BASE_URL}/api/wedding-sites/builder-token`,
  weddingSitePublicBase: 'https://oheve.pages.dev/wedding',
  prestataires: `${API_BASE_URL}/api/prestataires`,
  prestataireFeed: `${API_BASE_URL}/api/prestataires/feed/photos`,
  photoLike: (photoId: number) => `${API_BASE_URL}/api/prestataires/photos/${photoId}/like`,
  photoPublic: (photoId: number | string) => `${API_BASE_URL}/api/prestataires/photos/${photoId}/public`,
  photoComments: (photoId: number) => `${API_BASE_URL}/api/prestataires/photos/${photoId}/comments`,
  conversations: `${API_BASE_URL}/api/conversations`,
  pushToken: `${API_BASE_URL}/api/conversations/push-token`,
  // Social auth
  socialAuth: `${API_BASE_URL}/api/auth/social`,
  // Méthodes de connexion (lier/délier Google & Apple, ajouter un mot de passe)
  authMethods: `${API_BASE_URL}/api/auth/auth-methods`,
  linkProvider: `${API_BASE_URL}/api/auth/link-provider`,
  unlinkProvider: (provider: string) => `${API_BASE_URL}/api/auth/providers/${provider}`,
  setPassword: `${API_BASE_URL}/api/auth/set-password`,
  firstLogin: `${API_BASE_URL}/api/auth/first-login`,
  // Admin
  adminStats: `${API_BASE_URL}/api/admin/stats`,
  adminUsers: `${API_BASE_URL}/api/admin/users`,
  adminPrestataires: `${API_BASE_URL}/api/admin/prestataires`,
  adminBoutiques: `${API_BASE_URL}/api/admin/boutiques`,
  adminPublicSites: `${API_BASE_URL}/api/admin/public-sites`,
  adminAnnonces: `${API_BASE_URL}/api/admin/annonces`,
  adminReservations: `${API_BASE_URL}/api/admin/reservations`,
  adminPayments: `${API_BASE_URL}/api/admin/payments`,
  adminPaymentsStats: `${API_BASE_URL}/api/admin/payments/stats`,
  adminSubscriptions: `${API_BASE_URL}/api/admin/subscriptions`,
  adminExport: `${API_BASE_URL}/api/admin/export`,
  adminCredentials: `${API_BASE_URL}/api/admin/credentials`,
  adminEvents: `${API_BASE_URL}/api/admin/events`,
  // Abonnements
  subscriptionPlans: `${API_BASE_URL}/api/subscriptions/plans`,
  subscriptionMe: `${API_BASE_URL}/api/subscriptions/me`,
  subscriptionSubscribe: `${API_BASE_URL}/api/subscriptions/subscribe`,
  // Oheve Premium
  premiumPurchase: `${API_BASE_URL}/api/premium/purchase`,
  premiumConfirm: `${API_BASE_URL}/api/premium/confirm`,
  premiumStatus: `${API_BASE_URL}/api/premium/status`,
  // Android : paiement Premium sur la page Stripe Checkout (navigateur)
  premiumCheckout: `${API_BASE_URL}/api/premium/checkout`,
  premiumCheckoutConfirm: `${API_BASE_URL}/api/premium/checkout/confirm`,
  // Achats Apple In-App Purchase (iOS — Guideline 3.1.1)
  iapVerify: `${API_BASE_URL}/api/iap/verify`,
  iapVerifyGoogle: `${API_BASE_URL}/api/iap/verify-google`,
  // Abonnement Prestataire (39,99€/mois, 6 mois offerts aux 200 premiers)
  prestaSubOffer: `${API_BASE_URL}/api/prestataire-subscription/offer`,
  prestaSubStart: `${API_BASE_URL}/api/prestataire-subscription/start`,
  prestaSubConfirm: `${API_BASE_URL}/api/prestataire-subscription/confirm`,
  prestaSubStatus: `${API_BASE_URL}/api/prestataire-subscription/status`,
  prestaSubCancel: `${API_BASE_URL}/api/prestataire-subscription/cancel`,
  // Payments
  paymentsCreateIntent: `${API_BASE_URL}/api/payments/create-intent`,
  paymentsConfirm: `${API_BASE_URL}/api/payments/confirm`,
  paymentsHistory: `${API_BASE_URL}/api/payments/history`,
  paymentsConnectOnboard: `${API_BASE_URL}/api/payments/connect/onboard`,
  paymentsConnectStatus: `${API_BASE_URL}/api/payments/connect/status`,
  // Devis
  conversationDevis: (convId: number) => `${API_BASE_URL}/api/conversations/${convId}/devis`,
  devisById: (convId: number, devisId: number) => `${API_BASE_URL}/api/conversations/${convId}/devis/${devisId}`,
  devisStatus: (convId: number, devisId: number) => `${API_BASE_URL}/api/conversations/${convId}/devis/${devisId}/status`,
  // RSVP
  rsvp: (slug: string) => `${API_BASE_URL}/api/rsvp/${encodeURIComponent(slug)}/answers`,
  rsvpStream: (slug: string) => `${API_BASE_URL}/api/rsvp/${encodeURIComponent(slug)}/stream`,
  rsvpPushToken: (slug: string) => `${API_BASE_URL}/api/rsvp/${encodeURIComponent(slug)}/push-token`,
  // Wedding site config
  siteConfig: (slug: string) => `${API_BASE_URL}/api/public-sites/${encodeURIComponent(slug)}/config`,
  // Planification partagée (to-do, budget, prestataires épinglés) — mêmes
  // données sur tous les appareils d'un compte, comme les invités.
  planning: `${API_BASE_URL}/api/planning`,
  demarcheDocuments: `${API_BASE_URL}/api/planning/demarches/documents`,
  demarcheDocument: (id: number) => `${API_BASE_URL}/api/planning/demarches/documents/${id}`,
  demarcheDocumentFichier: (id: number) => `${API_BASE_URL}/api/planning/demarches/documents/${id}/fichier`,
  planningScope: (scope: string) => `${API_BASE_URL}/api/planning/${scope}`,
  // Communauté Oheve (salon commun des mariés)
  community: `${API_BASE_URL}/api/community`,
  // Assistant Oheve (bot IA) — réponses en streaming
  aiChat: `${API_BASE_URL}/api/ai/chat`,
  aiHistory: `${API_BASE_URL}/api/ai/history`,
  aiAction: (messageId: number) => `${API_BASE_URL}/api/ai/messages/${messageId}/action`,
  // Guide de bienvenue déjà vu (mémorisé sur le compte)
  aiTour: `${API_BASE_URL}/api/ai/tour`,
  shopping: `${API_BASE_URL}/api/shopping`,
  // Invités (synchro serveur entre appareils d'un même compte)
  guests: `${API_BASE_URL}/api/guests`,
  guestsBulk: `${API_BASE_URL}/api/guests/bulk`,
  guest: (id: string) => `${API_BASE_URL}/api/guests/${id}`,
  // Calendrier
  calendarEvents: `${API_BASE_URL}/api/calendar/events`,
  calendarEvent: (id: number) => `${API_BASE_URL}/api/calendar/events/${id}`,
  calendarUpcoming: `${API_BASE_URL}/api/calendar/upcoming`,
  calendarAvailabilityMe: `${API_BASE_URL}/api/calendar/availability/me`,
  calendarAvailabilityBlocks: `${API_BASE_URL}/api/calendar/availability/me/blocks`,
  calendarAvailabilityBlock: (id: number) => `${API_BASE_URL}/api/calendar/availability/me/blocks/${id}`,
  calendarProviderSlots: (prestataireId: number) => `${API_BASE_URL}/api/calendar/availability/${prestataireId}`,
  calendarAppointments: `${API_BASE_URL}/api/calendar/appointments`,
  calendarAppointmentRespond: (id: number) => `${API_BASE_URL}/api/calendar/appointments/${id}/respond`,
  calendarAppointment: (id: number) => `${API_BASE_URL}/api/calendar/appointments/${id}`,
  calendarAppointmentCancel: (id: number) => `${API_BASE_URL}/api/calendar/appointments/${id}/cancel`,
} as const;
