/**
 * PDF de « Mes démarches » (acte de naissance, ketouba des parents, livret…).
 *
 * Papiers PERSONNELS : contrairement aux brochures des prestataires, ils ne
 * passent jamais par /uploads (dossier public). Ils vivent en base et ne sont
 * servis qu'au compte qui les a déposés, jeton de connexion obligatoire.
 * Ni le back-office ni l'assistant IA ne les lisent, et leurs noms ne sont pas
 * journalisés. Supprimés en cascade avec le compte.
 */
import crypto from 'crypto';
import path from 'path';
import { NextFunction, Request, Response, Router } from 'express';
import multer from 'multer';

import { pool } from '../config/database';

export const CREATE_DEMARCHE_DOCUMENTS = `
  CREATE TABLE IF NOT EXISTS demarche_documents (
    id           SERIAL PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    demarche_id  VARCHAR(120),
    title        VARCHAR(120) NOT NULL,
    size         INTEGER NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    data         BYTEA NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;
export const INDEX_DEMARCHE_DOCUMENTS =
  'CREATE INDEX IF NOT EXISTS idx_demarche_documents_user ON demarche_documents(user_id)';

export const MAX_DEMARCHE_DOCUMENTS = 40;
const MAX_MO = 15;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MO * 1024 * 1024, files: 1 },
});

function recevoirPdf(req: Request, res: Response, next: NextFunction) {
  upload.single('document')(req, res, (err: unknown) => {
    if (!err) return next();
    const tropLourd = (err as { code?: string }).code === 'LIMIT_FILE_SIZE';
    return res.status(400).json({
      success: false,
      message: tropLourd ? `PDF trop lourd (${MAX_MO} Mo maximum)` : 'Envoi du PDF impossible',
    });
  });
}

function idValide(brut: string): number | null {
  const id = Number(brut);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

/** Express 4 n'attrape pas les rejets des handlers async. */
const sur =
  (nom: string, fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => {
    fn(req, res).catch((err) => {
      console.error(`demarcheDocuments.${nom}:`, (err as Error).message);
      if (!res.headersSent) res.status(500).json({ success: false, message: 'Erreur serveur' });
    });
  };

/** À monter derrière requireAuth, sur /api/planning/demarches/documents. */
export const demarcheDocumentRoutes = Router();

demarcheDocumentRoutes.get('/', sur('liste', async (req, res) => {
  const r = await pool.query(
    `SELECT id, demarche_id, title, size, created_at FROM demarche_documents
      WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
    [req.auth!.sub],
  );
  return res.json({ success: true, data: r.rows });
}));

demarcheDocumentRoutes.post('/', recevoirPdf, sur('ajout', async (req, res) => {
  const userId = req.auth!.sub;
  const buf = req.file?.buffer;
  if (!buf) return res.status(400).json({ success: false, message: 'Aucun PDF reçu' });
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    return res.status(400).json({ success: false, message: "Ce fichier n'est pas un PDF valide" });
  }
  const demarcheId =
    typeof req.body?.demarche_id === 'string' && req.body.demarche_id.trim()
      ? req.body.demarche_id.trim().slice(0, 120)
      : null;
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const doublon = await pool.query(
    `SELECT title FROM demarche_documents
      WHERE user_id = $1 AND content_hash = $2 AND demarche_id IS NOT DISTINCT FROM $3`,
    [userId, hash, demarcheId],
  );
  if (doublon.rowCount) {
    return res.status(409).json({
      success: false, duplicate: true, message: `Ce PDF est déjà ajouté ici (« ${doublon.rows[0].title} »).`,
    });
  }
  const nb = Number(
    (await pool.query('SELECT COUNT(*) FROM demarche_documents WHERE user_id = $1', [userId])).rows[0].count,
  );
  if (nb >= MAX_DEMARCHE_DOCUMENTS) {
    return res.status(403).json({
      success: false, message: `${MAX_DEMARCHE_DOCUMENTS} PDF maximum. Supprimez-en un pour en ajouter un autre.`,
    });
  }
  const saisi = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const nomFichier = path.basename(req.file!.originalname || '', '.pdf').trim();
  const title = (saisi || nomFichier || 'Document').slice(0, 120);
  const r = await pool.query(
    `INSERT INTO demarche_documents (user_id, demarche_id, title, size, content_hash, data)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, demarche_id, title, size, created_at`,
    [userId, demarcheId, title, buf.length, hash, buf],
  );
  return res.status(201).json({ success: true, data: r.rows[0] });
}));

demarcheDocumentRoutes.get('/:id/fichier', sur('lecture', async (req, res) => {
  const id = idValide(req.params.id);
  const r = id
    ? await pool.query<{ data: Buffer }>('SELECT data FROM demarche_documents WHERE id = $1 AND user_id = $2', [
        id, req.auth!.sub,
      ])
    : null;
  if (!r?.rows[0]) return res.status(404).json({ success: false, message: 'Document introuvable' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="document.pdf"');
  res.setHeader('Cache-Control', 'private, no-store');
  return res.send(r.rows[0].data);
}));

demarcheDocumentRoutes.delete('/:id', sur('suppression', async (req, res) => {
  const id = idValide(req.params.id);
  const r = id
    ? await pool.query('DELETE FROM demarche_documents WHERE id = $1 AND user_id = $2', [id, req.auth!.sub])
    : null;
  if (!r?.rowCount) return res.status(404).json({ success: false, message: 'Document introuvable' });
  return res.json({ success: true });
}));
