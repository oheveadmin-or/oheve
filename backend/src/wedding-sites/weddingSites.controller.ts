import fs from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import { weddingSitesRepo } from './weddingSites.repository';
import { scheduleSiteSnapshot } from './sharePreview';
import { adaptPhotoWithGemini, buildAdaptPrompt, isPhotoAIEnabled } from './photoAdapt';
import { signBuilderToken } from '../auth/jwt';
import { reconcilePremiumFromStripe } from '../premium';
import { persistFile } from '../utils/persistent-uploads';
import { isModelAllowed, requestedStyle } from './modelAccess';

const EVENT_TYPES = ['mariage', 'bar_mitsva', 'bat_mitsva', 'brit_mila', 'halake'];

function rowToSite(
  row: Awaited<ReturnType<typeof weddingSitesRepo.findBySlug>>,
  opts: { includeAccessKey?: boolean } = {},
) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    // Clé privée : uniquement pour le propriétaire (jamais pour un visiteur)
    ...(opts.includeAccessKey ? { accessKey: row.access_key ?? null } : {}),
    coupleName: row.couple_name,
    groomName: row.groom_name,
    brideName: row.bride_name,
    date: row.date,
    time: row.time,
    city: row.city,
    venue: row.venue,
    welcomeText: row.welcome_text,
    mainText: row.main_text,
    language: row.language,
    theme: row.theme,
    sections: row.sections,
    content: row.content,
    rsvpForm: row.rsvp_form,
    inviteLinks: row.invite_links ?? [],
    hideSignature: row.hide_signature ?? false,
    // Type d'événement du compte propriétaire : décidé côté serveur, jamais
    // accepté du client (le builder ne l'envoie pas).
    eventType: EVENT_TYPES.includes(String(row.owner_event_type)) ? row.owner_event_type : 'mariage',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}


/** Message « site bloqué (premium) » adapté à l'événement du compte. */
const PREMIUM_BLOCKED: Record<string, string> = {
  bar_mitsva: 'Ce site de Bar Mitsva est momentanément indisponible. La famille doit activer Oheve Premium pour le publier.',
  bat_mitsva: 'Ce site de Bat Mitsva est momentanément indisponible. La famille doit activer Oheve Premium pour le publier.',
  brit_mila: 'Ce site de Brit Mila est momentanément indisponible. La famille doit activer Oheve Premium pour le publier.',
  halake: 'Ce site de Halaké est momentanément indisponible. La famille doit activer Oheve Premium pour le publier.',
};
export function premiumRequiredMessage(eventType?: string | null): string {
  return PREMIUM_BLOCKED[String(eventType ?? '')]
    ?? 'Ce site de mariage est momentanément indisponible. Les mariés doivent activer Oheve Premium pour le publier.';
}

const EVENT_LABEL: Record<string, string> = {
  mariage: 'un mariage', bar_mitsva: 'une Bar Mitsva', bat_mitsva: 'une Bat Mitsva', brit_mila: 'une Brit Mila', halake: 'une coupe de cheveux',
};

/**
 * Modèle réservé à un autre événement que celui du compte (ex. un faire-part
 * de Bar Mitsva sur un compte mariage) : refusé. Le modèle déjà enregistré sur
 * le site reste accepté (sites créés avant cette règle). Renvoie le message
 * d'erreur, ou null si le modèle est autorisé.
 */
async function forbiddenModel(req: Request, theme: unknown, currentStyle: string | null): Promise<string | null> {
  const style = requestedStyle(theme);
  const userId = req.auth?.sub ?? null;
  // L'équipe (admin) peut tout essayer
  if (!style || style === currentStyle || userId == null || req.auth?.role === 'admin') return null;
  const { eventType } = await weddingSitesRepo.ownerAccount(userId);
  if (isModelAllowed(style, eventType)) return null;
  const ev = EVENT_TYPES.includes(String(eventType)) ? String(eventType) : 'mariage';
  return `Ce modèle n'est pas disponible pour ${EVENT_LABEL[ev]}. Choisissez un modèle proposé pour votre événement.`;
}

export async function getMySites(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.auth?.sub;
    if (!userId) { res.status(401).json({ success: false, message: 'Authentification requise' }); return; }
    const [rows, owner] = await Promise.all([
      weddingSitesRepo.findByUserId(userId),
      weddingSitesRepo.ownerAccount(userId),
    ]);
    res.json({
      success: true,
      data: rows.map((r) => rowToSite(r, { includeAccessKey: true })),
      // Compte connecté : type d'événement + noms de l'inscription, pour
      // configurer et préremplir le builder d'un nouveau site.
      account: {
        eventType: EVENT_TYPES.includes(String(owner.eventType)) ? owner.eventType : 'mariage',
        brideName: owner.brideName,
        groomName: owner.groomName,
      },
    });
  } catch (err) {
    console.error('getMySites:', err);
    res.status(500).json({ success: false });
  }
}

/** Émet un jeton longue durée (30 j) pour la session du builder, à partir d'une
 *  session app authentifiée. L'app appelle cet endpoint puis passe le jeton
 *  retourné à la WebView via `?token=` — la session ne peut plus expirer au
 *  milieu d'une conception (upload photos, enregistrements). */
export async function issueBuilderToken(req: Request, res: Response): Promise<void> {
  try {
    const auth = req.auth;
    if (!auth?.sub) { res.status(401).json({ success: false, message: 'Authentification requise' }); return; }
    const token = signBuilderToken(auth.sub, auth.email, auth.role);
    res.json({ success: true, token });
  } catch (err) {
    console.error('issueBuilderToken:', err);
    res.status(500).json({ success: false });
  }
}

export async function getWeddingSiteBySlug(req: Request, res: Response): Promise<void> {
  try {
    const slug = String(req.params.slug ?? '').trim().toLowerCase();
    if (!slug) { res.status(404).json({ success: false }); return; }
    const row = await weddingSitesRepo.findBySlug(slug);
    if (!row) { res.status(404).json({ success: false, message: 'Non trouvé' }); return; }

    // Abonnement impayé → site public bloqué. Le propriétaire authentifié
    // (et l'admin) gardent l'accès pour continuer à éditer dans le builder.
    const isOwner = !!req.auth && (req.auth.sub === row.user_id || req.auth.role === 'admin');
    let premiumOk = isOwner || await weddingSitesRepo.isOwnerPremium(row);

    // Auto-réparation : site bloqué mais le propriétaire a peut-être déjà payé
    // (webhook Stripe manqué, ou paiement rattaché à un compte lié partageant le
    // même e-mail). On demande à Stripe et on débloque si un paiement premium
    // « succeeded » existe. La 1re visite du site publié suffit à le réparer.
    if (!premiumOk && row.user_id != null) {
      const repaired = await reconcilePremiumFromStripe(row.user_id);
      if (repaired) premiumOk = await weddingSitesRepo.isOwnerPremium(row);
    }

    if (!premiumOk) {
      res.status(403).json({
        success: false,
        code: 'PREMIUM_REQUIRED',
        message: premiumRequiredMessage(row.owner_event_type),
      });
      return;
    }

    // Accès privé : impossible de consulter un site en devinant son slug.
    // Il faut la clé partagée par les mariés (?k=<access_key>) ou un token
    // d'invitation du site. Le propriétaire authentifié passe sans clé.
    if (!isOwner) {
      const providedKey = String(req.query.k ?? '').trim();
      const inviteTokens = Array.isArray(row.invite_links)
        ? (row.invite_links as { token?: unknown }[])
            .map((l) => String(l?.token ?? '').trim())
            .filter(Boolean)
        : [];
      const keyOk =
        (!!row.access_key && providedKey === row.access_key) ||
        (!!providedKey && inviteTokens.includes(providedKey));
      if (!keyOk) {
        res.status(403).json({
          success: false,
          code: 'PRIVATE_LINK_REQUIRED',
          message: "Ce site de mariage est privé. Utilisez le lien d'invitation transmis par les mariés pour y accéder.",
        });
        return;
      }
    }

    res.json({ success: true, data: rowToSite(row, { includeAccessKey: isOwner }) });
  } catch (err) {
    console.error('getWeddingSiteBySlug:', err);
    res.status(500).json({ success: false });
  }
}

export async function checkSlugAvailable(req: Request, res: Response): Promise<void> {
  try {
    const slug = String(req.query.slug ?? '').trim().toLowerCase();
    const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : undefined;
    if (!slug) { res.json({ available: false }); return; }
    const exists = await weddingSitesRepo.checkSlugExists(slug, excludeId);
    res.json({ available: !exists });
  } catch (err) {
    console.error('checkSlugAvailable:', err);
    res.status(500).json({ available: false });
  }
}

export async function createWeddingSite(req: Request, res: Response): Promise<void> {
  try {
    const b = req.body as Record<string, unknown>;
    const userId = req.auth?.sub ?? null;
    const isAdmin = req.auth?.role === 'admin';

    // Limit to 1 site per authenticated user (admins exempt)
    if (userId && !isAdmin) {
      const count = await weddingSitesRepo.countByUserId(userId);
      if (count > 0) {
        res.status(403).json({ success: false, message: 'Vous avez déjà un site mariage. Un seul site est autorisé par compte.' });
        return;
      }
    }

    const slug = String(b.slug ?? '').trim().toLowerCase();
    if (!slug) { res.status(400).json({ success: false, message: 'slug requis' }); return; }

    const refused = await forbiddenModel(req, b.theme, null);
    if (refused) { res.status(403).json({ success: false, code: 'MODEL_NOT_ALLOWED', message: refused }); return; }

    const exists = await weddingSitesRepo.checkSlugExists(slug);
    if (exists) { res.status(409).json({ success: false, message: 'Slug déjà utilisé' }); return; }

    const row = await weddingSitesRepo.create({
      userId: userId ?? undefined,
      slug,
      coupleName: String(b.coupleName ?? ''),
      groomName: String(b.groomName ?? ''),
      brideName: String(b.brideName ?? ''),
      date: String(b.date ?? ''),
      time: String(b.time ?? ''),
      city: String(b.city ?? ''),
      venue: String(b.venue ?? ''),
      welcomeText: String(b.welcomeText ?? ''),
      mainText: String(b.mainText ?? ''),
      language: String(b.language ?? 'fr'),
      theme: b.theme ?? {},
      sections: b.sections ?? {},
      content: b.content ?? {},
      rsvpForm: b.rsvpForm ?? null,
      inviteLinks: b.inviteLinks ?? [],
      hideSignature: b.hideSignature === true,
    });

    res.status(201).json({ success: true, data: rowToSite(row, { includeAccessKey: true }) });
  } catch (err) {
    console.error('createWeddingSite:', err);
    res.status(500).json({ success: false });
  }
}

export async function uploadGalleryPhoto(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'Aucun fichier reçu' });
    return;
  }
  const protocol = req.headers['x-forwarded-proto'] ?? req.protocol;
  const host = req.headers['x-forwarded-host'] ?? req.get('host');
  res.status(201).json({
    success: true,
    data: { url: `${protocol}://${host}/uploads/photos/${req.file.filename}` },
  });
}

/** Musique de fond envoyée par le couple (morceau complet, pas d'extrait 30 s). */
export async function uploadWeddingMusic(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'Aucun fichier reçu' });
    return;
  }
  const protocol = req.headers['x-forwarded-proto'] ?? req.protocol;
  const host = req.headers['x-forwarded-host'] ?? req.get('host');
  res.status(201).json({
    success: true,
    data: { url: `${protocol}://${host}/uploads/music/${req.file.filename}` },
  });
}

/**
 * Ré-adapte une photo à l'ambiance du thème via l'IA (Gemini). Reçoit l'image
 * en multipart (champ `photo`), le `style` et une `palette` JSON optionnelle,
 * renvoie l'URL de la photo adaptée (sauvée dans uploads/photos).
 */
export async function adaptPhotoToTheme(req: Request, res: Response): Promise<void> {
  if (!isPhotoAIEnabled()) {
    res.status(501).json({
      success: false,
      message: "Adaptation IA indisponible — la clé serveur n'est pas configurée.",
    });
    return;
  }
  if (!req.file) {
    res.status(400).json({ success: false, message: 'Aucune image reçue' });
    return;
  }
  const style = typeof req.body.style === 'string' ? req.body.style : 'classic';
  let palette: { background?: string; text?: string; accent?: string } | undefined;
  if (typeof req.body.palette === 'string' && req.body.palette.trim()) {
    try { palette = JSON.parse(req.body.palette); } catch { /* palette optionnelle */ }
  }

  try {
    const prompt = buildAdaptPrompt(style, palette);
    const { data, mimeType } = await adaptPhotoWithGemini(
      req.file.buffer.toString('base64'),
      req.file.mimetype || 'image/jpeg',
      prompt,
    );
    const ext = mimeType.includes('png') ? '.png' : mimeType.includes('webp') ? '.webp' : '.jpg';
    const filename = `ai_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`;
    const dir = path.join(process.cwd(), 'uploads', 'photos');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), Buffer.from(data, 'base64'));
    await persistFile(path.join(dir, filename)).catch((err) => console.error('adaptPhotoToTheme persist:', err));

    const protocol = req.headers['x-forwarded-proto'] ?? req.protocol;
    const host = req.headers['x-forwarded-host'] ?? req.get('host');
    res.status(201).json({
      success: true,
      data: { url: `${protocol}://${host}/uploads/photos/${filename}` },
    });
  } catch (err) {
    console.error('adaptPhotoToTheme:', err);
    res.status(502).json({
      success: false,
      message: err instanceof Error ? err.message : "Échec de l'adaptation IA",
    });
  }
}

/**
 * Résout l'URL d'aperçu MP3 (30 s) d'une piste Deezer côté serveur.
 * Le front l'utilise en secours quand le JSONP api.deezer.com est bloqué
 * (CSP, réseau d'entreprise, WebView…). Réponse : { success, data: { url } }.
 */
export async function getDeezerPreview(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, message: 'ID de piste invalide' });
    return;
  }
  try {
    const r = await fetch(`https://api.deezer.com/track/${id}`, { signal: AbortSignal.timeout(8000) });
    const json = (await r.json()) as { preview?: string };
    if (json?.preview) {
      res.json({ success: true, data: { url: json.preview } });
      return;
    }
    res.status(404).json({ success: false, message: 'Aperçu indisponible pour cette piste' });
  } catch (err) {
    console.error('getDeezerPreview:', err);
    res.status(502).json({ success: false, message: 'Deezer injoignable' });
  }
}

export async function updateWeddingSite(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id ?? '').trim();
    const userId = req.auth?.sub ?? null;
    const b = req.body as Record<string, unknown>;

    if (requestedStyle(b.theme)) {
      const refused = await forbiddenModel(req, b.theme, await weddingSitesRepo.currentStyle(id, userId));
      if (refused) { res.status(403).json({ success: false, code: 'MODEL_NOT_ALLOWED', message: refused }); return; }
    }

    const row = await weddingSitesRepo.update(id, userId, {
      slug: typeof b.slug === 'string' ? b.slug : undefined,
      coupleName: typeof b.coupleName === 'string' ? b.coupleName : undefined,
      groomName: typeof b.groomName === 'string' ? b.groomName : undefined,
      brideName: typeof b.brideName === 'string' ? b.brideName : undefined,
      date: typeof b.date === 'string' ? b.date : undefined,
      time: typeof b.time === 'string' ? b.time : undefined,
      city: typeof b.city === 'string' ? b.city : undefined,
      venue: typeof b.venue === 'string' ? b.venue : undefined,
      welcomeText: typeof b.welcomeText === 'string' ? b.welcomeText : undefined,
      mainText: typeof b.mainText === 'string' ? b.mainText : undefined,
      language: typeof b.language === 'string' ? b.language : undefined,
      theme: b.theme,
      sections: b.sections,
      content: b.content,
      rsvpForm: b.rsvpForm,
      inviteLinks: b.inviteLinks,
      hideSignature: typeof b.hideSignature === 'boolean' ? b.hideSignature : undefined,
    });

    if (!row) { res.status(404).json({ success: false }); return; }
    scheduleSiteSnapshot(row.slug);
    res.json({ success: true, data: rowToSite(row, { includeAccessKey: true }) });
  } catch (err) {
    console.error('updateWeddingSite:', err);
    res.status(500).json({ success: false });
  }
}
