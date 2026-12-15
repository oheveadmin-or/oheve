/**
 * Classement du fil Explore / reels.
 *
 * Objectif : faire découvrir des réalisations variées, pas remontrer sans cesse
 * les mêmes posts des mêmes prestataires.
 *
 * 1. Score de chaque post (plus haut = plus tôt dans le fil) :
 *    • affinité    — catégories avec lesquelles CE client interagit (apprise en local) ;
 *    • engagement  — likes + commentaires, en échelle log pour ne pas écraser les petits ;
 *    • récence     — les publications fraîches remontent (demi-vie ~2 semaines) ;
 *    • déjà vu     — un post déjà regardé descend nettement, puis remonte peu à peu
 *                    (l'effet s'estompe sur ~3 jours) ;
 *    • lassitude   — un prestataire beaucoup vu ces dernières 48 h est un peu freiné ;
 *    • hasard      — un aléa pour que deux ouvertures ne donnent pas le même ordre.
 * 2. Mise en ordre avec diversité :
 *    • rendements décroissants : chaque nouveau post d'un même prestataire vaut moins ;
 *    • jamais le même prestataire dans une fenêtre de 4 posts, quand c'est possible.
 *
 * Les données « déjà vu » restent sur le téléphone (AsyncStorage), ne contiennent
 * que des identifiants de posts / prestataires et sont purgées après 30 jours.
 */

export type RankablePost = {
  id: string;
  category: string;
  likes: number;
  commentCount?: number;
  comments?: unknown[];
  createdAt?: string;
  /** Identifiant du prestataire (compte) — clé de diversité. */
  userId?: number;
  author?: string;
};

/** postId → { n: nombre de vues, t: dernière vue (ms) } */
export type SeenMap = Record<string, { n: number; t: number }>;
/** clé prestataire → horodatages (ms) des dernières vues */
export type AuthorSeenMap = Record<string, number[]>;

export type RankContext = {
  affinity?: Record<string, number>;
  seen?: SeenMap;
  authorSeen?: AuthorSeenMap;
  now?: number;
  random?: () => number;
};

const DAY = 864e5;
export const SEEN_TTL_MS = 30 * DAY;
const AUTHOR_WINDOW = 4;          // pas 2 fois le même prestataire sur 4 posts
const AUTHOR_DECAY = 0.55;        // points retirés par post déjà placé du même prestataire
const SEEN_FADE_H = 72;           // « déjà vu » s'estompe sur ~3 jours
const AUTHOR_FATIGUE_H = 48;

export function authorKey(p: RankablePost): string {
  return p.userId != null ? `u${p.userId}` : `a:${p.author ?? '?'}`;
}

export function scorePost(p: RankablePost, ctx: RankContext): number {
  const now = ctx.now ?? Date.now();
  const rnd = ctx.random ?? Math.random;
  const affinity = ctx.affinity ?? {};
  const maxAff = Math.max(1, ...Object.values(affinity));
  const aff = (affinity[p.category] ?? 0) / maxAff;

  const comments = Math.max(p.commentCount ?? 0, p.comments?.length ?? 0);
  const engagement = Math.log1p((p.likes ?? 0) + 2 * comments) / 5;

  const created = p.createdAt ? new Date(p.createdAt).getTime() : NaN;
  const ageHours = Number.isFinite(created) ? Math.max(0, (now - created) / 36e5) : 24 * 30;
  const recency = Math.exp(-ageHours / (24 * 14));

  // Déjà vu : forte baisse juste après, qui s'estompe ; un post revu souvent reste un peu plus bas.
  const s = ctx.seen?.[p.id];
  let seenPenalty = 0;
  if (s) {
    const hoursSince = Math.max(0, (now - s.t) / 36e5);
    seenPenalty = 2.2 * Math.exp(-hoursSince / SEEN_FADE_H) + 0.25 * Math.min(s.n, 4);
  }

  // Lassitude : prestataire vu de nombreuses fois récemment.
  const views = ctx.authorSeen?.[authorKey(p)] ?? [];
  const recentAuthorViews = views.filter((t) => now - t < AUTHOR_FATIGUE_H * 36e5).length;
  const fatigue = 0.12 * Math.min(recentAuthorViews, 10);

  const jitter = rnd() * 0.6;
  // Affinité plafonnée (1.5) : elle oriente sans enfermer dans une seule catégorie.
  return 1.5 * aff + engagement + 1.2 * recency + jitter - seenPenalty - fatigue;
}

/**
 * Ordonne les posts : score, puis diversité des prestataires.
 * Complexité O(n × nb prestataires) : on ne compare que la tête de file de chacun.
 */
export function rankFeed<T extends RankablePost>(posts: T[], ctx: RankContext = {}): T[] {
  const byAuthor = new Map<string, { post: T; score: number }[]>();
  for (const post of posts) {
    const k = authorKey(post);
    const list = byAuthor.get(k) ?? [];
    list.push({ post, score: scorePost(post, ctx) });
    byAuthor.set(k, list);
  }
  for (const list of byAuthor.values()) list.sort((a, b) => b.score - a.score);

  const placed = new Map<string, number>();   // posts déjà placés par prestataire
  const lastPos = new Map<string, number>();  // dernière position d'un prestataire
  const result: T[] = [];
  while (result.length < posts.length) {
    let best: string | null = null;
    let bestVal = -Infinity;
    let fallback: string | null = null;      // si tous sont dans la fenêtre
    let fallbackVal = -Infinity;
    for (const [k, list] of byAuthor) {
      if (!list.length) continue;
      const val = list[0].score - AUTHOR_DECAY * (placed.get(k) ?? 0);
      const lp = lastPos.get(k);
      const inWindow = lp != null && result.length - lp < AUTHOR_WINDOW;
      if (!inWindow && val > bestVal) { best = k; bestVal = val; }
      if (val > fallbackVal) { fallback = k; fallbackVal = val; }
    }
    const k = best ?? fallback;
    if (k == null) break;
    const item = byAuthor.get(k)!.shift()!;
    lastPos.set(k, result.length);
    placed.set(k, (placed.get(k) ?? 0) + 1);
    result.push(item.post);
  }
  return result;
}

/** Enregistre une vue (post + prestataire) et purge les vieilles entrées. */
export function recordSeen(
  seen: SeenMap,
  authorSeen: AuthorSeenMap,
  post: RankablePost,
  now = Date.now(),
): void {
  const cur = seen[post.id];
  // Rester 1 s sur le même post ne compte pas pour 2 vues : une vue par 10 min.
  if (cur && now - cur.t < 10 * 60 * 1000) return;
  seen[post.id] = { n: (cur?.n ?? 0) + 1, t: now };
  const k = authorKey(post);
  authorSeen[k] = [...(authorSeen[k] ?? []).filter((t) => now - t < AUTHOR_FATIGUE_H * 36e5), now].slice(-20);
}

export function pruneSeen(seen: SeenMap, authorSeen: AuthorSeenMap, now = Date.now()): void {
  for (const id of Object.keys(seen)) if (now - seen[id].t > SEEN_TTL_MS) delete seen[id];
  // Taille bornée : on garde les 2000 vues les plus récentes.
  const ids = Object.keys(seen);
  if (ids.length > 2000) {
    ids.sort((a, b) => seen[a].t - seen[b].t).slice(0, ids.length - 2000).forEach((id) => delete seen[id]);
  }
  for (const k of Object.keys(authorSeen)) {
    authorSeen[k] = authorSeen[k].filter((t) => now - t < AUTHOR_FATIGUE_H * 36e5);
    if (!authorSeen[k].length) delete authorSeen[k];
  }
}
