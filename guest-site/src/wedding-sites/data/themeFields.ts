/**
 * Champs du builder qu'un thème n'affiche PAS : le builder les retire pour ce
 * thème, pour qu'aucun client n'écrive dans le vide.
 *
 * Source de vérité, relevée par un test réel (chaque champ rempli avec un
 * repère unique, le site du thème affiché, le repère cherché dans la page) :
 * voir guest-site/THEMES_CHAMPS.md, qui décrit la méthode et le tableau.
 *
 * Règles :
 * - un thème absent de HIDDEN garde tous les champs (comportement d'avant) ;
 * - l'usage dépend du template, pas de l'événement : une entrée sert au
 *   mariage comme à la Bat Mitsva ;
 * - les hébergements ne sont jamais retirés (tous les thèmes les affichent) ;
 * - les 5 phrases du faire-part restent toujours proposées : un thème qui
 *   n'en affichait pas une doit l'afficher (cf. La Libellule), et peut
 *   adapter leur titre, leur emplacement et leur texte proposé (PHRASES).
 */
import type { InvitationTexts, WeddingSite } from '../types';
import type { InvitationTextKey, InvitationTextField } from './invitationTexts';
import { defaultInvitationTexts } from './invitationTexts';

export type BuilderField =
  /** Étape Textes : « Phrase d'accueil » */
  | 'welcomeText'
  /** Étape Textes : « Texte principal » */
  | 'mainText'
  /** Prénom(s) en hébreu (étape du prénom) */
  | 'nameHe'
  /** Logo monogramme (étape du prénom) */
  | 'logo'
  /** Étape Familles entière */
  | 'families'
  /** « Autre texte pour les familles » (étape Textes) */
  | 'familyText'
  /** Étape Passouk entière */
  | 'passouk'
  /** Lieux : « Photo du lieu (URL) » */
  | 'venuePhoto'
  /** Lieux : « Description courte » */
  | 'venueDescription'
  /** Lieux : « Lien Waze » */
  | 'venueWaze'
  /** Programme, événement principal : heure, lieu et description (repris de « La date » et « Les lieux ») */
  | 'mainEventDetails'
  /** Programme, événement principal : le lieu seulement (repris de « Les lieux ») */
  | 'mainEventPlace'
  /** Phrases du faire-part : « Version hébraïque » */
  | 'phrasesHebrew'
  /** Style : polices et tailles */
  | 'titleFont' | 'scriptFont' | 'bodyFont' | 'titleSize' | 'nameSize'
  /** Style : « Ambiance » et « Mise en page » */
  | 'ambianceLayout'
  /** Style : « Rayon des angles » */
  | 'borderRadius'
  /** Style : « Navigation des invités » */
  | 'navStyle'
  /** Style : « L'ouverture du site » (accueil direct / enveloppe cachetée) */
  | 'siteOpening'
  /** Étape Photos entière */
  | 'gallery'
  /** Invités : FAQ */
  | 'faq'
  /** Formulaire de réponse : « Titre RSVP » */
  | 'rsvpTitle'
  /** Formulaire de réponse : boissons et restrictions alimentaires */
  | 'rsvpExtras'
  /** Tableau des événements RSVP : colonnes Jour, Heure, Lieu, Description, Icône */
  | 'rsvpEventDetails'
  /** « Aperçu RSVP » sous l'aperçu du site (formulaire déjà intégré au site) */
  | 'rsvpPreview';

/** Réglages communs aux faire-part et invitations « clé en main » (décor et mise en page fixes) */
const FIXED_LAYOUT: BuilderField[] = ['ambianceLayout', 'borderRadius'];
/** Formulaire de réponse intégré au site : pas d'aperçu séparé, ni de colonnes jamais affichées */
const EMBEDDED_RSVP: BuilderField[] = ['rsvpEventDetails', 'rsvpPreview'];

/** Invitation animée (InvitationTemplate) : tous ses décors partagent le même template */
const INVITATION_TEMPLATE: BuilderField[] = [
  ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
  'welcomeText', 'venueDescription', 'mainEventDetails', 'titleFont', 'siteOpening', 'rsvpTitle',
  // Ni galerie ni photo du lieu : le décor du modèle suffit
  'gallery', 'venuePhoto',
];

/**
 * Faire-part Oheve du mariage (FairePartTemplate : Bleu poudré, Le Médaillon,
 * Les Jardins de Minuit, Olive et Cire) : pas de FAQ, pas d'« autre texte pour
 * les familles », titre de réponse fixe, tailles et navigation du modèle.
 * Les hébergements y sont affichés (section « Où dormir »).
 */
const FAIRE_PART_OHEVE: BuilderField[] = [
  ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
  'familyText', 'faq', 'titleSize', 'nameSize', 'navStyle', 'rsvpTitle',
];
/** Les portes de Jérusalem, Le Grand Escalier : le lieu de la houppa vient de « Les lieux » */
const FAIRE_PART_PAGES: BuilderField[] = [
  ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
  'familyText', 'mainEventPlace', 'titleSize', 'nameSize', 'navStyle',
];

/** La Tulipe, Le Sceau de Cire, L'Orchidée : même structure */
const BAT_MITSVA_CARD: BuilderField[] = [
  ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
  'welcomeText', 'nameHe', 'venuePhoto', 'venueWaze', 'phrasesHebrew', 'titleFont', 'titleSize', 'nameSize', 'navStyle',
];

/** Faire-part à la première personne (Le Papillon, La Harpe de David, Le 770, La Flamme, Le Soleil, Le Billet de Match, Le Taxi Jaune) : pas de version hébraïque des phrases */
const FIRST_PERSON_CARD: BuilderField[] = [...FIXED_LAYOUT, ...EMBEDDED_RSVP, 'navStyle', 'phrasesHebrew'];

const HIDDEN: Record<string, BuilderField[]> = {
  // ── Mariage ──
  // Thèmes personnalisables : prénoms hébreux jamais affichés ; « Ambiance » et
  // « Mise en page » sans effet visible ; polices/tailles relevées une à une.
  'stripes-editorial': ['nameHe', 'ambianceLayout', 'scriptFont', 'titleSize'],
  'vintage-blue': ['nameHe', 'ambianceLayout', 'bodyFont', 'titleSize'],
  'classic': ['nameHe', 'ambianceLayout', 'scriptFont', 'nameSize'],
  'voile-ivoire': ['nameHe', 'ambianceLayout'],
  // Bleu poudré et Les Jardins de Minuit : ni photo du lieu, ni galerie
  'faire-part-bleu': [...FAIRE_PART_OHEVE, 'venuePhoto', 'gallery'],
  'faire-part-minuit': [...FAIRE_PART_OHEVE, 'venuePhoto', 'gallery'],
  // Le Médaillon : gravure du domaine du modèle, ni galerie ni photo du lieu
  'faire-part-medaillon': [...FAIRE_PART_OHEVE, 'gallery', 'venuePhoto'],
  // Olive et Cire : polaroïds aux paysages du modèle (pas de galerie) ; boutons Google Maps et Waze sur chaque lieu
  'faire-part-olive': [...FAIRE_PART_OHEVE, 'gallery', 'venuePhoto'],
  // Les portes de Jérusalem, Le Grand Escalier : ni galerie ni photo du lieu
  'faire-part-jerusalem': [...FAIRE_PART_PAGES, 'gallery', 'venuePhoto'],
  'faire-part-escalier': [...FAIRE_PART_PAGES, 'gallery', 'venuePhoto'],
  'faire-part-chateau': [...FAIRE_PART_PAGES, 'gallery', 'venuePhoto'],
  // Lettre grenat : même structure, décor du modèle seulement
  'faire-part-lettre': [...FAIRE_PART_PAGES, 'gallery', 'venuePhoto'],
  // Le Jardin des Lys : la serre du modèle, ni galerie ni photo du lieu ; le lieu de la houppa s'affiche au programme
  'faire-part-lys': [...FIXED_LAYOUT, ...EMBEDDED_RSVP, 'familyText', 'titleSize', 'nameSize', 'navStyle', 'gallery', 'venuePhoto'],
  // ── Bar Mitsva (invitation-tefillin : cf. INVITATION_TEMPLATE plus bas) ──
  'faire-part-harpe': FIRST_PERSON_CARD,
  'faire-part-770': FIRST_PERSON_CARD,
  'faire-part-flamme': FIRST_PERSON_CARD,
  // ── Coupe de cheveux (Halaké) ; Brit Mila : aussi l'Invitation animée et l'Arche eucalyptus (INVITATION_TEMPLATE) ──
  'faire-part-soleil': FIRST_PERSON_CARD,
  'faire-part-basket': FIRST_PERSON_CARD,
  'faire-part-taxi': FIRST_PERSON_CARD,
  'faire-part-polo': FIRST_PERSON_CARD,
  // ── Brit Mila ──
  'faire-part-savane': FIRST_PERSON_CARD,
  'faire-part-cirque': FIRST_PERSON_CARD,
  'faire-part-dolce-vita': FIRST_PERSON_CARD,
  'faire-part-matelot': FIRST_PERSON_CARD,
  'faire-part-lune': FIRST_PERSON_CARD,
  'faire-part-noisette': FIRST_PERSON_CARD,
  'faire-part-sauge': FIRST_PERSON_CARD,
  // ── Bat Mitsva ──
  'faire-part-papillon': FIRST_PERSON_CARD,
  'faire-part-libellule': [
    ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
    'mainText', 'familyText', 'passouk', 'logo', 'venuePhoto', 'venueWaze', 'mainEventPlace', 'phrasesHebrew',
    'titleFont', 'scriptFont', 'titleSize', 'nameSize', 'navStyle', 'rsvpExtras',
  ],
  'faire-part-tulipe': BAT_MITSVA_CARD,
  'faire-part-sceau': BAT_MITSVA_CARD,
  'faire-part-orchidee': BAT_MITSVA_CARD,
  'faire-part-grenat': BAT_MITSVA_CARD,
  // ── Partagés mariage / Bat Mitsva ──
  'faire-part-nacre': [
    ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
    'welcomeText', 'phrasesHebrew', 'titleFont', 'scriptFont', 'titleSize', 'nameSize', 'navStyle', 'gallery', 'venuePhoto',
  ],
  'invitation-aquarelle': [
    ...FIXED_LAYOUT, ...EMBEDDED_RSVP,
    'welcomeText', 'logo', 'venueDescription', 'mainEventDetails', 'titleFont', 'scriptFont', 'titleSize', 'nameSize',
    'navStyle', 'siteOpening', 'rsvpTitle', 'gallery', 'venuePhoto',
  ],
  'invitation-animee': INVITATION_TEMPLATE,
  'invitation-papillons': INVITATION_TEMPLATE,
  'invitation-eucalyptus': INVITATION_TEMPLATE,
  'invitation-pivoines': INVITATION_TEMPLATE,
  'invitation-jardin': INVITATION_TEMPLATE,
  'invitation-tefillin': INVITATION_TEMPLATE,
};

/** Le thème n'affiche pas ce champ : le builder ne le propose pas */
export function hides(style: string | null | undefined, field: BuilderField): boolean {
  return !!style && (HIDDEN[style]?.includes(field) ?? false);
}

/** Étapes retirées du builder quand le thème n'en affiche rien */
export function hiddenSteps(style: string | null | undefined): string[] {
  return [
    hides(style, 'families') ? 'familles' : '',
    hides(style, 'passouk') ? 'passouk' : '',
    hides(style, 'gallery') ? 'photos' : '',
    // Le Médaillon, Les Jardins de Minuit, Olive et Cire : leur ouverture fait partie du modèle, l'étape n'aurait rien d'autre
    style === 'faire-part-medaillon' || style === 'faire-part-minuit' || style === 'faire-part-olive' ? 'invitation' : '',
  ].filter(Boolean);
}

type PhraseOverride = Partial<Pick<InvitationTextField, 'title' | 'hint' | 'fr' | 'he'>>;

/**
 * Les 5 phrases selon le modèle : leur titre et leur emplacement réels, et le
 * texte du modèle proposé d'office. Le template affiche la phrase à cet endroit.
 */
const PHRASES: Record<string, Partial<Record<InvitationTextKey, PhraseOverride>>> = {
  // Les portes de Jérusalem : les phrases du faire-part d'origine
  'faire-part-jerusalem': {
    invitation: { hint: 'Sous vos prénoms, sur le premier carton', fr: 'Ils seraient très honorés de vous compter parmi eux pour les accompagner sous la houppa.', he: 'נשמח ונתכבד לראותכם איתנו תחת החופה.' },
    reception: { hint: 'Sur le carton « La Réception »', fr: 'À l’issue de la cérémonie, nous vous invitons à porter un premier « Le’haïm » à nos côtés.', he: 'בתום החופה נשמח להרים איתכם כוסית ״לחיים״.' },
    memorial: { hint: 'Sous le lieu de la houppa' },
    dressCode: { hint: 'Sous le lieu de la houppa, en doré' },
  },
  // Les Portes du Château : les phrases de la maquette
  'faire-part-chateau': {
    invitation: { hint: 'Sous le titre « Le rendez-vous »', fr: 'Venez traverser les jardins avec nous,\ndu premier oui à la dernière valse.', he: 'בואו לפסוע איתנו בין הגנים,\nמן החופה ועד הריקוד האחרון.' },
    reception: { hint: 'Sous le titre « La réception » (facultatif)', fr: '' },
    memorial: { hint: 'Sur le carton « L’invitation »' },
    dressCode: { hint: 'En bas du carton « La réception »', fr: 'Tenue de soirée', he: 'לבוש ערב' },
  },
  // Le Jardin des Lys : les phrases de la maquette ; réception et pensée, absentes de la maquette, sont facultatives
  'faire-part-lys': {
    thanks: { hint: 'Sur la carte « L’invitation », sous les noms des familles' },
    invitation: { hint: 'Sur la carte « Le lieu », sous le titre', fr: 'Entre les palmes et les lys,\nnous unirons nos vies sous la houppa.', he: 'בין הדקלים לחבצלות,\nנאחד את חיינו תחת החופה.' },
    reception: { hint: 'Sur la carte « Le lieu », sous l’adresse (facultatif)', fr: '' },
    memorial: { hint: 'Pour les proches disparus, au-dessus de votre signature (facultatif)', fr: '' },
    dressCode: { hint: 'En bas du programme', fr: 'Élégance de jardin', he: 'אלגנטיות של גן' },
  },
  'faire-part-libellule': {
    thanks: { title: "L'invitation", hint: 'Sous le prénom et les noms des parents', fr: 'ont la joie de vous inviter à célébrer sa' },
    invitation: { title: 'Avant la date', hint: 'Entre « Bat Mitsva » et la date (facultatif)', fr: '' },
    reception: { title: 'Après le lieu', hint: 'Sous le lieu de la soirée' },
    memorial: { hint: 'Pour les proches disparus, sous le programme de la soirée' },
    dressCode: { hint: 'Le petit mot de la fin, sous le programme' },
  },
};

/** Applique au besoin le titre, l'emplacement et le texte du modèle aux cases de l'étape Textes */
export function themePhraseFields(style: string | null | undefined, fields: InvitationTextField[]): InvitationTextField[] {
  const own = style ? PHRASES[style] : undefined;
  return own ? fields.map((f) => ({ ...f, ...(own[f.key] ?? {}) })) : fields;
}

/** Texte proposé par le modèle pour une phrase (undefined : le texte de l'événement) */
export function themePhraseDefault(style: string | null | undefined, key: InvitationTextKey): string | undefined {
  return style ? PHRASES[style]?.[key]?.fr : undefined;
}

/**
 * Change de thème (ou ouvre un site) : chaque phrase jamais modifiée prend le
 * texte proposé par le nouveau modèle ; une phrase écrite par le client, ou
 * avec une version hébraïque, est gardée telle quelle.
 */
export function swapThemePhrases(texts: InvitationTexts | undefined, from: string | null | undefined, to: string | null | undefined, eventType?: string | null): InvitationTexts {
  const base = defaultInvitationTexts(eventType);
  const next: InvitationTexts = { ...(texts ?? base) };
  for (const k of Object.keys(base) as InvitationTextKey[]) {
    const before = (themePhraseDefault(from, k) ?? base[k]?.fr ?? '').trim();
    const after = themePhraseDefault(to, k) ?? base[k]?.fr ?? '';
    const cur = next[k];
    if (before === after.trim() || cur?.he?.trim()) continue;
    // Phrase jamais touchée : texte du thème quitté, ou texte commun de l'événement
    const untouched = !cur || [before, (base[k]?.fr ?? '').trim()].includes((cur.fr ?? '').trim());
    if (untouched && !(cur && !cur.fr.trim() && before)) next[k] = { fr: after, he: '' };
  }
  return next;
}

/**
 * Phrase à afficher sur le site pour ce thème : le texte du client ; vidé =
 * retirée ; resté au texte commun de l'événement = le texte du modèle (les
 * sites enregistrés avant gardent ainsi la voix du modèle, sans migration).
 */
export function themePhrase(site: Pick<WeddingSite, 'theme' | 'content' | 'eventType' | 'language'>, key: InvitationTextKey): string {
  const base = (defaultInvitationTexts(site.eventType)[key]?.fr ?? '').trim();
  const own = themePhraseDefault(site.theme?.style, key);
  const t = site.content?.invitationTexts?.[key];
  if (site.language === 'he' && t?.he?.trim()) return t.he.trim();
  if (!t) return (own ?? base).trim();
  const fr = (t.fr ?? '').trim();
  if (!fr) return '';
  return own !== undefined && fr === base ? own.trim() : fr;
}
