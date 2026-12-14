/**
 * Faire-part « clé en main » (styles `faire-part-…`) : décor, couleurs et
 * ouverture font partie du modèle. Ni studio, ni couleurs à choisir dans le
 * builder, et jamais d'enveloppe par-dessus (Olive et Cire a déjà la sienne).
 */
export function isFairePart(style?: string | null): boolean {
  return !!style?.startsWith('faire-part-');
}
