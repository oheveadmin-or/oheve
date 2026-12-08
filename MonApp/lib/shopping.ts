/**
 * Shopping mariage : catalogue d'articles à acheter choisi par l'équipe Oheve
 * (admin, avec photo) ; chaque couple met des articles en favoris (cœur) et/ou
 * dans « Ma liste » (à acheter / acheté). Les couples n'ajoutent pas de liens
 * eux-mêmes (les anciens articles perso restent affichés). Réservé aux comptes mariage. Les clés doivent rester identiques à
 * SHOPPING_CATEGORIES côté serveur (backend/src/shopping/repository.ts).
 */
export type ShoppingCategory = 'evjf' | 'robes_soiree' | 'cocktail_henne' | 'deco' | 'accessoires_jour_j';

export const SHOPPING_CATEGORIES: { key: ShoppingCategory; label: string; emoji: string; hint: string }[] = [
  { key: 'evjf', label: 'EVJF', emoji: '🥂', hint: 'Tenues, déco et jeux pour l\'enterrement de vie de jeune fille' },
  { key: 'robes_soiree', label: 'Robes de soirée', emoji: '👗', hint: 'Pour la mariée, les mamans et les sœurs' },
  { key: 'cocktail_henne', label: 'Cocktail & Henné', emoji: '🌿', hint: 'Tenues, plateaux, déco et cadeaux du henné' },
  { key: 'deco', label: 'Déco à acheter', emoji: '💐', hint: 'Centres de table, bougies, panneaux, ballons…' },
  { key: 'accessoires_jour_j', label: 'Accessoires Jour J', emoji: '💍', hint: 'Voile, chaussures, bijoux, kit d\'urgence…' },
];

export function shoppingCategory(key: string) {
  return SHOPPING_CATEGORIES.find((c) => c.key === key) ?? SHOPPING_CATEGORIES[0];
}

export type ShoppingStatus = 'wanted' | 'bought';

export type ShoppingItem = {
  id: number;
  category: ShoppingCategory;
  title: string;
  description: string;
  price_label: string;
  url: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  my_status?: ShoppingStatus | null;
  my_favorite?: boolean;
  favorite_count?: number;
  wanted_count?: number;
  bought_count?: number;
};

export type ShoppingCustomItem = {
  id: number;
  category: ShoppingCategory;
  title: string;
  url: string;
  bought: boolean;
  created_at: string;
};

/** « https://www.amazon.fr/dp/… » → « amazon.fr » (affiché sous l'article). */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
