/**
 * Modèles de site réservés à un type d'événement : un compte mariage n'a accès
 * qu'aux modèles de mariage, une Bar Mitsva qu'aux siens, etc.
 *
 * ⚠️ Même tableau que guest-site/src/wedding-sites/utils/modelAccess.ts
 * (le choix des thèmes l'affiche, le serveur l'impose) : modifier les deux.
 * Un faire-part (« faire-part-… ») absent du tableau est réservé au mariage ;
 * tout autre modèle absent (thèmes de base, Invitation animée) est ouvert à
 * tous les événements. Un NOUVEAU faire-part d'un autre événement doit donc
 * être ajouté ici, sinon il n'est proposé qu'aux mariages.
 */
export type SiteEventType = 'mariage' | 'bar_mitsva' | 'bat_mitsva' | 'brit_mila' | 'halake';

const EVENTS_BY_MODEL: Record<string, readonly SiteEventType[]> = {
  // Mariage
  'faire-part-bleu': ['mariage'],
  'faire-part-medaillon': ['mariage'],
  'faire-part-minuit': ['mariage'],
  'faire-part-olive': ['mariage'],
  'faire-part-nacre': ['mariage'],
  'faire-part-jerusalem': ['mariage'],
  'faire-part-escalier': ['mariage'],
  'faire-part-chateau': ['mariage'],
  'faire-part-lettre': ['mariage'],
  'faire-part-lys': ['mariage'],
  // Bar Mitsva
  'faire-part-harpe': ['bar_mitsva'],
  'faire-part-770': ['bar_mitsva'],
  'faire-part-flamme': ['bar_mitsva'],
  'invitation-tefillin': ['bar_mitsva'],
  // Bat Mitsva
  'faire-part-tulipe': ['bat_mitsva'],
  'faire-part-sceau': ['bat_mitsva'],
  'faire-part-orchidee': ['bat_mitsva'],
  'faire-part-libellule': ['bat_mitsva'],
  'faire-part-papillon': ['bat_mitsva'],
  'faire-part-grenat': ['bat_mitsva'],
  'invitation-papillons': ['bat_mitsva'],
  // Coupe de cheveux
  'faire-part-soleil': ['halake'],
  'faire-part-basket': ['halake'],
  'faire-part-taxi': ['halake'],
  'faire-part-polo': ['halake'],
  // Brit Mila
  'faire-part-savane': ['brit_mila'],
  'faire-part-cirque': ['brit_mila'],
  'faire-part-dolce-vita': ['brit_mila'],
  'faire-part-matelot': ['brit_mila'],
  'faire-part-lune': ['brit_mila'],
  'faire-part-noisette': ['brit_mila'],
  'faire-part-sauge': ['brit_mila'],
  // Plusieurs événements
  'invitation-eucalyptus': ['mariage', 'bat_mitsva', 'brit_mila', 'halake'],
  'invitation-pivoines': ['mariage', 'bat_mitsva'],
  'invitation-aquarelle': ['mariage', 'bat_mitsva'],
  // Retiré du choix : seuls les sites qui l'ont déjà le gardent
  'invitation-jardin': [],
};

const EVENT_TYPES: readonly SiteEventType[] = ['mariage', 'bar_mitsva', 'bat_mitsva', 'brit_mila', 'halake'];

export function normalizeEventType(v?: string | null): SiteEventType {
  return (EVENT_TYPES as readonly string[]).includes(String(v)) ? (v as SiteEventType) : 'mariage';
}

/** Le modèle peut-il être choisi pour cet événement ? */
export function isModelAllowed(style: string | null | undefined, eventType?: string | null): boolean {
  if (!style) return true;
  const events: readonly SiteEventType[] | undefined = EVENTS_BY_MODEL[style] ?? (style.startsWith('faire-part-') ? ['mariage'] : undefined);
  return !events || events.includes(normalizeEventType(eventType));
}

/** Style demandé dans un corps de requête (theme.style), s'il y en a un. */
export function requestedStyle(theme: unknown): string | null {
  if (!theme || typeof theme !== 'object') return null;
  const s = (theme as { style?: unknown }).style;
  return typeof s === 'string' ? s : null;
}
