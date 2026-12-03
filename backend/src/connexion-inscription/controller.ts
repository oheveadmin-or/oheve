import bcrypt from 'bcrypt';
import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import { sendOtpEmail, sendResetEmail } from '../utils/mailer';

import {
  BOUTIQUE_SOON_MESSAGE,
  isAdminEmail,
  isBoutiqueSignupOpen,
  sanitizeAssignedRole,
} from '../auth/admin';
import { ensureAndGetRole } from '../auth/resolveUserRole';
import {
  UserRole,
  generateRefreshToken,
  refreshTokenExpiresAt,
  signAccessToken,
  verifyAccessToken,
} from '../auth/jwt';
import {
  isGoogleVerifyConfigured,
  isSupabaseVerifyConfigured,
  verifyAppleIdentityToken,
  verifyGoogleIdToken,
  verifySupabaseAccessToken,
} from '../auth/socialVerify';
import { avatarPublicUrl, mimeForFile, saveAvatar } from '../avatars/avatarStore';
import { isPlaceholderEmail, visibleEmail } from '../auth/username';
import { ConnexionInscriptionRepository } from './repository';

// 10 rounds (minimum OWASP) : 12 prenait >1 s sur le vCPU partagé Railway et
// ralentissait sensiblement connexion + inscription. bcrypt.compare accepte
// les anciens hashes en 12 rounds sans migration.
const SALT_ROUNDS = 10;
const MIN_PWD = 8;
const repo = new ConnexionInscriptionRepository();

const EVENT_TYPES = ['mariage', 'bar_mitsva', 'bat_mitsva', 'brit_mila', 'halake'];
/** Type d'événement accepté, sinon null (= mariage). */
function sanitizeEventType(v: unknown): string | null {
  return typeof v === 'string' && EVENT_TYPES.includes(v) ? v : null;
}
/** Liste de clés de prestataires : courtes chaînes alphanumériques, 30 max. */
function sanitizeProviderKeys(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  return Array.from(new Set(v.filter((k): k is string => typeof k === 'string' && /^[a-z_]{1,30}$/.test(k)))).slice(0, 30);
}

function calcBudgetTotal(user: { budget_mode?: string; budget_global?: number; budget_categories?: unknown }): number | undefined {
  if (user.budget_mode === 'global' && user.budget_global != null) return Number(user.budget_global);
  if (user.budget_mode === 'categories' && user.budget_categories) {
    const c = user.budget_categories as { photographe?: number; salle?: number; traiteurs?: number };
    return (Number(c.photographe) || 0) + (Number(c.salle) || 0) + (Number(c.traiteurs) || 0);
  }
  return undefined;
}

export class ConnexionInscriptionController {

  // ── POST /send-otp ─────────────────────────────────────────────────────────
  async sendOtp(req: Request, res: Response) {
    const { email, purpose = 'inscription' } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email requis' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'Adresse email invalide' });
    }
    try {
      // Bloquer l'inscription si l'email est déjà utilisé
      if (purpose === 'inscription') {
        const existing = await repo.findByEmail(normalizedEmail);
        if (existing) {
          return res.status(409).json({ success: false, message: 'Cet email est déjà inscrit. Connecte-toi ou utilise un autre email.' });
        }
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min
      await repo.saveOtp(normalizedEmail, code, purpose, expiresAt);

      console.log(`\n📧 OTP pour ${normalizedEmail} : ${code} (valable 10 min)\n`);
      if (process.env.RESEND_API_KEY) {
        sendOtpEmail(normalizedEmail, code).catch(err => {
          console.error('Resend error (non-bloquant):', {
            message: err?.message,
            name: err?.name,
            statusCode: err?.statusCode,
            response: err?.response,
            body: JSON.stringify(err),
          });
        });
      } else {
        console.warn('⚠️  RESEND_API_KEY manquante — OTP non envoyé par email');
      }
      return res.status(200).json({ success: true, message: 'Code OTP envoyé' });
    } catch (err) {
      console.error('Erreur sendOtp:', err);
      return res.status(500).json({ success: false, message: "Erreur envoi OTP" });
    }
  }

  // ── POST /inscription ──────────────────────────────────────────────────────
  async inscription(req: Request, res: Response) {
    const { email, nom, prenom, mot_de_passe, role, otp_code, bride_name, groom_name } = req.body;
    const eventType = sanitizeEventType(req.body.event_type);
    const userRole: UserRole = (['client', 'prestataire', 'boutique'] as UserRole[]).includes(role) ? role : 'client';
    // Comptes Boutique en « coming soon » : inscription refusée tant que
    // BOUTIQUE_SIGNUP_ENABLED n'est pas activée.
    if (userRole === 'boutique' && !isBoutiqueSignupOpen()) {
      return res.status(403).json({ success: false, message: BOUTIQUE_SOON_MESSAGE, boutique_soon: true });
    }
    const isClient = userRole === 'client';
    // Mariage : bride/groom = prénoms des mariés. Bar/Bat Mitsva, Brit Mila :
    // bride = prénom de l'enfant (facultatif pour une Brit Mila), groom = nom de famille.
    const isWeddingEvent = !eventType || eventType === 'mariage';
    const effectiveBride = isClient ? String(bride_name ?? prenom ?? '').trim() : '';
    const effectiveGroom = isClient ? String(groom_name ?? nom ?? '').trim() : '';
    const effectiveNom = isClient ? effectiveGroom : String(nom ?? '').trim();
    const effectivePrenom = isClient ? (effectiveBride || (isWeddingEvent ? '' : effectiveGroom)) : String(prenom ?? '').trim();

    if (!email || !mot_de_passe) {
      return res.status(400).json({ success: false, message: 'Email et mot de passe requis' });
    }
    if (!effectiveNom || !effectivePrenom) {
      return res.status(400).json({ success: false, message: 'Tous les champs sont requis' });
    }
    if (isClient && isWeddingEvent && (!effectiveBride || !effectiveGroom)) {
      return res.status(400).json({ success: false, message: 'Les prénoms des deux mariés sont requis' });
    }
    if (isClient && !isWeddingEvent && !effectiveGroom) {
      return res.status(400).json({ success: false, message: 'Le nom de famille est requis' });
    }
    if (String(mot_de_passe).length < MIN_PWD) {
      return res.status(400).json({ success: false, message: `Mot de passe min. ${MIN_PWD} caractères` });
    }
    if (!otp_code) {
      return res.status(400).json({ success: false, message: 'Code de vérification requis' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    let finalRole: UserRole = userRole;
    if (isAdminEmail(normalizedEmail)) finalRole = 'admin';

    try {
      const otpValid = await repo.verifyOtp(normalizedEmail, String(otp_code), 'inscription');
      if (!otpValid) {
        return res.status(400).json({ success: false, message: 'Code de vérification incorrect ou expiré' });
      }

      const hash = await bcrypt.hash(String(mot_de_passe), SALT_ROUNDS);
      const user = await repo.createUser(
        normalizedEmail,
        effectiveNom,
        effectivePrenom,
        hash,
        finalRole,
        isClient ? { bride_name: effectiveBride, groom_name: effectiveGroom, event_type: eventType } : undefined,
      );
      const effectiveRole = await ensureAndGetRole(user.id, user.email, user.role);

      const accessToken = signAccessToken(user.id, user.email, effectiveRole);
      const refreshToken = generateRefreshToken();
      await repo.saveRefreshToken(user.id, refreshToken, refreshTokenExpiresAt(), req.headers['user-agent']);

      return res.status(201).json({
        success: true,
        message: 'Inscription réussie',
        data: { ...user, role: effectiveRole, accessToken, refreshToken },
      });
    } catch (err: unknown) {
      if ((err as { code?: string }).code === '23505') {
        return res.status(409).json({ success: false, message: 'Cet email est déjà inscrit' });
      }
      console.error('Erreur inscription:', err);
      return res.status(500).json({ success: false, message: "Erreur lors de l'inscription" });
    }
  }

  // ── POST /connexion ────────────────────────────────────────────────────────
  async connexion(req: Request, res: Response) {
    // `email` = email OU identifiant (comptes prestataires créés par l'admin).
    const { email, mot_de_passe } = req.body;
    if (!email || !mot_de_passe) {
      return res.status(400).json({ success: false, message: 'Email (ou identifiant) et mot de passe requis' });
    }
    try {
      const user = await repo.findByLogin(String(email).trim().toLowerCase());
      if (!user || !user.is_active) {
        // Cas 2 : email inconnu → l'app propose la création de compte
        return res.status(401).json({
          success: false,
          code: 'EMAIL_NOT_FOUND',
          message: String(email).includes('@')
            ? 'Aucun compte n\'existe avec cet email.'
            : 'Aucun compte n\'existe avec cet identifiant.',
        });
      }
      if (!user.mot_de_passe) {
        // Compte créé via Google/Apple, sans mot de passe
        const methods = await repo.getAuthMethods(user.id);
        const providers = methods.providers.map(p => p.provider === 'apple' ? 'Apple' : 'Google');
        return res.status(401).json({
          success: false,
          code: 'SOCIAL_ONLY',
          providers: methods.providers.map(p => p.provider),
          message: `Ce compte utilise ${providers.join(' / ') || 'une connexion sociale'}. Connecte-toi avec, puis ajoute un mot de passe depuis les réglages si tu veux.`,
        });
      }
      const ok = await bcrypt.compare(String(mot_de_passe), user.mot_de_passe);
      if (!ok) {
        return res.status(401).json({
          success: false,
          code: 'WRONG_PASSWORD',
          message: 'Mot de passe incorrect.',
        });
      }

      const effectiveRole = await ensureAndGetRole(user.id, user.email, user.role);
      const { mot_de_passe: _, ...safeUser } = user;
      const accessToken = signAccessToken(safeUser.id, safeUser.email, effectiveRole);
      const refreshToken = generateRefreshToken();
      await repo.saveRefreshToken(safeUser.id, refreshToken, refreshTokenExpiresAt(), req.headers['user-agent']);

      return res.status(200).json({
        success: true,
        message: 'Connexion réussie',
        data: {
          ...safeUser,
          email: visibleEmail(safeUser.email),
          role: effectiveRole,
          budget_total: calcBudgetTotal(safeUser),
          accessToken,
          refreshToken,
        },
      });
    } catch (err) {
      console.error('Erreur connexion:', err);
      return res.status(500).json({ success: false, message: 'Erreur lors de la connexion' });
    }
  }

  // ── POST /refresh ──────────────────────────────────────────────────────────
  async refresh(req: Request, res: Response) {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'refreshToken requis' });
    }
    try {
      const stored = await repo.findRefreshToken(refreshToken);
      if (!stored || stored.expires_at < new Date()) {
        return res.status(401).json({ success: false, message: 'Session expirée — reconnecte-toi' });
      }
      const user = await repo.findById(stored.user_id);
      if (!user || !user.is_active) {
        return res.status(401).json({ success: false, message: 'Compte désactivé' });
      }

      const effectiveRole = await ensureAndGetRole(user.id, user.email, user.role);

      // Sliding expiration : même token, validité prolongée. Pas de rotation —
      // si l'app était tuée avant d'avoir persisté un token tourné, l'ancien
      // était déjà supprimé côté serveur et la session devenait irrécupérable.
      await repo.touchRefreshToken(refreshToken, refreshTokenExpiresAt());
      const accessToken = signAccessToken(user.id, user.email, effectiveRole);

      return res.status(200).json({
        success: true,
        data: {
          accessToken,
          refreshToken,
          role: effectiveRole,
          id: user.id,
          // Compte à identifiant sans email : jamais l'adresse technique
          // « …@identifiant.oheve » (l'app l'affichait dans le profil).
          email: visibleEmail(user.email),
          nom: user.nom,
          prenom: user.prenom,
        },
      });
    } catch (err) {
      console.error('Erreur refresh:', err);
      return res.status(500).json({ success: false, message: 'Erreur lors du renouvellement de session' });
    }
  }

  // ── POST /logout ───────────────────────────────────────────────────────────
  async logout(req: Request, res: Response) {
    const { refreshToken, allDevices } = req.body;
    try {
      if (allDevices && req.auth?.sub) {
        await repo.deleteAllRefreshTokens(req.auth.sub);
      } else if (refreshToken) {
        await repo.deleteRefreshToken(refreshToken);
      }
      return res.status(200).json({ success: true, message: 'Déconnecté' });
    } catch (err) {
      console.error('Erreur logout:', err);
      return res.status(500).json({ success: false, message: 'Erreur lors de la déconnexion' });
    }
  }

  // ── GET /me ────────────────────────────────────────────────────────────────
  async me(req: Request, res: Response) {
    try {
      const user = await repo.findById(req.auth!.sub);
      if (!user) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      const effectiveRole = await ensureAndGetRole(user.id, user.email, user.role);
      return res.status(200).json({
        success: true,
        data: { ...user, email: visibleEmail(user.email), role: effectiveRole, budget_total: calcBudgetTotal(user) },
      });
    } catch (err) {
      console.error('Erreur me:', err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  // ── PATCH /profile ─────────────────────────────────────────────────────────
  async updateProfile(req: Request, res: Response) {
    const { nom, prenom, phone, avatar_url, role, bride_name, groom_name, date_mariage } = req.body;
    const event_type = req.body.event_type !== undefined ? sanitizeEventType(req.body.event_type) : undefined;
    const needed_providers = req.body.needed_providers !== undefined
      ? sanitizeProviderKeys(req.body.needed_providers)
      : undefined;
    try {
      // Role update: update in DB then issue fresh tokens
      if (role) {
        if (role === 'boutique' && !isBoutiqueSignupOpen()) {
          return res.status(403).json({ success: false, message: BOUTIQUE_SOON_MESSAGE, boutique_soon: true });
        }
        const me = await repo.findById(req.auth!.sub);
        if (!me) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
        const safeRole = sanitizeAssignedRole(me.email, role);
        if (!safeRole || safeRole === 'admin') {
          return res.status(403).json({ success: false, message: 'Rôle invalide ou non autorisé' });
        }
        const updated = await repo.updateRole(req.auth!.sub, safeRole);
        if (!updated) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
        const accessToken = signAccessToken(updated.id, updated.email, updated.role);
        const refreshToken = generateRefreshToken();
        await repo.saveRefreshToken(updated.id, refreshToken, refreshTokenExpiresAt(), req.headers['user-agent']);
        return res.status(200).json({ success: true, data: { ...updated, accessToken, refreshToken } });
      }
      const updated = await repo.updateProfile(req.auth!.sub, {
        nom, prenom, phone, avatar_url, bride_name, groom_name, event_type, needed_providers,
        date_mariage: date_mariage !== undefined ? (date_mariage || null) : undefined,
      });
      if (!updated) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      return res.status(200).json({ success: true, data: updated });
    } catch (err) {
      console.error('Erreur updateProfile:', err);
      return res.status(500).json({ success: false, message: 'Erreur mise à jour profil' });
    }
  }

  // ── PATCH /date-mariage ────────────────────────────────────────────────────
  async mettreAJourDateMariage(req: Request, res: Response) {
    const { date_mariage } = req.body;
    if (!date_mariage) {
      return res.status(400).json({ success: false, message: 'date_mariage requis' });
    }
    try {
      const r = await repo.updateDateMariage(req.auth!.sub, date_mariage);
      if (r.rowCount === 0) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      return res.status(200).json({ success: true, message: 'Date enregistrée', data: r.rows[0] });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  // ── PATCH /budget ──────────────────────────────────────────────────────────
  async mettreAJourBudget(req: Request, res: Response) {
    const { budget_mode, budget_global, budget_categories } = req.body;
    if (!budget_mode) {
      return res.status(400).json({ success: false, message: 'budget_mode requis' });
    }
    try {
      if (budget_mode === 'global') {
        const montant = parseFloat(budget_global) || 0;
        const r = await repo.updateBudgetGlobal(req.auth!.sub, montant);
        if (r.rowCount === 0) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
        return res.status(200).json({ success: true, data: { ...r.rows[0], budget_total: montant } });
      }
      if (budget_mode === 'categories') {
        const cat = budget_categories || {};
        const photographe = parseFloat(cat.photographe) || 0;
        const salle = parseFloat(cat.salle) || 0;
        const traiteurs = parseFloat(cat.traiteurs) || 0;
        const r = await repo.updateBudgetCategories(req.auth!.sub, { photographe, salle, traiteurs });
        if (r.rowCount === 0) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
        return res.status(200).json({ success: true, data: { ...r.rows[0], budget_total: photographe + salle + traiteurs } });
      }
      return res.status(400).json({ success: false, message: 'Mode invalide' });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  // ── PATCH /wedding-location ────────────────────────────────────────────────
  async mettreAJourWeddingLocation(req: Request, res: Response) {
    const { wedding_location_type, wedding_city, wedding_country, wedding_lat, wedding_lng, wedding_address } = req.body;
    if (!wedding_location_type) {
      return res.status(400).json({ success: false, message: 'wedding_location_type requis' });
    }
    if (!['city', 'address', 'unknown'].includes(wedding_location_type)) {
      return res.status(400).json({ success: false, message: 'Type invalide' });
    }
    try {
      const r = await repo.updateWeddingLocation(req.auth!.sub, {
        wedding_location_type,
        wedding_city: wedding_location_type === 'city' ? wedding_city : null,
        wedding_country: wedding_location_type === 'city' ? wedding_country : null,
        wedding_lat: wedding_location_type === 'city' ? wedding_lat : null,
        wedding_lng: wedding_location_type === 'city' ? wedding_lng : null,
        wedding_address: wedding_location_type === 'address' ? wedding_address?.trim() : null,
      });
      if (r.rowCount === 0) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      return res.status(200).json({ success: true, data: r.rows[0] });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  /**
   * Vérifie l'identité sociale côté serveur.
   * Renvoie l'identité vérifiée, ou null si aucun token n'est fourni (anciens
   * builds de l'app) — toléré tant que SOCIAL_AUTH_REQUIRE_VERIFIED n'est pas
   * activé, avec un warning en log.
   */
  private async verifySocialIdentity(req: Request): Promise<
    | { ok: true; identity: { providerUserId: string; email: string | null } | null }
    | { ok: false; status: number; message: string }
  > {
    const { provider, identity_token, google_id_token, supabase_access_token } = req.body;
    try {
      if (provider === 'apple' && identity_token) {
        const v = await verifyAppleIdentityToken(String(identity_token));
        return { ok: true, identity: v };
      }
      // Google natif (builds actuels) : id_token vérifié contre les clés Google
      if (provider === 'google' && google_id_token && isGoogleVerifyConfigured()) {
        const v = await verifyGoogleIdToken(String(google_id_token));
        return { ok: true, identity: v };
      }
      // Google legacy (anciens builds via Supabase OAuth)
      if (provider === 'google' && supabase_access_token && isSupabaseVerifyConfigured()) {
        const v = await verifySupabaseAccessToken(String(supabase_access_token));
        return { ok: true, identity: v };
      }
    } catch (err) {
      console.error(`Vérification ${provider} échouée:`, (err as Error).message);
      return { ok: false, status: 401, message: 'Identité sociale invalide — reconnecte-toi.' };
    }
    if (process.env.SOCIAL_AUTH_REQUIRE_VERIFIED === 'true') {
      return { ok: false, status: 401, message: 'Version de l\'app obsolète — mets-la à jour pour te connecter.' };
    }
    console.warn(`⚠️  /social ${provider} sans token vérifiable — identité NON vérifiée (legacy). ` +
      `Configure SUPABASE_URL + SUPABASE_ANON_KEY et active SOCIAL_AUTH_REQUIRE_VERIFIED=true.`);
    return { ok: true, identity: null };
  }

  // ── POST /social ───────────────────────────────────────────────────────────
  async socialAuth(req: Request, res: Response) {
    const { provider, provider_user_id, email, nom, prenom, avatar_url } = req.body;
    if (!provider || !['google', 'apple'].includes(provider)) {
      return res.status(400).json({ success: false, message: 'Provider invalide' });
    }
    try {
      const verified = await this.verifySocialIdentity(req);
      if (!verified.ok) {
        return res.status(verified.status).json({ success: false, message: verified.message });
      }
      // L'identité vérifiée (token) prime toujours sur ce que le client déclare
      const providerId = verified.identity?.providerUserId ?? String(provider_user_id ?? '');
      const verifiedEmail = verified.identity ? verified.identity.email : (email ? String(email).trim().toLowerCase() : null);
      if (!providerId) {
        return res.status(400).json({ success: false, message: 'provider_user_id requis' });
      }

      const user = await repo.findOrCreateSocialUser({
        email: verifiedEmail,
        nom: (nom ?? '').trim(),
        prenom: (prenom ?? '').trim(),
        provider,
        providerId,
        avatarUrl: avatar_url,
      });
      const effectiveRole = await ensureAndGetRole(user.id, user.email, user.role);
      const accessToken = signAccessToken(user.id, user.email, effectiveRole);
      const refreshToken = generateRefreshToken();
      await repo.saveRefreshToken(user.id, refreshToken, refreshTokenExpiresAt(), req.headers['user-agent']);
      return res.status(200).json({
        success: true,
        message: 'Connexion réussie',
        data: {
          ...user,
          role: effectiveRole,
          budget_total: calcBudgetTotal(user),
          accessToken,
          refreshToken,
          isNew: user.isNew,
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'NO_EMAIL') {
        return res.status(400).json({ success: false, message: 'Impossible de récupérer ton email — réessaie.' });
      }
      console.error('Erreur social auth:', err);
      return res.status(500).json({ success: false, message: "Erreur lors de la connexion sociale" });
    }
  }

  // ── GET /auth-methods ──────────────────────────────────────────────────────
  async authMethods(req: Request, res: Response) {
    try {
      const methods = await repo.getAuthMethods(req.auth!.sub);
      return res.status(200).json({
        success: true,
        data: { has_password: methods.hasPassword, providers: methods.providers },
      });
    } catch (err) {
      console.error('Erreur authMethods:', err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  // ── POST /link-provider ────────────────────────────────────────────────────
  // Cas 7 : lier Google ou Apple au compte connecté.
  async linkProvider(req: Request, res: Response) {
    const { provider, provider_user_id, email } = req.body;
    if (!provider || !['google', 'apple'].includes(provider)) {
      return res.status(400).json({ success: false, message: 'Provider invalide' });
    }
    try {
      const verified = await this.verifySocialIdentity(req);
      if (!verified.ok) {
        return res.status(verified.status).json({ success: false, message: verified.message });
      }
      const providerId = verified.identity?.providerUserId ?? String(provider_user_id ?? '');
      const providerEmail = verified.identity ? verified.identity.email : (email ? String(email).trim().toLowerCase() : null);
      if (!providerId) {
        return res.status(400).json({ success: false, message: 'provider_user_id requis' });
      }

      const owner = await repo.findProviderOwner(provider, providerId);
      if (owner && owner !== req.auth!.sub) {
        return res.status(409).json({
          success: false,
          message: `Ce compte ${provider === 'apple' ? 'Apple' : 'Google'} est déjà associé à un autre profil.`,
        });
      }
      await repo.linkProvider(req.auth!.sub, provider, providerId, providerEmail);
      const methods = await repo.getAuthMethods(req.auth!.sub);
      return res.status(200).json({
        success: true,
        message: `${provider === 'apple' ? 'Apple' : 'Google'} lié à ton compte`,
        data: { has_password: methods.hasPassword, providers: methods.providers },
      });
    } catch (err) {
      console.error('Erreur linkProvider:', err);
      return res.status(500).json({ success: false, message: 'Erreur lors de la liaison' });
    }
  }

  // ── DELETE /providers/:provider ────────────────────────────────────────────
  // Cas 7 : délier une méthode — uniquement s'il en reste au moins une autre.
  async unlinkProvider(req: Request, res: Response) {
    const provider = String(req.params.provider ?? '');
    if (!['google', 'apple'].includes(provider)) {
      return res.status(400).json({ success: false, message: 'Provider invalide' });
    }
    try {
      const methods = await repo.getAuthMethods(req.auth!.sub);
      const remaining = (methods.hasPassword ? 1 : 0) +
        methods.providers.filter(p => p.provider !== provider).length;
      if (remaining === 0) {
        return res.status(400).json({
          success: false,
          message: 'Impossible de supprimer ta dernière méthode de connexion. Ajoute d\'abord un mot de passe.',
        });
      }
      const removed = await repo.unlinkProvider(req.auth!.sub, provider);
      if (!removed) {
        return res.status(404).json({ success: false, message: 'Cette méthode n\'est pas liée à ton compte' });
      }
      const updated = await repo.getAuthMethods(req.auth!.sub);
      return res.status(200).json({
        success: true,
        message: 'Méthode de connexion supprimée',
        data: { has_password: updated.hasPassword, providers: updated.providers },
      });
    } catch (err) {
      console.error('Erreur unlinkProvider:', err);
      return res.status(500).json({ success: false, message: 'Erreur lors de la suppression' });
    }
  }

  // ── POST /set-password ─────────────────────────────────────────────────────
  // Cas 7 : ajouter un mot de passe à un compte social (qui n'en a pas encore).
  async setPassword(req: Request, res: Response) {
    const { new_password } = req.body;
    if (!new_password) {
      return res.status(400).json({ success: false, message: 'Nouveau mot de passe requis' });
    }
    if (String(new_password).length < MIN_PWD) {
      return res.status(400).json({ success: false, message: `Mot de passe min. ${MIN_PWD} caractères` });
    }
    try {
      const methods = await repo.getAuthMethods(req.auth!.sub);
      if (methods.hasPassword) {
        return res.status(400).json({
          success: false,
          message: 'Ce compte a déjà un mot de passe — utilise "Changer le mot de passe".',
        });
      }
      const hash = await bcrypt.hash(String(new_password), SALT_ROUNDS);
      await repo.setPasswordById(req.auth!.sub, hash);
      return res.status(200).json({ success: true, message: 'Mot de passe ajouté — tu peux maintenant te connecter par email.' });
    } catch (err) {
      console.error('Erreur setPassword:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  }

  // ── POST /first-login ──────────────────────────────────────────────────────
  // Compte créé par l'admin (identifiant + mot de passe donné) : à la première
  // connexion le prestataire choisit SON mot de passe et ajoute son email, avec
  // lequel il pourra ensuite se connecter (l'identifiant reste valable).
  async firstLogin(req: Request, res: Response) {
    const { new_password, email } = req.body ?? {};
    if (String(new_password ?? '').length < MIN_PWD) {
      return res.status(400).json({ success: false, message: `Mot de passe : ${MIN_PWD} caractères minimum` });
    }
    const wanted = String(email ?? '').trim().toLowerCase();
    if (wanted) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(wanted) || isPlaceholderEmail(wanted)) {
        return res.status(400).json({ success: false, message: 'Email invalide' });
      }
      if (isAdminEmail(wanted)) {
        return res.status(400).json({ success: false, message: 'Cet email est réservé' });
      }
    }
    try {
      const me = await repo.findById(req.auth!.sub);
      if (!me) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      if (wanted && wanted !== me.email.toLowerCase()) {
        const taken = await repo.findByEmail(wanted);
        if (taken) {
          return res.status(409).json({ success: false, message: 'Un autre compte utilise déjà cet email' });
        }
      }
      const hash = await bcrypt.hash(String(new_password), SALT_ROUNDS);
      await repo.completeFirstLogin(me.id, hash, wanted || null);
      const updated = await repo.findById(me.id);
      if (!updated) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      // L'email fait partie du jeton : on en émet un nouveau.
      const effectiveRole = await ensureAndGetRole(updated.id, updated.email, updated.role);
      const accessToken = signAccessToken(updated.id, updated.email, effectiveRole);
      return res.status(200).json({
        success: true,
        message: 'Compte mis à jour',
        data: { ...updated, email: visibleEmail(updated.email), role: effectiveRole, accessToken },
      });
    } catch (err) {
      console.error('Erreur firstLogin:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  }

  // ── POST /avatar ───────────────────────────────────────────────────────────
  async uploadAvatar(req: Request, res: Response) {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Aucun fichier reçu' });
    }
    try {
      // Stockée en base : le disque du serveur est effacé à chaque déploiement.
      const data = await fs.promises.readFile(req.file.path);
      await saveAvatar(req.auth!.sub, data, mimeForFile(req.file.path, req.file.mimetype));
      try { fs.unlinkSync(req.file.path); } catch { /* ignoré */ }
      const avatarUrl = avatarPublicUrl(req, req.auth!.sub);
      const updated = await repo.updateProfile(req.auth!.sub, { avatar_url: avatarUrl });
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      }
      return res.status(200).json({ success: true, data: { avatar_url: avatarUrl } });
    } catch (err) {
      console.error('Erreur uploadAvatar:', err);
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch { /* ignoré */ } }
      return res.status(500).json({ success: false, message: "Erreur upload avatar" });
    }
  }

  // ── POST /forgot-password ──────────────────────────────────────────────────
  async forgotPassword(req: Request, res: Response) {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email requis' });
    }
    try {
      // Email OU identifiant (comptes prestataires créés par l'équipe) : avant,
      // un identifiant ne trouvait aucun compte → « code envoyé » mais rien reçu.
      const user = await repo.findByLogin(String(email).trim().toLowerCase());
      // On répond toujours succès pour ne pas révéler si le compte existe
      if (!user || !user.is_active) {
        return res.status(200).json({ success: true, message: 'Si ce compte existe, un code a été envoyé' });
      }
      if (isPlaceholderEmail(user.email)) {
        return res.status(400).json({
          success: false,
          code: 'NO_EMAIL',
          message: 'Ce compte n\'a pas encore d\'email : impossible d\'y envoyer un code. Contactez l\'équipe Oheve sur WhatsApp, elle vous redonnera un accès.',
        });
      }
      // Le code est rattaché à l'email RÉEL du compte (c'est là qu'il arrive).
      const normalizedEmail = user.email.trim().toLowerCase();
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min
      await repo.saveOtp(normalizedEmail, code, 'reset-password', expiresAt);
      if (process.env.RESEND_API_KEY) {
        await sendResetEmail(normalizedEmail, code, user.prenom);
      } else if (process.env.NODE_ENV !== 'production') {
        console.log(`\n🔑 Code reset pour ${normalizedEmail} : ${code} (15 min)\n`);
      }
      return res.status(200).json({ success: true, message: 'Si ce compte existe, un code a été envoyé' });
    } catch (err) {
      console.error('Erreur forgotPassword:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  }

  // ── POST /reset-password ───────────────────────────────────────────────────
  async resetPassword(req: Request, res: Response) {
    const { email, otp_code, new_password } = req.body;
    if (!email || !otp_code || !new_password) {
      return res.status(400).json({ success: false, message: 'Email, code et nouveau mot de passe requis' });
    }
    if (String(new_password).length < MIN_PWD) {
      return res.status(400).json({ success: false, message: `Mot de passe min. ${MIN_PWD} caractères` });
    }
    try {
      // Même résolution que forgot-password : l'identifiant tapé → email du compte.
      const owner = await repo.findByLogin(String(email).trim().toLowerCase());
      const normalizedEmail = (owner?.email ?? String(email)).trim().toLowerCase();
      const otpValid = await repo.verifyOtp(normalizedEmail, String(otp_code), 'reset-password');
      if (!otpValid) {
        return res.status(400).json({ success: false, message: 'Code incorrect ou expiré' });
      }
      const hash = await bcrypt.hash(String(new_password), SALT_ROUNDS);
      const updated = await repo.updatePassword(normalizedEmail, hash);
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Compte introuvable' });
      }
      // Invalider toutes les sessions pour sécurité
      await repo.deleteAllRefreshTokens(updated.id);
      return res.status(200).json({ success: true, message: 'Mot de passe réinitialisé avec succès' });
    } catch (err) {
      console.error('Erreur resetPassword:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  }

  // ── PATCH /change-password ─────────────────────────────────────────────────
  async changePassword(req: Request, res: Response) {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ success: false, message: 'Mot de passe actuel et nouveau requis' });
    }
    if (String(new_password).length < MIN_PWD) {
      return res.status(400).json({ success: false, message: `Nouveau mot de passe min. ${MIN_PWD} caractères` });
    }
    try {
      // findById ne lit volontairement PAS le hash (il alimente /me) : sans
      // cette relecture, tout compte email était pris pour un compte social.
      const byId = await repo.findById(req.auth!.sub);
      const user = byId ? await repo.findByEmail(byId.email) : null;
      if (!user) return res.status(404).json({ success: false, message: 'Utilisateur introuvable' });
      if (!user.mot_de_passe) {
        return res.status(400).json({ success: false, message: 'Compte social — aucun mot de passe à changer' });
      }
      const ok = await bcrypt.compare(String(current_password), user.mot_de_passe);
      if (!ok) {
        return res.status(401).json({ success: false, message: 'Mot de passe actuel incorrect' });
      }
      const hash = await bcrypt.hash(String(new_password), SALT_ROUNDS);
      await repo.updatePassword(user.email, hash);
      return res.status(200).json({ success: true, message: 'Mot de passe modifié avec succès' });
    } catch (err) {
      console.error('Erreur changePassword:', err);
      return res.status(500).json({ success: false, message: 'Erreur serveur' });
    }
  }

  // ── DELETE /me ────────────────────────────────────────────────────────────
  async deleteAccount(req: Request, res: Response) {
    try {
      const userId = req.auth!.sub;
      // Résilier l'abonnement Stripe avant la suppression (sinon un prestataire
      // supprimé continuerait d'être prélevé). Import différé pour éviter une
      // dépendance circulaire au chargement des modules. Les abonnements Apple
      // se résilient uniquement depuis les Réglages iOS (message côté app).
      const { cancelStripeSubOnAccountDeletion } = await import('../prestataire-subscription');
      // Compte principal d'un groupe : ses établissements sont supprimés avec lui
      // (abonnements Stripe résiliés), sinon leurs fiches resteraient orphelines.
      const { establishmentsOf } = await import('../prestataires/establishments');
      for (const etabId of await establishmentsOf(userId).catch(() => [] as number[])) {
        await cancelStripeSubOnAccountDeletion(etabId).catch((e) => console.error('résiliation établissement', etabId, e));
        await repo.deleteAllRefreshTokens(etabId);
        await repo.deleteAccount(etabId);
      }
      await cancelStripeSubOnAccountDeletion(userId);
      await repo.deleteAllRefreshTokens(userId);
      await repo.deleteAccount(userId);
      return res.status(200).json({ success: true, message: 'Compte supprimé définitivement' });
    } catch (err) {
      console.error('Erreur deleteAccount:', err);
      return res.status(500).json({ success: false, message: 'Erreur lors de la suppression du compte' });
    }
  }

  // ── GET /export ────────────────────────────────────────────────────────────
  async exportData(req: Request, res: Response) {
    try {
      const data = await repo.exportData(req.auth!.sub);
      return res.status(200).json({
        success: true,
        exported_at: new Date().toISOString(),
        data,
      });
    } catch (err) {
      console.error('Erreur exportData:', err);
      return res.status(500).json({ success: false, message: "Erreur lors de l'export" });
    }
  }

  // ── POST /create-admin (ADMIN_SECRET) ──────────────────────────────────────
  async createAdmin(req: Request, res: Response) {
    const adminSecret = process.env.ADMIN_SECRET?.trim();
    const { secret, email, nom, prenom, mot_de_passe } = req.body;
    if (!adminSecret || secret !== adminSecret) {
      return res.status(403).json({ success: false, message: 'Secret admin invalide' });
    }
    if (!email || !nom || !prenom || !mot_de_passe) {
      return res.status(400).json({ success: false, message: 'Tous les champs sont requis' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!isAdminEmail(normalizedEmail)) {
      return res.status(403).json({ success: false, message: 'Seul l\'email administrateur autorisé peut recevoir ce rôle' });
    }
    try {
      const hash = await bcrypt.hash(String(mot_de_passe), SALT_ROUNDS);
      const user = await repo.createUser(normalizedEmail, nom.trim(), prenom.trim(), hash, 'admin');
      return res.status(201).json({ success: true, message: 'Compte admin créé', data: { id: user.id, email: user.email, role: user.role } });
    } catch (err: unknown) {
      if ((err as { code?: string }).code === '23505') {
        return res.status(409).json({ success: false, message: 'Email déjà utilisé' });
      }
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }
}
