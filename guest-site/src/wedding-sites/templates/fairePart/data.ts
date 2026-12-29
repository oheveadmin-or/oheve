/**
 * Données des 4 faire-part Oheve (Bleu poudré, Le Médaillon, Les Jardins de
 * Minuit, Olive et Cire) : tout ce qui est affiché vient du site du couple.
 *
 * Règle : la mise en page de base ne bouge pas. Les phrases préremplies du
 * faire-part qui n'y ont pas de place ne sont pas affichées — sauf si le couple
 * les a réécrites lui-même (il ne faut jamais perdre un texte personnel).
 */
import type { BilingualText, InvitationTexts, JewishWeddingEvent, SiteLanguage, WeddingSite } from '../../types';
import { defaultInvitationTexts } from '../../data/invitationTexts';
import { themePhrase } from '../../data/themeFields';
import { parseEventDate, parseEventTime, sortEventsChronologically, weddingYear } from '../../utils/eventOrder';
import { isWeddingEvent, mainEventLabel, shabbatHotelLabel } from '../../utils/eventType';
import { hebrewDateFromIso } from '../../utils/hebrewDate';
import { directionsLinks } from '../../utils/directions';
import { frenchAt, placeQuery, weddingPlaces, type WeddingPlace } from '../../utils/places';
import { coupleNames, initialsOf } from '../invitationParts';
import { getFamilyColumns } from '../templateParts';

export type FairePartVariant = 'bleu' | 'medaillon' | 'minuit' | 'olive';

const FR = {
  nav: { program: 'Programme', place: 'Lieu', stays: 'Hébergement', rsvp: 'RSVP' },
  confirm: 'Confirmer ma présence',
  seeProgram: 'Voir le programme',
  discover: 'Découvrir le programme',
  dear: 'Chers proches',
  program: 'Le programme',
  programMinuit: 'Du jardin à la fête',
  dayOf: (d: string) => `La journée du ${d}`,
  place: 'Le lieu',
  dress: 'La tenue',
  soon: 'À très bientôt',
  before: 'Avant de se retrouver',
  units: ['Jours', 'Heures', 'Minutes', 'Secondes'],
  countdown: 'Compte à rebours',
  stays: 'Où dormir',
  book: 'Réserver',
  call: 'Appeler',
  rsvp: 'Serez-vous des nôtres\u00a0?',
  rsvpIntro: 'Merci de nous répondre dès que possible.',
  directions: 'Voir l’itinéraire',
  openSeal: 'Touchez le cachet pour ouvrir',
  openSealLabel: 'Ouvrir le faire-part',
  seeInvitation: 'Voir le faire-part',
  back: 'Revenir à l’enveloppe',
  reception: 'Réception',
  ceremonyAndReception: 'Houppa et réception',
  followed: (t: string) => (t ? `Houppa à ${t}, suivie de la réception` : 'Houppa, suivie de la réception'),
  mainAt: (label: string, t: string) => (t ? `${label} à ${t}` : label),
  message: 'Nous serions heureux de vous retrouver sous la houppa, puis de prolonger la fête autour d’un cocktail et d’un dîner.',
  messageOther: 'Nous serions heureux de partager ce beau moment avec vous.',
  meet: (at: string) => `Retrouvons-nous${at ? ` ${at}` : ''} pour la houppa, puis pour une belle soirée.`,
  meetOther: (at: string) => `Retrouvons-nous${at ? ` ${at}` : ''} pour partager ce beau moment.`,
  yes: 'Je serai là',
  no: 'Je ne pourrai pas venir',
  submit: 'Valider ma réponse',
  thanks: (n: string) => `Merci ${n} !`,
  present: 'présence confirmée',
  absent: 'absence',
  error: 'Votre réponse n’a pas pu être envoyée. Réessayez dans un instant.',
  chapters: { start: 'Revenir au début', see: 'Voir la suite' },
};
export type Strings = typeof FR;

const HE: Strings = {
  nav: { program: 'תוכנית', place: 'מקום', stays: 'לינה', rsvp: 'אישור הגעה' },
  confirm: 'אישור הגעה',
  seeProgram: 'לתוכנית האירוע',
  discover: 'לתוכנית האירוע',
  dear: 'יקרים שלנו',
  program: 'תוכנית האירוע',
  programMinuit: 'מהגן אל השמחה',
  dayOf: (d) => d,
  place: 'המקום',
  dress: 'קוד לבוש',
  soon: 'נתראה בקרוב',
  before: 'עד שניפגש',
  units: ['ימים', 'שעות', 'דקות', 'שניות'],
  countdown: 'ספירה לאחור',
  stays: 'היכן ללון',
  book: 'להזמנה',
  call: 'חיוג',
  rsvp: 'תהיו איתנו?',
  rsvpIntro: 'נשמח לתשובתכם בהקדם.',
  directions: 'הוראות הגעה',
  openSeal: 'לחצו על החותם לפתיחה',
  openSealLabel: 'לפתיחת ההזמנה',
  seeInvitation: 'להזמנה',
  back: 'חזרה למעטפה',
  reception: 'קבלת פנים',
  ceremonyAndReception: 'חופה וסעודה',
  followed: (t) => (t ? `חופה בשעה ${t}, ולאחריה סעודה` : 'חופה ולאחריה סעודה'),
  mainAt: (label, t) => (t ? `${label} בשעה ${t}` : label),
  message: 'נשמח לראותכם איתנו תחת החופה ולחגוג יחד בסעודה ובריקודים.',
  messageOther: 'נשמח לחלוק אתכם את הרגע המיוחד הזה.',
  meet: () => 'נשמח לראותכם בחופה ובשמחה שלאחריה.',
  meetOther: () => 'נשמח לחלוק אתכם את הרגע המיוחד הזה.',
  yes: 'אגיע בשמחה',
  no: 'לא אוכל להגיע',
  submit: 'שליחת התשובה',
  thanks: (n) => `תודה ${n}!`,
  present: 'מגיע/ה',
  absent: 'לא מגיע/ה',
  error: 'לא הצלחנו לשלוח את התשובה. נסו שוב בעוד רגע.',
  chapters: { start: 'חזרה להתחלה', see: 'להמשך' },
};

const EN: Strings = {
  nav: { program: 'Programme', place: 'Venue', stays: 'Stay', rsvp: 'RSVP' },
  confirm: 'Confirm my presence',
  seeProgram: 'See the programme',
  discover: 'See the programme',
  dear: 'Dear loved ones',
  program: 'The programme',
  programMinuit: 'From garden to party',
  dayOf: (d) => d,
  place: 'The venue',
  dress: 'Dress code',
  soon: 'See you soon',
  before: 'Until we meet',
  units: ['Days', 'Hours', 'Minutes', 'Seconds'],
  countdown: 'Countdown',
  stays: 'Where to stay',
  book: 'Book',
  call: 'Call',
  rsvp: 'Will you join us?',
  rsvpIntro: 'Kindly reply as soon as you can.',
  directions: 'Directions',
  openSeal: 'Tap the seal to open',
  openSealLabel: 'Open the invitation',
  seeInvitation: 'See the invitation',
  back: 'Back to the envelope',
  reception: 'Reception',
  ceremonyAndReception: 'Chuppah and reception',
  followed: (t) => (t ? `Chuppah at ${t}, followed by the reception` : 'Chuppah, followed by the reception'),
  mainAt: (label, t) => (t ? `${label} at ${t}` : label),
  message: 'We would be delighted to have you with us under the chuppah, then to celebrate together over cocktails and dinner.',
  messageOther: 'We would be delighted to share this moment with you.',
  meet: () => 'Join us for the chuppah, then for a wonderful evening.',
  meetOther: () => 'We would be delighted to share this moment with you.',
  yes: 'I will be there',
  no: 'I cannot make it',
  submit: 'Send my reply',
  thanks: (n) => `Thank you ${n}!`,
  present: 'attending',
  absent: 'not attending',
  error: 'Your reply could not be sent. Please try again in a moment.',
  chapters: { start: 'Back to the top', see: 'Continue' },
};

const STRINGS: Record<SiteLanguage, Strings> = { fr: FR, he: HE, en: EN };
const LOCALE: Record<SiteLanguage, string> = { fr: 'fr-FR', he: 'he-IL', en: 'en-GB' };

/** Verset de la maquette de chaque modèle, quand un couple n'en a pas choisi */
const DEFAULT_VERSE: Record<FairePartVariant | 'jerusalem' | 'escalier' | 'chateau' | 'lettre' | 'lys' | 'harpe' | '770' | 'flamme' | 'soleil' | 'papillon' | 'basket' | 'taxi' | 'polo' | 'savane' | 'cirque' | 'lune' | 'noisette' | 'dolce-vita' | 'matelot', string> = {
  bleu: 'אֲנִי לְדוֹדִי וְדוֹדִי לִי',
  medaillon: 'אֲנִי לְדוֹדִי וְדוֹדִי לִי',
  minuit: 'קוֹל שָׂשׂוֹן וְקוֹל שִׂמְחָה',
  olive: 'קוֹל שָׂשׂוֹן וְקוֹל שִׂמְחָה',
  jerusalem: 'אֲנִי לְדוֹדִי וְדוֹדִי לִי',
  escalier: 'אֲנִי לְדוֹדִי וְדוֹדִי לִי',
  // Pas de verset sur la maquette : seulement celui que le couple choisit
  chateau: '',
  lettre: '',
  lys: '',
  harpe: '',
  '770': '',
  flamme: '',
  soleil: '',
  papillon: '',
  basket: '',
  taxi: '',
  polo: '',
  savane: '',
  cirque: '',
  'dolce-vita': '',
  matelot: '',
  lune: '',
  noisette: '',
};

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** « 18:30 » → « 18 h 30 », « 18:00 » → « 18 h » ; texte libre non reconnu : tel quel */
function formatTime(raw: string | undefined, lang: SiteLanguage): string {
  const min = parseEventTime(raw);
  if (min === null) return raw?.trim() ?? '';
  const h = Math.floor(min / 60);
  const m = String(min % 60).padStart(2, '0');
  if (lang !== 'fr') return `${h}:${m}`;
  return min % 60 ? `${h} h ${m}` : `${h} h`;
}

function keyToDate(key: number | null): Date | null {
  if (!key || key < 10000000) return null;
  return new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100, 12);
}

export type ProgramItem = {
  id: string;
  type: JewishWeddingEvent['type'];
  title: string;
  /** Jour de l'événement, seulement si le programme s'étale sur plusieurs jours */
  day: string;
  /** « Mardi 14 septembre 2027 » ; texte libre du couple si la date n'est pas reconnue */
  longDate: string;
  /** Le jour même du mariage (ou sans date) */
  sameDay: boolean;
  time: string;
  place: string;
  description: string;
  directions?: string;
  waze?: string;
};

export type Venue = WeddingPlace & { title: string; google?: string; waze?: string };

/** Hôtel recommandé (étape Invités du builder), prêt à afficher */
export type Stay = { id: string; name: string; address: string; description: string; distance: string; phone: string; book: string; google?: string; waze?: string };

export function fairePartData(site: WeddingSite, variant: FairePartVariant | 'jerusalem' | 'escalier' | 'chateau' | 'lettre' | 'lys' | 'harpe' | '770' | 'flamme' | 'soleil' | 'papillon' | 'basket' | 'taxi' | 'polo' | 'savane' | 'cirque' | 'lune' | 'noisette' | 'dolce-vita' | 'matelot') {
  const lang: SiteLanguage = site.language ?? 'fr';
  const S = STRINGS[lang] ?? FR;
  const c = site.content ?? {};
  const wedding = isWeddingEvent(site.eventType);
  const names = coupleNames(site);
  const initials = initialsOf(site);

  // ── Phrases du faire-part ────────────────────────────────────────────────
  const texts: InvitationTexts = c.invitationTexts ?? {};
  const defaults = defaultInvitationTexts(site.eventType);
  const pick = (t?: BilingualText) => (lang === 'he' && t?.he?.trim() ? t.he.trim() : t?.fr?.trim() ?? '');
  const custom = (k: keyof InvitationTexts) =>
    texts[k]?.he?.trim() && lang === 'he' ? pick(texts[k]) : texts[k]?.fr?.trim() && texts[k]?.fr?.trim() !== defaults[k]?.fr?.trim() ? pick(texts[k]) : '';

  // ── Dates ────────────────────────────────────────────────────────────────
  const year = weddingYear(site.date);
  const dayKey = parseEventDate(site.date?.slice(0, 10));
  const date = keyToDate(dayKey);
  const fmt = (o: Intl.DateTimeFormatOptions) => (date ? date.toLocaleDateString(LOCALE[lang], o) : '');
  const time = formatTime(site.time, lang);

  // ── Programme ────────────────────────────────────────────────────────────
  const enabled = (c.jewishEvents ?? []).filter((e) => e.enabled);
  const mainLabel = enabled.find((e) => e.type === 'houppa')?.label?.trim() || mainEventLabel(site.eventType, lang);
  const { ceremony, reception } = weddingPlaces(site);
  // L'événement principal reprend la date, l'heure et le lieu du site
  const main = enabled.find((e) => e.type === 'houppa');
  const events: JewishWeddingEvent[] = [
    ...enabled.filter((e) => e !== main),
    ...(main || date
      ? [{
          id: main?.id ?? 'main',
          type: 'houppa' as const,
          label: mainLabel,
          date: main?.date?.trim() || site.date?.slice(0, 10) || '',
          time: main?.time?.trim() || site.time || '',
          place: main?.place?.trim() || (ceremony ? ceremony.name || ceremony.address : ''),
          description: main?.description ?? '',
          googleMapsUrl: main?.googleMapsUrl || ceremony?.googleMapsUrl,
          wazeUrl: main?.wazeUrl || ceremony?.wazeUrl,
          enabled: true,
        }]
      : []),
  ];
  const sorted = sortEventsChronologically<JewishWeddingEvent>(events, (e) => e.date || site.date?.slice(0, 10), (e) => e.time, year);
  const multiDay = sorted.some((e) => {
    const k = parseEventDate(e.date, year);
    return e.date?.trim() && k !== dayKey;
  });
  const program: ProgramItem[] = sorted.map((e) => {
    const key = parseEventDate(e.date, year) ?? null;
    const d = keyToDate(key);
    const links = directionsLinks(
      e.type === 'houppa' && ceremony && !main?.place?.trim() ? placeQuery(ceremony) : e.place ?? '',
      e.googleMapsUrl,
      e.wazeUrl,
    );
    return {
      id: e.id,
      type: e.type,
      title: e.label,
      day: !multiDay ? '' : d ? d.toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long' }) : e.date?.trim() ?? '',
      longDate: d ? capitalize(d.toLocaleDateString(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) : e.date?.trim() ?? '',
      sameDay: !e.date?.trim() || key === dayKey,
      time: formatTime(e.time, lang),
      place: e.place?.trim() ?? '',
      description: e.description?.trim() ?? '',
      directions: links.google,
      waze: links.waze,
    };
  });

  // ── Lieux ────────────────────────────────────────────────────────────────
  const venue = (p: WeddingPlace, title: string): Venue => ({ ...p, title, ...directionsLinks(placeQuery(p), p.googleMapsUrl, p.wazeUrl) });
  const venues: Venue[] = [
    ...(ceremony ? [venue(ceremony, mainLabel)] : []),
    ...(reception ? [venue(reception, S.reception)] : []),
  ];
  const city = site.city?.trim() ?? '';
  const short = (p?: WeddingPlace | null) =>
    !p ? '' : [p.name || p.address, p === ceremony && city && !(p.name || p.address).toLowerCase().includes(city.toLowerCase()) ? city : ''].filter(Boolean).join(' · ');

  // ── Textes libres du couple ──────────────────────────────────────────────
  const own = [site.welcomeText, site.mainText, c.guestMessageText].map((t) => t?.trim() ?? '').filter(Boolean);
  const at = ceremony?.name && lang === 'fr' ? frenchAt(ceremony.name) : '';
  const heNames = [c.brideNameHe?.trim() ?? '', c.groomNameHe?.trim() ?? ''].filter(Boolean);

  return {
    lang,
    S,
    rtl: lang === 'he',
    wedding,
    names,
    initials,
    label: names.join(' & ') || mainLabel,
    verse: c.hebrewQuote?.trim() || (wedding ? DEFAULT_VERSE[variant] : ''),
    /** « אֶסְתֵּר וְדָוִד » : prénoms reliés par un vav */
    namesHe: names.length > 1 && heNames.length > 1 ? `${heNames[0]} ו${heNames[1]}` : heNames.join(' '),
    families: getFamilyColumns(site).map((f) => f.lines),
    thanks: pick(texts.thanks),
    invitation: custom('invitation'),
    reception: custom('reception'),
    memorial: pick(texts.memorial) || c.texts?.memorialText?.trim() || '',
    memorialCustom: custom('memorial') || c.texts?.memorialText?.trim() || '',
    dressCustom: custom('dressCode'),
    dress: { text: c.dressCode?.text?.trim() || pick(texts.dressCode), colors: (c.dressCode?.colors ?? []).filter(Boolean) },
    own,
    message: own.length ? own : [wedding ? S.message : S.messageOther],
    meet: own.length ? own : [wedding ? S.meet(at) : S.meetOther(at)],
    date,
    longDate: capitalize(fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })),
    dayMonth: fmt({ day: 'numeric', month: 'long' }),
    weekday: multiDay ? '' : capitalize(fmt({ weekday: 'long', day: 'numeric', month: 'long' })),
    dateParts: date ? { month: capitalize(fmt({ month: 'long' })), day: String(date.getDate()).padStart(2, '0'), year: String(date.getFullYear()) } : null,
    heDate: hebrewDateFromIso(site.date ?? '')?.he ?? '',
    time,
    mainLabel,
    /** « Houppa à 18 h 30, suivie de la réception » */
    ceremonyLine: wedding ? S.followed(time) : S.mainAt(mainLabel, time),
    /** « Houppa et réception » */
    ceremonyTitle: wedding && !reception ? S.ceremonyAndReception : mainLabel,
    multiDay,
    program,
    venues,
    ceremonyShort: short(ceremony),
    receptionShort: short(reception),
    city,
    photos: (c.galleryPhotos ?? []).filter(Boolean).slice(0, 4),
    venuePhoto: ceremony?.photoUrl?.trim() ?? '',
    stays: staysOf(site),
    /**
     * Les 5 phrases du faire-part, toujours affichées (sauf vidées par le
     * couple) : texte du client, sinon le texte proposé par le modèle
     * (themeFields.ts › PHRASES), sinon celui de l'événement.
     */
    phrases: {
      thanks: themePhrase(site, 'thanks'),
      invitation: themePhrase(site, 'invitation'),
      reception: themePhrase(site, 'reception'),
      memorial: themePhrase(site, 'memorial') || c.texts?.memorialText?.trim() || '',
      dressCode: themePhrase(site, 'dressCode'),
    },
  };
}

/** Hébergements : les hôtels « Chabbat » à part (sauf Brit Mila : pas de Chabbat) */
function staysOf(site: WeddingSite) {
  const c = site.content ?? {};
  const shabbatLabel = shabbatHotelLabel(site.eventType, site.language) ?? '';
  const all: (Stay & { shabbat: boolean })[] = (c.accommodations ?? [])
    .filter((h) => h.name?.trim())
    .map((h) => ({
      id: h.id,
      name: h.name.trim(),
      address: h.address?.trim() ?? '',
      description: h.description?.trim() ?? '',
      distance: h.distanceOrDuration?.trim() ?? '',
      phone: h.phone?.trim() ?? '',
      book: h.bookingUrl?.trim() ?? '',
      ...directionsLinks([h.name, h.address].filter((x) => x?.trim()).join(', '), h.googleMapsUrl, h.wazeUrl),
      shabbat: !!shabbatLabel && !!h.isShabbatHatan,
    }));
  return {
    intro: c.accommodationsIntro?.trim() ?? '',
    hotels: all.filter((h) => !h.shabbat),
    shabbat: all.filter((h) => h.shabbat),
    shabbatLabel,
    any: all.length > 0,
  };
}

export type FairePartData = ReturnType<typeof fairePartData>;
