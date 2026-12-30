import type { ComponentType } from 'react';

import type { RSVPForm } from '../rsvp/types';

export type SiteLanguage = 'fr' | 'he' | 'en';

export type ThemeStyle =
  | 'classic'
  | 'luxury'
  | 'modern'
  | 'romantic'
  | 'minimal'
  | 'floral'
  | 'oriental'
  | 'royal'
  | 'provence'
  | 'sephardic'
  | 'minimal-white'
  | 'english-garden'
  | 'mediterranean'
  | 'tel-aviv'
  | 'marrakech'
  | 'parisian'
  | 'art-deco'
  | 'garden-party'
  | 'desert-sunset'
  | 'navy-gold'
  | 'boho'
  | 'black-tie'
  | 'rustic-chic'
  | 'celestial'
  | 'tropical'
  | 'vintage-rose'
  | 'emerald-luxury'
  | 'nordic-minimal'
  | 'gold-leaf'
  | 'cherry-blossom'
  | 'dark-romance'
  | 'ivory-lace'
  | 'midnight-blue'
  | 'vintage-blue'
  | 'editorial-cards'
  | 'stripes-editorial'
  | 'voile-ivoire'
  | 'invitation-animee'
  /** Invitation animée, décor Bar Mitsva : fond bordeaux, tefillin et lanières */
  | 'invitation-tefillin'
  /** Invitation animée, décor Bat Mitsva : fond violet, cadre de paillettes d'or et papillons */
  | 'invitation-papillons'
  /** Invitation animée, décor Brit Mila : papier ivoire, arche dorée, étoile de David et eucalyptus */
  | 'invitation-eucalyptus'
  /** Invitation animée, décor mariage / Bat Mitsva : papier rosé, arche dorée et pivoines bordeaux */
  | 'invitation-pivoines'
  /** Invitation animée, décor mariage / Bat Mitsva : bordure florale bleue et rose, logo hébreu en filigrane */
  | 'invitation-jardin'
  /** Faire-part Aquarelle (mariage, Bat Mitsva) : écran d'accueil encadré de fleurs, colonne fleurie, logo hébreu */
  | 'invitation-aquarelle'
  /** Faire-part Oheve (mariage), mises en page fixes : cf. templates/fairePart */
  | 'faire-part-bleu'
  | 'faire-part-medaillon'
  | 'faire-part-minuit'
  | 'faire-part-olive'
  /** Faire-part « Un Fil de Nacre » (mariage) : soie, perles et enveloppe à ouvrir au cachet de cire */
  | 'faire-part-nacre'
  /** Faire-part « Les portes de Jérusalem » (mariage) : porte bleue qui s'ouvre, un carton par événement */
  | 'faire-part-jerusalem'
  /** Faire-part « Le Grand Escalier » (mariage) : mariés de dos au palais, cachet de cire, cartons au cadre doré */
  | 'faire-part-escalier'
  /** Faire-part « Les Portes du Château » (mariage) : battants de velours olive, plaque aux initiales, gravures du château */
  | 'faire-part-chateau'
  /** Faire-part « Lettre grenat » (mariage) : enveloppe au cachet d'or sur satin, lettre au double filet, colombes */
  | 'faire-part-lettre'
  /** Faire-part « Le Jardin des Lys » (mariage) : battants fleuris au sceau olive, cartes à l'arche dorée, serre et lys */
  | 'faire-part-lys'
  /** Faire-part « La Tulipe » (Bat Mitsva) : carte rose aux fleurs gravées, tulipe à toucher, fleur aux douze pétales */
  | 'faire-part-tulipe'
  /** Faire-part « Le Sceau de Cire » (Bat Mitsva) : ruban et sceau à toucher, sceau souvenir */
  | 'faire-part-sceau'
  /** Faire-part « L'Orchidée » (Bat Mitsva) : enveloppe au ruban à tirer, orchidées, douze bougies à souffler */
  | 'faire-part-orchidee'
  /** Faire-part « La Libellule » (Bat Mitsva) : arche verte aux orchidées, libellule à toucher, carton ivoire, piste du DJ */
  | 'faire-part-libellule'
  /** Faire-part « La Lettre Grenat » (Bat Mitsva) : enveloppe grenat au sceau à toucher, lettre festonnée, capsule du temps */
  | 'faire-part-grenat'
  /** Faire-part « La Harpe de David » (Bar Mitsva) : carton bleu à faire glisser, faire-part ovale rayé, harpe à treize cordes */
  | 'faire-part-harpe'
  /** Faire-part « Le 770 » (Bar Mitsva) : carte sur enveloppe bleu nuit fleurie, médaillon à toucher, boîte de tsédaka */
  | 'faire-part-770'
  /** Faire-part « La Flamme » (Bar Mitsva) : carte au cadre fleuri bleu, flamme de Breslev à toucher, bénédictions à offrir */
  | 'faire-part-flamme'
  /** Faire-part « Le Soleil » (Coupe de cheveux) : paysage, soleil à faire lever, carte en arche */
  | 'faire-part-soleil'
  /** Faire-part « Le Papillon » (Bat Mitsva seulement) : enveloppe bordeaux, papillon qui s'envole, lettre festonnée */
  | 'faire-part-papillon'
  /** Faire-part « Le Billet de Match » (Coupe de cheveux) : billet de basket au talon à détacher */
  | 'faire-part-basket'
  /** Faire-part « Le Taxi Jaune » (Coupe de cheveux) : taxi à toucher devant le 770, carte « par avion » */
  | 'faire-part-taxi'
  /** Faire-part « Le Polo » (Coupe de cheveux) : enveloppe de cuir et tartan, médaillon à l'initiale, blason et chevaux */
  | 'faire-part-polo'
  /** Faire-part « Petit roi de la savane » (Brit Mila) : couverture au lionceau qui s'ouvre en deux, cartes en arche */
  | 'faire-part-savane'
  /** Faire-part « Le petit cirque » (Brit Mila) : billet d'entrée au chapiteau qui s'ouvre comme un rideau, cartes rayées */
  | 'faire-part-cirque'
  /** Faire-part « Dolce vita » (Brit Mila) : damier jaune et citrons, la couverture glisse comme une carte */
  | 'faire-part-dolce-vita'
  /** Faire-part « Petit matelot » (Brit Mila) : carte postale au voilier emportée par une vague, liseré « par avion » */
  | 'faire-part-matelot'
  /** Faire-part « Au clair de la lune » (Brit Mila) : nuit étoilée, un cercle s'ouvre autour de la lune, cartes en arche */
  | 'faire-part-lune'
  /** Faire-part « Noisette » (Brit Mila) : enveloppe couleur noisette nouée d'un ruban, montgolfière et cheval à bascule */
  | 'faire-part-noisette'
  /** Faire-part « Sauge » (Brit Mila) : le même que « Noisette », en vert sauge */
  | 'faire-part-sauge';

export type TitleSize = 'small' | 'medium' | 'large' | 'huge';

export type ThemeAmbiance = 'sobre' | 'chic' | 'festif' | 'religieux' | 'moderne';

export type CardStyle = 'glass' | 'solid' | 'outline' | 'shadow' | 'premium' | 'double-border' | 'luxe';

export type ThemeLayout = 'centered' | 'split' | 'hero' | 'magazine';

export type HeroStyle =
  | 'editorial'      // Grand titre centré, ultra-minimal, typographie dominante
  | 'split'          // Texte gauche / motif droit
  | 'faire-part'     // Invitation papier avec cadre intérieur
  | 'monogram'       // Grand monogramme SVG + noms dessous
  | 'luxe'           // Fond sombre, texte dégradé or, ornements coins
  | 'art-deco'       // Géométrique, losanges, uppercase, années 20
  | 'magazine'       // Left-aligned editorial, bold, moderne
  | 'minimal'        // Très épuré, noms en petit, beaucoup d'espace
  | 'royal'          // Héraldique, sceau, double cadre, ultra-formel
  | 'garden'         // Couronne botanique, coins feuilles, organique
  | 'cinematic'      // Plein écran dramatique, vignette, typographie géante
  | 'letterpress';   // Carte imprimée en relief, profondeur typographique

export type PatternId =
  | 'none'
  | 'dots'              // Grille de points discrets
  | 'lines-diagonal'    // Rayures diagonales fines
  | 'vertical-stripes'  // Rayures verticales
  | 'horizontal-stripes'// Rayures horizontales
  | 'grid'              // Quadrillage classique
  | 'thick-grid'        // Quadrillage épais
  | 'small-squares'     // Petits carreaux ouverts
  | 'deco-geo'          // Motif géométrique art déco
  | 'floral-subtle'     // Motif floral très discret
  | 'oriental'          // Arabesques orientales
  | 'linen'             // Texture lin
  | 'paper-texture'     // Texture papier légère
  | 'canvas-texture'    // Texture toile
  | 'stars-of-david'    // Étoiles de David minimalistes
  | 'chevron'           // Chevrons modernes
  | 'marble'            // Veines marbre légères
  | 'botanical'         // Branches et feuilles botaniques
  | 'moroccan-tiles'    // Étoile 8 branches zellige marocain
  | 'olive-branch'      // Branches d'olivier avec feuilles
  | 'hexagonal'         // Nid d'abeilles géométrique
  | 'damask'            // Damassé classique
  | 'vine'              // Lierre et vignes sinueuses
  | 'art-nouveau'       // Courbes organiques art nouveau
  | 'ornament-star'     // Étoile ornementale 8 branches (papeterie)
  | 'quatrefoil'        // Croix perlée délicate (petits points)
  | 'oriental-geometry' // Étoiles 8 branches entrelacées (étoile et croix)
  | 'paper-arabesque';  // Grain papier + volutes d'angle

export type SeparatorStyle =
  | 'none'
  | 'thin-line'      // Ligne fine colorée
  | 'double-line'    // Deux lignes parallèles
  | 'dots-line'      // Pointillés
  | 'diamond'        // ◆ entre deux lignes
  | 'stars'          // ✦ ✦ ✦
  | 'floral'         // ❧ ou ✿ ornemental
  | 'arabesque'      // Arabesque SVG
  | 'wave'           // Vague SVG douce
  | 'art-deco-sep'   // Ornement géométrique art déco
  | 'geometric'      // Losange central
  | 'ornate';        // Vague ornementée

/**
 * Effets du modèle « Invitation animée », réglés dans l'étape « Invitation »
 * du builder. Chaque effet absent vaut `true` (activé par défaut).
 */
export type InvitationEffects = {
  /** Ouverture : carte au nom de l'invité → enveloppe → écran « Voir l'invitation » */
  opening?: boolean;
  /** Compte à rebours sur l'écran d'ouverture */
  countdown?: boolean;
  /** Les pages apparaissent en douceur au défilement */
  reveal?: boolean;
  /** Mention « בס״ד » en tête de chaque page */
  bsd?: boolean;
  /** Barre d'onglets en bas : un onglet par événement + Réponses */
  bottomBar?: boolean;
};

export type WeddingTheme = {
  style: ThemeStyle;
  /** Ambiance guides template selection & density; persisted with the site */
  ambiance: ThemeAmbiance;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: string;
  /** Police des grands titres (hero, titres de section). Défaut : fontFamily */
  titleFontFamily?: string;
  /** Police calligraphique des prénoms / signatures. Défaut : script du template */
  scriptFontFamily?: string;
  titleSize: TitleSize;
  /** Taille des prénoms calligraphiés (indépendante de titleSize) */
  nameSize?: TitleSize;
  borderRadius: number;
  cardStyle: CardStyle;
  layout: ThemeLayout;
  /** Structural hero variant — drives the hero layout component */
  heroStyle?: HeroStyle;
  /** SVG/CSS background pattern id */
  patternId?: PatternId;
  /** Pattern opacity 0–1 */
  patternOpacity?: number;
  /** Decorative separator between sections */
  separatorStyle?: SeparatorStyle;
  /** Whether to show corner decorations in hero/cards */
  cornerDecor?: boolean;
  /** Navigation style shown to guests on the public site */
  /** 'none' : pas de barre en haut (Invitation animée, qui a ses onglets en bas) */
  navStyle?: 'horizontal' | 'hamburger' | 'minimal' | 'none';
  /** Arrivée de l'invité : site tout de suite (défaut) ou enveloppe cachetée à ouvrir */
  opening?: 'direct' | 'envelope';
  /** Invitation animée uniquement — effets activables (cf. InvitationEffects) */
  invitation?: InvitationEffects;
  /** Éditorial Rayures uniquement — largeur d'une rayure du hero, en px (défaut 8) */
  stripeWidth?: number;
  /** Éditorial Rayures uniquement — opacité des rayures du hero, 0–1 (défaut 1) */
  stripeOpacity?: number;

  // ── Rôles de couleur étendus (combinaisons de couleurs) ──────────────────
  // Tous optionnels : absents → dérivés de primary/secondary/background/text
  // par `resolveThemeColors()`, donc aucun preset existant n'est affecté.
  /**
   * Nom de la combinaison de couleurs active (ex. « Chocolat & Doré »).
   * Absent = aucune combinaison → chaque modèle garde son identité d'origine
   * (« + Couleurs du modèle »). Présent = la combinaison pilote la palette,
   * y compris sur les modèles à couleurs canoniques comme Vintage Bleu.
   */
  colorCombination?: string;
  /** Ornements, détails, séparateurs. Défaut : secondaryColor */
  accentColor?: string;
  /** Fond des cartes (Programme, blocs d'info). Défaut : dérivé de cardStyle */
  cardBackgroundColor?: string;
  /** Bordures, cadres, boutons secondaires. Défaut : primaryColor */
  borderColor?: string;
  /** Fond des boutons RSVP. Défaut : primaryColor */
  buttonColor?: string;
  /** Texte des boutons. Défaut : blanc/sombre selon contraste de buttonColor */
  buttonTextColor?: string;
  /** Sous-titres, horaires, infos secondaires. Défaut : textColor atténué */
  mutedTextColor?: string;
  /** Ligne et points de la timeline/programme. Défaut : primaryColor */
  timelineColor?: string;
  /** Icônes et pictogrammes. Défaut : primaryColor */
  iconColor?: string;
  /** Teinte dominante du motif floral (référence/CSS filter). Défaut : primaryColor */
  floralColor?: string;
  /** URL du motif floral (image de fond indépendante, /patterns/xxx.jpg) */
  floralPattern?: string;
  /** background-position du motif floral. Défaut : 'top center' */
  floralPosition?: string;
  /** Taille de la tuile du motif (background-size, répété). Défaut : '440px' */
  floralTileSize?: string;
  /** Opacité du motif floral, 0–1. Défaut : 1 (l'image porte déjà son propre fond crème) */
  floralOpacity?: number;
  /** CSS filter appliqué au motif (teinte de secours quand aucun visuel dédié n'existe) */
  floralFilter?: string;
};

export type WeddingSections = {
  hero: boolean;
  coupleStory: boolean;
  program: boolean;
  location: boolean;
  accommodations: boolean;
  rsvp: boolean;
  faq: boolean;
  gallery: boolean;
  jewishSection: boolean;
  giftRegistry: boolean;
  practicalInfo: boolean;
  guestMessage: boolean;
  dressCode: boolean;
  qrCode: boolean;
};

export type VenueInfo = {
  name: string;
  address: string;
  googleMapsUrl: string;
  wazeUrl: string;
  photoUrl: string;
  description: string;
};

export type AccommodationItem = {
  id: string;
  name: string;
  address: string;
  description?: string;
  phone?: string;
  stars?: number;
  distanceOrDuration: string;
  googleMapsUrl: string;
  wazeUrl?: string;
  bookingUrl: string;
  isShabbatHatan?: boolean;
};

export type FAQItem = {
  id: string;
  question: string;
  answer: string;
};

export type DressCodeConfig = {
  text: string;
  colors: string[];
};

export type WeddingNarrativeTexts = {
  memorialText?: string;
  familyText?: string;
};

/** Phrase du faire-part en français, avec sa version hébraïque facultative. */
export type BilingualText = {
  fr: string;
  he?: string;
};

/**
 * Phrases toutes faites du faire-part, préremplies dans le builder.
 * Une phrase vidée (fr === '') est retirée du site.
 */
export type InvitationTexts = {
  /** Sous les noms des familles : « Remercient Hachem… » */
  thanks?: BilingualText;
  /** Juste avant la date : « et vous prient d'assister à la Houppa… » */
  invitation?: BilingualText;
  /** Après la date : « Ainsi qu'à la réception qui suivra. » + le lieu */
  reception?: BilingualText;
  /** Pensée pour les proches disparus */
  memorial?: BilingualText;
  /** Le petit mot de la fin : la tenue */
  dressCode?: BilingualText;
};

export type CoupleStoryItem = {
  id: string;
  year: string;
  title: string;
  description: string;
  emoji?: string;
};

export type JewishWeddingEvent = {
  id: string;
  /**
   * `houppa` = l'événement principal du site (la Houppa pour un mariage, la
   * soirée pour une Bar/Bat Mitsva, la Brit Mila elle-même) : son libellé
   * vient de utils/eventType. `montee-torah`, `chabbat`, `veille` servent aux
   * Bar/Bat Mitsva et à la Brit Mila.
   */
  type: 'chabbat-hatan' | 'henne' | 'mairie' | 'houppa' | 'brunch' | 'sheva-berakhot' | 'depart' | 'pool-party'
    | 'montee-torah' | 'chabbat' | 'veille' | 'custom';
  label: string;
  date: string;
  time: string;
  place: string;
  description: string;
  googleMapsUrl?: string;
  wazeUrl?: string;
  enabled: boolean;
};

export type GiftRegistry = {
  introText: string;
  externalUrl: string;
  cagnotteUrl: string;
  cagnotteLabel: string;
  bankTransferInfo: string;
};

/** Formule d'honneur pour les parents : couple, monsieur seul, madame seule */
export type ParentTitleStyle = 'couple' | 'mr' | 'mme';

/**
 * Colonne « famille » libre : un titre (ex. « Famille Attia ») et des lignes
 * de texte libres — les mariés écrivent ce qu'ils veulent (parents,
 * grands-parents, formules…) sans intitulés imposés.
 */
export type FamilyColumn = {
  id: string;
  title: string;
  lines: string[];
};

/** Contact affiché aux invités (bouton WhatsApp sur la page Réponses) */
export type GuestContact = {
  id: string;
  name: string;
  phone: string;
};

export type WeddingSiteContent = {
  /** Lieu de la Houppa / cérémonie (et de la soirée, sauf `separateReception`) */
  venue?: VenueInfo;
  /** La soirée a lieu ailleurs que la Houppa : son lieu est `receptionVenue` */
  separateReception?: boolean;
  receptionVenue?: VenueInfo;
  accommodationsIntro?: string;
  accommodations?: AccommodationItem[];
  faq?: FAQItem[];
  texts?: WeddingNarrativeTexts;
  /** Phrases du faire-part (remerciements, invitation, réception, pensée, tenue) */
  invitationTexts?: InvitationTexts;
  musicUrl?: string;
  dressCode?: DressCodeConfig;
  coupleStory?: CoupleStoryItem[];
  jewishEvents?: JewishWeddingEvent[];
  galleryPhotos?: string[];
  giftRegistry?: GiftRegistry;
  /** Colonnes familles libres — remplace les champs parents/grands-parents imposés */
  familyColumns?: FamilyColumn[];
  parentsGroom?: { father?: string; mother?: string; isDivorced?: boolean; titleStyle?: ParentTitleStyle };
  parentsBride?: { father?: string; mother?: string; isDivorced?: boolean; titleStyle?: ParentTitleStyle };
  grandparentsGroom?: { grandfather?: string; grandmother?: string; paternalGrandfather?: string; paternalGrandmother?: string; maternalGrandfather?: string; maternalGrandmother?: string };
  grandparentsBride?: { grandfather?: string; grandmother?: string; paternalGrandfather?: string; paternalGrandmother?: string; maternalGrandfather?: string; maternalGrandmother?: string };
  /** Nom de famille affiché : "Famille Attia" / "Famille Cohen" */
  groomFamilyName?: string;
  brideFamilyName?: string;
  monogramSvg?: string;
  /** Style du logo (« m01 »…, « custom » = importé, « none » = supprimé) */
  monogramStyle?: string;
  /** Le couple a cliqué sur un logo (le 1er est enregistré d'office, sans choix) */
  monogramChosen?: boolean;
  /** Taille d'affichage du monogramme dans la carte (px) */
  monogramSizePx?: number;
  practicalInfoText?: string;
  guestMessageText?: string;
  /** Verset hébraïque (פסוק) affiché en arc au sommet du site */
  hebrewQuote?: string;
  /** Prénoms en hébreu, affichés sous les prénoms calligraphiés */
  brideNameHe?: string;
  groomNameHe?: string;
  /** Logo en lettres hébraïques (décor Jardin) : « אש »… ; vide = initiales des prénoms hébreux */
  hebrewMonogram?: string;
  /** « Le 770 » : texte de la rubrique tsédaka (absent = celui du modèle, vide = retiré) */
  tsedakaText?: string;
  /** « La Flamme » : question posée aux invités avant les trois bénédictions (absent = celle du modèle, vide = retirée) */
  blessingText?: string;
  /** « Le Papillon » : texte de la capsule du temps (absent = celui du modèle, vide = retiré) */
  capsuleText?: string;
  /** Contacts pour les questions des invités (WhatsApp) */
  contacts?: GuestContact[];
};

export type InviteLink = {
  id: string;
  label: string;
  /** Event IDs from RSVPForm.events that this link unlocks (empty = all) */
  eventIds: string[];
  token: string;
};

/** Full persisted model — align API/Supabase columns to this shape */
export type WeddingSite = {
  id: string;
  slug: string;
  coupleName: string;
  groomName: string;
  brideName: string;
  /** ISO 8601 instants (includes time); never render raw — use formatWeddingDate */
  date: string;
  /** Redundant HH:mm for forms/APIs that split date/time; optional if fully in `date` */
  time: string;
  city: string;
  venue: string;
  welcomeText: string;
  mainText: string;
  language: SiteLanguage;
  theme: WeddingTheme;
  sections: WeddingSections;
  content?: WeddingSiteContent;
  /** Config RSVP dynamique publiée avec le mini-site (localStorage démo puis Supabase) */
  rsvpForm?: RSVPForm;
  /** Liens d'invitation segmentés par événement */
  inviteLinks?: InviteLink[];
  /** Clé privée d'accès public (?k=) — renvoyée uniquement au propriétaire */
  accessKey?: string | null;
  /** Masque la signature « © Oheve Wedding » en bas du site public */
  hideSignature?: boolean;
  /**
   * Type d'événement du compte propriétaire (mariage, bar_mitsva, bat_mitsva,
   * brit_mila), renvoyé par le serveur depuis users.event_type — jamais
   * envoyé par le builder. Absent = mariage.
   */
  eventType?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WeddingTemplateProps = {
  site: WeddingSite;
  /** Lien au nom d'un invité (?pour=) : les modèles qui ont leur propre ouverture l'y écrivent */
  guestName?: string | null;
};

export type WeddingTemplateComponent = ComponentType<WeddingTemplateProps>;

export type StyleQuizAnswers = {
  solemnOrLuxury: 'sober' | 'luxury';
  modernOrRomantic: 'modern' | 'romantic';
  lightOrDark: 'light' | 'dark';
  scriptOrSimple: 'elegant' | 'simple';
  infoOrMinimal: 'rich' | 'minimal';
  culture: 'french' | 'israeli' | 'oriental' | 'international';
  heroMood: 'editorial' | 'warm' | 'cinematic';
  paletteFamily: 'neutral' | 'gold' | 'pastel' | 'terracotta';
  cardVisual: 'clean' | 'depth' | 'glass';
  rhythm: 'calm' | 'balanced' | 'celebration';
  photoTreatment: 'light' | 'moody' | 'vintage';
  ctaTone: 'discreet' | 'bold';
  storyDensity: 'short' | 'full';
  eventFormat: 'single-day' | 'multi-day';
  rtlSupport: 'auto' | 'force-hebrew';
};

export const defaultWeddingSections = (): WeddingSections => ({
  hero: true,
  coupleStory: false,
  program: true,
  location: true,
  accommodations: true,
  rsvp: true,
  faq: true,
  gallery: false,
  jewishSection: false,
  giftRegistry: false,
  practicalInfo: true,
  guestMessage: true,
  dressCode: false,
  qrCode: true,
});

/** Multiplicateur appliqué aux tailles de titres/prénoms selon TitleSize */
export const TITLE_SIZE_SCALE: Record<TitleSize, number> = {
  small: 0.78,
  medium: 1,
  large: 1.15,
  huge: 1.32,
};

export const defaultWeddingTheme = (): WeddingTheme => ({
  style: 'classic',
  ambiance: 'chic',
  primaryColor: '#8F947F',
  secondaryColor: '#C7B7A5',
  backgroundColor: '#F6F2EA',
  textColor: '#3D3229',
  fontFamily: "'Cormorant Garamond', Georgia, serif",
  titleSize: 'large',
  borderRadius: 12,
  cardStyle: 'shadow',
  layout: 'centered',
});
