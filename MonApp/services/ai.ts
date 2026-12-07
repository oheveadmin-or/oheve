/**
 * Assistant Oheve — client de l'API /api/ai.
 *
 * La réponse arrive mot par mot (Server-Sent Events). `expo/fetch` sait lire
 * un flux sur iOS et Android ; s'il n'est pas disponible, on lit la réponse
 * entière d'un coup (même affichage, sans l'effet « en train d'écrire »).
 */
import { fetch as expoFetch } from 'expo/fetch';

import { API_ENDPOINTS } from '@/constants/config';
import { request } from '@/services/auth/api';

export type PrestataireCard = {
  id: number;
  user_id: number;
  business_name: string;
  category: string;
  location_city: string | null;
  price_min: number | null;
  price_max: number | null;
  rating: number | null;
  reviews_count: number;
  is_verified: boolean;
  is_partner: boolean;
  cover_url: string | null;
};

export type ProposedItem = { title: string; due_date?: string; amount?: number; category?: string; guest_count?: number };
export type ProposedAction = { type: 'add_todo' | 'add_expense' | 'add_guest'; items: ProposedItem[] };

export type UiEvent =
  | { type: 'prestataire_cards'; items: PrestataireCard[] }
  | { type: 'action_proposal'; action: ProposedAction; status: 'pending' | 'done' | 'dismissed' }
  | { type: 'open_screen'; screen: string; route: string; label: string };

export type AiMessage = {
  id: number | string;
  role: 'user' | 'assistant';
  content: string;
  ui: UiEvent[];
  created_at?: string;
};

export type AiHistory = {
  messages: AiMessage[];
  remaining: number;
  limit: number;
  premium: boolean;
  enabled: boolean;
};

export type StreamHandlers = {
  onText: (delta: string) => void;
  onStatus: (text: string | null) => void;
  onUi: (index: number, ev: UiEvent) => void;
  onDone: (info: { messageId: number; userMessageId: number; remaining: number }) => void;
  onError: (message: string, code?: string) => void;
};

const auth = (token: string) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

export async function fetchAiHistory(token: string): Promise<{ data?: AiHistory; message?: string }> {
  const res = await request(API_ENDPOINTS.aiHistory, { headers: auth(token) });
  return res?.success ? { data: res.data as AiHistory } : { message: res?.message ?? 'Historique indisponible.' };
}

export async function clearAiHistory(token: string): Promise<boolean> {
  const res = await request(API_ENDPOINTS.aiHistory, { method: 'DELETE', headers: auth(token) });
  return !!res?.success;
}

export async function setAiActionStatus(token: string, messageId: number, index: number, status: 'done' | 'dismissed'): Promise<void> {
  await request(API_ENDPOINTS.aiAction(messageId), {
    method: 'PATCH',
    headers: auth(token),
    body: JSON.stringify({ index, status }),
  });
}

/** Lit un bloc de texte SSE (« data: {...}\n\n ») et appelle les bons handlers. */
function dispatchSse(chunk: string, h: StreamHandlers): void {
  for (const line of chunk.split('\n')) {
    if (!line.startsWith('data: ')) continue;
    let ev: any;
    try { ev = JSON.parse(line.slice(6)); } catch { continue; }
    switch (ev?.type) {
      case 'text': h.onText(String(ev.text ?? '')); break;
      case 'status': h.onStatus(ev.text ?? null); break;
      case 'ui': h.onUi(Number(ev.index), ev.event as UiEvent); break;
      case 'done': h.onDone({ messageId: ev.message_id, userMessageId: ev.user_message_id, remaining: ev.remaining }); break;
      case 'error': h.onError(String(ev.message ?? "L'assistant n'a pas pu répondre.")); break;
    }
  }
}

/**
 * Envoie une question et lit la réponse en streaming.
 * Renvoie une fonction pour arrêter la réponse en cours.
 */
export function streamAiChat(
  token: string,
  body: { message: string; screen?: string | null },
  h: StreamHandlers,
): () => void {
  const controller = new AbortController();
  let finished = false;
  const wrapped: StreamHandlers = {
    ...h,
    onDone: (i) => { finished = true; h.onDone(i); },
    onError: (m, c) => { finished = true; h.onError(m, c); },
  };

  (async () => {
    let res: Awaited<ReturnType<typeof expoFetch>>;
    try {
      res = await expoFetch(API_ENDPOINTS.aiChat, {
        method: 'POST',
        headers: { ...auth(token), Accept: 'text/event-stream' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (e) {
      if (controller.signal.aborted) return;
      wrapped.onError('Pas de connexion internet. Vérifiez votre réseau et réessayez.', 'NETWORK');
      return;
    }

    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.includes('text/event-stream')) {
      let json: any = null;
      try { json = await res.json(); } catch { /* page d'erreur non JSON */ }
      const code = json?.code ?? (res.status === 401 ? 'AUTH' : undefined);
      const msg = json?.message
        ?? (res.status === 401 ? 'Votre session a expiré. Reconnectez-vous.' : "L'assistant n'a pas pu répondre. Réessayez.");
      wrapped.onError(msg, code);
      return;
    }

    try {
      const reader = res.body?.getReader();
      if (!reader) {
        // Pas de flux lisible : réponse entière d'un coup.
        dispatchSse(await res.text(), wrapped);
      } else {
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';
          for (const part of parts) dispatchSse(part, wrapped);
        }
        if (buffer) dispatchSse(buffer, wrapped);
      }
      if (!finished && !controller.signal.aborted) {
        wrapped.onError('La réponse a été interrompue. Réessayez.', 'INTERRUPTED');
      }
    } catch {
      if (!controller.signal.aborted && !finished) {
        wrapped.onError('La connexion a été coupée pendant la réponse. Réessayez.', 'NETWORK');
      }
    }
  })();

  return () => controller.abort();
}
