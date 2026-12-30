import type { CSSProperties, FormEvent } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import { MonogramGenerator } from './MonogramGenerator';
import { RSVPBuilder } from '@guest/rsvp/RSVPBuilder';
import { RSVPPreview } from '@guest/rsvp/RSVPPreview';
import { ErrorBoundary } from '@guest/components/ErrorBoundary';
import { createDefaultRSVPForm, newEvent, type RSVPEvent, type RSVPForm } from '@guest/rsvp/types';
import { ALL_STYLE_PRESETS, FONT_OPTIONS, STYLE_PRESETS, type ThemePreset } from '../data/weddingThemes';
import { defaultInvitationTexts, invitationTextFields, withInvitationTexts, type InvitationTextKey } from '../data/invitationTexts';
import { applyColorCombination, COLOR_COMBINATIONS, type ColorCombination } from '../data/colorCombinations';
import { musicSuggestionsFor, DEEZER_SCHEME, musicLabelForUrl, deezerTrackId, isYouTubeUrl } from '../data/musicSuggestions';
import { createWeddingSite, updateWeddingSite, setAuthToken, hasAuthToken, onAuthLost, getWeddingSiteBySlug, uploadGalleryPhoto, uploadWeddingMusic, adaptPhotoToTheme } from '../services/weddingSiteService';
import type {
  AccommodationItem,
  CardStyle,
  FamilyColumn,
  FAQItem,
  HeroStyle,
  GuestContact,
  InvitationEffects,
  InviteLink,
  JewishWeddingEvent,
  PatternId,
  SeparatorStyle,
  SiteLanguage,
  ThemeAmbiance,
  ThemeLayout,
  TitleSize,
  WeddingSite,
  WeddingSiteContent,
  WeddingTheme,
} from '../types';
import { defaultWeddingTheme } from '../types';
import { autoSections } from '../utils/autoSections';
import { withPrettyNames } from '../utils/names';
import { eventDefaultPaletteName, eventHeroName, eventSiteConfig, isWeddingEvent, mainEventLabel, normalizeEventType, programDefaults, shabbatHotelLabel, siteDisplayName, verseSuggestions } from '../utils/eventType';
import type { SiteEventType } from '../utils/eventType';
import { eventBasePath, eventTypeFromPath, useCanonicalEventPath } from '../utils/eventRoutes';
import { EventIcon, mainIconKind } from './EventIcon';
import { getPatternStyle } from '../templates/PatternOverlay';
import { getFamilyColumns } from '../templates/templateParts';
import { hebrewLogoText } from '../templates/invitationParts';
import { mergeDateAndTimeToIso } from '../utils/date';
import { eventDateTextToIso, frenchLongDate, hebrewDateFromIso, isoToEventDateText } from '../utils/hebrewDate';
import { jewishRsvpId } from '../utils/inviteFilter';
import { generateSlugFromDisplayName, slugify } from '../utils/slug';
import { getMyAccount } from '../services/weddingSiteService';
import { defaultRSVPEvents } from '@guest/rsvp/types';
import { applyThemePreset } from '../templates/themePresets';
import { invitationEffects, isAnimatedInvitation } from '../themes/InvitationTheme';
import { isFairePart } from '../themes/fairePart';
import { hiddenSteps, hides, swapThemePhrases, themePhraseFields, type BuilderField } from '../data/themeFields';
import { barMitsvaModel, BLESSING_FLAMME, CAPSULE_PAPILLON, modelTextFields, STYLE_770, STYLE_FLAMME, STYLE_PAPILLON, swapModelTexts, TSEDAKA_770 } from '../data/barMitsvaTexts';

import { WeddingSitePreview } from './WeddingSitePreview';
import { GuestEnvelopeLinks } from './GuestEnvelopeLinks';
import { ThemePicker } from './ThemePicker';
import { BuilderLogin } from './BuilderLogin';

// ─── Design Studio options ────────────────────────────────────────────────────

const HERO_STYLE_OPTIONS: { id: HeroStyle; label: string; icon: string; desc: string }[] = [
  { id: 'editorial',   label: 'Éditorial',   icon: '📰', desc: 'Deux colonnes structurées' },
  { id: 'faire-part',  label: 'Faire-part',  icon: '💌', desc: 'Style invitation papier' },
  { id: 'art-deco',    label: 'Art Déco',    icon: '◆',  desc: 'Géométrique 1920s' },
  { id: 'minimal',     label: 'Minimal',     icon: '⬜', desc: 'Épuré, espace blanc' },
  { id: 'royal',       label: 'Royal',       icon: '👑', desc: 'Héraldique formel' },
  { id: 'garden',      label: 'Botanique',   icon: '🌿', desc: 'Couronne de feuilles' },
  { id: 'cinematic',   label: 'Cinéma',      icon: '🎬', desc: 'Plein écran dramatique' },
  { id: 'letterpress', label: 'Letterpress', icon: '🖋️', desc: 'Carte en relief' },
];

const PATTERN_OPTIONS: { id: PatternId; label: string }[] = [
  { id: 'none',               label: 'Aucun' },
  { id: 'ornament-star',      label: 'Étoile ornement' },
  { id: 'quatrefoil',         label: 'Croix perlée' },
  { id: 'hexagonal',          label: 'Hexagone' },
  { id: 'small-squares',      label: 'Carreaux' },
  { id: 'deco-geo',           label: 'Géo déco' },
  { id: 'horizontal-stripes', label: 'Rayures H' },
  { id: 'marble',             label: 'Marbre' },
  { id: 'olive-branch',       label: 'Olivier' },
  { id: 'art-nouveau',        label: 'Art Nouveau' },
  { id: 'oriental',           label: 'Oriental' },
  { id: 'stars-of-david',     label: 'Étoile David' },
  { id: 'oriental-geometry',  label: 'Géométrie orientale' },
  { id: 'paper-arabesque',    label: 'Papier & arabesques' },
];

const SEPARATOR_OPTIONS: { id: SeparatorStyle; label: string }[] = [
  { id: 'none',        label: 'Aucun' },
  { id: 'thin-line',   label: 'Ligne fine' },
  { id: 'double-line', label: 'Double ligne' },
  { id: 'dots-line',   label: 'Pointillés' },
  { id: 'diamond',     label: 'Losange' },
  { id: 'stars',       label: 'Étoiles' },
  { id: 'floral',      label: 'Floral' },
  { id: 'arabesque',   label: 'Arabesque' },
  { id: 'art-deco-sep', label: 'Art Déco' },
  { id: 'geometric',   label: 'Géométrique' },
];

const CARD_STYLE_OPTIONS: { id: CardStyle; label: string; desc: string }[] = [
  { id: 'solid',         label: 'Solid',         desc: 'Fond teinté discret' },
  { id: 'shadow',        label: 'Shadow',        desc: 'Ombre portée élégante' },
  { id: 'outline',       label: 'Outline',       desc: 'Bordure seule, transparent' },
  { id: 'glass',         label: 'Glass',         desc: 'Verre givré, flou' },
  { id: 'premium',       label: 'Premium',       desc: 'Dégradé luxueux' },
  { id: 'double-border', label: 'Double bordure', desc: 'Cadre intérieur' },
  { id: 'luxe',          label: 'Luxe',          desc: 'Ombre intense' },
];

function SepMini({ id, color }: { id: SeparatorStyle; color: string }) {
  const w = 88;
  const h = 14;
  if (id === 'none') return null;
  switch (id) {
    case 'thin-line':
      return <svg width={w} height={h}><line x1="0" y1="7" x2={w} y2="7" stroke={color} strokeWidth="1" opacity="0.5"/></svg>;
    case 'double-line':
      return <svg width={w} height={h}><line x1="0" y1="5" x2={w} y2="5" stroke={color} strokeWidth="1" opacity="0.5"/><line x1="8" y1="9" x2={w - 8} y2="9" stroke={color} strokeWidth="0.6" opacity="0.28"/></svg>;
    case 'dots-line':
      return <svg width={w} height={h}>{[0,1,2,3,4,5,6].map(i=><circle key={i} cx={i*12+8} cy="7" r={i===3?3:2} fill={color} opacity={i===3?0.8:0.4}/>)}</svg>;
    case 'diamond':
      return <svg width={w} height={h}><line x1="0" y1="7" x2="32" y2="7" stroke={color} strokeWidth="0.8" opacity="0.5"/><polygon points="44,4 49,7 44,10 39,7" fill={color} opacity="0.75"/><line x1="56" y1="7" x2={w} y2="7" stroke={color} strokeWidth="0.8" opacity="0.5"/></svg>;
    case 'stars':
      return <svg width={w} height={h}><line x1="0" y1="7" x2="24" y2="7" stroke={color} strokeWidth="0.8" opacity="0.4"/><polygon points="34,4 35.5,7.5 39,7.5 36.5,9.5 37.5,13 34,11 30.5,13 31.5,9.5 29,7.5 32.5,7.5" fill={color} opacity="0.7"/><line x1="44" y1="7" x2={w} y2="7" stroke={color} strokeWidth="0.8" opacity="0.4"/></svg>;
    case 'floral':
      return <svg width={w} height={h}><line x1="0" y1="7" x2="28" y2="7" stroke={color} strokeWidth="0.6" opacity="0.35"/><circle cx="40" cy="7" r="3.5" fill={color} opacity="0.7"/><circle cx="40" cy="3" r="2" fill={color} opacity="0.45"/><circle cx="40" cy="11" r="2" fill={color} opacity="0.45"/><circle cx="36" cy="7" r="2" fill={color} opacity="0.45"/><circle cx="44" cy="7" r="2" fill={color} opacity="0.45"/><line x1="52" y1="7" x2={w} y2="7" stroke={color} strokeWidth="0.6" opacity="0.35"/></svg>;
    case 'arabesque':
      return <svg width={w} height={h}><line x1="0" y1="7" x2="26" y2="7" stroke={color} strokeWidth="0.7" opacity="0.4"/><path d="M32,5 C36,9 40,10 44,7 C40,4 36,5 32,9 Z" fill={color} opacity="0.45"/><circle cx="44" cy="7" r="2" fill={color} opacity="0.7"/><line x1="52" y1="7" x2={w} y2="7" stroke={color} strokeWidth="0.7" opacity="0.4"/></svg>;
    case 'wave':
      return <svg width={w} height={h}><path d={`M0,7 C11,3 22,11 33,7 C44,3 55,11 66,7 C77,3 88,11 88,7`} fill="none" stroke={color} strokeWidth="1.2" opacity="0.5"/></svg>;
    case 'art-deco-sep':
      return <svg width={w} height={h}><line x1="0" y1="7" x2="22" y2="7" stroke={color} strokeWidth="0.8" opacity="0.45"/><polygon points="28,4 33,7 28,10 23,7" fill="none" stroke={color} strokeWidth="0.9" opacity="0.7"/><rect x="35" y="4.5" width="6" height="6" fill={color} opacity="0.6" transform="rotate(45 38 7)"/><polygon points="54,4 59,7 54,10 49,7" fill="none" stroke={color} strokeWidth="0.9" opacity="0.7"/><line x1="60" y1="7" x2={w} y2="7" stroke={color} strokeWidth="0.8" opacity="0.45"/></svg>;
    case 'geometric':
      return <svg width={w} height={h}><line x1="0" y1="7" x2="28" y2="7" stroke={color} strokeWidth="0.8" opacity="0.4"/><polygon points="44,2 56,7 44,12 32,7" fill="none" stroke={color} strokeWidth="0.9" opacity="0.7"/><circle cx="44" cy="7" r="2.5" fill={color} opacity="0.55"/><line x1="56" y1="7" x2={w} y2="7" stroke={color} strokeWidth="0.8" opacity="0.4"/></svg>;
    case 'ornate':
      return <svg width={w} height={h}><path d={`M0,7 C8,3 16,11 24,7 C30,4 34,10 44,7 C54,4 58,10 64,7 C72,3 80,11 88,7`} fill="none" stroke={color} strokeWidth="1" opacity="0.45"/><circle cx="44" cy="7" r="3" fill={color} opacity="0.65"/></svg>;
    default:
      return null;
  }
}

/** ID stable dans rsvpForm.events pour chaque type d'événement juif */
const JEWISH_META: Record<JewishWeddingEvent['type'], { emoji: string; label: string }> = {
  'henne':          { emoji: '🌸', label: 'Henné' },
  'mairie':         { emoji: '🏛️', label: 'Mairie' },
  'chabbat-hatan':  { emoji: '🕌', label: 'Chabbat Hatan' },
  'houppa':         { emoji: '💍', label: 'Houppa & Cérémonie' },
  'brunch':         { emoji: '☕', label: 'Brunch' },
  'sheva-berakhot': { emoji: '🥂', label: 'Sheva Berakhot' },
  'depart':         { emoji: '👋', label: 'Au revoir des invités' },
  'pool-party':     { emoji: '🏊', label: 'Pool Party' },
  'montee-torah':   { emoji: '📜', label: 'Mise des Téfilines' },
  'chabbat':        { emoji: '🕯️', label: 'Chabbat' },
  'veille':         { emoji: '📖', label: 'Veille (Brit Itshak)' },
  'custom':         { emoji: '✨', label: 'Événement' },
};

/** Icône d'un événement RSVP : « jewish-chabbat-hatan » → chabbat-hatan, sinon par son ancien emoji */
function rsvpEventKind(ev: { id: string; emojiIcon?: string }): JewishWeddingEvent['type'] {
  const fromId = ev.id.startsWith('jewish-') ? ev.id.slice(7) : '';
  if (fromId in JEWISH_META) return fromId as JewishWeddingEvent['type'];
  const byEmoji = (Object.keys(JEWISH_META) as JewishWeddingEvent['type'][]).find((k) => JEWISH_META[k].emoji === ev.emojiIcon);
  return byEmoji ?? 'custom';
}

/** Programme proposé pour un mariage ; Bar/Bat Mitsva et Brit Mila : cf. utils/eventType */
const DEFAULT_JEWISH_EVENTS = programDefaults('mariage');

/** Ordre d'insertion des événements dans le formulaire RSVP */
const PROGRAM_ORDER: JewishWeddingEvent['type'][] = ['veille', 'montee-torah', 'chabbat', 'henne', 'mairie', 'chabbat-hatan', 'houppa', 'brunch', 'sheva-berakhot', 'depart', 'custom'];

/** Tous les types connus, pour retrouver le type d'un événement RSVP `jewish-<type>` */
const ALL_PROGRAM_DEFAULTS = [
  ...programDefaults('mariage'),
  ...programDefaults('bar_mitsva'),
  ...programDefaults('bat_mitsva'),
  ...programDefaults('brit_mila'),
  ...programDefaults('halake'),
];

const initialDate = (): { date: string; time: string } => ({ date: '', time: '' });

/** Modèle unique proposé (cf. VISIBLE_STYLE_IDS) : pas d'écran « Choisissez votre thème » */
const SINGLE_MODEL: ThemePreset | null = STYLE_PRESETS.length === 1 ? STYLE_PRESETS[0] : null;

// ─── Parcours en étapes (une étape à l'écran à la fois) ──────────────────────
const WIZARD_STEPS = [
  { id: 'maries', tab: 'Mariés', title: 'Les mariés', sub: 'Vos prénoms, en grand sur le site, et votre monogramme.' },
  { id: 'familles', tab: 'Familles', title: 'Les familles', sub: 'Parents, grands-parents… ligne par ligne.' },
  { id: 'passouk', tab: 'Passouk', title: 'Le passouk', sub: 'Le verset en arc, en haut du site.' },
  { id: 'date', tab: 'Date & lieu', title: 'Date & lieu', sub: 'La date, la salle et le programme de vos événements.' },
  { id: 'textes', tab: 'Textes', title: 'Les textes', sub: 'Chaque phrase, à votre façon.' },
  { id: 'style', tab: 'Style', title: 'Le style du site', sub: SINGLE_MODEL ? 'Polices, navigation et signature.' : 'Couleurs, polices, navigation et signature.' },
  { id: 'invitation', tab: 'Invitation', title: "L'invitation animée", sub: "L'ouverture, les animations et ce que vos invités pourront faire." },
  { id: 'musique', tab: 'Musique', title: 'La musique', sub: 'La chanson qui accompagne votre site.' },
  { id: 'photos', tab: 'Photos', title: 'Vos photos', sub: 'La galerie de votre site.' },
  { id: 'invites', tab: 'Invités', title: 'Vos invités', sub: 'Le formulaire de réponse, les hébergements et les questions.' },
  { id: 'fin', tab: 'Terminer', title: "C'est prêt !", sub: "Vos liens d'invitation et la publication du site." },
] as const;

type WizardStepId = (typeof WIZARD_STEPS)[number]['id'];

/** Onglet / titre de la 1re étape selon l'événement (« Les mariés » → « Le Bar Mitsva ») */
function wizardStep(st: (typeof WIZARD_STEPS)[number], eventType: SiteEventType) {
  if (st.id !== 'maries' || isWeddingEvent(eventType)) return st;
  const n = eventSiteConfig(eventType).names;
  return { ...st, tab: n.step, title: n.title, sub: n.sub };
}

/** Couleurs de l'événement (Bar Mitsva bleu nuit, Bat Mitsva pêche, Brit Mila bleu ciel) */
function withEventPalette(theme: WeddingTheme, ev: SiteEventType): WeddingTheme {
  if (theme.style === 'invitation-tefillin' || theme.style === 'invitation-papillons' || theme.style === 'invitation-eucalyptus' || theme.style === 'invitation-pivoines' || theme.style === 'invitation-jardin' || theme.style === 'invitation-aquarelle' || isFairePart(theme.style)) return theme;
  const name = eventDefaultPaletteName(ev);
  const combo = name ? COLOR_COMBINATIONS.find((c) => c.name === name) : undefined;
  return combo ? applyColorCombination(theme, combo) : theme;
}

export function WeddingSiteBuilder() {
  const { slug: routeSlug } = useParams<{ slug?: string }>();
  const [namesLocked, setNamesLocked] = useState(false);
  // Événement du compte (mariage, Bar/Bat Mitsva, Brit Mila) : donné par le
  // serveur avec le site ou avec /api/wedding-sites/me, jamais choisi ici.
  // Sans compte (lien /bar-mitsva/build ouvert directement), le préfixe de
  // l'URL donne l'événement.
  const location = useLocation();
  const [pathEvent] = useState<SiteEventType | null>(() => eventTypeFromPath(location.pathname));
  const [eventType, setEventType] = useState<SiteEventType>(() => pathEvent ?? 'mariage');
  // L'URL suit l'événement : /wedding/build d'un compte Bar Mitsva → /bar-mitsva/build
  useCanonicalEventPath(eventType, true);
  const wedding = eventType === 'mariage';
  const eventCfg = eventSiteConfig(eventType);
  // Préfixe des liens partagés : /wedding, /bar-mitsva, /bat-mitsva, /brit-mila
  const eventBase = eventBasePath(eventType);
  const programDefs = wedding ? DEFAULT_JEWISH_EVENTS : programDefaults(eventType);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitErrors, setSubmitErrors] = useState<string[]>([]);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  // Clé privée du site : les liens invités doivent inclure ?k=<clé> sinon la
  // page publique est bloquée par le serveur (site non devinable par slug).
  const [publishedKey, setPublishedKey] = useState<string | null>(null);
  // Jetons d'invitation réellement enregistrés côté serveur : un lien ajouté
  // ou modifié n'est valide qu'après « Enregistrer » (sinon page bloquée).
  const [savedInviteTokens, setSavedInviteTokens] = useState<string[]>([]);
  // Sans jeton (visiteur web sans l'app) : mode découverte — on laisse composer
  // mais la publication est réservée aux comptes Oheve (le serveur la refuse
  // de toute façon : autant l'afficher clairement).
  const [hasToken, setHasToken] = useState<boolean>(() => hasAuthToken());
  // Session refusée par le serveur en cours d'édition → bandeau de reconnexion
  const [sessionExpired, setSessionExpired] = useState(false);
  useEffect(() => onAuthLost(() => { setHasToken(false); setSessionExpired(true); }), []);
  const [slugCustom, setSlugCustom] = useState('');
  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([]);

  const [step, setStep] = useState<'pick' | 'build'>(SINGLE_MODEL ? 'build' : 'pick');
  const navigate = useNavigate();
  const [hasOpenedBuilder, setHasOpenedBuilder] = useState(false);
  useEffect(() => { if (step === 'build') setHasOpenedBuilder(true); }, [step]);
  const [wizIdx, setWizIdx] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const formColumnRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  function goToStep(idx: number) {
    const next = Math.max(0, Math.min(steps.length - 1, idx));
    setWizIdx(next);
    // Chaque étape repart du haut : colonne scrollable (mobile) ou page (ordinateur)
    formColumnRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
    // L'onglet actif reste visible dans la barre d'étapes défilante
    requestAnimationFrame(() => {
      const tab = tabsRef.current?.querySelector<HTMLElement>(`[data-step="${next}"]`);
      tab?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    });
  }
  // Thème du site existant chargé depuis le serveur (null = création) : le
  // sélecteur doit le présélectionner, y compris « classic ».
  const [loadedStyle, setLoadedStyle] = useState<WeddingTheme['style'] | null>(null);

  const [{ date, time }, setDt] = useState(initialDate);

  const [groomName, setGroomName] = useState('');
  const [brideName, setBrideName] = useState('');
  const [coupleName, setCoupleName] = useState('');
  const [city, setCity] = useState('');
  const [welcomeText, setWelcomeText] = useState('');
  const [mainText, setMainText] = useState('');
  // Site uniquement en français — le sélecteur de langue a été retiré.
  const language: SiteLanguage = 'fr';
  // Nouveau site : l'enveloppe cachetée est proposée d'office (les sites existants gardent leur arrivée)
  const [theme, setTheme] = useState<WeddingTheme>(() =>
    applyThemePreset({ ...defaultWeddingTheme(), ...(SINGLE_MODEL ? { ...SINGLE_MODEL.theme, style: SINGLE_MODEL.id } : {}), opening: 'envelope' } as WeddingTheme),
  );
  // « La Harpe de David », « Le 770 », « La Flamme », « Le Soleil » : on ne montre que les réglages qui changent vraiment le site
  const model = barMitsvaModel(theme.style);
  // Champs et étapes que ce thème n'affiche pas : retirés du builder (cf. data/themeFields.ts)
  const hide = (f: BuilderField) => hides(theme.style, f);
  const steps = WIZARD_STEPS.filter((s) => !hiddenSteps(theme.style).includes(s.id));
  const stepAt = steps[Math.min(wizIdx, steps.length - 1)];
  const wiz: WizardStepId = stepAt.id;
  const isLastStep = wizIdx >= steps.length - 1;
  /** Rejoue l'ouverture dans l'aperçu (« ▶ Voir ») */
  const [openingReplay, setOpeningReplay] = useState(0);
  // Nom d'invité de l'essai « ▶ Voir » d'un lien personnalisé ('' = enveloppe sans nom)
  const [openingGuest, setOpeningGuest] = useState('');
  const [hideSignature, setHideSignature] = useState(false);
  const [content, setContent] = useState<WeddingSiteContent>({
    venue: {
      name: '',
      address: '',
      googleMapsUrl: '',
      wazeUrl: '',
      photoUrl: '',
      description: '',
    },
    accommodationsIntro: '',
    accommodations: [],
    faq: [],
    texts: {
      memorialText: '',
      familyText: '',
    },
    invitationTexts: defaultInvitationTexts(),
    musicUrl: '',
    dressCode: {
      text: '',
      colors: ['#d9c3a5', '#b08d57', '#708d57'],
    },
  });
  const [rsvpForm, setRsvpForm] = useState<RSVPForm>(() => ({
    ...createDefaultRSVPForm('preview-draft'),
    weddingId: 'preview-draft',
  }));

  // ── Galerie : upload depuis l'appareil ──────────────────────────────────────
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [galleryUploading, setGalleryUploading] = useState(0);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  async function handleGalleryUpload(allFiles: File[]) {
    setGalleryError(null);
    // Rejette d'emblée les formats non-image (PDF, vidéo…) — le HEIC est converti en JPEG par le serveur
    const files = allFiles.filter((f) => f.type.startsWith('image/'));
    const invalid = allFiles.filter((f) => !f.type.startsWith('image/'));
    if (invalid.length) {
      setGalleryError(
        `Format invalide — seules les images (JPG, PNG, WebP…) sont acceptées : ${invalid
          .map((f) => f.name)
          .join(', ')}`,
      );
      if (!files.length) return;
    }
    setGalleryUploading(files.length);
    const failed: string[] = [];
    for (const file of files) {
      try {
        const url = await uploadGalleryPhoto(file);
        setContent((c) => ({ ...c, galleryPhotos: [...(c.galleryPhotos ?? []), url] }));
      } catch (err) {
        const reason = err instanceof Error && err.message ? ` — ${err.message}` : '';
        failed.push(`${file.name}${reason}`);
      } finally {
        setGalleryUploading((n) => Math.max(0, n - 1));
      }
    }
    if (failed.length)
      setGalleryError((prev) =>
        [prev, `Échec de l'envoi : ${failed.join(', ')}`].filter(Boolean).join(' · '),
      );
  }

  // ── Musique : envoi d'un morceau complet (les extraits Deezer font 30 s) ────
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const [musicUploading, setMusicUploading] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);

  async function handleMusicUpload(file: File) {
    setMusicError(null);
    if (!file.type.startsWith('audio/')) {
      setMusicError('Format invalide — envoyez un fichier audio (MP3, M4A…).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setMusicError('Fichier trop volumineux (15 Mo max).');
      return;
    }
    setMusicUploading(true);
    try {
      const url = await uploadWeddingMusic(file);
      setContent((c) => ({ ...c, musicUrl: url }));
    } catch (err) {
      setMusicError(err instanceof Error && err.message ? err.message : "Échec de l'envoi de la musique.");
    } finally {
      setMusicUploading(false);
    }
  }

  // ── Galerie : ré-adaptation IA au thème ─────────────────────────────────────
  const [adaptingIdx, setAdaptingIdx] = useState<number | null>(null);

  async function adaptGalleryPhoto(idx: number) {
    const src = (content.galleryPhotos ?? [])[idx];
    if (!src || adaptingIdx !== null) return;
    setGalleryError(null);
    setAdaptingIdx(idx);
    try {
      const adapted = await adaptPhotoToTheme(src, theme.style, {
        background: theme.backgroundColor,
        text: theme.textColor,
        accent: theme.primaryColor,
      });
      setContent((c) => {
        const arr = [...(c.galleryPhotos ?? [])];
        if (arr[idx] === src) arr[idx] = adapted; // ne pas écraser si l'ordre a changé
        return { ...c, galleryPhotos: arr };
      });
    } catch (err) {
      setGalleryError(
        `Adaptation IA impossible${err instanceof Error && err.message ? ` — ${err.message}` : ''}`,
      );
    } finally {
      setAdaptingIdx(null);
    }
  }

  function moveGalleryPhoto(idx: number, dir: -1 | 1) {
    setContent((c) => {
      const arr = [...(c.galleryPhotos ?? [])];
      const j = idx + dir;
      if (j < 0 || j >= arr.length) return c;
      [arr[idx], arr[j]] = [arr[j], arr[idx]];
      return { ...c, galleryPhotos: arr };
    });
  }

  function setInvitationText(key: InvitationTextKey, patch: { fr?: string; he?: string }) {
    setContent((c) => {
      const texts = c.invitationTexts ?? {};
      const current = texts[key] ?? { fr: '', he: '' };
      return { ...c, invitationTexts: { ...texts, [key]: { ...current, ...patch } } };
    });
  }

  function removeGalleryPhoto(idx: number) {
    setContent((c) => ({ ...c, galleryPhotos: (c.galleryPhotos ?? []).filter((_, i) => i !== idx) }));
  }

  const isoDate = useMemo(() => mergeDateAndTimeToIso(date, time), [date, time]);

  const displayCouple = wedding
    ? coupleName.trim() ||
      (brideName && groomName ? `${brideName} & ${groomName}` : coupleName || 'Vos prénoms')
    : siteDisplayName(eventType, brideName, groomName) || eventCfg.label.fr;

  // Sections déduites du contenu (plus de cases à cocher) : une section
  // apparaît dès qu'elle a quelque chose à montrer.
  const sections = useMemo(
    () => autoSections({ content, rsvpForm, venue: content.venue?.name ?? '', city }),
    [content, rsvpForm, city],
  );

  const draft = useMemo(
    (): WeddingSite => withPrettyNames({
      id: 'preview-draft',
      slug: slugCustom.trim()
        ? slugify(slugCustom)
        : generateSlugFromDisplayName(displayCouple) || 'apercu',
      coupleName: displayCouple,
      groomName: groomName || (wedding ? '…' : ''),
      brideName: brideName || (wedding ? '…' : ''),
      eventType,
      date: isoDate,
      time,
      city,
      // Source unique : le lieu vient de « Lieu principal » (content.venue)
      venue: content.venue?.name ?? '',
      welcomeText,
      mainText,
      language,
      theme,
      sections,
      content,
      rsvpForm,
      hideSignature,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [
      isoDate,
      time,
      displayCouple,
      groomName,
      brideName,
      eventType,
      city,
      welcomeText,
      mainText,
      language,
      theme,
      sections,
      content,
      slugCustom,
      rsvpForm,
      hideSignature,
    ]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    if (t) { setAuthToken(t); setHasToken(true); }

    if (!routeSlug) {
      // Nouveau site : l'événement et les noms viennent du compte (inscription
      // dans l'app). Mariage = rien à changer, le builder est déjà prêt.
      // Événement : celui du compte (app) en priorité, sinon le préfixe de l'URL.
      const applyEvent = (ev: SiteEventType) => {
        setEventType(ev);
        if (ev === 'mariage') return;
        setTheme((t) => withEventPalette(t, ev));
        const defs = programDefaults(ev);
        const main = defs.find((d) => d.type === 'houppa');
        setContent((c) => ({
          ...c,
          invitationTexts: defaultInvitationTexts(ev),
          // L'événement principal est coché d'office (c'est le faire-part)
          jewishEvents: main
            ? [{ id: crypto.randomUUID(), type: 'houppa', label: main.label, date: '', time: '', place: '', description: '', enabled: true }]
            : c.jewishEvents,
        }));
        setRsvpForm((f) => ({ ...f, events: defaultRSVPEvents(mainEventLabel(ev)) }));
      };
      getMyAccount().then((acc) => {
        if (!acc) { applyEvent(pathEvent ?? 'mariage'); return; }
        setBrideName((v) => v || acc.brideName || '');
        setGroomName((v) => v || acc.groomName || '');
        // Une adresse d'événement explicite (/bar-mitsva/build…) l'emporte sur le compte :
        // un compte mariage qui ouvre /bar-mitsva veut les thèmes Bar Mitsva. L'app, elle,
        // ouvre toujours /wedding/build : là, c'est le compte qui décide.
        applyEvent(pathEvent && pathEvent !== 'mariage' ? pathEvent : normalizeEventType(acc.eventType));
      }).catch(() => { applyEvent(pathEvent ?? 'mariage'); /* hors app / hors ligne */ });
      return;
    }

    // Jusqu'à 3 tentatives : un échec réseau ponctuel (WebView iPad, 4G…)
    // laissait le builder « vide » avec les prénoms déverrouillés.
    const load = (attempt: number) => {
    getWeddingSiteBySlug(routeSlug).then((site) => {
      if (!site) {
        setLoadError('Site introuvable. Vérifiez que vous avez bien publié votre site depuis l\'application.');
        return;
      }
      setLoadError(null);
      const siteEvent = normalizeEventType(site.eventType);
      setEventType(siteEvent);
      setGroomName(site.groomName || '');
      setBrideName(site.brideName || '');
      setCoupleName(site.coupleName || '');
      setCity(site.city || '');
      setWelcomeText(site.welcomeText || '');
      setMainText(site.mainText || '');
      if (site.theme && typeof site.theme === 'object') {
        setTheme(applyThemePreset({ ...defaultWeddingTheme(), ...(site.theme as WeddingTheme) }));
        setLoadedStyle((site.theme as WeddingTheme).style ?? 'classic');
      }
      if (site.content && typeof site.content === 'object') {
        const loaded = site.content as WeddingSiteContent;
        // Site d'avant les phrases du faire-part : préremplies (et « À la mémoire de… » repris)
        // Phrases jamais modifiées : celles du modèle du site (« La Libellule »…), comme sur la page publique
        const style = (site.theme as WeddingTheme | undefined)?.style;
        setContent((prev) => {
          const next = withInvitationTexts({ ...prev, ...loaded, invitationTexts: loaded.invitationTexts }, siteEvent);
          return { ...next, invitationTexts: swapThemePhrases(next.invitationTexts, null, style, siteEvent) };
        });
      }
      // Source unique du lieu : récupère l'ancien champ « Lieu précis » des
      // sites publiés avant la fusion dans « Lieu principal ».
      if (site.venue) {
        setContent((prev) => prev.venue?.name?.trim()
          ? prev
          : ({
              ...prev,
              venue: {
                ...(prev.venue ?? { name: '', address: '', googleMapsUrl: '', wazeUrl: '', photoUrl: '', description: '' }),
                name: site.venue,
              },
            }));
      }
      if (site.rsvpForm) setRsvpForm(site.rsvpForm);
      setHideSignature(site.hideSignature === true);
      if (site.inviteLinks?.length) setInviteLinks(site.inviteLinks);
      setSavedInviteTokens((site.inviteLinks ?? []).map((l) => l.token).filter(Boolean));
      if (site.date) {
        try {
          const d = new Date(site.date);
          const dateStr = d.toISOString().slice(0, 10);
          const timeStr = site.time || d.toTimeString().slice(0, 5);
          setDt({ date: dateStr, time: timeStr });
        } catch { /* ignore bad dates */ }
      }
      setPublishedId(site.id);
      setPublishedSlug(site.slug);
      if (site.accessKey) setPublishedKey(site.accessKey);
      setNamesLocked(true);
    }).catch((err: unknown) => {
      console.error('[WeddingSiteBuilder] Erreur chargement site:', err);
      if (attempt < 2) {
        setTimeout(() => load(attempt + 1), 1200);
        return;
      }
      setLoadError('Impossible de charger le site. Vérifiez votre connexion et réessayez.');
    });
    };
    load(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSlug]);

  useEffect(() => {
    setRsvpForm((f) => (f.weddingId === draft.id ? f : { ...f, weddingId: draft.id }));
  }, [draft.id]);

  // Événements retirés du programme d'un type de fête (ex. « Cérémonie de Bat
  // Mitsva ») : décochés sur les sites existants, sinon ils resteraient
  // affichés sans case pour les retirer.
  useEffect(() => {
    if (wedding) return;
    const allowed = new Set<string>(programDefs.map((d) => d.type));
    const stale = (content.jewishEvents ?? []).filter((e) => e.enabled && e.type !== 'custom' && !allowed.has(e.type));
    if (!stale.length) return;
    setContent((prev) => ({
      ...prev,
      jewishEvents: (prev.jewishEvents ?? []).map((e) => (stale.some((s) => s.id === e.id) ? { ...e, enabled: false } : e)),
    }));
    for (const e of stale) syncJewishEventToRsvp(e.type, { label: e.label, enabled: false });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, content.jewishEvents]);

  // Migration : s'assure que les événements juifs activés ont un RSVPEvent avec ID stable
  useEffect(() => {
    const enabledJewish = (content.jewishEvents ?? []).filter((e) => e.enabled);
    if (!enabledJewish.length) return;
    setRsvpForm((prev) => {
      let events = [...prev.events];
      let changed = false;
      const ORDER = PROGRAM_ORDER;
      for (const jev of enabledJewish) {
        const stableId = jewishRsvpId(jev.type);
        const meta = JEWISH_META[jev.type];
        if (!events.find((e) => e.id === stableId)) {
          const rank = ORDER.indexOf(jev.type);
          const insertBefore = events.findIndex((e) => {
            const eType = ALL_PROGRAM_DEFAULTS.find((d) => jewishRsvpId(d.type) === e.id)?.type;
            return eType !== undefined && ORDER.indexOf(eType) > rank;
          });
          const ev: RSVPEvent = newEvent(stableId, jev.label || meta.label, {
            enabled: true,
            emojiIcon: meta.emoji,
            time: jev.time ?? '',
            place: jev.place ?? '',
            askAttendance: true,
            askGuestCount: true,
          });
          if (insertBefore >= 0) events.splice(insertBefore, 0, ev);
          else events.push(ev);
          changed = true;
        } else {
          // Sync les champs depuis jewish vers rsvp
          const idx = events.findIndex((e) => e.id === stableId);
          const cur = events[idx];
          const next = {
            ...cur,
            label: jev.label || meta.label,
            time: jev.time || cur.time,
            place: jev.place || cur.place,
            emojiIcon: meta.emoji,
          };
          if (JSON.stringify(cur) !== JSON.stringify(next)) {
            events[idx] = next;
            changed = true;
          }
        }
      }
      return changed ? { ...prev, events } : prev;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** URL vide OK (champ optionnel) ; sinon exige http(s)://… */
  function isValidUrl(v?: string) {
    return !v || !v.trim() || /^https?:\/\/\S+\.\S+/.test(v.trim());
  }

  /** Musique : vide OK, schéma `deezer:<id>` OK, sinon URL http(s) valide. */
  function isValidMusicUrl(v?: string) {
    if (!v || !v.trim()) return true;
    if (deezerTrackId(v) != null) return true; // piste Deezer choisie dans la liste
    return isValidUrl(v);
  }

  /** Contrôle du format de tous les champs avant publication. */
  function validateFormats(): string[] {
    const errors: string[] = [];

    // Les champs des autres étapes ne sont plus à l'écran : `required` ne suffit plus
    if (wedding) {
      if (!groomName.trim() || !brideName.trim()) errors.push('Prénoms des mariés manquants (étape « Mariés »).');
    } else if (!groomName.trim()) {
      errors.push(`Nom de famille manquant (étape « ${eventCfg.names.step} »).`);
    } else if (!eventCfg.names.firstOptional && !brideName.trim()) {
      errors.push(`${eventCfg.names.first} manquant (étape « ${eventCfg.names.step} »).`);
    }
    if (!date) errors.push(`Date ${eventCfg.ofThe} manquante.`);
    else if (!isoDate) errors.push(`Date ou heure ${eventCfg.ofThe} invalide.`);
    if (time && !/^\d{2}:\d{2}$/.test(time)) errors.push('Heure invalide (format attendu : HH:MM).');

    if (slugCustom.trim() && !/^[a-z0-9à-ÿ\s-]+$/i.test(slugCustom.trim()))
      errors.push('Slug personnalisé invalide : lettres, chiffres et tirets uniquement.');

    const urlChecks: Array<[string, string | undefined]> = [
      ['Lien Google Maps du lieu', content.venue?.googleMapsUrl],
      ['Lien Waze du lieu', content.venue?.wazeUrl],
      ['Photo du lieu (URL)', content.venue?.photoUrl],
      ...(content.accommodations ?? []).flatMap((h, i): Array<[string, string | undefined]> => [
        [`Hôtel ${i + 1} — Google Maps`, h.googleMapsUrl],
        [`Hôtel ${i + 1} — Waze`, h.wazeUrl],
        [`Hôtel ${i + 1} — réservation`, h.bookingUrl],
      ]),
      ...(content.jewishEvents ?? []).flatMap((ev): Array<[string, string | undefined]> => [
        [`${ev.label || ev.type} — Google Maps`, ev.googleMapsUrl],
        [`${ev.label || ev.type} — Waze`, ev.wazeUrl],
      ]),
    ];
    for (const [label, value] of urlChecks) {
      if (!isValidUrl(value)) errors.push(`${label} : URL invalide (doit commencer par https://).`);
    }

    // Musique : une piste de la liste OU une URL de fichier audio https:// (plus de YouTube)
    if (isYouTubeUrl(content.musicUrl))
      errors.push('Musique : les liens YouTube ne sont plus acceptés. Choisissez une chanson dans la liste ou envoyez votre fichier audio.');
    else if (!isValidMusicUrl(content.musicUrl))
      errors.push('Lien musique : choisissez une chanson dans la liste ou collez une URL de fichier audio (https://…mp3).');

    (content.galleryPhotos ?? []).forEach((u, i) => {
      if (!/^https?:\/\/\S+/.test(u) && !u.startsWith('data:image/'))
        errors.push(`Galerie — photo ${i + 1} : URL invalide (doit commencer par https://).`);
    });

    return errors;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // « Entrée » dans un champ d'une étape intermédiaire : on avance, on ne publie pas
    if (!isLastStep) { goToStep(wizIdx + 1); return; }
    const errors = validateFormats();
    setSubmitErrors(errors);
    if (errors.length) return;
    setSaving(true);
    try {
      const custom = slugCustom.trim() ? slugify(slugCustom) : undefined;
      const finalInviteLinks: InviteLink[] = inviteLinks.map((l) => ({
        ...l,
        token: l.token || crypto.randomUUID().slice(0, 12),
      }));

      const siteData = {
        coupleName: displayCouple,
        groomName,
        brideName,
        date: isoDate,
        time,
        city,
        venue: content.venue?.name ?? '',
        welcomeText,
        mainText,
        language,
        theme,
        sections,
        content,
        rsvpForm: { ...rsvpForm, updatedAt: new Date().toISOString() },
        inviteLinks: finalInviteLinks,
        hideSignature,
        ...(custom ? { slug: custom } : {}),
      };

      const row = publishedId
        ? (await updateWeddingSite(publishedId, siteData)) ?? await createWeddingSite(siteData)
        : await createWeddingSite(siteData);

      setPublishedId(row.id);
      setPublishedSlug(row.slug);
      if (row.accessKey) setPublishedKey(row.accessKey);
      setInviteLinks(row.inviteLinks ?? finalInviteLinks);
      setSavedInviteTokens((row.inviteLinks ?? finalInviteLinks).map((l) => l.token).filter(Boolean));
      // Comme avant : une fois le site publié, les prénoms sont verrouillés
      // (ils définissent le site et son slug).
      setNamesLocked(true);
    } catch (err) {
      console.error(err);
      // « Load failed » / « Failed to fetch » = erreur réseau Safari/Chrome :
      // afficher un message compréhensible plutôt que le texte brut du navigateur.
      const raw = err instanceof Error ? err.message : '';
      const isNetwork = /load failed|failed to fetch|networkerror|network request failed/i.test(raw);
      alert(isNetwork
        ? 'Connexion au serveur impossible — vérifiez votre connexion internet et réessayez. Vos saisies ne sont pas perdues.'
        : raw || 'Erreur à la création.');
    } finally {
      setSaving(false);
    }
  }

  // ── Familles : colonnes libres (lignes seules, sans titre) ────────────────

  function addFamilyColumn() {
    setContent((c) => {
      const cols = [...(c.familyColumns ?? [])];
      if (cols.length >= 4) return c;
      cols.push({ id: crypto.randomUUID(), title: '', lines: [''] });
      return { ...c, familyColumns: cols };
    });
  }

  function removeFamilyColumn(id: string) {
    setContent((c) => ({ ...c, familyColumns: (c.familyColumns ?? []).filter((col) => col.id !== id) }));
  }

  function updateFamilyLine(colIdx: number, lineIdx: number, value: string) {
    setContent((c) => {
      const cols = [...(c.familyColumns ?? [])];
      const col = cols[colIdx];
      if (!col) return c;
      const lines = [...col.lines];
      lines[lineIdx] = value;
      cols[colIdx] = { ...col, lines };
      return { ...c, familyColumns: cols };
    });
  }

  function addFamilyLine(colIdx: number) {
    setContent((c) => {
      const cols = [...(c.familyColumns ?? [])];
      const col = cols[colIdx];
      if (!col) return c;
      cols[colIdx] = { ...col, lines: [...col.lines, ''] };
      return { ...c, familyColumns: cols };
    });
  }

  function removeFamilyLine(colIdx: number, lineIdx: number) {
    setContent((c) => {
      const cols = [...(c.familyColumns ?? [])];
      const col = cols[colIdx];
      if (!col) return c;
      cols[colIdx] = { ...col, lines: col.lines.filter((_, i) => i !== lineIdx) };
      return { ...c, familyColumns: cols };
    });
  }

  // Migration : matérialise les colonnes familles depuis les anciens champs
  // parents/grands-parents (sites déjà publiés), sinon 2 colonnes vides.
  // Pour un site EXISTANT (routeSlug présent) on attend la fin du chargement
  // (publishedId défini) — sinon on créait 2 colonnes vides AVANT que les
  // données legacy arrivent, et les vraies familles n'étaient jamais reprises.
  useEffect(() => {
    if (routeSlug && !publishedId) return;
    setContent((c) => {
      if (c.familyColumns?.length) return c;
      const legacy = getFamilyColumns({ ...draft, content: c });
      const cols: FamilyColumn[] = legacy.length
        ? legacy.map((col) => ({ id: crypto.randomUUID(), title: col.title, lines: col.lines.length ? col.lines : [''] }))
        : [
            { id: crypto.randomUUID(), title: '', lines: [''] },
            { id: crypto.randomUUID(), title: '', lines: [''] },
          ];
      return { ...c, familyColumns: cols };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishedId, routeSlug]);

  function updateVenueField(key: keyof NonNullable<WeddingSiteContent['venue']>, value: string) {
    setContent((prev) => ({
      ...prev,
      venue: {
        ...(prev.venue ?? {
          name: '',
          address: '',
          googleMapsUrl: '',
          wazeUrl: '',
          photoUrl: '',
          description: '',
        }),
        [key]: value,
      },
    }));
  }

  function updateReceptionField(key: keyof NonNullable<WeddingSiteContent['receptionVenue']>, value: string) {
    setContent((prev) => ({
      ...prev,
      receptionVenue: {
        ...(prev.receptionVenue ?? { name: '', address: '', googleMapsUrl: '', wazeUrl: '', photoUrl: '', description: '' }),
        [key]: value,
      },
    }));
  }

  function upsertAccommodation(idx: number, partial: Partial<AccommodationItem>) {
    setContent((prev) => {
      const list = [...(prev.accommodations ?? [])];
      const cur = list[idx] ?? {
        id: crypto.randomUUID(),
        name: '',
        address: '',
        distanceOrDuration: '',
        googleMapsUrl: '',
        bookingUrl: '',
      };
      list[idx] = { ...cur, ...partial };
      return { ...prev, accommodations: list.slice(0, 6) };
    });
  }

  function addAccommodation() {
    setContent((prev) => {
      const list = [...(prev.accommodations ?? [])];
      if (list.length >= 6) return prev;
      list.push({
        id: crypto.randomUUID(),
        name: '',
        address: '',
        distanceOrDuration: '',
        googleMapsUrl: '',
        bookingUrl: '',
      });
      return { ...prev, accommodations: list };
    });
  }

  function removeAccommodation(id: string) {
    setContent((prev) => ({ ...prev, accommodations: (prev.accommodations ?? []).filter((h) => h.id !== id) }));
  }

  function upsertFaq(idx: number, partial: Partial<FAQItem>) {
    setContent((prev) => {
      const list = [...(prev.faq ?? [])];
      const cur = list[idx] ?? { id: crypto.randomUUID(), question: '', answer: '' };
      list[idx] = { ...cur, ...partial };
      return { ...prev, faq: list };
    });
  }

  function addFaq() {
    setContent((prev) => ({ ...prev, faq: [...(prev.faq ?? []), { id: crypto.randomUUID(), question: '', answer: '' }] }));
  }

  function moveFaq(from: number, dir: -1 | 1) {
    setContent((prev) => {
      const list = [...(prev.faq ?? [])];
      const to = from + dir;
      if (to < 0 || to >= list.length) return prev;
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
      return { ...prev, faq: list };
    });
  }

  function removeFaq(id: string) {
    setContent((prev) => ({ ...prev, faq: (prev.faq ?? []).filter((q) => q.id !== id) }));
  }

  function syncJewishEventToRsvp(type: JewishWeddingEvent['type'], partial: { label?: string; time?: string; place?: string; date?: string; enabled?: boolean }) {
    const rsvpId = jewishRsvpId(type);
    const meta = JEWISH_META[type];

    // Extraire le numéro du jour depuis la date texte ("15 juin 2026" → "15")
    const dayLabel = partial.date ? (partial.date.trim().split(' ')[0] ?? '') : undefined;

    setRsvpForm((prev) => {
      const events = [...prev.events];

      // 1. Chercher par ID stable
      let idx = events.findIndex((e) => e.id === rsvpId);

      // 2. Fallback : chercher par emoji ou label similaire (migration données existantes)
      if (idx < 0) {
        idx = events.findIndex(
          (e) => e.emojiIcon === meta.emoji || e.label.toLowerCase().includes(meta.label.toLowerCase().slice(0, 4))
        );
        if (idx >= 0) {
          // Migrer l'ID vers le stable ID
          events[idx] = { ...events[idx], id: rsvpId };
        }
      }

      if (idx >= 0) {
        events[idx] = {
          ...events[idx],
          emojiIcon: meta.emoji,
          ...(partial.label !== undefined && { label: partial.label }),
          ...(partial.time !== undefined && { time: partial.time }),
          ...(partial.place !== undefined && { place: partial.place }),
          ...(dayLabel !== undefined && { dayLabel }),
          ...(partial.enabled !== undefined && { enabled: partial.enabled }),
        };
      } else if (partial.enabled) {
        const ORDER = PROGRAM_ORDER;
        const rank = ORDER.indexOf(type);
        const insertBefore = events.findIndex((e) => {
          const eType = ALL_PROGRAM_DEFAULTS.find((d) => jewishRsvpId(d.type) === e.id)?.type;
          return eType !== undefined && ORDER.indexOf(eType) > rank;
        });
        const newRsvpEvent: RSVPEvent = newEvent(rsvpId, partial.label ?? meta.label, {
          enabled: true,
          emojiIcon: meta.emoji,
          time: partial.time ?? '',
          place: partial.place ?? '',
          dayLabel: dayLabel ?? '',
          askAttendance: true,
          askGuestCount: true,
        });
        if (insertBefore >= 0) events.splice(insertBefore, 0, newRsvpEvent);
        else events.push(newRsvpEvent);
      }
      return { ...prev, events };
    });
  }

  function toggleJewishEvent(def: (typeof DEFAULT_JEWISH_EVENTS)[number], enabled: boolean) {
    setContent((prev) => {
      const list = [...(prev.jewishEvents ?? [])];
      const idx = list.findIndex((e) => e.type === def.type);
      if (enabled && idx < 0) {
        list.push({ id: crypto.randomUUID(), type: def.type, label: def.label, date: '', time: '', place: '', description: '', enabled: true });
      } else if (!enabled && idx >= 0) {
        list[idx] = { ...list[idx], enabled: false };
      } else if (enabled && idx >= 0) {
        list[idx] = { ...list[idx], enabled: true };
      }
      return { ...prev, jewishEvents: list };
    });
    syncJewishEventToRsvp(def.type, { label: def.label, enabled });
  }

  function upsertJewishEvent(type: JewishWeddingEvent['type'], partial: Partial<JewishWeddingEvent>) {
    setContent((prev) => {
      const list = [...(prev.jewishEvents ?? [])];
      const idx = list.findIndex((e) => e.type === type);
      if (idx >= 0) list[idx] = { ...list[idx], ...partial };
      return { ...prev, jewishEvents: list };
    });
    // Sync les champs pertinents vers le programme/RSVP
    syncJewishEventToRsvp(type, {
      ...(partial.label !== undefined && { label: partial.label }),
      ...(partial.time !== undefined && { time: partial.time }),
      ...(partial.place !== undefined && { place: partial.place }),
      ...(partial.date !== undefined && { date: partial.date }),
    });
  }

  /** Passe au modèle `preset` en gardant le contenu (textes, photos, réponses) */
  function chooseStylePreset(preset: ThemePreset) {
    const { heroStyle: _h, patternId: _p, separatorStyle: _s, cardStyle: _c, cornerDecor: _co, ...rest } = theme;
    const next = applyThemePreset({ ...rest, ...preset.theme, style: preset.id } as WeddingTheme);
    // Nouveau site de Bar/Bat Mitsva ou Brit Mila : le modèle prend les couleurs de l'événement
    setTheme(loadedStyle == null ? withEventPalette(next, eventType) : next);
    // « La Harpe de David », « Le 770 », « La Flamme » et « Le Soleil » parlent à la première personne : phrases jamais modifiées seulement
    const swapped = swapModelTexts({ content, welcomeText }, theme.style, preset.id, eventType);
    // Phrases jamais modifiées : celles du nouveau modèle (cf. data/themeFields.ts)
    setContent({ ...swapped.content, invitationTexts: swapThemePhrases(swapped.content.invitationTexts, theme.style, preset.id, eventType) });
    setWelcomeText(swapped.welcomeText);
  }

  if (step === 'pick') {
    return (
      <ThemePicker
        // Remonté au chargement du site : la présélection suit le thème enregistré
        key={loadedStyle ?? 'new'}
        currentStyleId={theme.style}
        isExisting={loadedStyle != null}
        eventType={eventType}
        // Toujours un moyen de revenir à son site sans changer de thème
        // (site enregistré, ou déjà ouvert dans le builder pendant cette visite) ;
        // site tout neuf : retour à l'accueil, comme « ← Retour » du builder
        onBack={loadedStyle != null || hasOpenedBuilder ? () => setStep('build') : () => navigate('/')}
        backLabel={loadedStyle != null || hasOpenedBuilder ? '← Retour à mon site' : '← Retour'}
        onSelect={(preset) => {
          // Même thème que le site enregistré : on garde ses réglages tels quels
          if (preset.id === theme.style && loadedStyle != null) { setStep('build'); return; }
          chooseStylePreset(preset);
          setStep('build');
        }}
      />
    );
  }

  return (
    <div className="wedding-builder-layout">
      <div style={formColumn} ref={formColumnRef}>
        <header style={{ marginBottom: '0.5rem' }}>
          <h1 style={h1}>{namesLocked ? `Personnaliser le site · ${wedding ? `${groomName} & ${brideName}` : displayCouple}` : 'Créer le mini-site'}</h1>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <Link to="/" style={{ fontSize: '0.92rem' }}>← Retour</Link>
            {!SINGLE_MODEL && (
              <button
                type="button"
                onClick={() => setStep('pick')}
                style={{
                  fontSize: '0.92rem',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#44597B',
                  padding: 0,
                  textDecoration: 'underline',
                  textDecorationStyle: 'dotted',
                  textUnderlineOffset: 3,
                }}
              >
                ✦ Changer de thème
              </button>
            )}
          </div>
        </header>

        {!hasToken && !import.meta.env.DEV && (
          <BuilderLogin
            key={sessionExpired ? 'expired' : 'absent'}
            expired={sessionExpired}
            onLoggedIn={() => {
              setHasToken(true);
              setSessionExpired(false);
              setGalleryError(null);
              setMusicError(null);
            }}
          />
        )}

        {loadError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '0.75rem 1rem', marginBottom: '1rem', fontSize: '0.88rem', color: '#991b1b', lineHeight: 1.5 }}>
            ⚠️ {loadError}
          </div>
        )}

        {/* ── Barre d'étapes : onglets défilants + barre de progression ── */}
        <nav style={stepNav} aria-label="Étapes de création">
          <div ref={tabsRef} className="wsb-step-tabs" style={stepTabs}>
            {steps.map((s, i) => {
              const done = i < wizIdx;
              const active = i === wizIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-step={i}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => goToStep(i)}
                  style={stepTab(active, done)}
                >
                  {done ? `✓ ${wizardStep(s, eventType).tab}` : `${i + 1}. ${wizardStep(s, eventType).tab}`}
                </button>
              );
            })}
          </div>
          <div style={{ height: 3, background: '#F5F2ED' }}>
            <div style={{ height: '100%', width: `${((wizIdx + 1) / steps.length) * 100}%`, background: '#929B83', transition: 'width 0.3s ease' }} />
          </div>
        </nav>

        <div style={{ margin: '1.1rem 0 1rem' }}>
          <p style={{ margin: 0, fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#929B83' }}>
            Étape {wizIdx + 1} sur {steps.length}
          </p>
          <h2 style={{ margin: '0.2rem 0 0.2rem', fontFamily: "'Fraunces', Georgia, serif", fontWeight: 500, fontSize: '1.9rem', color: '#343630' }}>
            {wizardStep(stepAt, eventType).title}
          </h2>
          <p style={{ margin: 0, fontSize: '0.9rem', color: '#7e8178' }}>{wizardStep(stepAt, eventType).sub}</p>
        </div>

        <form onSubmit={handleSubmit}>

          {wiz === 'maries' && !wedding && (
          <section style={block}>
            <h2 style={h2}>{eventCfg.names.firstOptional ? 'Le nom de la famille' : 'Son prénom'}</h2>
            <div style={grid2}>
              <label style={lab}>
                {eventCfg.names.first}
                {namesLocked && brideName.trim() ? (
                  <div style={lockedNameField}>
                    <span style={{ fontSize: '0.9rem' }}>🔒</span>
                    {brideName}
                  </div>
                ) : (
                  <input
                    style={inp}
                    required={!eventCfg.names.firstOptional}
                    placeholder={eventCfg.names.firstPlaceholder}
                    value={brideName}
                    onChange={(e) => setBrideName(e.target.value)}
                  />
                )}
              </label>
              <label style={lab}>
                {eventCfg.names.second}
                {namesLocked ? (
                  <div style={lockedNameField}>
                    <span style={{ fontSize: '0.9rem' }}>🔒</span>
                    {groomName}
                  </div>
                ) : (
                  <input style={inp} required placeholder={eventCfg.names.secondPlaceholder} value={groomName} onChange={(e) => setGroomName(e.target.value)} />
                )}
              </label>
            </div>
            {!hide('nameHe') && <label style={lab}>
              {eventCfg.names.firstHe}
              <input
                style={{ ...inp, direction: 'rtl' }}
                dir="rtl"
                lang="he"
                placeholder="Ex. נתן"
                value={content.brideNameHe ?? ''}
                onChange={(e) => setContent((c) => ({ ...c, brideNameHe: e.target.value }))}
              />
            </label>}
            <p style={{ fontSize: '0.8rem', color: '#7e8178', margin: 0 }}>
              Affiché en grand sur le site : <strong>{eventHeroName({ brideName, groomName, coupleName: '', language }) || '—'}</strong>
              {eventCfg.names.firstOptional ? ' — ajoutez le prénom dès qu’il est annoncé, le site se met à jour.' : ''}
            </p>
            {namesLocked && (
              <p style={{ fontSize: '0.78rem', color: '#92400e', background: '#fef3c7', borderRadius: 8, padding: '0.5rem 0.75rem', margin: 0 }}>
                Le nom est verrouillé — il a été défini depuis l'application Oheve.
              </p>
            )}
          </section>
          )}

          {wiz === 'maries' && wedding && (
          <section style={block}>
            <h2 style={h2}>Vos prénoms</h2>
            <div style={grid2}>
              <label style={lab}>
                Prénom marié
                {namesLocked ? (
                  <div style={lockedNameField}>
                    <span style={{ fontSize: '0.9rem' }}>🔒</span>
                    {groomName}
                  </div>
                ) : (
                  <input style={inp} required value={groomName} onChange={(e) => setGroomName(e.target.value)} />
                )}
              </label>
              <label style={lab}>
                Prénom mariée
                {namesLocked ? (
                  <div style={lockedNameField}>
                    <span style={{ fontSize: '0.9rem' }}>🔒</span>
                    {brideName}
                  </div>
                ) : (
                  <input style={inp} required value={brideName} onChange={(e) => setBrideName(e.target.value)} />
                )}
              </label>
            </div>
            {!hide('nameHe') && <div style={grid2}>
              <label style={lab}>
                Prénom du marié en hébreu (facultatif)
                <input
                  style={{ ...inp, direction: 'rtl' }}
                  dir="rtl"
                  lang="he"
                  placeholder="Ex. דוד"
                  value={content.groomNameHe ?? ''}
                  onChange={(e) => setContent((c) => ({ ...c, groomNameHe: e.target.value }))}
                />
              </label>
              <label style={lab}>
                Prénom de la mariée en hébreu (facultatif)
                <input
                  style={{ ...inp, direction: 'rtl' }}
                  dir="rtl"
                  lang="he"
                  placeholder="Ex. שרה"
                  value={content.brideNameHe ?? ''}
                  onChange={(e) => setContent((c) => ({ ...c, brideNameHe: e.target.value }))}
                />
              </label>
            </div>}
            {namesLocked && (
              <p style={{ fontSize: '0.78rem', color: '#92400e', background: '#fef3c7', borderRadius: 8, padding: '0.5rem 0.75rem', margin: 0 }}>
                Les prénoms sont verrouillés — ils ont été définis depuis l'application Oheve.
              </p>
            )}
            <label style={lab}>
              Nom affiché du couple
              <input
                style={inp}
                placeholder="Ex. Myriam & Eden"
                value={coupleName}
                onChange={(e) => setCoupleName(e.target.value)}
              />
            </label>
          </section>
          )}

          {wiz === 'date' && (
          <section style={block}>
            <h2 style={h2}>La date</h2>
            <div style={grid2}>
              <label style={lab}>
                {wedding ? 'Date du mariage' : `Date ${eventCfg.ofThe}`}
                <input
                  style={inp}
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDt({ date: e.target.value, time })}
                />
              </label>
              <label style={lab}>
                Heure
                <input
                  style={inp}
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setDt({ date, time: e.target.value })}
                />
              </label>
            </div>
            {/* Date hébraïque calculée automatiquement à partir du calendrier */}
            {date && hebrewDateFromIso(date) ? (
              <div style={hebrewDateBox}>
                <span style={{ color: '#7e8178' }}>{frenchLongDate(date)}</span>
                <br />
                <span style={{ color: '#7e8178' }}>Date hébraïque : </span>
                <strong style={{ fontWeight: 600 }}>{hebrewDateFromIso(date)?.fr}</strong>
                {' · '}
                <span dir="rtl" style={{ fontFamily: "'Frank Ruhl Libre', serif", fontSize: '1rem', unicodeBidi: 'isolate', whiteSpace: 'nowrap' }}>{hebrewDateFromIso(date)?.he}</span>
                <span style={{ display: 'block', fontSize: '0.72rem', color: '#7e8178', marginTop: 4 }}>
                  Calculée automatiquement. Si {wedding ? 'la Houppa a' : eventType === 'brit_mila' ? 'la Brit Mila a' : 'la cérémonie a'} lieu après le coucher du soleil, le jour hébraïque est le lendemain.
                </span>
              </div>
            ) : null}
            <label style={lab}>
              Ville
              <input style={inp} value={city} onChange={(e) => setCity(e.target.value)} />
            </label>
          </section>
          )}

          {wiz === 'textes' && !(hide('welcomeText') && hide('mainText')) && (
          <section style={block}>
            <h2 style={h2}>L'accueil</h2>
            {!hide('welcomeText') && <label style={lab}>
              Phrase d'accueil
              <input style={inp} value={welcomeText} onChange={(e) => setWelcomeText(e.target.value)} />
              {model?.welcomeIdea && !welcomeText.trim() ? (
                <button type="button" onClick={() => setWelcomeText(model.welcomeIdea ?? '')} style={{ ...invitationLinkBtn, marginTop: '0.4rem', textAlign: 'left' }}>
                  Utiliser la phrase du modèle : « {model.welcomeIdea} »
                </button>
              ) : null}
            </label>}
            {!hide('mainText') && <label style={lab}>
              Texte principal
              <textarea style={{ ...inp, minHeight: 88, resize: 'vertical' }} value={mainText} onChange={(e) => setMainText(e.target.value)} />
            </label>}
          </section>
          )}

          {wiz === 'passouk' && (
          <section style={block}>
            {/* ── Verset hébraïque en arc ── */}
            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#5c5f57', letterSpacing: '0.04em', display: 'block', marginBottom: '0.6rem' }}>
                ✡️ פסוק — Verset hébraïque {model ? '(en haut du faire-part)' : '(affiché en arc)'}
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: '0.75rem', direction: 'rtl' }}>
                {[{ v: '', label: '— Aucun —' }, ...verseSuggestions(eventType)].map(({ v, label }) => {
                  const isSelected = (content.hebrewQuote ?? '') === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setContent((c) => ({ ...c, hebrewQuote: v === '' ? undefined : v }))}
                      style={{
                        padding: '0.3rem 0.75rem',
                        borderRadius: 999,
                        border: `1.5px solid ${isSelected ? '#929B83' : '#ECE8E0'}`,
                        background: isSelected ? '#929B83' : '#fff',
                        color: isSelected ? '#fff' : '#5c5f57',
                        fontFamily: v ? "'Frank Ruhl Libre', serif" : 'inherit',
                        fontSize: v ? '0.9rem' : '0.78rem',
                        cursor: 'pointer',
                        fontWeight: isSelected ? 700 : 400,
                        direction: v ? 'rtl' : 'ltr',
                        transition: 'all 0.15s',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <input
                style={{ ...inp, fontFamily: "'Frank Ruhl Libre', serif", direction: 'rtl', fontSize: '1rem' }}
                placeholder="כתוב פסוק בחופשיות..."
                value={content.hebrewQuote ?? ''}
                onChange={(e) => setContent((c) => ({ ...c, hebrewQuote: e.target.value || undefined }))}
              />
            </div>
          </section>
          )}

          {/* ── Familles : colonnes libres ─────────────────────────────────── */}
          {wiz === 'familles' && (
          <section style={block}>
            <h2 style={h2}>👨‍👩‍👧 Familles (affiché sur le site)</h2>
            <p style={{ fontSize: '0.83rem', color: '#64748b', marginBottom: '1rem', lineHeight: 1.5 }}>
              {model ? `Une personne ou un couple par ligne${model.withParents ? `, après « ${model.withParents} »` : ''}. Écrivez librement` : 'Une colonne par famille, côte à côte sur le site. Écrivez les lignes librement'}{' '}
              (« M. et Mme Attia », « Mamie Simone »…).
            </p>
            {(content.familyColumns ?? []).map((col, ci) => (
              <div key={col.id} style={{ border: '1px solid #F5F2ED', borderRadius: 12, padding: '0.75rem', marginBottom: 10, background: '#FBFBF9' }}>
                {/* Repère dans le builder seulement : aucun nom de famille n'est affiché sur le site */}
                <p style={{ margin: '0 0 0.5rem', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#747E68' }}>
                  Famille {ci + 1}
                </p>
                {col.lines.map((line, li) => (
                  <div key={li} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                    <input
                      style={{ ...inp, marginTop: 0, flex: 1 }}
                      placeholder={li === 0 ? 'ex. M. et Mme Benitah' : 'ligne libre…'}
                      value={line}
                      onChange={(e) => updateFamilyLine(ci, li, e.target.value)}
                    />
                    <button
                      type="button"
                      title="Supprimer la ligne"
                      onClick={() => removeFamilyLine(ci, li)}
                      style={{ ...dangerInlineBtn, padding: '0 0.6rem' }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button type="button" style={ghostInlineBtn} onClick={() => addFamilyLine(ci)}>
                    + Ajouter une ligne
                  </button>
                  <button type="button" style={dangerInlineBtn} onClick={() => removeFamilyColumn(col.id)}>
                    Supprimer la famille
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              style={ghostInlineBtn}
              onClick={addFamilyColumn}
              disabled={(content.familyColumns ?? []).length >= 4}
            >
              + Ajouter une famille
            </button>
          </section>
          )}

          {/* ── Logo monogramme ─────────────────────────────────────────────── */}
          {/* Les 50 modèles sont conçus pour deux initiales de couple : réservé au
              mariage. Bar/Bat Mitsva, Brit Mila : monogramme doré automatique
              (initiale du prénom, ou du nom de famille). */}
          {wiz === 'maries' && (wedding || model) && !hide('logo') && (
          <section style={block}>
            <h2 style={h2}>{model ? 'Le logo' : '💍 Logo monogramme (IA)'}</h2>
            <p style={{ fontSize: '0.83rem', color: '#64748b', marginBottom: '1rem', lineHeight: 1.5 }}>
              {model
                ? model.logoHelp
                : 'Générez automatiquement un logo monogramme pour le site et les faire-part. Téléchargez en SVG.'}
            </p>
            <MonogramGenerator
              groomName={groomName}
              brideName={brideName}
              date={date}
              primaryColor={theme.primaryColor}
              backgroundColor={theme.backgroundColor}
              initialStyle={content.monogramStyle}
              initialSizePx={content.monogramSizePx}
              initialLogo={content.monogramSvg}
              onSelect={(svg, style, sizePx, chosen) => setContent((c) => ({ ...c, monogramSvg: svg, monogramStyle: style, monogramSizePx: sizePx, monogramChosen: chosen || c.monogramChosen }))}
            />
            {content.monogramSvg ? (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0.5rem 0.75rem', background: '#f0fdf4', borderRadius: 8, border: '1px solid #86efac', fontSize: '0.83rem', color: '#166534' }}>
                  ✅ Monogramme enregistré
                  <button
                    type="button"
                    onClick={() => setContent((c) => ({ ...c, monogramSvg: undefined, monogramStyle: 'none', monogramChosen: undefined }))}
                    style={{ marginLeft: 'auto', border: 'none', background: 'transparent', cursor: 'pointer', color: '#dc2626', fontWeight: 700, fontSize: '0.8rem' }}
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ) : null}
          </section>
          )}

          {/* Les faire-part Oheve ont leur propre arrivée : pas d'enveloppe à ajouter */}
          {wiz === 'style' && !isFairePart(theme.style) && !hide('siteOpening') && (
          <section style={block}>
            <h2 style={h2}>L'ouverture du site</h2>
            <p style={{ margin: '0 0 0.85rem', fontSize: '0.85rem', color: '#7e8178', lineHeight: 1.55 }}>
              Ce que vos invités voient en ouvrant le lien.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {(
                [
                  { v: 'direct', icon: '💌', title: 'Accueil direct', desc: "Vos prénoms et le compte à rebours s'affichent tout de suite." },
                  { v: 'envelope', icon: '✉️', title: 'Enveloppe cachetée', desc: "La carte arrive dans une enveloppe scellée à la cire, à vos initiales. L'invité touche le sceau pour le briser : le rabat s'ouvre et la carte sort de l'enveloppe. Une fois le site publié, chaque invité peut recevoir un lien où son nom s'écrit sur l'enveloppe." },
                ] as const
              ).map((o) => {
                const active = (theme.opening ?? 'direct') === o.v;
                return (
                  <div
                    key={o.v}
                    role="button"
                    tabIndex={0}
                    onClick={() => setTheme({ ...theme, opening: o.v })}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTheme({ ...theme, opening: o.v }); } }}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.85rem 1rem', borderRadius: 14, cursor: 'pointer', border: active ? '1.5px solid #929B83' : '1px solid #ece8e0', background: active ? '#f5f3ee' : '#fff' }}
                  >
                    <span style={{ flexShrink: 0, width: 42, height: 42, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: '1.15rem', background: active ? '#929B83' : '#f5f3ee' }}>{o.icon}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ display: 'block', fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: '1.15rem', fontWeight: 600 }}>{o.title}</strong>
                      <span style={{ display: 'block', fontSize: '0.8rem', color: '#7e8178', lineHeight: 1.45 }}>{o.desc}</span>
                    </span>
                    {o.v === 'envelope' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTheme({ ...theme, opening: 'envelope' });
                          setOpeningGuest('');
                          setOpeningReplay((n) => n + 1);
                          setPreviewOpen(true);
                        }}
                        style={{ flexShrink: 0, border: 'none', background: 'none', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 700, color: '#747E68' }}
                      >
                        ▶ Voir
                      </button>
                    ) : active ? (
                      <span style={{ flexShrink: 0, fontSize: '0.85rem', fontWeight: 700, color: '#747E68' }}>✓ Choisi</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
          )}

          {wiz === 'style' && (
          <section style={block}>
            <h2 style={h2}>🎨 Style & thème</h2>

            {/* Invitation animée, faire-part Oheve : décor et couleurs fixes du modèle — ni studio ni couleurs à choisir */}
            {!isAnimatedInvitation(theme.style) && !isFairePart(theme.style) && (<>
            {/* ── Studio de Design ─────────────────────────────────────────── */}
            <div style={{ marginTop: '0.5rem', padding: '1rem', background: 'linear-gradient(135deg, #FCFBF9 0%, #F5F2ED 100%)', borderRadius: 12, border: '1px solid #E2DED5' }}>
              <p style={{ margin: '0 0 1rem', fontSize: '0.78rem', fontWeight: 800, color: '#929B83', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Studio de design
              </p>

              {/* Réglages exclusifs à l'Éditorial Rayures : largeur & opacité des rayures du hero */}
              {theme.style === 'stripes-editorial' && (
                <div style={{ margin: '0 0 1.25rem', padding: '0.85rem', background: '#fff', border: '1px solid #e2e0da', borderRadius: 10 }}>
                  <p style={{ margin: '0 0 0.75rem', fontSize: '0.78rem', fontWeight: 800, color: '#555', letterSpacing: '0.04em' }}>▚ Rayures du hero</p>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: '#555', fontWeight: 600, marginBottom: 12 }}>
                    Largeur des rayures — {Math.round(theme.stripeWidth ?? 8)} px
                    <input
                      type="range"
                      min={2}
                      max={20}
                      step={1}
                      value={theme.stripeWidth ?? 8}
                      onChange={(e) => setTheme((t) => ({ ...t, stripeWidth: Number(e.target.value) }))}
                      style={{ width: '100%', marginTop: 6, accentColor: '#929B83' }}
                    />
                  </label>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: '#555', fontWeight: 600 }}>
                    Opacité des rayures — {Math.round((theme.stripeOpacity ?? 1) * 100)} %
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={Math.round((theme.stripeOpacity ?? 1) * 100)}
                      onChange={(e) => setTheme((t) => ({ ...t, stripeOpacity: Number(e.target.value) / 100 }))}
                      style={{ width: '100%', marginTop: 6, accentColor: '#929B83' }}
                    />
                  </label>
                </div>
              )}

              {/* Hero Style — sans effet sur les templates autonomes (hero sur-mesure). Voile Ivoire et Vintage Bleu n'ont même pas de bandeau d'info : section masquée entièrement. */}
              {theme.style === 'voile-ivoire' || theme.style === 'vintage-blue' ? null : ['stripes-editorial', 'editorial-cards'].includes(theme.style) ? (
                <p style={{ margin: '0 0 1.25rem', padding: '0.6rem 0.75rem', background: '#fffdf5', border: '1px solid #e7dfc9', borderRadius: 10, fontSize: '0.74rem', color: '#8a8060', lineHeight: 1.5 }}>
                  ℹ️ Ce thème a un haut de page sur-mesure : le « style du hero » ne s'applique pas.
                  Les motifs, séparateurs, cartes et couleurs ci-dessous restent actifs.
                </p>
              ) : (
              <>
              <p style={studioSectionLabel}>Style du hero (haut de page)</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: '1.25rem' }}>
                {HERO_STYLE_OPTIONS.map((h) => {
                  const active = (theme.heroStyle ?? 'editorial') === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setTheme({ ...theme, heroStyle: h.id })}
                      style={{
                        padding: '0.6rem 0.25rem 0.45rem',
                        border: `2px solid ${active ? '#929B83' : '#E2DED5'}`,
                        borderRadius: 10,
                        cursor: 'pointer',
                        background: active ? '#F5F2ED' : '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                        textAlign: 'center',
                      }}
                    >
                      <span style={{ fontSize: '1.2rem', lineHeight: 1 }}>{h.icon}</span>
                      <span style={{ fontSize: '0.6rem', fontWeight: 700, color: active ? '#929B83' : '#333', lineHeight: 1.2 }}>{h.label}</span>
                      <span style={{ fontSize: '0.52rem', color: '#666', lineHeight: 1.2 }}>{h.desc}</span>
                    </button>
                  );
                })}
              </div>
              </>
              )}

              {/* Pattern de fond — Voile Ivoire et Vintage Bleu ont leur propre fond, section masquée. */}
              {theme.style !== 'voile-ivoire' && theme.style !== 'vintage-blue' && (
              <>
              <p style={studioSectionLabel}>Motif de fond</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5, marginBottom: '0.75rem' }}>
                {PATTERN_OPTIONS.map((p) => {
                  const active = (theme.patternId ?? 'none') === p.id;
                  const patBg = p.id !== 'none' ? getPatternStyle(p.id, theme.primaryColor) : {};
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setTheme({ ...theme, patternId: p.id })}
                      style={{
                        padding: '0.3rem 0.15rem',
                        border: `2px solid ${active ? '#929B83' : '#E2DED5'}`,
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                      }}
                    >
                      <div
                        style={{
                          width: 36,
                          height: 26,
                          borderRadius: 5,
                          // backgroundColor (longhand) : ne pas mélanger le
                          // shorthand `background` avec backgroundImage/Repeat
                          // (React warning « conflicting style properties »)
                          backgroundColor: theme.backgroundColor || '#fcfbf9',
                          ...patBg,
                          backgroundRepeat: patBg.backgroundRepeat ?? 'repeat',
                          border: `1px solid ${active ? '#a5b4fc' : '#e8e4f5'}`,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: '0.5rem', fontWeight: 600, color: active ? '#929B83' : '#444', textAlign: 'center', lineHeight: 1.2, wordBreak: 'break-word' }}>
                        {p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              {(theme.patternId ?? 'none') !== 'none' && (
                <label style={{ ...lab, fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.25rem' }}>
                  <span style={{ whiteSpace: 'nowrap' }}>Opacité : {Math.round((theme.patternOpacity ?? 0.07) * 100)}%</span>
                  <input
                    type="range"
                    style={{ flex: 1, marginTop: 0 }}
                    min={2}
                    max={60}
                    value={Math.round((theme.patternOpacity ?? 0.07) * 100)}
                    onChange={(e) => setTheme({ ...theme, patternOpacity: Number(e.target.value) / 100 })}
                  />
                </label>
              )}
              </>
              )}

              {/* Séparateurs */}
              <p style={studioSectionLabel}>Séparateurs de sections</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginBottom: '1.25rem' }}>
                {SEPARATOR_OPTIONS.map((s) => {
                  const active = (theme.separatorStyle ?? 'none') === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setTheme({ ...theme, separatorStyle: s.id })}
                      style={{
                        padding: '0.42rem 0.6rem',
                        border: `2px solid ${active ? '#929B83' : '#E2DED5'}`,
                        borderRadius: 8,
                        cursor: 'pointer',
                        background: active ? '#F5F2ED' : '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: '0.62rem', fontWeight: 700, color: active ? '#929B83' : '#333', minWidth: 58, textAlign: 'left' }}>
                        {s.label}
                      </span>
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', overflow: 'hidden', height: 14 }}>
                        <SepMini id={s.id} color={theme.primaryColor} />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Style des cartes */}
              <p style={studioSectionLabel}>Style des cartes</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5, marginBottom: '1.25rem' }}>
                {CARD_STYLE_OPTIONS.map((c) => {
                  const active = theme.cardStyle === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setTheme({ ...theme, cardStyle: c.id })}
                      style={{
                        padding: '0.55rem 0.25rem',
                        border: `2px solid ${active ? '#929B83' : '#E2DED5'}`,
                        borderRadius: 10,
                        cursor: 'pointer',
                        background: active ? '#F5F2ED' : '#fff',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 3,
                        textAlign: 'center',
                      }}
                    >
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, color: active ? '#929B83' : '#333' }}>{c.label}</span>
                      <span style={{ fontSize: '0.52rem', color: '#666', lineHeight: 1.3 }}>{c.desc}</span>
                    </button>
                  );
                })}
              </div>

            </div>

            {/* ── Couleurs ─────────────────────────────────────────────────── */}
            <p style={{ ...studioSectionLabel, marginTop: '1.25rem' }}>Combinaisons de couleurs</p>
            {(() => {
              // Couleurs de base du MODÈLE sélectionné — toujours proposées en premier,
              // comportement inchangé : personnalisation libre, sans motif floral imposé.
              const presetTheme = ALL_STYLE_PRESETS.find((s) => s.id === theme.style)?.theme;
              const modelCombo: ColorCombination | null = presetTheme?.primaryColor
                ? {
                    name: '✦ Couleurs du modèle',
                    swatch: [
                      presetTheme.primaryColor,
                      presetTheme.secondaryColor ?? presetTheme.primaryColor,
                      presetTheme.backgroundColor ?? '#FFFFFF',
                      presetTheme.textColor ?? '#111111',
                    ],
                    theme: {
                      primaryColor: presetTheme.primaryColor,
                      secondaryColor: presetTheme.secondaryColor ?? presetTheme.primaryColor,
                      backgroundColor: presetTheme.backgroundColor ?? '#FFFFFF',
                      textColor: presetTheme.textColor ?? '#111111',
                    },
                  }
                : null;
              const combos = modelCombo ? [modelCombo, ...COLOR_COMBINATIONS] : COLOR_COMBINATIONS;
              return (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  {combos.map((c) => {
                    const isActive = theme.primaryColor === c.theme.primaryColor && theme.secondaryColor === c.theme.secondaryColor;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setTheme(applyColorCombination(theme, c))}
                        style={{ border: isActive ? '2px solid #929B83' : '1.5px solid #ece8e0', borderRadius: 8, padding: '0.4rem 0.3rem', background: isActive ? '#f5f3ee' : '#fff', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}
                      >
                        <div style={{ display: 'flex', gap: 2 }}>
                          {c.swatch.map((color, i) => <div key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: color, border: '1px solid rgba(0,0,0,0.1)' }} />)}
                        </div>
                        <span style={{ fontSize: '0.48rem', fontWeight: 600, color: '#444', textAlign: 'center', lineHeight: 1.2 }}>{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
            <p style={{ ...studioSectionLabel, marginTop: '0.5rem', fontSize: '0.68rem' }}>Couleurs personnalisées</p>
            <div style={grid2}>
              <label style={lab}>
                Couleur principale
                <input style={{ ...inp, padding: 4, height: 40 }} type="color" value={theme.primaryColor} onChange={(e) => setTheme({ ...theme, primaryColor: e.target.value })} />
              </label>
              <label style={lab}>
                Couleur secondaire
                <input style={{ ...inp, padding: 4, height: 40 }} type="color" value={theme.secondaryColor} onChange={(e) => setTheme({ ...theme, secondaryColor: e.target.value })} />
              </label>
              <label style={lab}>
                Fond
                <input style={{ ...inp, padding: 4, height: 40 }} type="color" value={theme.backgroundColor} onChange={(e) => setTheme({ ...theme, backgroundColor: e.target.value })} />
              </label>
              <label style={lab}>
                Texte
                <input style={{ ...inp, padding: 4, height: 40 }} type="color" value={theme.textColor} onChange={(e) => setTheme({ ...theme, textColor: e.target.value })} />
              </label>
            </div>
            </>)}

            {/* ── Typographie : trois rôles (Titres / Prénoms / Texte) ───────── */}
            <div style={{ display: 'grid', gridTemplateColumns: hide('titleFont') || hide('scriptFont') ? '1fr' : '1fr 1fr', gap: '0.85rem' }}>
              {!hide('titleFont') && <FontRoleSelect
                label="Police des titres"
                value={theme.titleFontFamily ?? ''}
                onChange={(v) => setTheme({ ...theme, titleFontFamily: v || undefined })}
                allowAuto
                sample="Le Programme"
                sampleSize="1.2rem"
              />}
              {!hide('scriptFont') && <FontRoleSelect
                label="Police des prénoms (calligraphie)"
                value={theme.scriptFontFamily ?? ''}
                onChange={(v) => setTheme({ ...theme, scriptFontFamily: v || undefined })}
                allowAuto
                sample={wedding ? `${brideName || 'Myriam'} & ${groomName || 'Eden'}` : (brideName.trim() || `Famille ${groomName.trim() || eventCfg.names.secondPlaceholder}`)}
                sampleSize="1.5rem"
              />}
            </div>
            {!hide('bodyFont') && <FontRoleSelect
              label="Police du texte"
              value={theme.fontFamily}
              onChange={(v) => setTheme({ ...theme, fontFamily: v })}
              sample="Nous serons heureux de vous compter parmi nous."
              sampleSize="0.98rem"
            />}

            {!(hide('titleSize') && hide('nameSize')) && <div style={{ display: 'grid', gridTemplateColumns: theme.style === 'vintage-blue' || hide('titleSize') || hide('nameSize') ? '1fr' : '1fr 1fr', gap: '0.85rem' }}>
              {theme.style !== 'vintage-blue' && !hide('titleSize') && (
                <label style={lab}>
                  Taille du titre
                  <select style={inp} value={theme.titleSize} onChange={(e) => setTheme({ ...theme, titleSize: e.target.value as TitleSize })}>
                    <option value="small">Petit</option>
                    <option value="medium">Moyen</option>
                    <option value="large">Grand</option>
                    <option value="huge">Très grand</option>
                  </select>
                </label>
              )}
              {!hide('nameSize') && <label style={lab}>
                Taille des prénoms
                <select style={inp} value={theme.nameSize ?? 'medium'} onChange={(e) => setTheme({ ...theme, nameSize: e.target.value as TitleSize })}>
                  <option value="small">Petit</option>
                  <option value="medium">Moyen</option>
                  <option value="large">Grand</option>
                  <option value="huge">Très grand</option>
                </select>
              </label>}
            </div>}

            {theme.style !== 'vintage-blue' && !model && !hide('ambianceLayout') && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <label style={lab}>
                  Ambiance
                  <select style={inp} value={theme.ambiance} onChange={(e) => setTheme({ ...theme, ambiance: e.target.value as ThemeAmbiance })}>
                    <option value="sobre">Sobre</option>
                    <option value="chic">Chic</option>
                    <option value="festif">Festif</option>
                    <option value="religieux">Religieux</option>
                    <option value="moderne">Moderne</option>
                  </select>
                </label>
                <label style={lab}>
                  Mise en page
                  <select style={inp} value={theme.layout} onChange={(e) => setTheme({ ...theme, layout: e.target.value as ThemeLayout })}>
                    <option value="centered">Centered</option>
                    <option value="split">Split</option>
                    <option value="hero">Hero</option>
                    <option value="magazine">Magazine</option>
                  </select>
                </label>
              </div>
            )}

            {!model && !hide('borderRadius') && <label style={lab}>
              Rayon des angles
              <input
                style={inp}
                type="range"
                min={0}
                max={40}
                value={theme.borderRadius}
                onChange={(e) => setTheme({ ...theme, borderRadius: Number(e.target.value) })}
              />
            </label>}

          </section>
          )}

          {wiz === 'style' && (
          <section style={block}>
            <h2 style={h2}>Navigation et signature</h2>
            <p style={{ fontSize: '0.78rem', color: '#7e8178', margin: '0 0 0.65rem', lineHeight: 1.5 }}>
              Les rubriques (programme, lieux, hébergements, FAQ, galerie…) apparaissent d'elles-mêmes sur le site dès que vous les remplissez.
            </p>

            {/* ── Style de navigation ── */}
            {!model && !hide('navStyle') && <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#5c5f57', display: 'block', marginBottom: '0.6rem' }}>
                Navigation des invités
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                {([
                  // Invitation animée : sans barre en haut par défaut (onglets en bas)
                  ...(isAnimatedInvitation(theme.style) ? [{ v: 'none' as const, label: 'Aucune', desc: 'Onglets en bas' }] : []),
                  { v: 'horizontal', label: 'Horizontale', desc: 'Liens en haut' },
                  { v: 'hamburger', label: 'Menu', desc: 'Tiroir latéral' },
                  { v: 'minimal', label: 'Minimale', desc: 'Prénom seul' },
                ] as const).map(({ v, label, desc }) => {
                  const cur = (theme.navStyle ?? (isAnimatedInvitation(theme.style) ? 'none' : 'horizontal')) as string;
                  const sel = cur === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setTheme((t) => ({ ...t, navStyle: v }))}
                      style={{
                        flex: 1,
                        padding: '0.55rem 0.4rem',
                        borderRadius: 10,
                        border: `2px solid ${sel ? '#929B83' : '#F5F2ED'}`,
                        background: sel ? '#929B8314' : '#fff',
                        color: sel ? '#5f6855' : '#5c5f57',
                        fontWeight: sel ? 700 : 400,
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        textAlign: 'center',
                        transition: 'all 0.15s',
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 2 }}>{label}</div>
                      <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>{desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>}

            {/* ── Signature « © Oheve Wedding » en bas de page ── */}
            <div style={{ marginTop: '1.2rem' }}>
              <label style={chk}>
                <input
                  type="checkbox"
                  checked={hideSignature}
                  onChange={(e) => setHideSignature(e.target.checked)}
                />
                Masquer la signature « © Oheve Wedding » en bas du site
              </label>
            </div>
          </section>
          )}

          {wiz === 'date' && (
          <section style={block}>
            <h2 style={h2}>Les lieux</h2>
            <p style={{ fontSize: '0.78rem', color: '#7e8178', margin: '0 0 0.65rem', lineHeight: 1.5 }}>
              📍 Écrit sur le faire-part juste après la date (« au Domaine des Calanques » + l'adresse),
              avec les boutons Waze et Google Maps.
            </p>
            <p style={{ margin: '0.4rem 0 0', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#747E68' }}>
              {wedding
                ? (content.separateReception ? 'Houppa & cérémonie' : 'Houppa, cérémonie et soirée')
                : mainEventLabel(eventType)}
            </p>
            <label style={lab}>
              Nom du lieu
              <input style={inp} placeholder="ex. Domaine des Calanques" value={content.venue?.name ?? ''} onChange={(e) => updateVenueField('name', e.target.value)} />
            </label>
            <label style={lab}>
              Adresse complète
              <input style={inp} placeholder="ex. 167 rue François Mauriac, Marseille" value={content.venue?.address ?? ''} onChange={(e) => updateVenueField('address', e.target.value)} />
            </label>
            <div style={hide('venueWaze') ? undefined : grid2}>
              <label style={lab}>
                Lien Google Maps
                <input style={inp} value={content.venue?.googleMapsUrl ?? ''} onChange={(e) => updateVenueField('googleMapsUrl', e.target.value)} />
              </label>
              {!hide('venueWaze') && <label style={lab}>
                Lien Waze
                <input style={inp} value={content.venue?.wazeUrl ?? ''} onChange={(e) => updateVenueField('wazeUrl', e.target.value)} />
              </label>}
            </div>
            {!hide('venuePhoto') && <label style={lab}>
              Photo du lieu (URL)
              <input style={inp} value={content.venue?.photoUrl ?? ''} onChange={(e) => updateVenueField('photoUrl', e.target.value)} />
            </label>}
            {!hide('venueDescription') && <label style={lab}>
              Description courte
              <textarea style={{ ...inp, minHeight: 72, resize: 'vertical' }} value={content.venue?.description ?? ''} onChange={(e) => updateVenueField('description', e.target.value)} />
            </label>}

            {/* Soirée dans un autre lieu */}
            <div style={{ marginTop: '1.2rem', borderTop: '1px solid #F5F2ED', paddingTop: '1rem' }}>
              <label style={chk}>
                <input
                  type="checkbox"
                  checked={!!content.separateReception}
                  onChange={(e) => setContent((c) => ({ ...c, separateReception: e.target.checked }))}
                />
                {wedding ? "La soirée a lieu dans un autre endroit" : "La réception a lieu dans un autre endroit"}
              </label>
              {content.separateReception ? (
                <div style={{ border: '1px solid #F5F2ED', borderRadius: 12, padding: '0.75rem', marginTop: 10, background: '#FBFBF9' }}>
                  <p style={{ margin: '0 0 0.2rem', fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#747E68' }}>
                    Soirée
                  </p>
                  <label style={lab}>
                    Nom du lieu
                    <input style={inp} placeholder="ex. Villa Méditerranée" value={content.receptionVenue?.name ?? ''} onChange={(e) => updateReceptionField('name', e.target.value)} />
                  </label>
                  <label style={lab}>
                    Adresse complète
                    <input style={inp} value={content.receptionVenue?.address ?? ''} onChange={(e) => updateReceptionField('address', e.target.value)} />
                  </label>
                  <div style={grid2}>
                    <label style={lab}>
                      Lien Google Maps
                      <input style={inp} value={content.receptionVenue?.googleMapsUrl ?? ''} onChange={(e) => updateReceptionField('googleMapsUrl', e.target.value)} />
                    </label>
                    <label style={lab}>
                      Lien Waze
                      <input style={inp} value={content.receptionVenue?.wazeUrl ?? ''} onChange={(e) => updateReceptionField('wazeUrl', e.target.value)} />
                    </label>
                  </div>
                  <p style={{ fontSize: '0.74rem', color: '#7e8178', margin: '0.5rem 0 0', lineHeight: 1.5 }}>
                    Sans lien, Waze et Google Maps cherchent directement l'adresse.
                  </p>
                </div>
              ) : null}
            </div>
          </section>
          )}

          {wiz === 'invites' && (
          <section style={block}>
            <h2 style={h2}>Hébergements recommandés (max 6)</h2>
            <label style={lab}>
              Texte d'intro
              <textarea
                style={{ ...inp, minHeight: 72, resize: 'vertical' }}
                value={content.accommodationsIntro ?? ''}
                onChange={(e) => setContent((c) => ({ ...c, accommodationsIntro: e.target.value }))}
              />
            </label>
            <div style={{ display: 'grid', gap: 10 }}>
              {(content.accommodations ?? []).map((hotel, idx) => (
                <div key={hotel.id} style={{ border: '1px solid #F5F2ED', borderRadius: 12, padding: '0.75rem' }}>
                  <div style={{ display: 'grid', gap: 8 }}>
                    <input style={inp} placeholder="Nom de l'hôtel" value={hotel.name} onChange={(e) => upsertAccommodation(idx, { name: e.target.value })} />
                    <input style={inp} placeholder="Adresse" value={hotel.address} onChange={(e) => upsertAccommodation(idx, { address: e.target.value })} />
                    <input style={inp} placeholder="Description courte (optionnel)" value={hotel.description ?? ''} onChange={(e) => upsertAccommodation(idx, { description: e.target.value })} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <input style={inp} placeholder="Distance / durée" value={hotel.distanceOrDuration} onChange={(e) => upsertAccommodation(idx, { distanceOrDuration: e.target.value })} />
                      <input style={inp} placeholder="Téléphone" value={hotel.phone ?? ''} onChange={(e) => upsertAccommodation(idx, { phone: e.target.value })} />
                    </div>
                    <input style={inp} placeholder="Google Maps URL" value={hotel.googleMapsUrl} onChange={(e) => upsertAccommodation(idx, { googleMapsUrl: e.target.value })} />
                    <input style={inp} placeholder="Waze URL" value={hotel.wazeUrl ?? ''} onChange={(e) => upsertAccommodation(idx, { wazeUrl: e.target.value })} />
                    <input style={inp} placeholder="URL de réservation" value={hotel.bookingUrl} onChange={(e) => upsertAccommodation(idx, { bookingUrl: e.target.value })} />
                    {/* Pas de Chabbat pour une Brit Mila : la case n'a pas de sens */}
                    {shabbatHotelLabel(eventType) ? (
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', cursor: 'pointer' }}>
                        <input type="checkbox" checked={hotel.isShabbatHatan ?? false} onChange={(e) => upsertAccommodation(idx, { isShabbatHatan: e.target.checked })} />
                        {shabbatHotelLabel(eventType)} (section séparée)
                      </label>
                    ) : null}
                    <button type="button" style={dangerInlineBtn} onClick={() => removeAccommodation(hotel.id)}>
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" style={ghostInlineBtn} onClick={addAccommodation} disabled={(content.accommodations ?? []).length >= 6}>
              + Ajouter un hôtel
            </button>
          </section>
          )}

          {wiz === 'invites' && !hide('faq') && (
          <section style={block}>
            <h2 style={h2}>FAQ</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              {(content.faq ?? []).map((q, idx) => (
                <div key={q.id} style={{ border: '1px solid #F5F2ED', borderRadius: 12, padding: '0.75rem' }}>
                  <input style={inp} placeholder="Question" value={q.question} onChange={(e) => upsertFaq(idx, { question: e.target.value })} />
                  <textarea style={{ ...inp, minHeight: 70, resize: 'vertical' }} placeholder="Réponse" value={q.answer} onChange={(e) => upsertFaq(idx, { answer: e.target.value })} />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" style={ghostInlineBtn} onClick={() => moveFaq(idx, -1)}>
                      ↑
                    </button>
                    <button type="button" style={ghostInlineBtn} onClick={() => moveFaq(idx, 1)}>
                      ↓
                    </button>
                    <button type="button" style={dangerInlineBtn} onClick={() => removeFaq(q.id)}>
                      Supprimer
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" style={ghostInlineBtn} onClick={addFaq}>
              + Ajouter une question
            </button>
          </section>
          )}

          {wiz === 'textes' && (
          <section style={block}>
            <h2 style={h2}>Les phrases du faire-part</h2>
            <p style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#7e8178', lineHeight: 1.55 }}>
              Tout est déjà rédigé : modifiez une phrase si vous le souhaitez, ou videz sa case pour la retirer du site.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {themePhraseFields(theme.style, model ? modelTextFields(model, eventType) : invitationTextFields(eventType)).map((f) => {
                const value = content.invitationTexts?.[f.key] ?? { fr: '', he: '' };
                const removed = !value.fr.trim();
                return (
                  <div key={f.key} style={{ border: '1px solid #ece8e0', borderRadius: 14, padding: '0.95rem 1rem', background: removed ? '#faf9f6' : '#fff' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: '1.2rem', fontWeight: 600 }}>{f.title}</strong>
                      {removed && f.fr ? (
                        <button type="button" onClick={() => setInvitationText(f.key, { fr: f.fr })} style={invitationLinkBtn}>
                          ↺ Remettre le texte proposé
                        </button>
                      ) : null}
                    </div>
                    <p style={{ margin: '0.15rem 0 0.6rem', fontSize: '0.78rem', color: '#7e8178' }}>
                      {f.hint} {removed ? (f.fr ? '— retirée du site' : '— case vide, rien ne s’affiche') : '(videz pour retirer)'}
                    </p>
                    <textarea
                      style={{ ...inp, minHeight: 64, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
                      value={value.fr}
                      placeholder="Phrase retirée du site"
                      onChange={(e) => setInvitationText(f.key, { fr: e.target.value })}
                    />
                    {!hide('phrasesHebrew') && <details style={{ marginTop: '0.6rem', border: '1px dashed #d8d2c4', borderRadius: 10, padding: '0.5rem 0.75rem' }} open={!!value.he?.trim()}>
                      <summary style={{ cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#7a6a45' }}>Version hébraïque</summary>
                      <textarea
                        dir="rtl"
                        lang="he"
                        style={{ ...inp, minHeight: 52, resize: 'vertical', marginTop: '0.5rem', fontFamily: "'Frank Ruhl Libre', serif" }}
                        value={value.he ?? ''}
                        placeholder={f.he}
                        onChange={(e) => setInvitationText(f.key, { he: e.target.value })}
                      />
                      {!value.he?.trim() ? (
                        <button type="button" onClick={() => setInvitationText(f.key, { he: f.he })} style={{ ...invitationLinkBtn, marginTop: '0.4rem' }}>
                          Insérer la proposition en hébreu
                        </button>
                      ) : null}
                    </details>}
                  </div>
                );
              })}
            </div>
            {!hide('familyText') && <label style={{ ...lab, marginTop: '1rem' }}>
              {model ? `Juste avant les noms des parents (${model.withParents ? `sinon « ${model.withParents} »` : 'facultatif'})` : 'Autre texte pour les familles (optionnel)'}
              <textarea
                style={{ ...inp, minHeight: 64, resize: 'vertical' }}
                value={content.texts?.familyText ?? ''}
                onChange={(e) => setContent((c) => ({ ...c, texts: { ...(c.texts ?? {}), familyText: e.target.value } }))}
              />
            </label>}
            {theme.style === STYLE_770 && (
              <label style={{ ...lab, marginTop: '1rem' }}>
                La rubrique « La tsédaka » (videz pour retirer le texte)
                <textarea
                  style={{ ...inp, minHeight: 110, resize: 'vertical', lineHeight: 1.5 }}
                  value={content.tsedakaText ?? TSEDAKA_770}
                  onChange={(e) => setContent((c) => ({ ...c, tsedakaText: e.target.value }))}
                />
              </label>
            )}
            {theme.style === STYLE_PAPILLON && (
              <label style={{ ...lab, marginTop: '1rem' }}>
                La rubrique « Ma capsule du temps » (videz pour retirer le texte)
                <textarea
                  style={{ ...inp, minHeight: 90, resize: 'vertical', lineHeight: 1.5 }}
                  value={content.capsuleText ?? CAPSULE_PAPILLON}
                  onChange={(e) => setContent((c) => ({ ...c, capsuleText: e.target.value }))}
                />
              </label>
            )}
            {theme.style === STYLE_FLAMME && (
              <label style={{ ...lab, marginTop: '1rem' }}>
                La rubrique « La flamme » : votre question aux invités (videz pour la retirer)
                <textarea
                  style={{ ...inp, minHeight: 64, resize: 'vertical', lineHeight: 1.5 }}
                  value={content.blessingText ?? BLESSING_FLAMME}
                  onChange={(e) => setContent((c) => ({ ...c, blessingText: e.target.value }))}
                />
              </label>
            )}
          </section>
          )}

          {wiz === 'invitation' && (() => {
            const invitationPreset = STYLE_PRESETS.find((p) => p.id === (eventType === 'bar_mitsva' ? 'invitation-tefillin' : eventType === 'bat_mitsva' ? 'invitation-papillons' : eventType === 'brit_mila' ? 'invitation-eucalyptus' : 'invitation-animee'));
            // Arche dorée + eucalyptus : proposée aussi au mariage et à la Bat Mitsva
            const eucalyptusPreset = STYLE_PRESETS.find((p) => p.id === 'invitation-eucalyptus');
            // Arche dorée + pivoines bordeaux : mariage et Bat Mitsva
            const pivoinesPreset = STYLE_PRESETS.find((p) => p.id === 'invitation-pivoines');
            // (Le décor « Jardin bleu » n'est plus proposé ; les sites qui l'ont gardent leur rendu.)
            const isInvitation = isAnimatedInvitation(theme.style);
            const fx = invitationEffects(theme);
            const setFx = (key: keyof InvitationEffects, on: boolean) =>
              setTheme((t) => ({ ...t, invitation: { ...t.invitation, [key]: on } }));
            const stepIndex = (id: WizardStepId) => steps.findIndex((s) => s.id === id);
            const enabledEvents = (content.jewishEvents ?? []).filter((e) => e.enabled);
            const pageCount = enabledEvents.filter((e) => e.type !== 'houppa').length + 1;
            const checks: { ok: boolean; label: string; hint: string; step: WizardStepId; optional?: boolean }[] = [
              wedding
                ? { ok: !!(groomName.trim() && brideName.trim()), label: 'Vos prénoms', hint: 'Calligraphiés sur la carte, l’enveloppe et chaque page ; vos initiales forment le monogramme doré.', step: 'maries' }
                : { ok: !!(groomName.trim() && (brideName.trim() || eventCfg.names.firstOptional)), label: eventCfg.names.firstOptional ? 'Le nom de famille' : 'Le prénom', hint: 'Calligraphié sur la carte, l’enveloppe et chaque page ; son initiale forme le monogramme doré.', step: 'maries' },
              { ok: !!date, label: 'La date', hint: `Pour le compte à rebours de l'écran d'accueil et la page ${eventCfg.ofThe}.`, step: 'date' },
              { ok: !!(content.venue?.name?.trim() || content.venue?.address?.trim() || city.trim()), label: 'Le lieu', hint: `Pour le bandeau « Itinéraire » sous la page ${eventCfg.ofThe}.`, step: 'date' },
              {
                ok: enabledEvents.length > 0,
                label: 'Le programme',
                hint: enabledEvents.length
                  ? `${pageCount} page${pageCount > 1 ? 's' : ''} (${wedding ? 'mairie, henné… et le mariage' : `une par événement, dont celle ${eventCfg.ofThe}`}), chacune avec son onglet en bas.`
                  : `Sans programme, une seule page : le faire-part ${eventCfg.ofThe}.`,
                step: 'date',
              },
              { ok: sections.rsvp, label: 'Le formulaire de réponse', hint: "Intégré en bas de l'invitation, avec un onglet « Réponses ».", step: 'invites' },
              { ok: !!content.musicUrl, label: 'La musique', hint: 'Bouton rond en haut à gauche ; elle démarre au premier geste de l’invité.', step: 'musique', optional: true },
            ];
            const effectRows: { key: keyof InvitationEffects; title: string; desc: string }[] = [
              { key: 'reveal', title: 'Apparition au défilement', desc: 'Chaque page se dévoile en douceur quand l’invité descend.' },
              { key: 'bsd', title: 'Mention בס״ד', desc: 'En haut de chaque page.' },
              { key: 'bottomBar', title: "Barre d'onglets", desc: 'En bas de l’écran : un onglet par événement et « Réponses ».' },
            ];

            return (
              <>
                {/* Faire-part Oheve : leur ouverture fait partie du modèle, on ne propose
                    jamais de basculer vers une ancienne invitation animée */}
                {theme.style === 'faire-part-bleu' ? (
                  /* Bleu poudré : pas de réglage d'ouverture, à la place les couleurs
                     des tenues (pastilles de la rubrique « La tenue » du faire-part) */
                  (() => {
                    const colors = content.dressCode?.colors ?? [];
                    const setColors = (next: string[]) =>
                      setContent((c) => ({ ...c, dressCode: { text: c.dressCode?.text ?? '', colors: next } }));
                    return (
                      <section style={block}>
                        <h2 style={h2}>Les couleurs des tenues</h2>
                        <p style={{ margin: '0 0 0.85rem', fontSize: '0.86rem', color: '#555', lineHeight: 1.55 }}>
                          Les couleurs que vous aimeriez voir portées par vos invités. Elles s'affichent en pastilles dans la rubrique « La tenue » du faire-part.
                        </p>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                          {colors.map((col, i) => (
                            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                              <label
                                aria-label={`Couleur ${i + 1}`}
                                style={{ position: 'relative', width: 46, height: 46, borderRadius: '50%', background: col, border: '1px solid rgba(0,0,0,0.12)', boxShadow: '0 0 0 3px #fff, 0 0 0 4px #e2ded5', cursor: 'pointer', overflow: 'hidden' }}
                              >
                                <input
                                  type="color"
                                  value={/^#[0-9a-f]{6}$/i.test(col) ? col : '#cccccc'}
                                  onChange={(e) => setColors(colors.map((x, j) => (j === i ? e.target.value : x)))}
                                  style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                                />
                              </label>
                              <button
                                type="button"
                                aria-label={`Retirer la couleur ${i + 1}`}
                                onClick={() => setColors(colors.filter((_, j) => j !== i))}
                                style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '0.75rem', color: '#9a6a5f', padding: 2 }}
                              >
                                Retirer
                              </button>
                            </div>
                          ))}
                          {colors.length < 6 && (
                            <button
                              type="button"
                              onClick={() => setColors([...colors, colors[colors.length - 1] ?? '#c9d6e3'])}
                              style={{ ...inviteGhostBtn, alignSelf: 'flex-start' }}
                            >
                              + Ajouter une couleur
                            </button>
                          )}
                        </div>
                        <p style={{ margin: '0.85rem 0 0', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.5 }}>
                          Touchez une pastille pour changer sa couleur. Sans couleur, seule la phrase sur la tenue (étape Textes) s'affiche.
                        </p>
                      </section>
                    );
                  })()
                ) : isFairePart(theme.style) ? (
                  <section style={block}>
                    <h2 style={h2}>L'ouverture de votre faire-part</h2>
                    <p style={{ margin: '0 0 0.85rem', fontSize: '0.86rem', color: '#555', lineHeight: 1.55 }}>
                      {theme.style === 'faire-part-escalier'
                        ? "L'invité arrive sur la photo des mariés, devant l'enveloppe dorée fermée par votre cachet de cire (à votre logo, sinon à vos initiales). Il touche le cachet : vos prénoms s'écrivent, puis le carton au cadre doré monte."
                        : theme.style === 'faire-part-chateau'
                        ? "L'invité arrive devant deux battants de velours olive, fermés par une plaque rose à vos initiales (ou à votre logo). Il touche la plaque : les battants s'écartent sur le château, puis la page défile toute seule jusqu'à la réponse, tant qu'il n'y touche pas."
                        : theme.style === 'faire-part-lettre'
                        ? "L'invité arrive sur l'enveloppe grenat posée sur du satin, à vos prénoms. Il la touche : le rabat se lève, la lettre sort et devient la première page, puis le faire-part défile tout seul jusqu'à la réponse (il s'arrête dès que l'invité touche l'écran)."
                        : theme.style === 'faire-part-lys'
                        ? "L'invité arrive devant deux battants fleuris de lys, fermés par un sceau olive (à votre logo, sinon à vos initiales). Il touche le sceau : les battants s'ouvrent sur vos prénoms et la serre, puis le faire-part défile doucement, carte après carte."
                        : theme.style === 'faire-part-nacre'
                        ? "Vos invités arrivent d'abord sur une page avec seulement l'enveloppe nacrée, fermée par votre cachet de cire. Ils touchent le cachet : l'enveloppe s'ouvre, la carte sort, puis le faire-part s'affiche. Touchez « Voir l'ouverture » pour l'essayer dans l'aperçu."
                        : theme.style === 'faire-part-orchidee'
                        ? "L'invité arrive sur l'enveloppe prune aux orchidées, à votre prénom. Il tire le ruban au médaillon « 12 ans » : la carte sort de l'enveloppe et devient l'invitation."
                        : model
                        ? model.openingHelp
                        : theme.style === 'faire-part-grenat'
                        ? "L'invité arrive sur l'enveloppe grenat à votre prénom. Il touche le sceau de cire au papillon : l'enveloppe s'ouvre et la lettre en sort."
                        : "L'ouverture fait partie de votre faire-part : elle est déjà prête, rien à régler."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setOpeningGuest('');
                        setOpeningReplay((n) => n + 1);
                        setPreviewOpen(true);
                      }}
                      style={inviteSolidBtn}
                    >
                      ▶ Voir l'ouverture
                    </button>
                  </section>
                ) : (
                <section style={block}>
                  <h2 style={h2}>Le modèle</h2>
                  {isInvitation ? (
                    <p style={{ margin: 0, fontSize: '0.86rem', color: '#4f5a43', lineHeight: 1.5 }}>
                      ✓ Votre site est une <strong>Invitation animée</strong>. Les réglages ci-dessous s'appliquent en direct à l'aperçu.
                    </p>
                  ) : (
                    <div>
                      <p style={{ margin: '0 0 0.85rem', fontSize: '0.86rem', color: '#555', lineHeight: 1.55 }}>
                        {eventType === 'bat_mitsva'
                          ? "Une carte au nom de votre invité qui se retourne en enveloppe cachetée, un fond violet encadré de paillettes d'or et de papillons, puis une page par événement avec son itinéraire et la réponse intégrée."
                          : eventType === 'brit_mila'
                          ? "Une carte au nom de votre invité qui se retourne en enveloppe cachetée, un papier ivoire avec une arche dorée, l'étoile de David, de l'eucalyptus et des paillettes d'or qui s'envolent, puis une page par événement avec son itinéraire et la réponse intégrée."
                          : 'Une carte au nom de votre invité qui se retourne en enveloppe cachetée, une grande fleur ivoire, votre monogramme doré, puis une page par événement avec son itinéraire et la réponse intégrée.'}
                      </p>
                      <p style={{ margin: '0 0 0.85rem', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.5 }}>
                        Vos textes, photos, familles et réponses sont conservés : seule la présentation change.
                      </p>
                      <button
                        type="button"
                        disabled={!invitationPreset}
                        onClick={() => invitationPreset && chooseStylePreset(invitationPreset)}
                        style={inviteSolidBtn}
                      >
                        ✦ Utiliser l'Invitation animée
                      </button>
                      {eucalyptusPreset && eventType !== 'brit_mila' && eventType !== 'bar_mitsva' ? (
                        <button
                          type="button"
                          onClick={() => chooseStylePreset(eucalyptusPreset)}
                          style={{ ...inviteGhostBtn, display: 'block', marginTop: '0.6rem' }}
                        >
                          ✦ Version arche dorée et eucalyptus
                        </button>
                      ) : null}
                      {pivoinesPreset && (wedding || eventType === 'bat_mitsva') ? (
                        <button
                          type="button"
                          onClick={() => chooseStylePreset(pivoinesPreset)}
                          style={{ ...inviteGhostBtn, display: 'block', marginTop: '0.6rem' }}
                        >
                          ✦ Version pivoines bordeaux
                        </button>
                      ) : null}
                    </div>
                  )}
                </section>
                )}

                {(theme.style === 'invitation-jardin' || theme.style === 'invitation-aquarelle') && (
                  <section style={block}>
                    <h2 style={h2}>Le logo en hébreu</h2>
                    <label style={lab}>
                      Lettres du logo (en haut et en filigrane derrière le texte)
                      <input
                        style={{ ...inp, fontFamily: "'Frank Ruhl Libre', serif", fontSize: '1.3rem' }}
                        dir="rtl"
                        lang="he"
                        maxLength={4}
                        placeholder={hebrewLogoText({ content: { ...content, hebrewMonogram: '' } } as never)}
                        value={content.hebrewMonogram ?? ''}
                        onChange={(e) => setContent((c) => ({ ...c, hebrewMonogram: e.target.value }))}
                      />
                    </label>
                    <p style={{ fontSize: '0.78rem', color: '#7e8178', margin: '0.4rem 0 0', lineHeight: 1.45 }}>
                      Laissé vide : les initiales de vos prénoms en hébreu (étape {wedding ? 'Mariés' : 'prénom'}), sinon « אש ».
                    </p>
                  </section>
                )}

                {isInvitation && (
                  <>
                    <section style={block}>
                      <h2 style={h2}>L'ouverture</h2>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                        <label style={inviteToggleRow}>
                          <input type="checkbox" checked={fx.opening} onChange={(e) => setFx('opening', e.target.checked)} style={inviteCheckbox} />
                          <span>
                            <strong style={{ display: 'block', fontSize: '0.92rem' }}>Carte, enveloppe et écran d'accueil</strong>
                            <span style={{ display: 'block', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.45 }}>
                              L'invité touche la carte : elle se retourne, l'enveloppe s'ouvre, puis {isWeddingEvent(eventType) ? 'vos prénoms' : 'le prénom'} et le compte à rebours
                              apparaissent avec « Voir l'invitation ».
                            </span>
                          </span>
                        </label>
                        {fx.opening && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpeningReplay((n) => n + 1);
                              setPreviewOpen(true);
                            }}
                            style={inviteGhostBtn}
                          >
                            ▶ Voir
                          </button>
                        )}
                      </div>
                      {/* Le compte à rebours vit sur l'écran d'accueil, avec « Voir l'invitation » */}
                      {fx.opening && (() => {
                        const target = isoDate ? new Date(isoDate).getTime() : NaN;
                        const past = !Number.isNaN(target) && Date.now() - target > 86400000;
                        return (
                          <div style={{ marginTop: '0.6rem' }}>
                            <label style={inviteToggleRow}>
                              <input type="checkbox" checked={fx.countdown} onChange={(e) => setFx('countdown', e.target.checked)} style={inviteCheckbox} />
                              <span>
                                <strong style={{ display: 'block', fontSize: '0.92rem' }}>Compte à rebours</strong>
                                <span style={{ display: 'block', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.45 }}>
                                  Jours, heures, minutes et secondes, juste au-dessus du bouton « Voir l'invitation ». Touchez « ▶ Voir » pour le voir dans l'aperçu.
                                </span>
                                {fx.countdown && past ? (
                                  <span style={{ display: 'block', marginTop: 4, fontSize: '0.78rem', color: '#9a6a1f', lineHeight: 1.45 }}>
                                    Votre date est passée : le compte à rebours ne s'affiche plus.
                                  </span>
                                ) : null}
                                {fx.countdown && !isoDate ? (
                                  <span style={{ display: 'block', marginTop: 4, fontSize: '0.78rem', color: '#9a6a1f', lineHeight: 1.45 }}>
                                    Ajoutez la date du mariage pour l'afficher.
                                  </span>
                                ) : null}
                              </span>
                            </label>
                          </div>
                        );
                      })()}
                      <p style={{ margin: '0.75rem 0 0', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.5 }}>
                        Avec un lien au nom d'un invité (étape{' '}
                        <button type="button" onClick={() => goToStep(stepIndex('invites'))} style={inviteLinkBtn}>Invités</button>), son nom
                        s'écrit sur la carte, et l'ouverture lui est toujours montrée.
                      </p>
                    </section>

                  </>
                )}

                {(isInvitation || model) && (
                    <section style={block}>
                      <h2 style={h2}>Contacts WhatsApp</h2>
                      <p style={{ margin: '0 0 0.85rem', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.5 }}>
                        {model ? "Affichés sous le formulaire de réponse : l'invité vous écrit sur WhatsApp en un geste." : "Affichés en haut de la page « Réponses » : l'invité vous écrit sur WhatsApp en un geste."}
                      </p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {(content.contacts ?? []).map((ct) => {
                          const setCt = (patch: Partial<GuestContact>) =>
                            setContent((c) => ({ ...c, contacts: (c.contacts ?? []).map((x) => (x.id === ct.id ? { ...x, ...patch } : x)) }));
                          return (
                            <div key={ct.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) auto', gap: '0.5rem', alignItems: 'end' }}>
                              <label style={lab}>
                                Prénom
                                <input style={inp} value={ct.name} placeholder="Ex. Sarah" onChange={(e) => setCt({ name: e.target.value })} />
                              </label>
                              <label style={lab}>
                                Téléphone
                                <input style={inp} type="tel" inputMode="tel" value={ct.phone} placeholder="06 12 34 56 78" onChange={(e) => setCt({ phone: e.target.value })} />
                              </label>
                              <button
                                type="button"
                                aria-label={`Retirer le contact ${ct.name || ''}`.trim()}
                                onClick={() => setContent((c) => ({ ...c, contacts: (c.contacts ?? []).filter((x) => x.id !== ct.id) }))}
                                style={{ ...inviteGhostBtn, marginBottom: 2 }}
                              >
                                ✕
                              </button>
                            </div>
                          );
                        })}
                      </div>
                      {(content.contacts ?? []).length < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            setContent((c) => ({ ...c, contacts: [...(c.contacts ?? []), { id: `ct-${Date.now().toString(36)}`, name: '', phone: '' }] }))
                          }
                          style={{ ...inviteGhostBtn, marginTop: '0.7rem' }}
                        >
                          + Ajouter un contact
                        </button>
                      )}
                    </section>
                )}

                {isInvitation && (
                  <>
                    <section style={block}>
                      <h2 style={h2}>Animations et pages</h2>
                      <p style={{ margin: '0 0 0.85rem', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.5 }}>
                        Les invités qui ont demandé à leur téléphone de réduire les animations voient l'invitation immobile.
                      </p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        {effectRows.map((row) => (
                          <label key={row.key} style={inviteToggleRow}>
                            <input type="checkbox" checked={fx[row.key]} onChange={(e) => setFx(row.key, e.target.checked)} style={inviteCheckbox} />
                            <span>
                              <strong style={{ display: 'block', fontSize: '0.92rem' }}>{row.title}</strong>
                              <span style={{ display: 'block', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.45 }}>{row.desc}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                      <p style={{ margin: '0.85rem 0 0', fontSize: '0.78rem', color: '#7e8178', lineHeight: 1.5 }}>
                        Polices : étape{' '}
                        <button type="button" onClick={() => goToStep(stepIndex('style'))} style={inviteLinkBtn}>Style</button>.
                      </p>
                    </section>

                    <section style={block}>
                      <h2 style={h2}>Ce que contiendra votre invitation</h2>
                      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {checks.map((c) => (
                          <li key={c.label} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.55rem 0.7rem', borderRadius: 10, background: c.ok ? '#f5f3ee' : '#fffaf0', border: `1px solid ${c.ok ? '#ece8e0' : '#efe1c2'}` }}>
                            <span aria-hidden style={{ flexShrink: 0, width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: '0.72rem', fontWeight: 800, color: '#fff', background: c.ok ? '#929B83' : c.optional ? '#c9c4b8' : '#d9b26a' }}>
                              {c.ok ? '✓' : '!'}
                            </span>
                            <span style={{ flex: 1, minWidth: 0 }}>
                              <strong style={{ display: 'block', fontSize: '0.86rem' }}>
                                {c.label}
                                <span style={visuallyHidden}> : {c.ok ? 'prêt' : c.optional ? 'facultatif, non renseigné' : 'à compléter'}</span>
                              </strong>
                              <span style={{ display: 'block', fontSize: '0.75rem', color: '#7e8178', lineHeight: 1.4 }}>{c.hint}</span>
                            </span>
                            {!c.ok && (
                              <button type="button" onClick={() => goToStep(stepIndex(c.step))} style={inviteGhostBtn}>
                                {c.optional ? 'Ajouter' : 'Compléter'}
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  </>
                )}
              </>
            );
          })()}

          {wiz === 'musique' && (
          <section style={block}>
            <h2 style={h2}>🎵 Votre chanson</h2>
            <label style={lab}>
              Musique de fond — {wedding ? 'playlist mariage' : 'playlist'}
              <select
                style={inp}
                value={deezerTrackId(content.musicUrl) != null ? content.musicUrl : ''}
                onChange={(e) => setContent((c) => ({ ...c, musicUrl: e.target.value }))}
              >
                <option value="">— Choisir une chanson —</option>
                {musicSuggestionsFor(eventType).map((m) => (
                  <option key={m.id} value={`${DEEZER_SCHEME}${m.id}`}>
                    {m.title} — {m.artist}
                  </option>
                ))}
                {/* Chanson déjà choisie mais hors de la playlist de l'événement : reste sélectionnable */}
                {(() => {
                  const id = deezerTrackId(content.musicUrl);
                  if (id == null || musicSuggestionsFor(eventType).some((m) => m.id === id)) return null;
                  return <option value={content.musicUrl}>{musicLabelForUrl(content.musicUrl)}</option>;
                })()}
              </select>
              <span style={{ fontSize: '0.72rem', color: '#7e8178', fontWeight: 400, marginTop: 2 }}>
                La musique est jouée en fond, sans aucun lecteur visible : vos invités n'ont qu'une petite pastille 🔊 pour la couper. {musicLabelForUrl(content.musicUrl)
                  ? `Sélection : ${musicLabelForUrl(content.musicUrl)}.`
                  : ''}
              </span>
            </label>
            <span style={{ fontSize: '0.72rem', color: '#7e8178', fontWeight: 400 }}>
              🔊 La musique se lance automatiquement sur la carte (aperçu compris) dès que vous cliquez. Choisissez « — Choisir une chanson — » pour la couper.
            </span>
            <div style={{ display: 'grid', gap: 6 }}>
              <span style={{ ...lab, display: 'block' }}>…ou votre chanson complète (MP3, M4A — 15 Mo max)</span>
              <input
                ref={musicInputRef}
                type="file"
                accept="audio/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleMusicUpload(f);
                }}
              />
              <button
                type="button"
                onClick={() => musicInputRef.current?.click()}
                disabled={musicUploading}
                style={{ ...inp, cursor: musicUploading ? 'wait' : 'pointer', textAlign: 'center', background: '#FAFAF7' }}
              >
                {musicUploading ? 'Envoi en cours…' : '🎵 Envoyer un fichier audio'}
              </button>
              {musicError ? <span style={{ fontSize: '0.75rem', color: '#b42318' }}>{musicError}</span> : null}
            </div>
            <label style={lab}>
              …ou l'adresse d'un fichier audio (.mp3)
              <input
                style={inp}
                placeholder="https://…/musique.mp3"
                value={deezerTrackId(content.musicUrl) != null ? '' : (content.musicUrl ?? '')}
                onChange={(e) => setContent((c) => ({ ...c, musicUrl: e.target.value }))}
              />
            </label>
          </section>
          )}

          {/* ── Section mariage juif ────────────────────────────────────────── */}
          {wiz === 'date' && (
          <section style={block}>
            <h2 style={h2}>✡️ Le programme : vos événements</h2>
            <p style={{ fontSize: '0.83rem', color: '#64748b', marginBottom: '1rem', lineHeight: 1.5 }}>
              Cochez les événements {wedding ? 'de votre mariage' : eventCfg.ofThe} et choisissez leur date dans le calendrier.
            </p>
            <div style={{ display: 'grid', gap: 10 }}>
              {programDefs.map((def) => {
                const existing = (content.jewishEvents ?? []).find((e) => e.type === def.type);
                const enabled = existing?.enabled ?? false;
                // Événement principal : certains thèmes reprennent l'heure, le lieu et la description de « La date » et « Les lieux »
                const mainDetailsHidden = def.type === 'houppa' && hide('mainEventDetails');
                const mainPlaceHidden = def.type === 'houppa' && (hide('mainEventDetails') || hide('mainEventPlace'));
                return (
                  <div key={def.type} style={{ border: `1px solid ${enabled ? '#929B83' : '#F5F2ED'}`, borderRadius: 12, padding: '0.75rem', background: enabled ? '#F5F2ED' : '#fff' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, marginBottom: enabled ? 10 : 0, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={(e) => toggleJewishEvent(def, e.target.checked)}
                      />
                      <EventIcon kind={def.type === 'houppa' ? mainIconKind(eventType) : def.type} size={22} color="#747E68" />
                      {def.label}
                    </label>
                    {enabled && existing ? (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                          {/* Calendrier : écrit « 14 juin 2026 », le format texte qu'affichent les templates */}
                          <input
                            style={inp}
                            type="date"
                            aria-label={`Date — ${def.label}`}
                            value={eventDateTextToIso(existing.date)}
                            onChange={(e) => upsertJewishEvent(def.type, { date: isoToEventDateText(e.target.value) })}
                          />
                          {mainDetailsHidden ? null : <input style={inp} placeholder="Heure (ex. 19h00)" value={existing.time} onChange={(e) => upsertJewishEvent(def.type, { time: e.target.value })} />}
                        </div>
                        {existing.date && !eventDateTextToIso(existing.date) ? (
                          <span style={{ fontSize: '0.72rem', color: '#7e8178' }}>Date actuelle : « {existing.date} » — choisissez-la dans le calendrier pour la mettre au propre.</span>
                        ) : null}
                        {eventDateTextToIso(existing.date) && hebrewDateFromIso(eventDateTextToIso(existing.date)) ? (
                          <span style={{ fontSize: '0.75rem', color: '#7e8178' }}>
                            {frenchLongDate(eventDateTextToIso(existing.date))} · {hebrewDateFromIso(eventDateTextToIso(existing.date))?.fr} ·{' '}
                            <span dir="rtl" style={{ fontFamily: "'Frank Ruhl Libre', serif", unicodeBidi: 'isolate', whiteSpace: 'nowrap' }}>{hebrewDateFromIso(eventDateTextToIso(existing.date))?.he}</span>
                          </span>
                        ) : null}
                        {mainPlaceHidden ? (
                          <span style={{ fontSize: '0.74rem', color: '#7e8178', lineHeight: 1.45 }}>
                            {mainDetailsHidden
                              ? `Sur ce thème, l'heure et le lieu ${eventCfg.ofThe} viennent de « La date » et « Les lieux » ci-dessus.`
                              : `Sur ce thème, le lieu ${eventCfg.ofThe} vient de « Les lieux » ci-dessus.`}
                          </span>
                        ) : <>
                        <input style={inp} placeholder="Lieu et adresse (ex. Synagogue Beth Haim, 12 rue Breteuil, Marseille)" value={existing.place} onChange={(e) => upsertJewishEvent(def.type, { place: e.target.value })} />
                        <span style={{ fontSize: '0.74rem', color: existing.place?.trim() || existing.googleMapsUrl?.trim() || existing.wazeUrl?.trim() ? '#7e8178' : '#9a6a1f', lineHeight: 1.45 }}>
                          {existing.place?.trim() || existing.googleMapsUrl?.trim() || existing.wazeUrl?.trim()
                            ? 'Boutons Waze et Google Maps ajoutés automatiquement sur le site (liens ci-dessous facultatifs).'
                            : `Sans lieu saisi, les boutons Waze et Google Maps de cet événement mènent au lieu ${eventCfg.ofThe}.`}
                        </span>
                        </>}
                        {mainDetailsHidden ? null : <textarea style={{ ...inp, minHeight: 56, resize: 'vertical' }} placeholder="Description (optionnel)" value={existing.description} onChange={(e) => upsertJewishEvent(def.type, { description: e.target.value })} />}
                        {mainPlaceHidden ? null : <>
                        <input style={inp} placeholder="Google Maps URL (optionnel)" value={existing.googleMapsUrl ?? ''} onChange={(e) => upsertJewishEvent(def.type, { googleMapsUrl: e.target.value })} />
                        <input style={inp} placeholder="Waze URL (optionnel)" value={existing.wazeUrl ?? ''} onChange={(e) => upsertJewishEvent(def.type, { wazeUrl: e.target.value })} />
                        </>}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
          )}

          {/* ── Galerie ─────────────────────────────────────────────────────── */}
          {wiz === 'photos' && (
          <section style={block}>
            <h2 style={h2}>🖼️ Galerie photos</h2>
            <p style={{ fontSize: '0.83rem', color: '#64748b', marginBottom: '1rem', lineHeight: 1.5 }}>
              Ajoutez vos photos directement depuis votre appareil — elles sont optimisées et hébergées automatiquement.
              La galerie apparaît sur le site dès la première photo.
              La première photo est mise en avant. Touchez <strong>✨ IA</strong> sur une photo pour la
              ré-adapter à l'ambiance du thème choisi.
            </p>

            {/* Vignettes avec réordonnancement et suppression */}
            {(content.galleryPhotos ?? []).length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8, marginBottom: '0.85rem' }}>
                {(content.galleryPhotos ?? []).map((url, idx) => (
                  <div key={`${url.slice(-24)}-${idx}`} style={{ position: 'relative', aspectRatio: '1', borderRadius: 10, overflow: 'hidden', border: idx === 0 ? '2px solid #929B83' : '1px solid #F5F2ED', background: '#f4f2ed' }}>
                    <img src={url} alt={`Photo ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    {idx === 0 && (
                      <span style={{ position: 'absolute', top: 4, left: 4, background: '#929B83', color: '#fff', fontSize: '0.55rem', fontWeight: 700, padding: '2px 6px', borderRadius: 6 }}>★ Vedette</span>
                    )}
                    <button
                      type="button"
                      title={`Adapter au thème « ${theme.style} » avec l'IA`}
                      disabled={adaptingIdx !== null}
                      onClick={() => void adaptGalleryPhoto(idx)}
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        background: 'rgba(143,148,127,0.92)',
                        color: '#fff',
                        border: 'none',
                        fontSize: '0.6rem',
                        fontWeight: 700,
                        padding: '3px 7px',
                        borderRadius: 7,
                        cursor: adaptingIdx !== null ? 'wait' : 'pointer',
                      }}
                    >
                      ✨ IA
                    </button>
                    {adaptingIdx === idx && (
                      <div style={{ position: 'absolute', inset: 0, background: 'rgba(61,50,41,0.62)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.66rem', fontWeight: 700, textAlign: 'center', padding: 6, lineHeight: 1.4 }}>
                        ✨ Adaptation<br />au thème…
                      </div>
                    )}
                    <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', background: 'linear-gradient(transparent, rgba(0,0,0,0.55))', padding: '10px 4px 4px' }}>
                      <button type="button" title="Reculer" disabled={idx === 0} onClick={() => moveGalleryPhoto(idx, -1)} style={galleryMiniBtn(idx === 0)}>←</button>
                      <button type="button" title="Supprimer" onClick={() => removeGalleryPhoto(idx)} style={{ ...galleryMiniBtn(false), color: '#fca5a5' }}>✕</button>
                      <button type="button" title="Avancer" disabled={idx === (content.galleryPhotos ?? []).length - 1} onClick={() => moveGalleryPhoto(idx, 1)} style={galleryMiniBtn(idx === (content.galleryPhotos ?? []).length - 1)}>→</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                if (files.length) void handleGalleryUpload(files);
              }}
            />
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={galleryUploading > 0}
              style={{
                width: '100%',
                padding: '0.85rem',
                borderRadius: 12,
                border: '2px dashed #929B83',
                background: galleryUploading > 0 ? '#f0efe9' : '#FAFAF7',
                color: '#5f6855',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: galleryUploading > 0 ? 'wait' : 'pointer',
              }}
            >
              {galleryUploading > 0 ? `⏳ Envoi de ${galleryUploading} photo${galleryUploading > 1 ? 's' : ''}…` : '📤 Ajouter des photos depuis mon appareil'}
            </button>
            {galleryError && (
              <p style={{ margin: '0.5rem 0 0', fontSize: '0.8rem', color: '#dc2626' }}>{galleryError}</p>
            )}

            <details style={{ marginTop: '0.85rem' }}>
              <summary style={{ fontSize: '0.78rem', color: '#64748b', cursor: 'pointer' }}>Ou coller des URLs manuellement (Cloudinary, Imgur…)</summary>
              <textarea
                style={{ ...inp, minHeight: 100, resize: 'vertical', fontFamily: 'monospace', fontSize: '0.82rem', marginTop: '0.5rem' }}
                placeholder={'https://example.com/photo1.jpg\nhttps://example.com/photo2.jpg'}
                value={(content.galleryPhotos ?? []).join('\n')}
                onChange={(e) =>
                  setContent((c) => ({
                    ...c,
                    galleryPhotos: e.target.value.split('\n').map((u) => u.trim()).filter(Boolean),
                  }))
                }
              />
              {(content.galleryPhotos ?? []).some(
                (u) => !/^https?:\/\/\S+/.test(u) && !u.startsWith('data:image/'),
              ) && (
                <p style={{ margin: '0.4rem 0 0', fontSize: '0.78rem', color: '#dc2626' }}>
                  ⚠️ Format invalide — chaque ligne doit être une URL complète commençant par https://
                </p>
              )}
            </details>
          </section>
          )}

          {wiz === 'invites' && (
            <RSVPBuilder
              form={rsvpForm}
              onChange={setRsvpForm}
              hideTitle={hide('rsvpTitle')}
              hideExtras={hide('rsvpExtras')}
              hideEventDetails={hide('rsvpEventDetails')}
              embedded={hide('rsvpPreview')}
            />
          )}

          {/* ── Liens d'invitation ─────────────────────────────────────────── */}
          {wiz === 'fin' && (<>
          <section style={block}>
            <h2 style={h2}>🔗 Liens d'invitation par groupe d'invités</h2>
            <p style={{ fontSize: '0.83rem', color: '#64748b', marginBottom: '0.75rem', lineHeight: 1.5 }}>
              Créez un lien différent par groupe. Chaque lien affiche uniquement les événements sélectionnés dans le formulaire RSVP
              {wedding ? ' — les invités "Mariage seul" ne voient pas le Chabbat Hatan ni le Henné.' : ' — par exemple, la soirée seule pour certains invités.'}
            </p>

            {/* Modèles rapides */}
            {inviteLinks.length === 0 && rsvpForm.events.filter((e) => e.enabled).length > 0 ? (
              <div style={{ display: 'grid', gap: 8, marginBottom: '1rem' }}>
                <p style={{ fontSize: '0.8rem', fontWeight: 700, color: '#929B83', margin: 0 }}>⚡ Modèles rapides</p>
                {(wedding ? [
                  { label: '💍 Mariage uniquement', filter: (ev: RSVPEvent) => ['jewish-mairie', 'jewish-houppa'].includes(ev.id) },
                  { label: '💍 + 🕌 Mariage & Chabbat Hatan', filter: (ev: RSVPEvent) => ['jewish-mairie', 'jewish-houppa', 'jewish-chabbat-hatan'].includes(ev.id) },
                  { label: '🌸 + 💍 Henné & Mariage', filter: (ev: RSVPEvent) => ['jewish-henne', 'jewish-mairie', 'jewish-houppa'].includes(ev.id) },
                  { label: '🌟 Tous les événements', filter: () => true },
                ] : [
                  { label: `✨ ${mainEventLabel(eventType)} uniquement`, filter: (ev: RSVPEvent) => ev.id === 'jewish-houppa' },
                  { label: '🌟 Tous les événements', filter: () => true },
                ]).map((tpl) => {
                  const enabled = rsvpForm.events.filter((e) => e.enabled);
                  const ids = enabled.filter(tpl.filter).map((e) => e.id);
                  if (!ids.length) return null;
                  return (
                    <button
                      key={tpl.label}
                      type="button"
                      style={{ ...ghostInlineBtn, textAlign: 'left', padding: '0.5rem 0.75rem', fontSize: '0.83rem' }}
                      onClick={() =>
                        setInviteLinks((l) => [
                          ...l,
                          { id: crypto.randomUUID(), label: tpl.label, eventIds: ids, token: crypto.randomUUID().slice(0, 10) },
                        ])
                      }
                    >
                      + {tpl.label}
                    </button>
                  );
                })}
                <div style={{ borderTop: '1px solid #F5F2ED', marginTop: 4, paddingTop: 4 }} />
              </div>
            ) : null}

            {inviteLinks.map((link, idx) => {
              // Toujours l'adresse RÉELLE du site une fois publié : le slug du
              // brouillon (déduit des prénoms) peut différer (« odaya-et-tehila »
              // au lieu de « odaya-tehila ») et donnait un lien mort.
              const linkSlug = publishedSlug || draft.slug || 'votre-site';
              const url = `${typeof window !== 'undefined' ? window.location.origin : ''}${eventBase}/${linkSlug}/invite/${link.token}`;
              const linkSaved = !!publishedSlug && savedInviteTokens.includes(link.token);
              return (
                <div key={link.id} style={{ border: `1px solid ${link.token ? '#a3e635' : '#F5F2ED'}`, borderRadius: 12, padding: '0.85rem', marginBottom: 10 }}>
                  <div style={{ display: 'grid', gap: 8 }}>
                    <input
                      style={inp}
                      placeholder="Nom du groupe (ex. Invités Mariage uniquement)"
                      value={link.label}
                      onChange={(e) => {
                        const next = [...inviteLinks];
                        next[idx] = { ...next[idx], label: e.target.value };
                        setInviteLinks(next);
                      }}
                    />
                    <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600 }}>
                      Événements visibles pour ce groupe :
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      {rsvpForm.events.filter((e) => e.enabled).map((ev) => (
                        <label key={ev.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
                          <input
                            type="checkbox"
                            checked={link.eventIds.includes(ev.id)}
                            onChange={(e) => {
                              const next = [...inviteLinks];
                              const ids = next[idx].eventIds;
                              next[idx] = {
                                ...next[idx],
                                eventIds: e.target.checked
                                  ? [...ids, ev.id]
                                  : ids.filter((id) => id !== ev.id),
                              };
                              setInviteLinks(next);
                            }}
                          />
                          <EventIcon kind={rsvpEventKind(ev) === 'houppa' ? mainIconKind(eventType) : rsvpEventKind(ev)} size={18} color="#747E68" />
                          {ev.label}
                          {ev.time ? ` · ${ev.time}` : ''}
                        </label>
                      ))}
                    </div>

                    {/* Identifiant de segment (slug lisible ou UUID) */}
                    <label style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600, display: 'block' }}>
                      Identifiant du lien
                      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                        <input
                          style={{ ...inp, flex: 1, fontFamily: 'monospace', fontSize: '0.82rem', marginBottom: 0 }}
                          placeholder="ex: mariage, tout, famille, vip…"
                          value={link.token}
                          onChange={(e) => {
                            const next = [...inviteLinks];
                            next[idx] = { ...next[idx], token: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') };
                            setInviteLinks(next);
                          }}
                        />
                        <button
                          type="button"
                          style={{ ...ghostInlineBtn, fontSize: '0.75rem', whiteSpace: 'nowrap', padding: '0 0.6rem' }}
                          onClick={() => {
                            const next = [...inviteLinks];
                            next[idx] = { ...next[idx], token: crypto.randomUUID().slice(0, 8) };
                            setInviteLinks(next);
                          }}
                        >
                          Auto
                        </button>
                      </div>
                    </label>
                    {link.token && !linkSaved ? (
                      <div style={{ background: '#fffbeb', borderRadius: 8, padding: '0.5rem 0.75rem', fontSize: '0.78rem', color: '#92400e', border: '1px solid #fcd34d' }}>
                        ⏳ <strong>Lien pas encore actif</strong> — cliquez sur « Enregistrer » en bas de la page pour l’activer, puis copiez-le.
                      </div>
                    ) : link.token ? (
                      <div style={{ background: '#f0fdf4', borderRadius: 8, padding: '0.5rem 0.75rem', fontSize: '0.78rem', wordBreak: 'break-all', color: '#166534', border: '1px solid #86efac' }}>
                        🔗 <strong>{link.label || 'Lien'} :</strong>
                        <br />
                        <span style={{ fontFamily: 'monospace' }}>{url}</span>
                        <button
                          type="button"
                          style={{ marginLeft: 8, border: 'none', background: 'transparent', cursor: 'pointer', color: '#929B83', fontWeight: 700, fontSize: '0.8rem' }}
                          onClick={() => navigator.clipboard.writeText(url)}
                        >
                          📋 Copier
                        </button>
                      </div>
                    ) : (
                      <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>
                        Tapez un identifiant ci-dessus pour générer le lien.
                      </p>
                    )}

                    <button
                      type="button"
                      style={dangerInlineBtn}
                      onClick={() => setInviteLinks((l) => l.filter((_, i) => i !== idx))}
                    >
                      Supprimer ce lien
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              style={ghostInlineBtn}
              onClick={() =>
                setInviteLinks((l) => [
                  ...l,
                  { id: crypto.randomUUID(), label: '', eventIds: [], token: '' },
                ])
              }
            >
              + Ajouter un lien personnalisé
            </button>
          </section>

          <section style={block}>
            <h2 style={h2}>URL (optionnel)</h2>
            <label style={lab}>
              Slug personnalisé (sinon dérivé du nom du couple). Lettres/chiffres et tirets.
              <input
                style={inp}
                placeholder="ex. padua-attia"
                value={slugCustom}
                onChange={(e) => setSlugCustom(e.target.value)}
              />
            </label>
          </section>

          {submitErrors.length > 0 && (
            <div
              role="alert"
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: 12,
                padding: '0.85rem 1rem',
                marginBottom: '0.85rem',
              }}
            >
              <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 700, color: '#b91c1c' }}>
                ⚠️ Formats invalides — corrigez avant de publier :
              </p>
              <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', fontSize: '0.82rem', color: '#dc2626' }}>
                {submitErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {!hasToken && !import.meta.env.DEV ? (
            <div
              style={{
                background: '#fffbeb',
                border: '1px solid #fde68a',
                borderRadius: 12,
                padding: '0.9rem 1rem',
                fontSize: '0.88rem',
                color: '#92400e',
                lineHeight: 1.5,
              }}
            >
              🔒 <strong>Mode découverte</strong> — composez librement votre site, mais la
              publication et le lien invités sont réservés aux comptes Oheve. Connectez-vous
              avec le bandeau « Se connecter » en haut de la page (ou ouvrez le créateur
              depuis l'application Oheve) pour publier.
            </div>
          ) : (
            <button type="submit" style={submitBtn} disabled={saving}>
              {saving ? 'Enregistrement…' : namesLocked ? 'Sauvegarder les modifications' : 'Publier le mini-site'}
            </button>
          )}
          </>)}

          {/* ── Navigation entre étapes : précédent · voir le site · suivant ── */}
          <div style={stepFooter}>
            <button
              type="button"
              aria-label="Étape précédente"
              onClick={() => goToStep(wizIdx - 1)}
              disabled={wizIdx === 0}
              style={{ ...footerBackBtn, opacity: wizIdx === 0 ? 0.4 : 1, cursor: wizIdx === 0 ? 'default' : 'pointer' }}
            >
              ←
            </button>
            <button type="button" className="wsb-see-site" onClick={() => setPreviewOpen(true)} style={footerSeeBtn}>
              👁️ Voir mon site
            </button>
            {!isLastStep ? (
              <button type="button" onClick={() => goToStep(wizIdx + 1)} style={footerNextBtn}>
                Suivant →
              </button>
            ) : null}
          </div>
        </form>

        {/* ── Liens publiés ────────────────────────────────────────────────── */}
        {publishedSlug && wiz === 'fin' && (
          <div style={{ ...block, background: '#f0fdf4', border: '1px solid #bbf7d0', marginTop: '1.5rem' }}>
            <h2 style={{ ...h2, color: '#166534' }}>✅ Site publié — vos liens</h2>

            <p style={{ fontSize: '0.8rem', color: '#166534', marginBottom: 10 }}>
              🔒 Votre site est privé : seuls ces liens (avec leur clé) permettent d'y accéder.
              Partagez-les tels quels à vos invités.
            </p>

            <div style={{ marginBottom: '1rem' }}>
              <p style={{ fontSize: '0.82rem', fontWeight: 700, color: '#166534', marginBottom: 6 }}>Site principal</p>
              <a
                href={`${eventBase}/${publishedSlug}${publishedKey ? `?k=${publishedKey}` : ''}`}
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: '0.9rem', color: '#15803d', wordBreak: 'break-all' }}
              >
                {window.location.origin}{eventBase}/{publishedSlug}{publishedKey ? `?k=${publishedKey}` : ''}
              </a>
            </div>

            {hide('rsvpPreview') ? null : <div style={{ marginBottom: '1rem' }}>
              <p style={{ fontSize: '0.82rem', fontWeight: 700, color: '#166534', marginBottom: 6 }}>RSVP général</p>
              <a
                href={`${eventBase}/${publishedSlug}/rsvp${publishedKey ? `?k=${publishedKey}` : ''}`}
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: '0.9rem', color: '#15803d', wordBreak: 'break-all' }}
              >
                {window.location.origin}{eventBase}/{publishedSlug}/rsvp{publishedKey ? `?k=${publishedKey}` : ''}
              </a>
            </div>}

            {publishedSlug && (
              <div style={{ marginBottom: '1rem' }}>
                <p style={{ fontSize: '0.82rem', fontWeight: 700, color: '#166534', marginBottom: 6 }}>Save the Date (PDF)</p>
                {/* Même thème que le site : décor, couleurs et polices (cf. SaveTheDatePage) */}
                <a
                  href={`${eventBase}/${publishedSlug}/save-the-date${publishedKey ? `?k=${publishedKey}` : ''}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-block', fontSize: '0.88rem', fontWeight: 700, color: '#fff', background: '#15803d', borderRadius: 999, padding: '0.55rem 1rem', textDecoration: 'none' }}
                >
                  📅 Télécharger le Save the Date
                </a>
              </div>
            )}

            {inviteLinks.filter((l) => l.token).map((link) => (
              <div key={link.id} style={{ marginBottom: '1rem', padding: '0.75rem', background: '#fff', borderRadius: 10, border: '1px solid #d1fae5' }}>
                <p style={{ fontSize: '0.82rem', fontWeight: 700, color: '#166534', marginBottom: 4 }}>
                  🔗 {link.label || 'Lien sans titre'}
                </p>
                <a
                  href={`${eventBase}/${publishedSlug}/invite/${link.token}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: '0.85rem', color: '#15803d', wordBreak: 'break-all' }}
                >
                  {window.location.origin}{eventBase}/{publishedSlug}/invite/{link.token}
                </a>
                <button
                  type="button"
                  style={{ ...ghostInlineBtn, marginTop: 8, display: 'block' }}
                  onClick={() =>
                    navigator.clipboard.writeText(
                      `${window.location.origin}${eventBase}/${publishedSlug}/invite/${link.token}`
                    )
                  }
                >
                  📋 Copier le lien
                </button>
              </div>
            ))}

            <GuestEnvelopeLinks
              slug={publishedSlug}
              eventType={eventType}
              accessKey={publishedKey}
              coupleLabel={wedding
                ? [brideName, groomName].map((n) => n.trim()).filter(Boolean).join(' & ') || 'nos mariés'
                : eventHeroName({ brideName, groomName, coupleName: '', language })}
              invitedTo={eventCfg.invitedTo}
              heading={model ? '✍️ Une ouverture au nom de chaque invité' : undefined}
              help={model?.guestHelp}
              onPreview={(name) => {
                setOpeningGuest(name);
                setOpeningReplay((n) => n + 1);
                setPreviewOpen(true);
              }}
            />
          </div>
        )}
      </div>

      <aside className={`wedding-builder-preview${previewOpen ? ' is-open' : ''}`}>
        <div className="wsb-preview-bar">
          <span>Aperçu du site</span>
          <button type="button" onClick={() => setPreviewOpen(false)}>Fermer ✕</button>
        </div>
        <WeddingSitePreview draft={draft} openingReplay={openingReplay} openingGuestName={openingGuest || undefined} />
        {/* Formulaire déjà intégré au site (faire-part, invitations) : pas de second aperçu dessous */}
        {hide('rsvpPreview') ? null : (
          <ErrorBoundary>
            <RSVPPreview site={draft} form={rsvpForm} />
          </ErrorBoundary>
        )}
      </aside>
    </div>
  );
}

const formColumn: CSSProperties = { minWidth: 0 };

const h1: CSSProperties = { fontSize: '1.85rem', margin: '0 0 0.5rem', fontWeight: 800 };

const invitationLinkBtn: CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 0,
  cursor: 'pointer',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: '#7a6a45',
  textDecoration: 'underline',
};

const h2: CSSProperties = { fontSize: '1.08rem', margin: '0 0 0.85rem', fontWeight: 700 };

const block: CSSProperties = {
  marginBottom: '1.35rem',
  padding: '1.1rem 1.1rem 1.2rem',
  background: '#fff',
  borderRadius: 14,
  border: '1px solid #F5F2ED',
  boxShadow: '0 8px 28px rgba(143, 148, 127, 0.08)',
};

const stepNav: CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 20,
  margin: '0 -0.25rem',
  background: '#FCFBF9',
  backdropFilter: 'blur(8px)',
  WebkitBackdropFilter: 'blur(8px)',
};

const stepTabs: CSSProperties = {
  display: 'flex',
  gap: 8,
  overflowX: 'auto',
  padding: '0.6rem 0.25rem',
  scrollbarWidth: 'none',
};

function stepTab(active: boolean, done: boolean): CSSProperties {
  return {
    flex: '0 0 auto',
    padding: '0.45rem 0.95rem',
    borderRadius: 999,
    border: 'none',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    fontSize: '0.86rem',
    fontWeight: active ? 700 : 500,
    background: active ? '#929B83' : done ? '#F5F2ED' : 'transparent',
    color: active ? '#fff' : done ? '#5f6855' : '#9a9387',
    transition: 'background 0.2s, color 0.2s',
  };
}

const hebrewDateBox: CSSProperties = {
  margin: '0 0 0.75rem',
  padding: '0.6rem 0.85rem',
  borderRadius: 12,
  background: '#FCFBF9',
  fontSize: '0.84rem',
  color: '#343630',
  lineHeight: 1.6,
};

const stepFooter: CSSProperties = {
  position: 'sticky',
  bottom: 0,
  zIndex: 20,
  display: 'flex',
  gap: 8,
  alignItems: 'center',
  marginTop: '1.25rem',
  padding: '0.7rem 0 calc(0.7rem + env(safe-area-inset-bottom))',
  background: '#FCFBF9',
  borderTop: '1px solid #F5F2ED',
};

const footerBackBtn: CSSProperties = {
  flex: '0 0 auto',
  width: 48,
  height: 48,
  borderRadius: 999,
  border: '1px solid #E2DED5',
  background: '#fff',
  color: '#5f6855',
  fontSize: '1.1rem',
};

const footerSeeBtn: CSSProperties = {
  flex: '1 1 auto',
  minWidth: 0,
  height: 48,
  borderRadius: 999,
  border: '1.5px solid #929B83',
  background: '#fff',
  color: '#5f6855',
  fontWeight: 700,
  fontSize: '0.95rem',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

const footerNextBtn: CSSProperties = {
  flex: '0 0 auto',
  height: 48,
  padding: '0 1.3rem',
  borderRadius: 999,
  border: 'none',
  background: 'linear-gradient(120deg, #929B83, #747E68)',
  color: '#fff',
  fontWeight: 700,
  fontSize: '0.95rem',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
};

// ─── Étape « Invitation » ───
const inviteToggleRow: CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'flex-start',
  gap: '0.7rem',
  padding: '0.7rem 0.8rem',
  borderRadius: 12,
  border: '1px solid #ece8e0',
  background: '#fff',
  cursor: 'pointer',
};

const inviteCheckbox: CSSProperties = { width: 18, height: 18, marginTop: 2, flexShrink: 0, accentColor: '#747E68', cursor: 'pointer' };

const inviteGhostBtn: CSSProperties = {
  flexShrink: 0,
  border: '1px solid #d9d4c8',
  background: '#fff',
  borderRadius: 999,
  padding: '0.4rem 0.85rem',
  fontSize: '0.8rem',
  fontWeight: 700,
  color: '#747E68',
  cursor: 'pointer',
};

const inviteSolidBtn: CSSProperties = {
  border: 'none',
  borderRadius: 999,
  padding: '0.7rem 1.3rem',
  background: '#747E68',
  color: '#fff',
  fontSize: '0.9rem',
  fontWeight: 700,
  cursor: 'pointer',
};

const inviteLinkBtn: CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 0,
  color: '#747E68',
  fontWeight: 700,
  textDecoration: 'underline',
  cursor: 'pointer',
  font: 'inherit',
};

const visuallyHidden: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

const grid2: CSSProperties ={ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' };

const lab: CSSProperties = {
  display: 'block',
  fontSize: '0.82rem',
  fontWeight: 600,
  marginBottom: '0.65rem',
};

const inp: CSSProperties = {
  display: 'block',
  width: '100%',
  marginTop: 6,
  padding: '0.55rem 0.65rem',
  borderRadius: 10,
  border: '1px solid #E2DED5',
  fontSize: '0.95rem',
};

/**
 * Sélecteur de police par rôle (Titres / Prénoms / Texte), façon planche de
 * papeterie : chaque option est rendue dans SA police et un aperçu « Aa »
 * en direct s'affiche sous le menu dans la police choisie.
 */
function FontRoleSelect({
  label,
  value,
  onChange,
  allowAuto,
  sample,
  sampleSize = '1.35rem',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  /** Ajoute l'option « Auto » (police par défaut du thème) */
  allowAuto?: boolean;
  /** Texte d'aperçu rendu dans la police choisie */
  sample: string;
  sampleSize?: string;
}) {
  const groups = Array.from(new Set(FONT_OPTIONS.map((f) => f.group)));
  return (
    <label style={lab}>
      {label}
      <select style={inp} value={value} onChange={(e) => onChange(e.target.value)}>
        {allowAuto ? <option value="">Auto (police du thème)</option> : null}
        {groups.map((group) => (
          <optgroup key={group} label={group}>
            {FONT_OPTIONS.filter((f) => f.group === group).map((f) => (
              <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>
                {f.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {value ? (
        <span
          aria-hidden
          style={{
            display: 'block',
            marginTop: 4,
            fontFamily: value,
            fontSize: sampleSize,
            fontWeight: 400,
            lineHeight: 1.25,
            color: '#4C463C',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {sample}
        </span>
      ) : null}
    </label>
  );
}


const chk: CSSProperties = { display: 'flex', gap: '0.55rem', alignItems: 'center', fontWeight: 500, fontSize: '0.92rem' };

const submitBtn: CSSProperties = {
  width: '100%',
  marginTop: 8,
  padding: '0.85rem 1rem',
  borderRadius: 12,
  border: 'none',
  fontWeight: 800,
  fontSize: '1rem',
  cursor: 'pointer',
  color: '#fff',
  background: 'linear-gradient(120deg, #929B83, #747E68)',
};

const ghostInlineBtn: CSSProperties = {
  padding: '0.42rem 0.66rem',
  borderRadius: 9,
  border: '1px solid #E2DED5',
  background: '#fff',
  cursor: 'pointer',
  fontWeight: 700,
  fontSize: '0.82rem',
};

const dangerInlineBtn: CSSProperties = {
  padding: '0.42rem 0.66rem',
  borderRadius: 9,
  border: '1px solid #fecaca',
  background: '#fff1f2',
  cursor: 'pointer',
  color: '#9f1239',
  fontWeight: 700,
  fontSize: '0.82rem',
};

const studioSectionLabel: CSSProperties = {
  margin: '0 0 0.5rem',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: '#747E68',
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
};

function galleryMiniBtn(disabled: boolean): CSSProperties {
  return {
    border: 'none',
    background: 'transparent',
    color: '#fff',
    fontWeight: 800,
    fontSize: '0.8rem',
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.35 : 1,
    padding: '0 6px',
    lineHeight: 1.4,
  };
}

const lockedNameField: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.45rem',
  marginTop: 6,
  padding: '0.55rem 0.75rem',
  borderRadius: 10,
  border: '1px solid #ece8e0',
  fontSize: '0.95rem',
  fontWeight: 600,
  background: '#fcfbf9',
  color: '#5c5f57',
  userSelect: 'none',
};
