/**
 * Dates « jour » (AAAA-MM-JJ), sans heure ni fuseau.
 *
 * Jamais de `new Date('AAAA-MM-JJ')` interprété en heure locale : tout le
 * calcul passe par Date.UTC, ce qui évite le jour décalé autour de minuit et
 * des changements d'heure.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDay(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = ISO.exec(v);
  if (!m) return false;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return toIsoDay(t) === v;
}

function toMs(day: string): number {
  const m = ISO.exec(day)!;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function toIsoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Ajoute (ou retire) des jours à un jour ISO. */
export function addDays(day: string, n: number): string {
  return toIsoDay(toMs(day) + n * 86_400_000);
}

/** Nombre de jours de `from` à `to` (positif si `to` est après). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / 86_400_000);
}

/** 0 = dimanche … 6 = samedi. */
export function dayOfWeek(day: string): number {
  return new Date(toMs(day)).getUTCDay();
}

/** Jour local du téléphone (et non UTC) : « aujourd'hui » pour le couple. */
export function todayLocal(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** « 12 mars 2027 » — sans passer par l'heure locale. */
export function formatDay(day?: string | null): string {
  if (!day || !isIsoDay(day)) return '';
  const [y, m, d] = day.split('-').map(Number);
  return `${d === 1 ? '1er' : d} ${MOIS[m - 1]} ${y}`;
}

export function minDay(...days: (string | undefined)[]): string | undefined {
  return days.filter((d): d is string => Boolean(d)).sort()[0];
}
