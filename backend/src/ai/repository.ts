/**
 * Historique de l'Assistant Oheve (table ai_messages).
 *
 * Une ligne par message affiché : la question de l'utilisateur, puis la
 * réponse de l'assistant avec ce qui s'est affiché dessous (cartes de
 * prestataires, carte « Ajouter / Pas maintenant », bouton « Ouvrir »).
 */
import { pool } from '../config/database';
import type { UiEvent } from './tools';

export const AI_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS ai_messages (
     id         SERIAL PRIMARY KEY,
     user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     role       VARCHAR(10) NOT NULL CHECK (role IN ('user','assistant')),
     content    TEXT NOT NULL DEFAULT '',
     ui         JSONB NOT NULL DEFAULT '[]',
     screen     VARCHAR(40),
     input_tokens  INTEGER,
     output_tokens INTEGER,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_ai_messages_user ON ai_messages(user_id, id)`,
  // « Nouvelle conversation » masque les messages sans les supprimer : la
  // limite quotidienne continue de les compter (sinon effacer = quota remis à zéro).
  `ALTER TABLE ai_messages ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY`,
  // Guide de bienvenue vu (mémorisé sur le compte : pas revu sur un autre téléphone).
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS has_seen_tour BOOLEAN NOT NULL DEFAULT false`,
];

export async function ensureAiSchema(): Promise<void> {
  for (const sql of AI_SCHEMA) await pool.query(sql);
}

export interface AiMessageRow {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  ui: UiEvent[];
  created_at: string;
}

export class AiRepository {
  /** Les `limit` derniers messages, du plus ancien au plus récent. */
  async history(userId: number, limit = 60): Promise<AiMessageRow[]> {
    const r = await pool.query(
      `SELECT id, role, content, ui, created_at FROM (
         SELECT id, role, content, ui, created_at FROM ai_messages
          WHERE user_id=$1 AND hidden=false ORDER BY id DESC LIMIT $2
       ) t ORDER BY id ASC`,
      [userId, limit],
    );
    return r.rows as AiMessageRow[];
  }

  async addUser(userId: number, content: string, screen: string | null): Promise<number> {
    const r = await pool.query(
      `INSERT INTO ai_messages (user_id, role, content, screen) VALUES ($1,'user',$2,$3) RETURNING id`,
      [userId, content, screen],
    );
    return r.rows[0].id as number;
  }

  async addAssistant(userId: number, content: string, ui: UiEvent[], usage: { input: number; output: number }): Promise<number> {
    const r = await pool.query(
      `INSERT INTO ai_messages (user_id, role, content, ui, input_tokens, output_tokens)
       VALUES ($1,'assistant',$2,$3::jsonb,$4,$5) RETURNING id`,
      [userId, content, JSON.stringify(ui), usage.input, usage.output],
    );
    return r.rows[0].id as number;
  }

  async delete(userId: number, id: number): Promise<void> {
    await pool.query(`DELETE FROM ai_messages WHERE id=$1 AND user_id=$2`, [id, userId]);
  }

  async clear(userId: number): Promise<void> {
    await pool.query(`UPDATE ai_messages SET hidden=true WHERE user_id=$1 AND hidden=false`, [userId]);
    // Les anciens messages masqués n'ont plus d'utilité au-delà de la journée.
    await pool.query(`DELETE FROM ai_messages WHERE user_id=$1 AND hidden=true AND created_at < NOW() - INTERVAL '2 days'`, [userId]);
  }

  async hasSeenTour(userId: number): Promise<boolean> {
    const r = await pool.query(`SELECT has_seen_tour FROM users WHERE id=$1`, [userId]);
    return r.rows[0]?.has_seen_tour === true;
  }

  async setSeenTour(userId: number, seen: boolean): Promise<void> {
    await pool.query(`UPDATE users SET has_seen_tour=$2 WHERE id=$1`, [userId, seen]);
  }

  /** Questions posées aujourd'hui (heure de Paris) : sert la limite quotidienne. */
  async countToday(userId: number): Promise<number> {
    const r = await pool.query(
      `SELECT COUNT(*)::int AS n FROM ai_messages
        WHERE user_id=$1 AND role='user'
          AND created_at >= (date_trunc('day', NOW() AT TIME ZONE 'Europe/Paris') AT TIME ZONE 'Europe/Paris')`,
      [userId],
    );
    return r.rows[0].n as number;
  }

  /**
   * Met à jour le statut d'une carte « Ajouter / Pas maintenant » (index dans `ui`),
   * pour qu'elle ne soit plus proposée à la réouverture du chat.
   */
  async setActionStatus(userId: number, messageId: number, index: number, status: 'done' | 'dismissed'): Promise<boolean> {
    const r = await pool.query(
      `UPDATE ai_messages
          SET ui = jsonb_set(ui, ARRAY[$5::text, 'status'], to_jsonb($4::text))
        WHERE id=$1 AND user_id=$2 AND role='assistant' AND hidden=false
          AND ui -> $3::int ->> 'type' = 'action_proposal'`,
      [messageId, userId, index, status, String(index)],
    );
    return (r.rowCount ?? 0) > 0;
  }
}
