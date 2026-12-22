import './config/load-env';

import path from 'path';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { initSentry, Sentry } from './utils/sentry';
import { logger } from './utils/logger';

initSentry();

import { adminRoutes } from './admin';
import { aiRoutes } from './ai';
import { calendarRoutes } from './calendar';
import { communityRoutes } from './community';
import { shoppingRoutes, startShoppingImports } from './shopping';
import { demandePrestataireRoutes, demandesRoutes, startRelancesScheduler } from './demandes';
import { startReminderScheduler } from './calendar/reminder';
import { connexionInscriptionRoutes } from './connexion-inscription';
import { guestsRoutes } from './guests';
import { planningRoutes } from './planning';
import { serveAvatar } from './avatars/avatarStore';
import { runMigrations } from './db/migrate';
import { pool } from './config/database';
import { messagingRoutes } from './messaging';
import { paymentsRoutes } from './payments';
import { prestatairesRoutes } from './prestataires';
import { publicSitesRoutes } from './public-sites';
import { weddingSitesRoutes } from './wedding-sites';
import { rsvpRoutes } from './rsvp/rsvp.routes';
import { healthRoutes } from './routes/health.routes';
import { subscriptionRoutes } from './subscriptions';
import { optimizeExistingUploads, serveThumbnails } from './utils/image-optim';
import { optimizeExistingVideos } from './utils/video-optim';
import { backfillStoredFiles, restoreMissingUploads } from './utils/persistent-uploads';
import { PhotosRepository } from './prestataires/photos.repository';
import { prestataireSubscriptionRoutes } from './prestataire-subscription';
import { premiumRoutes } from './premium';
import { iapRoutes } from './iap';
import { googleIapRoutes } from './iap/google';
import { backfillVideoPosters } from './prestataires/video-background';

const app = express();
// Railway place un proxy devant le serveur : sans ce réglage, req.ip est
// l'adresse (changeante) du proxy et les limiteurs ci-dessous ne comptaient
// jamais rien (« 199 restantes » à chaque requête) — aucune protection réelle.
// 1 = on fait confiance au seul proxy Railway, qui ajoute l'IP du client.
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3003;

// ── Security headers ──────────────────────────────────────────────────────────
// crossOriginResourcePolicy: 'cross-origin' — sans ça, helmet ajoute
// Cross-Origin-Resource-Policy: same-origin sur /uploads et les photos
// hébergées ici sont BLOQUÉES quand elles sont affichées depuis
// oheve.pages.dev / ohevewedding.com (images cassées + « Load failed »).
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Gzip sur les réponses JSON : les listes (feed, conversations, invités…)
// passent de plusieurs centaines de Ko à quelques dizaines — décisif sur
// une connexion mobile moyenne.
app.use(compression());

// ── CORS : autoriser uniquement les origines connues ─────────────────────────
const BUILTIN_ORIGINS = [
  'https://oheve.pages.dev',
  'https://www.ohevewedding.com',
  'https://ohevewedding.com',
];

const ALLOWED_ORIGINS = [
  ...BUILTIN_ORIGINS,
  ...(process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean),
];

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Requêtes sans origin (mobile natif, Postman en dev) toujours autorisées
    if (!origin) return callback(null, true);
    // En dev, tout est permis
    if (process.env.NODE_ENV !== 'production') return callback(null, true);
    // Tests locaux (vite dev / preview) même quand NODE_ENV=production
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    // Autoriser les previews Cloudflare Pages (*.oheve.pages.dev)
    if (/^https:\/\/[a-z0-9-]+\.oheve\.pages\.dev$/.test(origin)) return callback(null, true);
    return callback(new Error(`CORS: origine non autorisée — ${origin}`));
  },
  credentials: true,
};
app.use(cors(corsOptions));

// ── Rate limiting global (brute-force protection) ────────────────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  // Par utilisateur (IP réelle). 200 se dépassait en navigation normale
  // (~20 écrans) ; la lecture des discussions, rafraîchie toutes les 3–4 s,
  // est exclue ci-dessous sinon un salon ouvert 10 min bloquait le compte.
  max: 1500,
  skip: (req) => req.method === 'GET' && (
    req.path === '/community/messages' ||
    /^\/conversations\/\d+\/messages$/.test(req.path)
  ),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de requêtes, réessaie dans 15 minutes.' },
});
// Photos de profil (lues en base) : montées AVANT le limiteur global — ce sont
// des images affichées partout (profil, messagerie), pas des appels d'API.
app.get('/api/auth/avatar-file/:userId', serveAvatar);
app.use('/api/', globalLimiter);

// Rate limit strict sur les endpoints sensibles (OTP, connexion, reset)
// Connexion / codes : compté par (IP + compte visé). Plusieurs clients derrière
// la même IP (réseau mobile, Wi-Fi d'une salle) ne se bloquent donc pas entre
// eux, mais 20 essais sur UN compte en 15 min → refus (forçage du mot de passe).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => {
    const who = String((req.body as { email?: unknown } | undefined)?.email ?? '').trim().toLowerCase().slice(0, 200);
    return `${ipKeyGenerator(req.ip ?? '')}|${who}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives, réessaie dans 15 minutes.' },
});
// Plafond large par IP seule : empêche d'essayer des centaines de comptes.
const authIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: false,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives, réessaie dans 15 minutes.' },
});
// express.json() ici pour lire l'email visé (le parseur global vient plus bas ;
// un corps déjà lu n'est pas relu).
for (const route of ['send-otp', 'connexion', 'forgot-password', 'reset-password', 'inscription']) {
  app.use(`/api/auth/${route}`, express.json({ limit: '2mb' }), authIpLimiter, authLimiter);
}

// ── Body parsers ──────────────────────────────────────────────────────────────
// Le webhook Stripe nécessite le body brut (raw) avant express.json()
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '2mb' }));
// Les fichiers uploadés ont un nom unique (jamais réécrits sous le même nom) :
// cache long + immutable → l'app ne retélécharge pas les mêmes photos à chaque
// affichage du feed / d'un portfolio.
app.use('/uploads', serveThumbnails());
app.use('/uploads', restoreMissingUploads());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), {
  maxAge: '30d',
  immutable: true,
}));

app.use('/api/health', healthRoutes);
app.use('/api/auth', connexionInscriptionRoutes);
app.use('/api/public-sites', publicSitesRoutes);
app.use('/api/wedding-sites', weddingSitesRoutes);
app.use('/api/prestataires', demandePrestataireRoutes);
app.use('/api/prestataires', prestatairesRoutes);
app.use('/api/demandes', demandesRoutes);
app.use('/api/conversations', messagingRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/prestataire-subscription', prestataireSubscriptionRoutes);
app.use('/api/rsvp', rsvpRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/iap', iapRoutes);
app.use('/api/iap', googleIapRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/guests', guestsRoutes);
app.use('/api/planning', planningRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/shopping', shoppingRoutes);

// Sentry error handler doit être après les routes (cast pour compatibilité types)
if (typeof Sentry.expressErrorHandler === 'function') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.use(Sentry.expressErrorHandler() as any);
}

// Toujours répondre en JSON : sans ce handler, une erreur multer (type de
// fichier refusé, fichier trop lourd…) renvoie une page HTML que l'app mobile
// ne sait pas parser → « Impossible d'envoyer le fichier ».
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error & { code?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (res.headersSent) return;
  logger.error({ err }, 'Unhandled error');
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ success: false, message: 'Fichier trop volumineux. Choisissez un fichier plus léger (vidéo plus courte).' });
    return;
  }
  const isClientError = err.message?.startsWith('Type de fichier');
  res.status(isClientError ? 400 : 500).json({
    success: false,
    message: isClientError ? err.message : 'Erreur interne du serveur',
  });
});

const server = app.listen(PORT, () => {
  logger.info(`API Wedding Planner démarrée sur le port ${PORT}`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    logger.error(`Port ${PORT} déjà occupé.`);
    process.exit(1);
  }
  throw err;
});

const shutdown = () => {
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

runMigrations()
  .then(() => {
    startReminderScheduler();
    startRelancesScheduler();
    startShoppingImports();
    // Recompression des images uploadées avant l'ajout de l'optimisation à
    // l'upload — en tâche de fond, sans bloquer le service.
    optimizeExistingUploads().catch(err => {
      logger.warn({ err }, 'Recompression des uploads existants échouée');
    });
    // Même chose pour les vidéos déjà en ligne : elles ont leur index `moov` en
    // fin de fichier et mettent plusieurs secondes à démarrer dans le feed.
    const photosRepo = new PhotosRepository();
    optimizeExistingVideos((oldName, newName) => photosRepo.renameFilename(oldName, newName))
      .catch(err => {
        logger.warn({ err }, 'Optimisation des vidéos existantes échouée');
      })
      // Puis sauvegarde en base de tout ce qui est encore sur le disque : le
      // prochain redéploiement n'effacera plus rien.
      .then(() => backfillStoredFiles())
      .catch(err => {
        logger.warn({ err }, 'Sauvegarde en base des uploads existants échouée');
      })
      // Aperçus des vidéos déjà publiées (+ réencodage des trop lourdes).
      .then(() => backfillVideoPosters())
      .catch(err => {
        logger.warn({ err }, 'Aperçus des vidéos existantes échoués');
      });
  })
  .catch(err => {
    logger.error({ err }, 'Migrations failed');
  });
