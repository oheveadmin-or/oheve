/**
 * Phrases propres aux faire-part de Bar Mitsva (et de Coupe de cheveux : « Le Soleil », « Le Billet de Match », « Le Taxi Jaune ») où l'enfant parle à la première
 * personne (« La Harpe de David », « Le 770 », « La Flamme »). Le builder les met dans les cases
 * de l'étape « Textes » quand on choisit le modèle : ce qui est écrit dans les
 * cases est exactement ce que voient les invités.
 */
import type { InvitationTexts, WeddingSiteContent } from '../types';
import type { InvitationTextField } from './invitationTexts';
import { defaultInvitationTexts, invitationTextFields } from './invitationTexts';

export const HARPE_STYLE = 'faire-part-harpe';
export const STYLE_770 = 'faire-part-770';
export const STYLE_FLAMME = 'faire-part-flamme';
export const STYLE_SOLEIL = 'faire-part-soleil';
/** Bat Mitsva : même principe, la jeune fille parle à la première personne */
export const STYLE_PAPILLON = 'faire-part-papillon';
export const STYLE_BASKET = 'faire-part-basket';
export const STYLE_TAXI = 'faire-part-taxi';
export const STYLE_POLO = 'faire-part-polo';
/** Brit Mila : ici ce sont les parents qui parlent */
export const STYLE_SAVANE = 'faire-part-savane';
export const STYLE_CIRQUE = 'faire-part-cirque';
export const STYLE_DOLCE_VITA = 'faire-part-dolce-vita';
export const STYLE_MATELOT = 'faire-part-matelot';
export const STYLE_LUNE = 'faire-part-lune';
export const STYLE_NOISETTE = 'faire-part-noisette';
export const STYLE_SAUGE = 'faire-part-sauge';

export const HARPE_WELCOME = 'Treize ans, treize cordes, et une mélodie à écrire avec vous.';
export const THANKS_770 = 'et moi avons la joie de vous inviter à célébrer ma Bar Mitsva.';
/** Texte de la rubrique tsédaka du 770, tant que la famille n'écrit pas le sien */
export const TSEDAKA_770 = 'Au 770, le Rabbi confiait un dollar à ses visiteurs pour qu’ils le donnent à la tsédaka. Pour mes treize ans, j’aimerais que ce geste continue avec nous.';
export const THANKS_FLAMME = 'j’ai la joie de vous inviter à ma Bar Mitsva.';
/** Question de la rubrique « La flamme », tant que la famille n'écrit pas la sienne */
export const BLESSING_FLAMME = 'Pour ma Bar Mitsva, quelle bénédiction aimeriez-vous me transmettre\u00a0?';

/** « Le Papillon » : mots avant les parents ; la 1re ligne reste quand les parents ne sont pas saisis */
export const TODAY_PAPILLON = 'Aujourd’hui, j’ai douze ans.';
/** Texte de la capsule du temps, tant que la famille n'écrit pas le sien */
export const CAPSULE_PAPILLON = 'Écrivez-moi une phrase à relire dans huit ans. Mes parents la garderont avec les souvenirs de ma Bat Mitsva.';

/** Un modèle à la première personne : ses phrases, et ce que le builder en dit */
export type BarMitsvaModel = {
  welcome: string;
  /** Phrase d'accueil proposée d'un clic, jamais imposée : elle raconte un souvenir personnel */
  welcomeIdea?: string;
  thanks: string;
  thanksHe: string;
  /** Phrase placée d'office juste avant la date (absente = case vide) */
  invitation?: string;
  invitationHe?: string;
  /** Mots placés d'office avant les noms des parents */
  withParents: string;
  /** Emplacement de la phrase d'invitation, si ce n'est pas sous les parents */
  thanksHint?: string;
  logoHelp: string;
  openingHelp: string;
  guestHelp: string;
};

const MODELS: Record<string, BarMitsvaModel> = {
  [HARPE_STYLE]: {
    welcome: HARPE_WELCOME,
    thanks: 'je vous invite à ma montée à la Torah, puis à la fête.',
    thanksHe: 'אני מזמין אתכם לעלייה שלי לתורה, ואחריה למסיבה.',
    withParents: 'Avec mes parents,',
    logoHelp: 'Facultatif. Sans logo choisi, la lyre du modèle reste sur le carton bleu. Le logo choisi (ou importé) prend sa place et s’affiche aussi en haut du faire-part.',
    openingHelp: "L'invité arrive sur deux cartons : le bleu nuit, au prénom et à la date, posé sur le carton rayé « 13 ans ». Il fait glisser le carton bleu (ou le touche) : le carton rayé s'agrandit et devient le faire-part.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous les deux cartons, avant de faire glisser le carton bleu.",
  },
  [STYLE_770]: {
    welcome: '',
    thanks: THANKS_770,
    thanksHe: 'ואני שמחים להזמינכם לחגוג איתנו את בר המצווה שלי.',
    withParents: 'Mes parents,',
    logoHelp: 'Facultatif. Sans logo choisi, l’initiale du prénom reste dans la couronne de laurier. Le logo choisi (ou importé) prend sa place sur la carte et en haut du faire-part.',
    openingHelp: "L'invité arrive sur la carte posée sur l'enveloppe bleu nuit et ses fleurs, au prénom et à la date. Il touche le médaillon doré « 770 » : le médaillon roule, les fleurs s'écartent et la carte devient le faire-part.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous la carte, avant de toucher le médaillon.",
  },
  [STYLE_FLAMME]: {
    welcome: '',
    thanks: THANKS_FLAMME,
    thanksHe: 'אני שמח להזמינכם לבר המצווה שלי.',
    invitation: 'Je vous attends pour ma mise des téfilines et ma montée à la Torah.',
    invitationHe: 'אשמח לראותכם בהנחת התפילין ובעלייה שלי לתורה.',
    withParents: 'Avec mes parents,',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) s’affiche en haut du faire-part et prend la place de la fleur au-dessus de la réponse. La flamme reste sur la carte : c’est elle qu’on touche pour ouvrir.',
    openingHelp: "L'invité arrive sur la carte au cadre de fleurs bleues, au prénom et à la date. Il touche la flamme : elle s'embrase, puis la carte tourne comme une page et découvre le faire-part.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous la carte, avant de toucher la flamme.",
  },
  [STYLE_SOLEIL]: {
    welcome: 'Trois ans de bouclettes\u00a0!',
    thanks: 'Venez couper ma première mèche\net goûter avec moi.',
    thanksHe: 'בואו לגזור את התלתל הראשון שלי\nולשמוח יחד איתי.',
    invitation: '',
    invitationHe: '',
    withParents: 'Je vous attends avec mes parents,',
    thanksHint: 'Sous le prénom, après le mot de bienvenue',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) prend la place de la petite flamme en haut de l’invitation. La flamme reste dans le soleil de l’ouverture.',
    openingHelp: "L'invité arrive devant le paysage au soleil couchant, au prénom de votre fils et à la date. Il fait glisser le soleil vers le haut (ou le touche) : le soleil se lève, les collines s'effacent et découvrent l'invitation.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Faites lever le soleil ».",
  },
  [STYLE_PAPILLON]: {
    welcome: '',
    welcomeIdea: 'Petite, je rêvais d’allumer les bougies de Chabbat aux côtés de ma maman.',
    thanks: 'je vous invite à partager cette joie.',
    thanksHe: 'אני מזמינה אתכם לחלוק איתנו את השמחה.',
    withParents: `${TODAY_PAPILLON} Avec mes parents,`,
    logoHelp: 'Facultatif. Le logo choisi (ou importé) s’affiche en haut de la lettre. Le papillon reste sur l’enveloppe : c’est lui qu’on touche pour ouvrir.',
    openingHelp: "L'invité arrive sur l'enveloppe bordeaux, au prénom et à la date. Il touche le papillon : le papillon bat des ailes et s'envole, l'enveloppe descend et découvre la lettre.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom au-dessus de l'enveloppe, avant de toucher le papillon.",
  },
  [STYLE_BASKET]: {
    welcome: '',
    thanks: 'J’ai 3 ans\u00a0! Qui vient dans mon équipe\npour ma première coupe de cheveux\net un grand goûter\u00a0?',
    thanksHe: 'אני בן 3! מי מצטרף לקבוצה שלי\nלתספורת הראשונה שלי\nולכיבוד חגיגי?',
    invitation: '',
    invitationHe: '',
    withParents: 'Avec mes parents,',
    thanksHint: 'Sous le prénom',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) s’affiche en haut de la carte, au-dessus du prénom.',
    openingHelp: "L'invité reçoit un billet de match au prénom de votre fils, avec la date, la ville et l'heure. Il tire le talon vers le bas (ou le touche) : le talon se détache, le billet s'envole et découvre l'invitation.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous le billet.",
  },
  [STYLE_TAXI]: {
    welcome: '',
    thanks: 'Papa et Maman vous invitent\nà ma première coupe de cheveux.\nAprès, on partage mon gâteau\u00a0!',
    thanksHe: 'אבא ואמא מזמינים אתכם\nלתספורת הראשונה שלי.\nואחר כך נתחלק בעוגה שלי!',
    invitation: '',
    invitationHe: '',
    withParents: 'Avec mes parents,',
    thanksHint: 'Sous le prénom',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) s’affiche en haut de la carte, au-dessus du prénom.',
    openingHelp: "L'invité arrive devant le 770 de Brooklyn, au prénom de votre fils et à la date. Il touche le taxi jaune (ou le fait glisser vers la droite) : le taxi démarre, on s'approche de l'immeuble et la carte « par avion » apparaît.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Touchez le taxi jaune ».",
  },
  [STYLE_POLO]: {
    welcome: '',
    thanks: 'Papa et Maman vous invitent\nà partager ce grand jour avec nous.',
    thanksHe: 'אבא ואמא מזמינים אתכם\nלחגוג איתנו את היום הגדול.',
    invitation: '',
    invitationHe: '',
    withParents: '',
    thanksHint: 'Sous « Ma première coupe »',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) prend la place de l’initiale du prénom, sur le médaillon de l’enveloppe et dans le blason de la carte.',
    openingHelp: "L'invité reçoit une enveloppe de cuir doublée de tartan, fermée par un médaillon à l'initiale de votre fils. Il touche le médaillon : le rabat se lève et l'enveloppe descend pour découvrir l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous le prénom de votre fils, sur l'enveloppe.",
  },
  [STYLE_SAVANE]: {
    welcome: '',
    thanks: 'ont la joie de vous inviter à la\nBrit Mila de leur petit garçon.',
    thanksHe: 'שמחים להזמינכם לברית המילה\nשל בנם הקטן.',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) prend la place du nœud, en haut de la carte du programme.',
    openingHelp: "L'invité arrive sur une arche ivoire au lionceau, « Petit roi de la savane ». Il touche le lion : la couverture s'ouvre en deux comme une porte et découvre l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Touchez le lion ».",
  },
  [STYLE_CIRQUE]: {
    welcome: '',
    thanks: 'ont la joie de vous inviter à la\nBrit Mila de leur petit garçon.',
    thanksHe: 'שמחים להזמינכם לברית המילה\nשל בנם הקטן.',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) prend la place du tambour, en haut de la carte du programme.',
    openingHelp: "L'invité reçoit un billet d'entrée pour « Le petit cirque ». Il touche le chapiteau : le billet s'ouvre en deux comme un rideau et découvre l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Place réservée », puis « Pour » et son nom sur le billet.",
  },
  [STYLE_MATELOT]: {
    welcome: '',
    thanks: 'ont la joie de vous inviter à la\nBrit Mila de leur petit garçon.',
    thanksHe: 'שמחים להזמינכם לברית המילה\nשל בנם הקטן.',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: "Facultatif. Le logo choisi (ou importé) prend la place de l'ancre, en haut de la carte du programme.",
    openingHelp: "L'invité arrive sur une carte postale au voilier, « Petit matelot ». Il touche le bateau : une vague emporte la carte et découvre l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Touchez le bateau ».",
  },
  [STYLE_DOLCE_VITA]: {
    welcome: '',
    thanks: 'ont la joie de vous inviter à la\nBrit Mila de leur petit garçon.',
    thanksHe: 'שמחים להזמינכם לברית המילה\nשל בנם הקטן.',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) prend la place des citrons, en haut de la carte du programme.',
    openingHelp: "L'invité arrive sur un damier jaune, « Dolce vita » et sa branche de citrons. Il touche les citrons : la couverture glisse vers le haut comme une carte qu'on retire et découvre l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom au-dessus de « Touchez les citrons ».",
  },
  [STYLE_NOISETTE]: {
    welcome: '',
    thanks: 'vous invitent à la\nBrit Mila\nde leur petit garçon',
    thanksHe: 'שמחים להזמינכם לשמחת\nברית המילה\nשל בנם הקטן',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: "Facultatif. Le logo choisi (ou importé) prend la place de la petite enveloppe, sous le nœud de la carte du programme.",
    openingHelp: "L'invité reçoit une enveloppe couleur noisette nouée d'un ruban, avec une montgolfière et un cheval à bascule. Il touche le nœud : le ruban s'envole, le rabat se lève et l'enveloppe descend pour découvrir l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Touchez le nœud pour ouvrir ».",
  },
  [STYLE_SAUGE]: {
    welcome: '',
    thanks: 'vous invitent à la\nBrit Mila\nde leur petit garçon',
    thanksHe: 'שמחים להזמינכם לשמחת\nברית המילה\nשל בנם הקטן',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: "Facultatif. Le logo choisi (ou importé) prend la place de la petite enveloppe, sous le nœud de la carte du programme.",
    openingHelp: "L'invité reçoit une enveloppe vert sauge nouée d'un ruban, avec une montgolfière et un cheval à bascule. Il touche le nœud : le ruban s'envole, le rabat se lève et l'enveloppe descend pour découvrir l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Touchez le nœud pour ouvrir ».",
  },
  [STYLE_LUNE]: {
    welcome: '',
    thanks: 'ont la joie de vous inviter à la\nBrit Mila de leur petit garçon.',
    thanksHe: 'שמחים להזמינכם לברית המילה\nשל בנם הקטן.',
    invitation: '',
    invitationHe: '',
    withParents: '',
    logoHelp: 'Facultatif. Le logo choisi (ou importé) prend la place de Saturne, en haut de la carte du programme.',
    openingHelp: "L'invité arrive sous une nuit étoilée où un ourson dort dans la lune, « Au clair de la lune ». Il touche la lune : un cercle s'ouvre autour d'elle et découvre l'invitation. La page défile ensuite toute seule, jusqu'à ce que l'invité touche l'écran.",
    guestHelp: "Envoyez à chacun son propre lien : en l'ouvrant, il lit « Pour » et son nom sous « Touchez la lune ».",
  },
};

export const barMitsvaModel = (style?: string | null): BarMitsvaModel | undefined => (style ? MODELS[style] : undefined);

/** Cases de l'étape « Textes » pour ce modèle (proposition et emplacement) */
export function modelTextFields(model: BarMitsvaModel, eventType?: string | null): InvitationTextField[] {
  return invitationTextFields(eventType).map((f) => {
    if (f.key === 'thanks') return { ...f, title: "L'invitation", hint: model.thanksHint ?? 'Sous les noms des parents', fr: model.thanks, he: model.thanksHe };
    if (f.key === 'invitation') return { ...f, title: 'Avant la date', fr: model.invitation ?? 'Retrouvons-nous le', he: model.invitationHe ?? 'ניפגש ביום' };
    if (f.key === 'reception') return { ...f, title: 'Après les horaires', hint: 'Sous les horaires et les lieux' };
    return { ...f, hint: f.key === 'dressCode' ? 'Sous les horaires, le petit mot de la fin' : `${f.hint}, sous les horaires` };
  });
}

type Draft = { content: WeddingSiteContent; welcomeText: string };

/** Passe les phrases jamais modifiées à la voix du nouveau modèle (ou les rend au texte commun en le quittant) */
export function swapModelTexts(draft: Draft, from: string, to: string, eventType?: string | null): Draft {
  const [old, next] = [barMitsvaModel(from), barMitsvaModel(to)];
  if (old === next) return draft;
  const common = defaultInvitationTexts(eventType);
  const voice = (m?: BarMitsvaModel): InvitationTexts => (m ? { ...common, thanks: { fr: m.thanks, he: '' }, invitation: { fr: m.invitation ?? '', he: '' } } : common);
  const [before, after] = [voice(old), voice(next)];
  const texts: InvitationTexts = { ...(draft.content.invitationTexts ?? before) };
  for (const k of ['thanks', 'invitation'] as const) {
    const current = texts[k];
    if ((current?.fr ?? '').trim() === (before[k]?.fr ?? '').trim() && !current?.he?.trim()) texts[k] = after[k];
  }
  const welcome = draft.welcomeText.trim();
  const untouched = !welcome || welcome === old?.welcome;
  return {
    content: { ...draft.content, invitationTexts: texts },
    welcomeText: untouched ? next?.welcome ?? '' : draft.welcomeText,
  };
}
