import { EVENT_TYPES, sqlCoversEvent, viewerEventType } from './repository';

/**
 * Fête dont on montre les reels :
 *  - ?event_type=all            → toutes les fêtes (aucun filtre)
 *  - ?event_type=bar_mitsva…    → les prestataires qui font cette fête
 *  - absent (anciennes versions) → l'événement du compte client connecté
 */
async function feedEventType(viewerUserId?: number, eventFilter?: string): Promise<string | null> {
  if (eventFilter === 'all') return null;
  if (eventFilter && EVENT_TYPES.includes(eventFilter)) return eventFilter;
  return viewerEventType(viewerUserId);
}
import { pool } from '../config/database';

export interface PhotoRow {
  id: number;
  prestataire_id: number;
  url: string;
  filename: string;
  is_cover: boolean;
  /** false = sur la fiche seulement, pas dans les reels. */
  in_feed?: boolean;
  caption?: string | null;
  media_type?: 'image' | 'video';
  created_at: string;
}

export class PhotosRepository {
  async findByPrestataire(prestataireId: number): Promise<PhotoRow[]> {
    const r = await pool.query(
      `SELECT * FROM prestataire_photos WHERE prestataire_id=$1 ORDER BY created_at DESC, id DESC`,
      [prestataireId]
    );
    return r.rows as PhotoRow[];
  }

  async insert(
    prestataireId: number,
    url: string,
    filename: string,
    caption?: string | null,
    mediaType: 'image' | 'video' = 'image',
    contentHash: string | null = null,
    inFeed = true,
  ): Promise<PhotoRow> {
    const hasCover = await pool.query(
      `SELECT 1 FROM prestataire_photos WHERE prestataire_id=$1 AND is_cover=true LIMIT 1`,
      [prestataireId]
    );
    // Une vidéo ne devient jamais couverture automatiquement (la couverture
    // est affichée comme image partout dans l'app).
    const isCover = hasCover.rowCount === 0 && mediaType === 'image';
    const r = await pool.query(
      `INSERT INTO prestataire_photos (prestataire_id, url, filename, is_cover, caption, media_type, content_hash, in_feed)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [prestataireId, url, filename, isCover, caption?.trim() || null, mediaType, contentHash, inFeed]
    );
    return r.rows[0] as PhotoRow;
  }

  /**
   * Suit le renommage d'un fichier sur le disque (`.mov` → `.mp4` après
   * optimisation vidéo). Les URLs servies sont construites à partir de
   * `filename` : sans cette mise à jour, la vidéo deviendrait un 404.
   */
  async renameFilename(oldName: string, newName: string): Promise<void> {
    await pool.query(
      `UPDATE prestataire_photos SET filename=$1 WHERE filename=$2`,
      [newName, oldName]
    );
  }

  async updateCaption(prestataireId: number, photoId: number, caption: string): Promise<PhotoRow | null> {
    const r = await pool.query(
      `UPDATE prestataire_photos SET caption=$1 WHERE id=$2 AND prestataire_id=$3 RETURNING *`,
      [caption.trim() || null, photoId, prestataireId]
    );
    return (r.rows[0] as PhotoRow) ?? null;
  }

  /**
   * Met `photoId` en couverture, en UNE requête. Avant : on retirait d'abord
   * toutes les couvertures puis on posait la nouvelle — si la photo n'existait
   * plus (supprimée depuis un autre écran), n'était pas à ce prestataire ou
   * était une vidéo, il se retrouvait SANS couverture. Renvoie false dans ces
   * cas, et rien n'est modifié.
   */
  async setCover(prestataireId: number, photoId: number): Promise<boolean> {
    if (!Number.isInteger(photoId) || photoId <= 0) return false;
    const r = await pool.query(
      `UPDATE prestataire_photos SET is_cover = (id = $2)
        WHERE prestataire_id = $1
          AND EXISTS (SELECT 1 FROM prestataire_photos
                       WHERE id = $2 AND prestataire_id = $1
                         AND COALESCE(media_type, 'image') = 'image')`,
      [prestataireId, photoId]
    );
    return (r.rowCount ?? 0) > 0;
  }

  /** Publie (true) ou retire (false) une photo des reels ; elle reste sur la fiche. */
  async setInFeed(prestataireId: number, photoId: number, inFeed: boolean): Promise<PhotoRow | null> {
    const r = await pool.query(
      `UPDATE prestataire_photos SET in_feed=$1 WHERE id=$2 AND prestataire_id=$3 RETURNING *`,
      [inFeed, photoId, prestataireId]
    );
    return (r.rows[0] as PhotoRow) ?? null;
  }

  async delete(prestataireId: number, photoId: number): Promise<PhotoRow | null> {
    const r = await pool.query(
      `DELETE FROM prestataire_photos WHERE id=$1 AND prestataire_id=$2 RETURNING *`,
      [photoId, prestataireId]
    );
    const deleted = r.rows[0] as PhotoRow | undefined;
    if (!deleted) return null;
    // Si on supprime la couverture, la prochaine IMAGE devient couverture
    // (jamais une vidéo : la couverture est affichée comme image).
    if (deleted.is_cover) {
      await pool.query(
        `UPDATE prestataire_photos SET is_cover=true
         WHERE id=(SELECT id FROM prestataire_photos
                   WHERE prestataire_id=$1 AND COALESCE(media_type,'image')='image'
                   ORDER BY created_at ASC LIMIT 1)`,
        [prestataireId]
      );
    }
    return deleted;
  }

  async findFeedPhotos(limit: number, offset: number, viewerUserId?: number, eventFilter?: string): Promise<(PhotoRow & { business_name: string; category: string; prenom: string; nom: string; like_count: number; comment_count: number; liked_by_me: boolean; caption?: string | null; location_city: string | null; rating: number | null; reviews_count: number | null; avatar_url: string | null; cover_filename: string | null })[]> {
    const r = await pool.query(
      `SELECT pp.id, pp.filename, pp.is_cover, pp.caption, pp.media_type, pp.created_at,
              p.business_name, p.category, p.location_city, p.rating::float AS rating, p.reviews_count,
              u.id AS user_id, u.prenom, u.nom, u.avatar_url,
              -- Photo de couverture du prestataire = sa photo ronde sur les reels
              (SELECT c.filename FROM prestataire_photos c
                WHERE c.prestataire_id = p.id AND COALESCE(c.media_type,'image')='image'
                ORDER BY c.is_cover DESC, c.created_at ASC LIMIT 1) AS cover_filename,
              COUNT(DISTINCT pl.id)::int AS like_count,
              COUNT(DISTINCT pc.id)::int AS comment_count,
              bool_or(pl2.user_id IS NOT NULL) AS liked_by_me
       FROM prestataire_photos pp
       JOIN prestataire_profiles p ON pp.prestataire_id = p.id
       JOIN users u ON p.user_id = u.id
       LEFT JOIN photo_likes pl ON pl.photo_id = pp.id
       LEFT JOIN photo_comments pc ON pc.photo_id = pp.id
       LEFT JOIN photo_likes pl2 ON pl2.photo_id = pp.id AND pl2.user_id = $3
       WHERE COALESCE(p.is_hidden, false) = false AND COALESCE(p.is_suspended, false) = false
         -- Photo gardée sur la fiche seulement (ex. couverture non publiée) → pas dans les reels
         AND COALESCE(pp.in_feed, true) = true
         -- Reels : un compte Bar Mitsva ne voit que les prestataires qui en font
         AND ($4::text IS NULL OR ${sqlCoversEvent('p', '$4')})
       GROUP BY pp.id, pp.caption, pp.media_type, p.id, p.business_name, p.category, p.location_city, p.rating, p.reviews_count, u.id, u.prenom, u.nom, u.avatar_url
       ORDER BY pp.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset, viewerUserId ?? 0, await feedEventType(viewerUserId, eventFilter)]
    );
    return r.rows;
  }

  /** Fiche publique d'un post pour la page de partage (aucune donnée sensible). */
  async findPublicById(photoId: number): Promise<{
    id: number; filename: string; caption: string | null; media_type: string | null;
    created_at: string; business_name: string; category: string; user_id: number;
    prenom: string; nom: string; like_count: number;
  } | null> {
    const r = await pool.query(
      `SELECT pp.id, pp.filename, pp.caption, pp.media_type, pp.created_at,
              p.business_name, p.category,
              u.id AS user_id, u.prenom, u.nom, u.avatar_url,
              -- Photo de couverture du prestataire = sa photo ronde sur les reels
              (SELECT c.filename FROM prestataire_photos c
                WHERE c.prestataire_id = p.id AND COALESCE(c.media_type,'image')='image'
                ORDER BY c.is_cover DESC, c.created_at ASC LIMIT 1) AS cover_filename,
              (SELECT COUNT(*)::int FROM photo_likes pl WHERE pl.photo_id = pp.id) AS like_count
       FROM prestataire_photos pp
       JOIN prestataire_profiles p ON pp.prestataire_id = p.id
       JOIN users u ON p.user_id = u.id
       WHERE pp.id = $1
         AND COALESCE(pp.in_feed, true) = true
         AND COALESCE(p.is_hidden, false) = false
         AND COALESCE(p.is_suspended, false) = false`,
      [photoId]
    );
    return r.rows[0] ?? null;
  }

  async toggleLike(photoId: number, userId: number): Promise<{ liked: boolean; like_count: number }> {
    const existing = await pool.query(`SELECT id FROM photo_likes WHERE photo_id=$1 AND user_id=$2`, [photoId, userId]);
    if (existing.rowCount && existing.rowCount > 0) {
      await pool.query(`DELETE FROM photo_likes WHERE photo_id=$1 AND user_id=$2`, [photoId, userId]);
    } else {
      await pool.query(`INSERT INTO photo_likes(photo_id, user_id) VALUES($1,$2) ON CONFLICT DO NOTHING`, [photoId, userId]);
    }
    const count = await pool.query(`SELECT COUNT(*)::int AS cnt FROM photo_likes WHERE photo_id=$1`, [photoId]);
    return { liked: !(existing.rowCount && existing.rowCount > 0), like_count: count.rows[0].cnt };
  }

  async addComment(photoId: number, userId: number, text: string): Promise<{ id: number; text: string; prenom: string; nom: string; created_at: string }> {
    const r = await pool.query(
      `INSERT INTO photo_comments(photo_id, user_id, text) VALUES($1,$2,$3) RETURNING id, text, created_at`,
      [photoId, userId, text.trim()]
    );
    const u = await pool.query(`SELECT prenom, nom FROM users WHERE id=$1`, [userId]);
    return { ...r.rows[0], prenom: u.rows[0]?.prenom ?? '', nom: u.rows[0]?.nom ?? '' };
  }

  async getComments(photoId: number): Promise<{ id: number; text: string; prenom: string; nom: string; created_at: string }[]> {
    const r = await pool.query(
      `SELECT pc.id, pc.text, pc.created_at, u.prenom, u.nom
       FROM photo_comments pc JOIN users u ON pc.user_id = u.id
       WHERE pc.photo_id = $1 ORDER BY pc.created_at ASC`,
      [photoId]
    );
    return r.rows;
  }

  /** Photo déjà présente chez ce prestataire avec la même empreinte de fichier. */
  async findByHash(prestataireId: number, contentHash: string): Promise<PhotoRow | null> {
    const r = await pool.query(
      `SELECT * FROM prestataire_photos WHERE prestataire_id=$1 AND content_hash=$2 LIMIT 1`,
      [prestataireId, contentHash]
    );
    return (r.rows[0] as PhotoRow) ?? null;
  }

  async findPrestataireIdByUserId(userId: number): Promise<number | null> {
    const r = await pool.query(
      `SELECT id FROM prestataire_profiles WHERE user_id=$1 LIMIT 1`,
      [userId]
    );
    return r.rows[0]?.id ?? null;
  }

  async countByPrestataire(prestataireId: number): Promise<number> {
    const r = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM prestataire_photos WHERE prestataire_id=$1`,
      [prestataireId]
    );
    return r.rows[0]?.cnt ?? 0;
  }

  async getUserSubscription(userId: number): Promise<{ role: string; subscription_plan: string | null; subscription_status: string | null; presta_sub_status: string | null } | null> {
    const r = await pool.query(
      `SELECT role, subscription_plan, subscription_status, presta_sub_status FROM users WHERE id=$1`,
      [userId]
    );
    return r.rows[0] ?? null;
  }
}
