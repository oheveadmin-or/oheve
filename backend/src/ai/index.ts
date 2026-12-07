/**
 * Assistant Oheve — routes /api/ai
 *
 *   POST   /api/ai/chat            { message, screen? } → réponse en streaming (SSE)
 *   GET    /api/ai/history         → messages enregistrés + quota du jour
 *   DELETE /api/ai/history         → nouvelle conversation
 *   PATCH  /api/ai/messages/:id/action { index, status } → carte confirmée / refusée
 *   GET    /api/ai/tour            → { seen } : guide de bienvenue déjà vu ?
 *   PUT    /api/ai/tour            { seen } → mémorise (ou remet à zéro avec « Revoir le guide »)
 *
 * La clé Anthropic reste côté serveur (ANTHROPIC_API_KEY sur Railway).
 * Le contexte du couple est relu en base à chaque message (context.ts).
 */
import Anthropic from '@anthropic-ai/sdk';
import { Request, Response, Router } from 'express';

import { pool } from '../config/database';
import { requireAuth } from '../middleware/requireAuth';
import { logger } from '../utils/logger';
import { loadWeddingContext } from './context';
import { buildSystemPrompt } from './prompt';
import { AiRepository, type AiMessageRow } from './repository';
import { ASSISTANT_TOOLS, runTool, toolStatusLabel, type UiEvent } from './tools';

const MODEL = process.env.AI_MODEL?.trim() || 'claude-opus-5-5';
const FREE_DAILY_LIMIT = Number(process.env.AI_FREE_DAILY_LIMIT) || 15;
/** Garde-fou anti-abus même en Premium (« illimité » pour un usage normal). */
const PREMIUM_DAILY_LIMIT = Number(process.env.AI_PREMIUM_DAILY_LIMIT) || 300;
const MAX_TOOL_ROUNDS = 6;
const HISTORY_FOR_MODEL = 30;
const MAX_MESSAGE_CHARS = 2000;
const SCREENS = new Set(['budget', 'invites', 'plan_de_table', 'taches', 'accueil', 'prestataires', 'site']);

let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic({ maxRetries: 2 });
  return client;
}

const repo = new AiRepository();
export const aiRoutes = Router();
aiRoutes.use(requireAuth);

/**
 * Express 4 ne rattrape pas les erreurs des routes async : sans ça, une base
 * indisponible laisserait l'appli attendre jusqu'au délai d'expiration.
 */
type Handler = (req: Request, res: Response) => Promise<void>;
const safe = (fn: Handler) => (req: Request, res: Response) => {
  fn(req, res).catch((err) => {
    logger.error({ err, path: req.path }, 'ai: erreur serveur');
    if (!res.headersSent) res.status(500).json({ success: false, message: "L'assistant est momentanément indisponible. Réessayez dans un instant." });
    else if (!res.writableEnded) res.end();
  });
};

// ── Utilitaires ──────────────────────────────────────────────────────────────

async function accountInfo(userId: number): Promise<{ role: string; premium: boolean; eventType: string | null } | null> {
  const r = await pool.query(`SELECT role, premium, event_type FROM users WHERE id=$1 AND is_active=true`, [userId]);
  const row = r.rows[0] as { role: string; premium: boolean | null; event_type: string | null } | undefined;
  return row ? { role: row.role, premium: row.premium === true, eventType: row.event_type || 'mariage' } : null;
}

function dailyLimit(premium: boolean): number {
  return premium ? PREMIUM_DAILY_LIMIT : FREE_DAILY_LIMIT;
}

/**
 * Ce que l'assistant a affiché sous sa réponse, en texte, pour qu'il s'en
 * souvienne au message suivant (« le 2e traiteur », « oui ajoute-les »).
 */
function uiSummary(ui: UiEvent[]): string {
  const parts: string[] = [];
  for (const ev of ui) {
    if (ev.type === 'prestataire_cards') {
      parts.push(`[Cartes affichées : ${ev.items.map((p, i) => `${i + 1}. ${p.business_name} (id ${p.id})`).join(', ')}]`);
    } else if (ev.type === 'action_proposal') {
      const st = ev.status === 'done' ? "acceptée et ajoutée par l'utilisateur" : ev.status === 'dismissed' ? "refusée par l'utilisateur" : 'sans réponse';
      parts.push(`[Carte proposée (${ev.action.type}) : ${ev.action.items.map((i) => i.title).join(' ; ')} — ${st}]`);
    } else if (ev.type === 'open_screen') {
      parts.push(`[Bouton affiché : ouvrir ${ev.label}]`);
    }
  }
  return parts.join('\n');
}

function toModelMessages(rows: AiMessageRow[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of rows) {
    const text = m.role === 'assistant' ? [m.content, uiSummary(m.ui ?? [])].filter(Boolean).join('\n\n') : m.content;
    if (!text.trim()) continue;
    if (out.length === 0 && m.role !== 'user') continue; // l'API exige un premier message utilisateur
    out.push({ role: m.role, content: text });
  }
  return out;
}

/**
 * Après une bascule sur le modèle de secours en cours de réponse, les blocs de
 * réflexion et d'outil d'avant le dernier bloc `fallback` ne se renvoient pas.
 */
function echoContent(content: Anthropic.Beta.BetaContentBlock[]): Anthropic.Beta.BetaContentBlockParam[] {
  const lastFallback = content.map((b) => b.type).lastIndexOf('fallback' as never);
  if (lastFallback <= 0) return content as unknown as Anthropic.Beta.BetaContentBlockParam[];
  return content.filter((b, i) =>
    i >= lastFallback || !['thinking', 'redacted_thinking', 'tool_use'].includes(b.type),
  ) as unknown as Anthropic.Beta.BetaContentBlockParam[];
}

// ── POST /chat ───────────────────────────────────────────────────────────────

aiRoutes.post('/chat', safe(async (req: Request, res: Response) => {
  const userId = req.auth!.sub;
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const screen = typeof req.body?.screen === 'string' && SCREENS.has(req.body.screen) ? req.body.screen : null;

  if (!message) { res.status(400).json({ success: false, message: 'Écrivez votre question.' }); return; }
  if (message.length > MAX_MESSAGE_CHARS) {
    res.status(400).json({ success: false, message: `Votre message est trop long (${MAX_MESSAGE_CHARS} caractères maximum).` });
    return;
  }

  const account = await accountInfo(userId);
  if (!account) { res.status(401).json({ success: false, message: 'Compte introuvable. Reconnectez-vous.' }); return; }
  if (account.role !== 'client' && account.role !== 'admin') {
    res.status(403).json({ success: false, message: "L'assistant est réservé aux familles pour le moment." });
    return;
  }
  const anthropic = getClient();
  if (!anthropic) {
    res.status(503).json({ success: false, code: 'AI_DISABLED', message: "L'assistant n'est pas encore disponible. Réessayez un peu plus tard." });
    return;
  }

  const limit = dailyLimit(account.premium);
  const used = await repo.countToday(userId);
  if (used >= limit) {
    res.status(429).json({
      success: false,
      code: 'AI_LIMIT',
      premium: account.premium,
      remaining: 0,
      message: account.premium
        ? "Vous avez beaucoup échangé avec l'assistant aujourd'hui. Il sera de nouveau disponible demain."
        : `Vous avez utilisé vos ${limit} questions gratuites du jour. Revenez demain, ou passez à Oheve Premium pour un assistant illimité.`,
    });
    return;
  }

  // Contexte + historique AVANT d'enregistrer la question.
  const [ctx, history] = await Promise.all([
    loadWeddingContext(userId, screen),
    repo.history(userId, HISTORY_FOR_MODEL),
  ]);
  const userMsgId = await repo.addUser(userId, message, screen);

  // ── Flux SSE ── « no-transform » : le middleware compression ne doit pas
  // retenir les morceaux (sinon la réponse arrive d'un bloc à la fin).
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  let closed = false;
  const send = (ev: object) => { if (!closed) res.write(`data: ${JSON.stringify(ev)}\n\n`); };
  const ping = setInterval(() => { if (!closed) res.write(': ping\n\n'); }, 15_000);
  let currentStream: { abort: () => void } | null = null;
  res.on('close', () => {
    if (!res.writableEnded) { closed = true; currentStream?.abort(); }
  });

  const ui: UiEvent[] = [];
  const pushUi = (ev: UiEvent) => { ui.push(ev); send({ type: 'ui', index: ui.length - 1, event: ev }); };
  const usage = { input: 0, output: 0 };
  let fullText = '';
  let needSeparator = false;
  const appendText = (t: string) => {
    if (!t) return;
    if (needSeparator && fullText) { fullText += '\n\n'; send({ type: 'text', text: '\n\n' }); }
    needSeparator = false;
    fullText += t;
    send({ type: 'text', text: t });
  };

  const messages: Anthropic.Beta.BetaMessageParam[] = [...toModelMessages(history), { role: 'user', content: message }];
  const system = buildSystemPrompt(ctx);
  let failed = false;

  try {
    let jsonRetries = 0;
    for (let round = 0; round < MAX_TOOL_ROUNDS && !closed; round++) {
      const stream = anthropic.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        system,
        tools: ASSISTANT_TOOLS,
        messages,
      });
      currentStream = stream;
      let roundHadText = false;
      stream.on('text', (delta) => { roundHadText = true; appendText(delta); });

      let msg: Anthropic.Beta.BetaMessage;
      try {
        msg = await stream.finalMessage();
        jsonRetries = 0;
      } catch (err) {
        if (closed) break;
        // Entrée d'outil illisible ou connexion coupée en route : on relance
        // ce tour (2 fois max). Les vraies erreurs d'API remontent.
        if (err instanceof Anthropic.APIError || roundHadText || jsonRetries++ >= 2) throw err;
        logger.warn({ err }, 'ai: tour relancé (flux interrompu ou JSON illisible)');
        round--;
        continue;
      }

      usage.input += (msg.usage.input_tokens ?? 0) + (msg.usage.cache_read_input_tokens ?? 0) + (msg.usage.cache_creation_input_tokens ?? 0);
      usage.output += msg.usage.output_tokens ?? 0;

      if (msg.stop_reason === 'refusal') {
        if (!fullText.trim()) appendText("Je ne peux pas vous aider sur ce point. Posez-moi une autre question sur l'organisation de votre événement.");
        break;
      }
      if (msg.stop_reason === 'pause_turn') {
        messages.push({ role: 'assistant', content: echoContent(msg.content) });
        continue;
      }
      const toolUses = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (toolUses.length === 0) break;
      // Entrée d'outil coupée par la limite de longueur : on ne l'exécute pas.
      if (msg.stop_reason === 'max_tokens') break;

      messages.push({ role: 'assistant', content: echoContent(msg.content) });
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const tu of toolUses) {
        const input = (tu.input ?? {}) as Record<string, unknown>;
        const label = toolStatusLabel(tu.name, input);
        if (label) send({ type: 'status', text: label });
        try {
          const r = await runTool(tu.name, input, { userId, eventType: account.eventType }, pushUi);
          results.push({ type: 'tool_result', tool_use_id: tu.id, content: r.content, ...(r.isError ? { is_error: true } : {}) });
        } catch (err) {
          logger.error({ err, tool: tu.name }, 'ai: outil en erreur');
          results.push({ type: 'tool_result', tool_use_id: tu.id, content: JSON.stringify({ error: 'erreur technique, réessayer plus tard' }), is_error: true });
        }
      }
      messages.push({ role: 'user', content: results });
      needSeparator = true;
      send({ type: 'status', text: null });
    }
  } catch (err) {
    failed = true;
    logger.error({ err }, 'ai: échec de la réponse');
    const status = err instanceof Anthropic.APIError ? err.status : undefined;
    send({
      type: 'error',
      message: status === 429 || status === 529
        ? "L'assistant est très sollicité en ce moment. Réessayez dans une minute."
        : "L'assistant n'a pas pu répondre. Vérifiez votre connexion et réessayez.",
    });
  } finally {
    clearInterval(ping);
  }

  // Rien de reçu (erreur, ou fermeture de l'appli avant le 1er mot) : la
  // question n'est pas gardée, pour qu'un nouvel essai ne la double pas et ne
  // soit pas décompté.
  if ((failed || closed) && !fullText.trim() && ui.length === 0) {
    await repo.delete(userId, userMsgId).catch(() => {});
    if (!closed) res.end();
    return;
  }

  try {
    const assistantId = await repo.addAssistant(userId, fullText.trim(), ui, usage);
    const remaining = Math.max(0, dailyLimit(account.premium) - (used + 1));
    send({ type: 'done', message_id: assistantId, user_message_id: userMsgId, remaining, premium: account.premium });
  } catch (err) {
    logger.error({ err }, 'ai: enregistrement de la réponse impossible');
    send({ type: 'error', message: "La réponse n'a pas pu être enregistrée." });
  }
  if (!closed) res.end();
}));

// ── Historique ───────────────────────────────────────────────────────────────

aiRoutes.get('/history', safe(async (req: Request, res: Response) => {
  const userId = req.auth!.sub;
  const account = await accountInfo(userId);
  if (!account) { res.status(401).json({ success: false, message: 'Compte introuvable.' }); return; }
  const [rows, used] = await Promise.all([repo.history(userId, 100), repo.countToday(userId)]);
  res.json({
    success: true,
    data: {
      messages: rows,
      remaining: Math.max(0, dailyLimit(account.premium) - used),
      limit: dailyLimit(account.premium),
      premium: account.premium,
      enabled: !!process.env.ANTHROPIC_API_KEY,
    },
  });
}));

aiRoutes.delete('/history', safe(async (req: Request, res: Response) => {
  await repo.clear(req.auth!.sub);
  res.json({ success: true });
}));

aiRoutes.patch('/messages/:id/action', safe(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const index = Number(req.body?.index);
  const status = req.body?.status;
  if (!Number.isInteger(id) || !Number.isInteger(index) || index < 0 || (status !== 'done' && status !== 'dismissed')) {
    res.status(400).json({ success: false, message: 'Requête invalide.' });
    return;
  }
  const ok = await repo.setActionStatus(req.auth!.sub, id, index, status);
  res.status(ok ? 200 : 404).json({ success: ok });
}));

// ── Guide de bienvenue ───────────────────────────────────────────────────────

aiRoutes.get('/tour', safe(async (req: Request, res: Response) => {
  res.json({ success: true, data: { seen: await repo.hasSeenTour(req.auth!.sub) } });
}));

aiRoutes.put('/tour', safe(async (req: Request, res: Response) => {
  const seen = req.body?.seen !== false;
  await repo.setSeenTour(req.auth!.sub, seen);
  res.json({ success: true, data: { seen } });
}));
