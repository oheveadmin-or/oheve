/**
 * « Petit roi de la savane » (style `faire-part-savane`), réservé à la Brit Mila.
 * Reprend la maquette fournie : une couverture en arche au lionceau ; on le touche,
 * elle s'ouvre en deux comme une porte et découvre l'invitation (girafe, palmier,
 * jeep), la matinée (coupe de Kiddouch et halla), le compte à rebours et la réponse.
 * La page défile ensuite toute seule, jusqu'au premier geste de l'invité.
 *
 * Ici ce sont les parents qui parlent. Les dessins (public/faire-part-savane) ne
 * contiennent aucun texte : tout ce qui est écrit vient du site. Les cartes grandissent
 * avec leur contenu (arche, papier répété, bas de carte).
 * Styles : harpe.css (bases communes et formulaire), puis savane.css, en cqw.
 *
 * Les cartes servent aussi à « Dolce vita », « Petit matelot », « Le petit cirque »,
 * « Au clair de la lune » et « Noisette » : même déroulé, autre habillage (cf. BritMilaLook).
 */
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { STYLE_SAVANE, barMitsvaModel } from '../../data/barMitsvaTexts';
import { chosenFont } from '../../utils/chosenFonts';
import { parseEventTime } from '../../utils/eventOrder';
import { eventHeroName, eventLabel } from '../../utils/eventType';
import { atEventTime, eventZone } from '../../utils/eventZone';
import { prefersReducedMotion, useCountdown } from '../invitationParts';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, familyWords, Lettering, Lullaby, modelVars, moments, oneLine, optionalExtras, pad, Reply, STR, useOpening } from './barMitsvaParts';
import type { HarpeStrings } from './barMitsvaParts';
import { fairePartData } from './data';
import { TUNE_SAVANE, wakeAudio } from './harpeSound';
import type { Tune } from './harpeSound';
import { Hebrew } from './parts';
import './harpe.css';
import './savane.css';

const ART = '/faire-part-savane';
/** Durée de l'ouverture (cf. savane.css) */
const OPENING_MS = 4150;
/** Défilement automatique de la maquette : rubrique, début et fin (en secondes après l'ouverture) */
const TOUR: [string, number, number][] = [['fp-programme', 5.6, 9], ['fp-compte', 14.4, 16.6], ['fp-reponse', 18.6, 22.4]];

const FR = {
  cover: 'Le carnet de naissance',
  /** Ligne de plus sur la couverture, propre à certains modèles */
  seat: '',
  king: 'Petit roi',
  savanna: 'de la savane',
  lure: 'Touchez le lion',
  open: 'Touchez le lion pour ouvrir le faire-part.',
  kicker: 'Notre petit lion',
  /** Devant l'heure, seulement avec `titleInPhrase` */
  at: 'à',
  family: (n: string) => `La famille ${n}`,
  /** Quand la phrase française du modèle n'a pas été réécrite ; vide = celle de barMitsvaTexts */
  thanksParents: '',
  // La phrase du modèle s'accorde quand les parents ne sont pas saisis
  thanksFamily: 'a la joie de vous inviter à la\nBrit Mila de son petit garçon.',
  thanksAlone: 'Nous avons la joie de vous inviter à la\nBrit Mila de notre petit garçon.',
  morning: 'La matinée',
  afternoon: 'L’après-midi',
  evening: 'La soirée',
  program: 'Le programme',
  agenda: 'Ajouter à mon agenda',
  before: (ev: string) => `Avant la ${ev}`,
  units: ['jours', 'heures', 'minutes', 'secondes'],
  map: 'Voir le lieu sur la carte',
  waze: 'Y aller avec Waze',
  words: 'Quelques mots',
  reply: 'Votre réponse',
  coming: 'Serez-vous des nôtres\u00a0?',
  by: 'Merci de nous répondre\ndès que possible.',
  answer: 'Je réponds',
  love: 'Avec toute notre affection,',
  again: 'Revoir l’ouverture',
  leave: 'Fermer',
  pause: 'Arrêter les animations',
  newTab: '(nouvel onglet)',
  form: {
    yes: 'Oui, avec joie\u00a0!',
    no: 'Je ne pourrai pas venir',
    coming: 'Serez-vous des nôtres\u00a0?',
    message: 'Un petit mot',
    replyBy: '',
    dear: (n: string) => (!n ? 'Bonjour' : /^la famille /i.test(n) ? `Chère ${n.slice(3)}` : `Chers ${n}`),
    thanks: (ev: string, day: string) => `Merci pour votre invitation à la ${ev}${day ? ` du ${day}` : ''}\u00a0!`,
    absent: 'Je ne pourrai malheureusement pas être des vôtres.',
  } as Partial<HarpeStrings>,
};

type Words = typeof FR;
const WORDS: Record<SiteLanguage, Words> = {
  fr: FR,
  he: {
    cover: 'נולד לנו בן',
    seat: '',
    king: 'מלך קטן',
    savanna: 'של הסוואנה',
    lure: 'געו באריה',
    open: 'געו באריה כדי לפתוח את ההזמנה.',
    kicker: 'האריה הקטן שלנו',
    at: 'בשעה',
    family: (n) => `משפחת ${n}`,
    thanksParents: '',
    thanksFamily: 'שמחה להזמינכם לברית המילה\nשל בנה הקטן.',
    thanksAlone: 'אנו שמחים להזמינכם לברית המילה\nשל בננו הקטן.',
    morning: 'סדר הבוקר',
    afternoon: 'אחר הצהריים',
    evening: 'סדר הערב',
    program: 'סדר האירוע',
    agenda: 'הוספה ליומן',
    before: (ev) => `עד ה${ev}`,
    units: ['ימים', 'שעות', 'דקות', 'שניות'],
    map: 'לצפייה במיקום על המפה',
    waze: 'ניווט ב־Waze',
    words: 'כמה מילים',
    reply: 'אישור הגעה',
    coming: 'תגיעו לשמוח איתנו?',
    by: 'נשמח לתשובתכם\nבהקדם האפשרי.',
    answer: 'לאישור הגעה',
    love: 'באהבה רבה,',
    again: 'לצפות שוב בפתיחה',
    leave: 'סגירה',
    pause: 'עצירת האנימציות',
    newTab: '(נפתח בלשונית חדשה)',
    form: {
      yes: 'כן, בשמחה!',
      no: 'לא אוכל להגיע',
      coming: 'תגיעו לשמוח איתנו?',
      dear: (n) => (n ? `${n} היקרים` : 'שלום'),
    },
  },
  en: {
    cover: 'The baby book',
    seat: '',
    king: 'Little king',
    savanna: 'of the savanna',
    lure: 'Tap the lion',
    open: 'Tap the lion to open the invitation.',
    kicker: 'Our little lion',
    at: 'at',
    family: (n) => `The ${n} family`,
    thanksParents: 'joyfully invite you to the\nBrit Milah of their baby boy.',
    thanksFamily: 'joyfully invites you to the\nBrit Milah of their baby boy.',
    thanksAlone: 'We joyfully invite you to the\nBrit Milah of our baby boy.',
    morning: 'The morning',
    afternoon: 'The afternoon',
    evening: 'The evening',
    program: 'The schedule',
    agenda: 'Add to calendar',
    before: (ev) => `Until the ${ev}`,
    units: ['days', 'hours', 'minutes', 'seconds'],
    map: 'See the venue on the map',
    waze: 'Go with Waze',
    words: 'A few words',
    reply: 'Your reply',
    coming: 'Will you join us?',
    by: 'Please reply\nas soon as you can.',
    answer: 'Reply',
    love: 'With all our love,',
    again: 'See the opening again',
    leave: 'Close',
    pause: 'Stop animations',
    newTab: '(opens in a new tab)',
    form: {
      yes: 'Yes, with joy!',
      no: 'I can’t make it',
      coming: 'Will you join us?',
      message: 'A few words',
      thanks: (ev, day) => `Thank you for the invitation to the ${ev}${day ? ` on ${day}` : ''}!`,
    },
  },
};

/** React 18 ne connaît que l'écriture en minuscules */
const HIGH = { fetchpriority: 'high' } as Record<string, string>;
/** `src` : chemin de l'image dans public/, sans .webp */
export const Img = ({ src, className, w = 312, h = w, lazy = false, first = false }: { src: string; className: string; w?: number; h?: number; lazy?: boolean; first?: boolean }) => (
  <img className={className} src={`${src}.webp`} width={w} height={h} alt="" draggable={false} decoding="async" loading={lazy ? 'lazy' : undefined} {...(first ? HIGH : {})} />
);

/** Ce qui change d'un faire-part de Brit Mila à l'autre : couleurs, dessins, mélodie et quelques mots */
export type BritMilaLook = {
  variant: 'savane' | 'dolce-vita' | 'matelot' | 'cirque' | 'lune' | 'noisette';
  style: string;
  /** Classe ajoutée à la racine : elle porte les styles propres au modèle */
  className: string;
  ink: string;
  paper: string;
  cream: string;
  tune: Tune;
  words?: Record<SiteLanguage, Partial<Words>>;
  /** La couverture ; `split` : dessinée deux fois, un battant par moitié */
  cover: (t: Words, guest: string, place: { city: string; lang: SiteLanguage }) => ReactNode;
  split: boolean;
  letterArt: ReactNode;
  /** Le nom de la fête s'écrit au milieu de la phrase (« vous invitent à la / Brit Mila / de
      leur petit garçon »), et la ville seule, en bas de la carte */
  titleInPhrase?: boolean;
  road: ReactNode;
  /** En haut du programme, sauf si un logo est choisi */
  programArt: ReactNode;
  /** En haut du programme, même avec un logo */
  programDecor?: ReactNode;
  rowArt: string[];
  moreArt: ReactNode;
  replyArt: ReactNode;
  /** Images découvertes par l'ouverture : chargées pendant que l'invité regarde la couverture */
  preload: string[];
};

const SAVANE: BritMilaLook = {
  variant: 'savane',
  style: STYLE_SAVANE,
  className: '',
  ink: '#3c5a42',
  paper: '#eae6d5',
  cream: '#f9f4e3',
  tune: TUNE_SAVANE,
  split: true,
  cover: (t, guest) => (
    <>
      <Img src={`${ART}/couverture`} w={864} h={1728} className="hp-art" first />
      <Img src={`${ART}/noeud`} w={360} className="sv-art sv-bow" />
      <Img src={`${ART}/palmier`} className="sv-art sv-palm" />
      <Img src={`${ART}/lion`} className="sv-art sv-lion" />
      <span className="sv-caps sv-cover-pre">{t.cover}</span>
      <Lettering as="span" className="sv-king">{t.king}</Lettering>
      <span className="sv-caps sv-savanna">{t.savanna}</span>
      <span className="sv-cover-star"><Star /></span>
      <span className="sv-caps sv-lure">{t.lure}</span>
      {guest ? <Lettering as="span" fixed className="sv-guest">{guest}</Lettering> : null}
    </>
  ),
  letterArt: (
    <>
      <Img src={`${ART}/palmier`} className="sv-art sv-l-palm" />
      <Img src={`${ART}/girafe`} className="sv-art sv-l-giraffe" />
      <Img src={`${ART}/lion`} className="sv-art sv-l-lion" />
    </>
  ),
  road: <Img src={`${ART}/jeep`} className="sv-jeep" />,
  programArt: <Img src={`${ART}/noeud`} w={360} className="sv-art sv-p-bow" lazy />,
  rowArt: ['coupe', 'halla', 'girafe', 'palmier'].map((n) => `${ART}/${n}`),
  moreArt: <Img src={`${ART}/girafe`} className="sv-art sv-m-giraffe" lazy />,
  replyArt: <Img src={`${ART}/lion`} className="sv-art sv-r-lion" lazy />,
  preload: ['carte-haut', 'carte-milieu', 'carte-bas', 'girafe', 'jeep'].map((n) => `${ART}/${n}.webp`),
};

/** L'étoile entre deux filets */
export const Star = () => (
  <div className="sv-star" aria-hidden="true">
    <svg viewBox="-10 -10 20 20" fill="none" stroke="currentColor" strokeWidth="1" focusable="false"><path d="M0-9 7.8 4.5H-7.8ZM0 9-7.8-4.5H7.8Z" /></svg>
  </div>
);

export const Spark = ({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) => (
  <svg className="sv-spark" style={{ left: `${x}%`, top: `${y}cqw`, width: `${2.8 * s}cqw`, animationDelay: `${delay}s` }} viewBox="-6 -8 12 16" fill="#e7ae4c" aria-hidden="true" focusable="false"><path d="M0-8Q.8-.4 6 0-.8.4 0 8-.8-.4-6 0 .8.4 0-8Z" /></svg>
);

/** Une carte en arche : elle s'allonge avec son contenu */
export const Card = ({ id, className = '', label, children }: { id: string; className?: string; label: string; children: ReactNode }) => (
  <section className={`sv-card ${className}`} id={id} tabIndex={-1} aria-label={label}>{children}</section>
);

/** Jours, heures, minutes et secondes ; le jour J, les noms ; ensuite, plus rien */
export function Clock({ iso, caption, units, names }: { iso: string; caption: string; units: string[]; names: string }) {
  const c = useCountdown(iso);
  if (!c.valid || c.past) return null;
  if (c.done) return names ? <p className="sv-today" dir="auto" translate="no">{names}</p> : null;
  return (
    <>
      <p className="sv-before">{caption}</p>
      <div className="sv-clock" role="timer" aria-live="off" aria-label={`${c.d} ${units[0]}, ${c.h} ${units[1]}, ${c.m} ${units[2]}`}>
        {[c.d, c.h, c.m, c.s].map((n, i) => <div key={units[i]} aria-hidden="true">{pad(n)}<small>{units[i]}</small></div>)}
      </div>
    </>
  );
}

/** « vous invitent à la / Brit Mila / de leur petit garçon. » : ce qui précède le nom de la fête, le nom, la suite */
function aroundTitle(text: string, event: string): [string, string, string] {
  const m = /(^|\s)(brit[\s-]+milah?|ברית\s+ה?מילה)(?=$|[\s.,!])[.,!]?/i.exec(text);
  if (!m) return [text, event, ''];
  // En hébreu, le nom garde l'article de la phrase
  const name = /^[a-z]/i.test(m[2]) ? event : m[2].replace(/\s+/g, ' ');
  return [text.slice(0, m.index).trim(), name, text.slice(m.index + m[0].length).trim()];
}

/** Charge les images de l'invitation d'avance ; `whenReady` attend la fin (au plus `max` ms) */
export function usePreload(urls: string[]) {
  const ready = useRef(false);
  const images = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    let alive = true;
    images.current = Promise.all(urls.map((u) => {
      const img = new Image();
      img.src = u;
      return img.decode().catch(() => undefined);
    })).then(() => { if (alive) ready.current = true; });
    return () => { alive = false; };
  }, [urls]);
  return useCallback((then: () => void, max: number) => {
    if (ready.current) { then(); return; }
    void Promise.race([images.current, new Promise((r) => { window.setTimeout(r, max); })]).then(then);
  }, []);
}

/** La page avance seule de rubrique en rubrique ; le premier geste de l'invité l'arrête */
export function useTour(active: boolean): [boolean, () => void] {
  const [running, setRunning] = useState(false);
  const stop = useCallback(() => setRunning(false), []);
  useEffect(() => {
    if (!active) { setRunning(false); return; }
    // Une carte bien plus haute que l'écran ne se lirait pas en défilant
    const tall = TOUR.some(([id]) => (document.getElementById(id)?.offsetHeight ?? 0) > window.innerHeight * 1.3);
    setRunning(!prefersReducedMotion() && !tall);
  }, [active]);
  useEffect(() => {
    if (!running) return;
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = (now - began) / 1000;
      let y = 0;
      for (const [id, a, b] of TOUR) {
        if (t < a) break;
        const box = document.getElementById(id)?.getBoundingClientRect();
        if (!box) continue;
        const u = Math.min(1, (t - a) / (b - a));
        y += (box.top + window.scrollY + (box.height - window.innerHeight) / 2 - y) * u * u * (3 - 2 * u);
      }
      if (t >= TOUR[0][1]) window.scrollTo({ top: Math.round(y), behavior: 'instant' as ScrollBehavior });
      if (t < TOUR[TOUR.length - 1][2]) frame = requestAnimationFrame(step);
      else setRunning(false);
    };
    frame = requestAnimationFrame(step);
    const events = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [running, stop]);
  return [running, stop];
}

export const SavaneTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={SAVANE} />;

export function BritMilaCards({ site, guestName, look }: WeddingTemplateProps & { look: BritMilaLook }) {
  const { ink: INK, paper: PAPER, cream: CREAM } = look;
  const d = useMemo(() => fairePartData(site, look.variant), [site, look]);
  const s = STR[d.lang] ?? STR.fr;
  const t = useMemo<Words>(() => ({ ...(WORDS[d.lang] ?? FR), ...look.words?.[d.lang] }), [d.lang, look]);
  const c = site.content ?? {};
  const event = eventLabel(site.eventType, d.lang);
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close, finish } = useOpening(OPENING_MS);
  const openedAt = useRef(0);
  const whenReady = usePreload(look.preload);
  const waiting = useRef(false);
  const [lullaby, setLullaby] = useState(false);
  const [, stopTour] = useTour(phase === 'open' && !preview);
  // Le bouton reste après le défilement : il arrête aussi les dessins qui bougent sans fin
  const [still, setStill] = useState(false);
  const [calm] = useState(prefersReducedMotion);

  // ── Les noms : les parents en grand, le prénom du bébé seulement s'il est connu ──
  const { thanks: written, surname, parents, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, s, '');
  const hero = d.names[0] ?? '';
  const baby = hero && hero !== eventHeroName({ brideName: '', groomName: surname, coupleName: '', language: d.lang }) ? hero : '';
  const lines = d.families.flat();
  const signature = lines[0] ?? (surname ? t.family(surname) : '');
  const hosts = lines.length ? parents : signature ? [signature] : [];
  const model = barMitsvaModel(look.style);
  // Site enregistré avant les phrases du faire-part : celle du modèle
  // (ou phrase française du modèle jamais réécrite) : elle suit la langue du site
  const standard = t.thanksParents || ((d.rtl ? model?.thanksHe : model?.thanks) ?? '');
  const thanks = c.invitationTexts && written !== model?.thanks ? written : standard;
  const invite = lines.length || thanks !== standard ? thanks : surname ? t.thanksFamily : t.thanksAlone;

  const [before, title, after] = look.titleInPhrase ? aroundTitle(invite, event) : ['', event, ''];
  const names = hosts.map((p, i) => <p className="sv-hosts" key={i} dir="auto" translate="no" style={p.length > 34 ? { fontSize: '5cqw' } : oneLine(p, look.titleInPhrase ? 7.9 : 7.4, 76, 0.5)}>{p}</p>);

  // ── La date, le programme et le lieu ───────────────────────────────────────
  const venue = d.venues[0];
  const venueName = venue?.name || venue?.address || '';
  // « 44, rue de la Victoire, Paris » : la ville passe sur sa propre ligne, comme la maquette
  const cityAtEnd = !!d.city && !!venue?.name && venue.address.toLowerCase().endsWith(`, ${d.city.toLowerCase()}`);
  const street = cityAtEnd ? venue.address.slice(0, -d.city.length - 2) : venue?.address ?? '';
  const list = useMemo(() => {
    const own = [venue?.name, venue?.address].filter(Boolean);
    // « Dans les salons » : sans adresse ni lien saisi, un itinéraire mènerait n'importe où
    const mapped = new Set((site.content?.jewishEvents ?? []).filter((e) => e.googleMapsUrl?.trim() || e.wazeUrl?.trim()).map((e) => e.id));
    // Le lieu principal est écrit en bas de la carte : il ne se répète pas dans les horaires
    return moments(d, site)
      .filter((e) => !(e.id.startsWith('lieu-') && own.includes(e.place)))
      .map((e) => (own.includes(e.place) ? { ...e, place: '', address: '', google: undefined, waze: undefined, texts: e.texts.filter((x) => x !== venue?.description?.trim()) } : e))
      .map((e) => ({ ...e, linked: !!e.address || mapped.has(e.id) || (e.id.startsWith('lieu-') && !!e.place) }));
  }, [d, site, venue]);
  const hours = list.map((e) => parseEventTime(e.time)).filter((n): n is number => n !== null);
  const [first, last] = [Math.min(...hours), Math.max(...hours)];
  const programTitle = d.multiDay || !hours.length ? t.program
    : last < 14 * 60 && first < 12 * 60 ? t.morning
    : first >= 12 * 60 && last < 18 * 60 ? t.afternoon
    : first >= 17 * 60 ? t.evening
    : t.program;
  const minutes = parseEventTime(site.time);
  const local = d.date ? `${site.date.slice(0, 10)}T${minutes === null ? '00:00' : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`}:00` : '';
  // À l'heure du lieu : le compte à rebours ne dépend pas du pays de l'invité
  const iso = local ? atEventTime(local, eventZone(d.city, venue?.address)) : '';
  const agenda = useMemo(() => calendarHref(site, d, event, baby || surname), [site, d, event, baby, surname]);
  const wazeLink = c.venue?.wazeUrl?.trim() ? venue?.waze : undefined;

  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site, INK, PAPER, CREAM]);
  const logo = chosenLogo(site);
  // Taille choisie dans le builder (96 à 320 px) : 19 à 29 cqw, sans toucher le titre
  const logoSize = 19 + (10 * (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96)) / 224;
  const words = useMemo<HarpeStrings>(() => ({ ...s, ...t.form }), [s, t]);
  // Une police de texte choisie à l'étape « Style » vaut aussi pour les italiques
  const plain = d.rtl ? undefined : chosenFont(site.theme, 'fontFamily');
  const vars = { ...modelVars(site, d.rtl), ...(plain ? { '--slant': plain, '--text': plain } : {}) } as CSSProperties;

  // Barre du navigateur de la couleur de la couverture, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const before = meta.content;
    meta.content = INK;
    return () => { meta.content = before; };
  }, [root, INK]);

  // ── La réponse, dans une fenêtre ───────────────────────────────────────────
  const dialog = useRef<HTMLDialogElement>(null);
  const [asked, setAsked] = useState(false);
  const ask = () => {
    setAsked(true);
    dialog.current?.showModal();
  };
  const outside = (e: MouseEvent<HTMLDialogElement>) => {
    const box = dialog.current;
    if (!box || e.target !== box) return;
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close();
  };
  const reply = (
    <>
      <h2 id="sv-title" dir="auto" translate={signature ? 'no' : undefined}>{signature || t.reply}</h2>
      <Reply site={site} d={d} t={words} name={signature} event={event} askComing />
    </>
  );

  const cover = look.cover(t, guest, { city: d.city, lang: d.lang });

  return (
    <div ref={root} className={`hp-root sv-root ${look.className} is-${preview ? 'preview' : phase}${still ? ' is-still' : ''}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      {preview || phase !== 'closed' ? (
        <div className="hp-sound">
          {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={CREAM} background={INK} className="hp-song" /> : preview ? null : <Lullaby t={s} tune={look.tune} auto={lullaby} />}
          {phase === 'open' && !preview && !calm ? <button type="button" className="sv-pause" aria-pressed={still} aria-label={t.pause} title={t.pause} onClick={() => { stopTour(); setStill((v) => !v); }}><span aria-hidden="true">{still ? '▶\uFE0E' : 'Ⅱ'}</span></button> : null}
        </div>
      ) : null}

      {preview || phase !== 'open' ? (
        <div className="sv-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{[event, baby || signature].filter(Boolean).join(' · ')}</h1> : null}
          <button
            ref={opener}
            type="button"
            className="sv-open"
            aria-label={[guest && `${guest}.`, t.open].filter(Boolean).join(' ')}
            onClick={() => {
              // Un second toucher passe l'ouverture ; un double toucher involontaire, non
              if (phase === 'opening') { if (performance.now() - openedAt.current > 700) finish(); return; }
              if (waiting.current) return;
              if (phase === 'closed' && !preview && !c.musicUrl?.trim()) { wakeAudio(); setLullaby(true); }
              // Réseau lent : on laisse arriver le papier de la carte, sans faire attendre plus de 3 s
              waiting.current = true;
              whenReady(() => { waiting.current = false; openedAt.current = performance.now(); open(); }, 3000);
            }}
          >
            {look.split ? (
              <>
                <span className="sv-half is-left" aria-hidden="true">{cover}</span>
                <span className="sv-half is-right" aria-hidden="true">{cover}</span>
              </>
            ) : <span className="sv-half is-whole" aria-hidden="true">{cover}</span>}
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="sv-main" hidden={!preview && phase === 'closed'}>
          <Card id="fp-invitation" className="sv-letter" label={s.letter(baby)}>
            {look.letterArt}
            {d.verse ? <Hebrew className="hp-he sv-verse">{d.verse}</Hebrew> : null}
            <p className="sv-caps sv-copper sv-kicker">{t.kicker}</p>
            {look.titleInPhrase ? null : <Lettering as="h1" className="sv-title">{event}</Lettering>}
            {welcome ? <p className="sv-note">{welcome}</p> : null}
            {parentsIntro ? <p className="sv-note">{parentsIntro}</p> : null}
            {names}
            {look.titleInPhrase ? (
              <>
                {before ? <p className="sv-invite">{before}</p> : null}
                <Lettering as="h1" className="sv-title">{title}</Lettering>
                {after ? <p className="sv-caps sv-after">{after}</p> : null}
              </>
            ) : invite ? <p className="sv-invite">{invite}</p> : null}
            {baby ? <Lettering as="p" className="sv-baby">{baby}</Lettering> : null}
            {d.namesHe ? <p className="hp-he sv-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
            {mainText ? <p className="sv-note">{mainText}</p> : null}
            {invitation ? <p className="sv-note">{invitation}</p> : null}
            {d.longDate || d.time || d.city ? <Star /> : null}
            {d.longDate ? <p className="sv-date" style={oneLine(d.longDate, look.titleInPhrase ? 5.77 : 5.55, 78, 0.5)}>{d.longDate}</p> : null}
            {look.titleInPhrase ? (
              <>
                {d.time ? <p className="sv-invite sv-at">{t.at} <bdi>{d.time}</bdi></p> : null}
                {d.city ? <Lettering as="p" fixed className="sv-town">{d.city}</Lettering> : null}
              </>
            ) : d.time || d.city ? (
              <p className="sv-caps sv-when">
                {d.time ? <bdi>{d.time}</bdi> : null}
                {d.time && d.city ? <span aria-hidden="true">•</span> : null}
                {d.city ? <bdi>{d.city}</bdi> : null}
              </p>
            ) : null}
            <span className="sv-road" aria-hidden="true">{look.road}</span>
          </Card>

          {list.length || venueName ? (
            <Card id="fp-programme" className="sv-program" label={programTitle}>
              {look.programDecor}
              {logo
                ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="sv-logo" style={{ width: `${logoSize.toFixed(1)}cqw`, aspectRatio: '1' }} />
                : look.programArt}
              <Lettering as="h2" translatable className="sv-heading">{programTitle}</Lettering>
              {d.longDate && !d.multiDay ? <p className="sv-caps sv-copper sv-day">{d.longDate}</p> : null}
              <div className="sv-rows">
                {list.map((e, i) => (
                  <article className={i % 2 ? 'sv-row is-odd' : 'sv-row'} key={e.id}>
                    {i === 0 ? <Spark x={36.6} y={0.5} s={0.82} delay={-0.5} /> : null}
                    {i === 1 ? <><Spark x={62.7} y={1.4} s={1.1} delay={-1} /><Spark x={79.4} y={32.7} s={0.83} delay={-2.4} /></> : null}
                    <Img src={look.rowArt[i % look.rowArt.length]} w={360} className="sv-row-art" lazy />
                    <div>
                      {e.day ? <p className="sv-caps sv-copper">{e.day}</p> : null}
                      {e.time ? <p className="sv-caps sv-copper sv-time"><bdi>{e.time}</bdi></p> : null}
                      <h3 dir="auto">{e.title}</h3>
                      {e.place ? <p dir="auto">{e.place}</p> : null}
                      {e.address ? <p dir="auto"><i>{e.address}</i></p> : null}
                      {e.texts.map((x, k) => <p key={k} dir="auto">{x}</p>)}
                      {e.linked && (e.google || e.waze) ? (
                        <p className="hp-links">
                          {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title} ${t.newTab}`}>Maps</a> : null}
                          {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title} ${t.newTab}`}>Waze</a> : null}
                        </p>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
              {venueName ? (
                <>
                  <Star />
                  <p className="sv-venue" dir="auto" translate="no">{venueName}</p>
                  {venue?.name && street ? <p className="sv-address" dir="auto">{street}</p> : null}
                  {venue?.description?.trim() ? <p className="sv-address" dir="auto">{venue.description.trim()}</p> : null}
                  {d.city && !`${venue?.name} ${street}`.toLowerCase().includes(d.city.toLowerCase()) ? <p className="sv-caps sv-copper sv-city">{d.city}</p> : null}
                </>
              ) : null}
              {agenda ? <a className="sv-cta" href={agenda} download="Brit-Mila.ics">{t.agenda}</a> : null}
            </Card>
          ) : null}

          {/* Masqué s'il est vide (cf. :has dans savane.css) : date passée et aucun lieu */}
          <section className="sv-band" id="fp-compte" aria-label={iso ? t.before(event) : t.map}>
            {iso ? <Clock iso={iso} caption={t.before(event)} units={t.units} names={signature} /> : null}
            {venue?.google ? <a className="sv-map" href={venue.google} target="_blank" rel="noopener noreferrer">{t.map} <span aria-hidden="true">↗</span><span className="hp-sr">{t.newTab}</span></a> : null}
            {wazeLink ? <a className="sv-map" href={wazeLink} target="_blank" rel="noopener noreferrer">{t.waze} <span aria-hidden="true">↗</span><span className="hp-sr">{t.newTab}</span></a> : null}
          </section>

          {/* Petits mots et rubriques remplies (hôtels, photos, questions…) : rien = pas de carte */}
          <Card id="fp-suite" className="sv-more" label={t.words}>
            {look.moreArt}
            {closing.length ? <div className="sv-closing">{closing.map((x, i) => <p key={i} dir="auto">{x}</p>)}</div> : null}
            {d.venuePhoto ? <img className="sv-photo" src={d.venuePhoto} alt={venue?.name ?? ''} width={1200} height={900} loading="lazy" /> : null}
            <div className="hp-extras">{extras}</div>
          </Card>

          <Card id="fp-reponse" className="sv-reply" label={t.reply}>
            <Spark x={26.2} y={25} s={1.2} delay={0} />
            <Spark x={74.3} y={29.2} s={1} delay={-1.7} />
            <Spark x={24} y={33.3} s={0.72} delay={-2.7} />
            {look.replyArt}
            {showRsvp ? (
              <>
                <Lettering as="h2" translatable className="sv-heading">{site.rsvpForm?.title?.trim() || t.reply}</Lettering>
                <p className="sv-ask">{t.coming}</p>
                <p className="sv-by">{site.rsvpForm?.introText?.trim() || t.by}</p>
                {/* Aperçu du builder, sans clic : le formulaire se voit sans ouvrir la fenêtre */}
                {preview ? <div className="sv-sheet">{reply}</div> : <button type="button" className="sv-cta" aria-haspopup="dialog" onClick={ask}>{t.answer}</button>}
                {signature ? <Star /> : null}
              </>
            ) : null}
            {signature ? (
              <>
                <p className="sv-love">{t.love}</p>
                <Lettering as="p" className="sv-sign">{signature}</Lettering>
              </>
            ) : null}
            {site.hideSignature ? null : <p className="sv-caps sv-copper sv-oheve" translate="no">OHEVE</p>}
          </Card>
          {preview ? null : <div className="sv-foot"><button type="button" onClick={close}>{t.again}</button></div>}
        </main>
      ) : null}

      {showRsvp && !preview ? (
        <dialog ref={dialog} className="sv-sheet" aria-labelledby="sv-title" onClick={outside}>
          <button type="button" className="sv-leave" aria-label={t.leave} onClick={() => dialog.current?.close()}>×</button>
          {asked ? reply : null}
        </dialog>
      ) : null}
    </div>
  );
}
