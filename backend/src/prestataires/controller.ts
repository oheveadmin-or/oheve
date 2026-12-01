import { Request, Response } from 'express';

import { EVENT_TYPES, PrestatairesRepository, PrestaProfileRow, sanitizeContactEmail, sanitizeEventTypes, sanitizeWeddingServices, viewerEventType } from './repository';

const repo = new PrestatairesRepository();

/**
 * Les photos sont stockées avec seulement leur `filename` (la colonne `url`
 * en base est vide) : on reconstruit l'URL absolue à partir du host courant,
 * comme le fait PhotosController, pour que la photo de couverture s'affiche
 * dans le répertoire et sur la fiche côté client.
 */
function withCoverUrl<T extends PrestaProfileRow>(req: Request, row: T): T {
  if (row.cover_filename) {
    const protocol = req.headers['x-forwarded-proto'] ?? req.protocol;
    const host = req.headers['x-forwarded-host'] ?? req.get('host');
    row.cover_url = `${protocol}://${host}/uploads/photos/${row.cover_filename}`;
  }
  return row;
}

export class PrestatairesController {

  async upsertProfile(req: Request, res: Response) {
    const userId = req.auth!.sub;
    if (req.auth!.role !== 'prestataire' && req.auth!.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Réservé aux prestataires' });
    }
    const { business_name, category, description, location_city, location_country,
            price_min, price_max, price_range, phone, website_url, instagram_url } = req.body;
    if (!business_name || !category) {
      return res.status(400).json({ success: false, message: 'Nom et catégorie requis' });
    }
    const event_types = sanitizeEventTypes(req.body.event_types);
    if (event_types && event_types.length === 0) {
      return res.status(400).json({ success: false, message: 'Choisissez au moins un type d\'événement' });
    }
    const wedding_services = sanitizeWeddingServices(req.body.wedding_services);
    const contact_email = sanitizeContactEmail(req.body.contact_email);
    if (typeof req.body.contact_email === 'string' && req.body.contact_email.trim() && !contact_email) {
      return res.status(400).json({ success: false, message: 'Adresse email de contact invalide' });
    }
    try {
      const profile = await repo.upsert(userId, {
        business_name, category, description, location_city,
        location_country, price_min, price_max, price_range, phone, website_url, instagram_url,
        event_types,
        // Liste vide = rien de valide envoyé → inchangé
        wedding_services: wedding_services?.length ? wedding_services : undefined,
        contact_email,
      });
      return res.status(200).json({ success: true, data: profile });
    } catch (err) {
      console.error('Erreur upsert prestataire:', err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  async getMyProfile(req: Request, res: Response) {
    try {
      const profile = await repo.findByUserId(req.auth!.sub);
      if (!profile) return res.status(404).json({ success: false, message: 'Profil introuvable' });
      return res.status(200).json({ success: true, data: withCoverUrl(req, profile) });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  async getById(req: Request, res: Response) {
    const userId = parseInt(req.params.userId, 10);
    try {
      const profile = await repo.findByUserId(userId);
      if (!profile) return res.status(404).json({ success: false, message: 'Prestataire introuvable' });
      return res.status(200).json({ success: true, data: withCoverUrl(req, profile) });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  /** Enregistre une vue du profil (uniquement quand un autre utilisateur le consulte). */
  async recordView(req: Request, res: Response) {
    const userId = parseInt(req.params.userId, 10);
    if (Number.isNaN(userId)) {
      return res.status(400).json({ success: false, message: 'Identifiant invalide' });
    }
    try {
      // On ne compte pas les vues du prestataire sur son propre profil
      if (req.auth?.sub === userId) {
        return res.status(200).json({ success: true, data: { counted: false } });
      }
      const views = await repo.incrementViews(userId);
      return res.status(200).json({ success: true, data: { counted: views !== null, profile_views: views } });
    } catch (err) {
      console.error('recordView:', err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }

  async list(req: Request, res: Response) {
    const { category, city, limit, offset } = req.query;
    try {
      // ?event_type=… explicite, sinon l'événement du compte client connecté.
      const explicit = String(req.query.event_type ?? '');
      const eventType = EVENT_TYPES.includes(explicit) ? explicit : await viewerEventType(req.auth?.sub);
      const items = await repo.list(
        category as string | undefined,
        city as string | undefined,
        parseInt(limit as string) || 50,
        parseInt(offset as string) || 0,
        false,
        eventType,
      );
      return res.status(200).json({ success: true, data: items.map((it) => withCoverUrl(req, it)) });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Erreur' });
    }
  }
}
