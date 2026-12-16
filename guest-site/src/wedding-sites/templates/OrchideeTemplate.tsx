/**
 * OrchideeTemplate — faire-part « L'Orchidée » (style `faire-part-orchidee`),
 * proposé aux Bat Mitsva seulement.
 *
 * Ouverture : sur un fond prune, une enveloppe d'où dépasse la carte rose aux
 * coins découpés, des orchidées, un ruban de satin et son médaillon « 12 ans ».
 * On tire le ruban vers le bas (ou on le touche) : la carte sort de
 * l'enveloppe et devient l'invitation. Ensuite : « La soirée » (date, lieu,
 * programme), « Mes douze lumières » (douze bougies à souffler du doigt),
 * la réponse, puis le pied de page qui referme l'invitation.
 *
 * Les rubriques vides n'apparaissent pas. Tailles en `cqw` (container
 * queries) : le même code sert dans l'aperçu iPhone du builder.
 */
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { JewishWeddingEvent, WeddingSite, WeddingTemplateProps } from '../types';
import { parseEventDate, parseEventTime, sortEventsChronologically, weddingYear } from '../utils/eventOrder';
import { directionsLinks } from '../utils/directions';
import { placeQuery, weddingPlaces } from '../utils/places';
import { hebrewDateFromIso } from '../utils/hebrewDate';
import { eventLabel } from '../utils/eventType';
import { WeddingRSVPForm } from '@guest/rsvp/WeddingRSVPForm';
import { createDefaultRSVPForm } from '@guest/rsvp/types';
import { getFamilyColumns, PublicMusicButton, renderOptionalSections, tintMonogram } from './templateParts';
import { chosenLogo, CoupleLogo } from '../components/CoupleLogo';
import { chosenFont } from '../utils/chosenFonts';
import { coupleNames, prefersReducedMotion } from './invitationParts';
import { CakeBody, CardFrame, Orchid, OrchidSpray } from './orchideeArt';

/** Une Bat Mitsva : douze ans, douze bougies */
const AGE = 12;

const STR = {
  fr: {
    locale: 'fr-FR',
    pull: 'Tirez sur le ruban',
    openAria: (name: string) => `Tirez sur le ruban ou touchez-le pour ouvrir la Bat Mitsva${name ? ` de ${name}` : ''}.`,
    inviteAria: (name: string) => (name ? `Le faire-part de ${name}` : 'Le faire-part'),
    years: 'ans',
    my: (label: string) => `Ma ${label}`,
    bsd: 'בס״ד',
    withParents: 'Avec mes parents,',
    waitWith: 'je vous attends le',
    waitAlone: 'Je vous attends le',
    nav: { party: 'La soirée', lights: 'Les bougies', reply: 'Répondre' },
    navLabel: 'Sommaire de l’invitation',
    seeEvening: 'Découvrir la soirée',
    seeArea: 'Voir le quartier',
    agenda: 'Ajouter à l’agenda',
    lightsTitle: 'Mes douze lumières',
    lightsIntro: 'Faites un vœu pour moi, puis glissez le doigt sur les flammes.',
    candle: (n: number) => `Souffler la bougie ${n}`,
    candlesLabel: 'Les douze bougies',
    left: (n: number) => (n === AGE ? 'Douze bougies à souffler' : n > 1 ? `Encore ${n} bougies` : n === 1 ? 'Encore une bougie' : 'Votre vœu s’envole…'),
    blowAll: 'Tout souffler',
    relight: 'Rallumer les bougies',
    thanksTitle: 'Merci pour votre vœu !',
    thanksText: 'Quand je soufflerai mes bougies pour de vrai, je ferai un vœu pour vous aussi.',
    writeWish: (name: string) => (name ? `Écrire mon vœu à ${name}` : 'Écrire mon vœu'),
    reply: 'Un mot pour moi',
    joy: 'בשמחות',
    close: 'Refermer l’invitation',
  },
  he: {
    locale: 'he-IL',
    pull: 'משכו בסרט',
    openAria: (name: string) => `משכו בסרט או געו בו כדי לפתוח את ההזמנה${name ? ` לבת המצווה של ${name}` : ''}.`,
    inviteAria: (name: string) => (name ? `ההזמנה של ${name}` : 'ההזמנה'),
    years: 'שנה',
    my: () => 'בת המצווה שלי',
    bsd: 'בס״ד',
    withParents: 'יחד עם הוריי,',
    waitWith: 'אני מחכה לכם',
    waitAlone: 'אני מחכה לכם',
    nav: { party: 'הערב', lights: 'הנרות', reply: 'אישור הגעה' },
    navLabel: 'תפריט ההזמנה',
    seeEvening: 'לפרטי הערב',
    seeArea: 'לצפייה במפה',
    agenda: 'הוספה ליומן',
    lightsTitle: 'שנים עשר האורות שלי',
    lightsIntro: 'הביעו משאלה בשבילי, ואז החליקו את האצבע על הלהבות.',
    candle: (n: number) => `לכבות את נר ${n}`,
    candlesLabel: 'שנים עשר הנרות',
    left: (n: number) => (n === AGE ? 'שנים עשר נרות לכבות' : n > 1 ? `עוד ${n} נרות` : n === 1 ? 'עוד נר אחד' : 'המשאלה שלכם עפה…'),
    blowAll: 'לכבות הכול',
    relight: 'להדליק מחדש',
    thanksTitle: 'תודה על המשאלה!',
    thanksText: 'כשאכבה את הנרות באמת, אבקש משאלה גם בשבילכם.',
    writeWish: (name: string) => (name ? `לכתוב ברכה ל${name}` : 'לכתוב ברכה'),
    reply: 'מילה בשבילי',
    joy: 'בשמחות',
    close: 'לסגירת ההזמנה',
  },
};
type Strings = (typeof STR)['fr'];

/* ── Utilitaires ──────────────────────────────────────────────────────────── */

function toDate(raw: string | undefined, fallbackYear?: number): Date | null {
  const key = parseEventDate(raw, fallbackYear);
  if (!key || key < 10000000) return null;
  return new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100, 12);
}

/** « 16:30 » → « 16 h 30 » (« 16:30 » en hébreu) ; texte libre laissé tel quel */
function prettyTime(raw: string | undefined, he: boolean): string {
  const min = parseEventTime(raw);
  if (min === null) return raw?.trim() ?? '';
  const h = Math.floor(min / 60);
  const m = String(min % 60).padStart(2, '0');
  if (he) return `${h}:${m}`;
  return m === '00' ? `${h} h` : `${h} h ${m}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const newTabClick = (e: ReactMouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

function icsHref(title: string, date: Date, minutes: number, place: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = (d: Date) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const at = (min: number) => stamp(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, min));
  const clean = (s: string) => s.replace(/[\\,;\r\n]+/g, ' ').trim();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oheve//Faire-part//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:orchidee-${at(minutes)}-${encodeURIComponent(title).length}@oheve`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${at(minutes)}`, `DTEND:${at(minutes + 300)}`, `SUMMARY:${clean(title)}`,
    place ? `LOCATION:${clean(place)}` : '', 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.filter((l, i) => l || i === lines.length - 1).join('\r\n'))}`;
}

/** « Les Terrasses du Prado » → ['Les Terrasses', 'du Prado'] (deuxième ligne en italique) */
function splitVenue(name: string): [string, string] {
  const m = name.match(/^(.+?)\s+((?:des|du|de la|de l['’]|de|d['’]|aux|au|à la|à)\s*.+)$/i);
  if (m && m[1].split(/\s+/).length <= 3) return [m[1], m[2]];
  return [name, ''];
}

/** « Marseille 8e » : le « e » / « er » des arrondissements passe en exposant */
function Ordinal({ text }: { text: string }) {
  const parts = text.split(/(\d+)(e|er|ème|eme)\b/i);
  if (parts.length === 1) return <>{text}</>;
  const out: (string | JSX.Element)[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    out.push(parts[i]);
    if (parts[i + 1] !== undefined) {
      out.push(parts[i + 1]);
      out.push(<sup key={i}>{parts[i + 2]}</sup>);
    }
  }
  return <>{out}</>;
}

/** Un prénom composé ne se coupe qu'après son trait d'union (jamais au milieu d'un mot) */
const breakAtHyphen = (text: string) => text.replace(/-/g, '-​');
/** Nombre de lettres du plus long morceau du prénom : règle la taille du titre */
const nameUnit = (text: string) => Math.max(3, ...text.trim().split(/[\s-]+/).map((u) => u.length));

/* ── Ouverture : enveloppe, carte, ruban et médaillon ─────────────────────── */

function Opening({ kicker, label, name, nameHe, dateText, city, S, leaving, onOpen }: {
  kicker: string; label: string; name: string; nameHe: string; dateText: string; city: string; S: Strings; leaving: boolean; onOpen: () => void;
}) {
  const start = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const down = (e: ReactPointerEvent) => { start.current = e.clientY; };
  const move = (e: ReactPointerEvent) => {
    if (start.current === null) return;
    setPull(Math.max(0, Math.min(60, e.clientY - start.current)));
  };
  const up = (e: ReactPointerEvent) => {
    const dy = start.current === null ? 0 : e.clientY - start.current;
    start.current = null;
    setPull(0);
    if (dy > 24) onOpen();
  };
  const cancel = () => { start.current = null; setPull(0); };
  return (
    <div className={`or-cover${leaving ? ' is-leaving' : ''}`}>
      <button
        type="button"
        className="or-scene"
        aria-label={S.openAria(name)}
        onClick={onOpen}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        style={{ '--or-pull': `${pull}px` } as CSSProperties}
      >
        <svg className="or-env" viewBox="0 0 400 500" preserveAspectRatio="none" aria-hidden focusable="false">
          <defs>
            <linearGradient id="or-env-back" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7a2747" />
              <stop offset="1" stopColor="#4f1229" />
            </linearGradient>
            <linearGradient id="or-env-flap" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#8d3a5b" />
              <stop offset="1" stopColor="#6c2342" />
            </linearGradient>
          </defs>
          <path d="M0 140 L200 0 L400 140 V500 H0Z" fill="url(#or-env-back)" stroke="#a65d7c" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          <path d="M6 142 L200 8 L394 142" fill="url(#or-env-flap)" stroke="#b46d8b" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        <OrchidSpray variant="corner" className="or-cover-top" />
        <span className="or-card" aria-hidden>
          <CardFrame tone="cover" className="or-card-frame" />
          <span className="or-card-copy">
            {name ? <span className="or-card-kicker">{kicker}</span> : null}
            <span className="or-card-name" translate="no" style={{ '--or-unit': nameUnit(name || label), '--or-len': Math.max(4, Array.from(name || label).length) } as CSSProperties}>{breakAtHyphen(name || label)}</span>
            {nameHe ? <span className="or-card-he" lang="he" dir="rtl" translate="no">{nameHe}</span> : null}
            {dateText ? <span className="or-card-date">{dateText}</span> : null}
            {city ? <span className="or-card-city"><Ordinal text={city} /></span> : null}
          </span>
        </span>
        <span className="or-env-front" aria-hidden />
        <OrchidSpray variant="cluster" className="or-cover-low" />
        <span className="or-ribbon" aria-hidden>
          <span className="or-ribbon-band" />
          <svg className="or-ribbon-knot" viewBox="0 0 120 40" aria-hidden focusable="false">
            <path d="M8 10 C30 4 52 16 60 24 C66 14 88 6 112 12 C94 18 74 24 62 30 C48 26 26 20 8 10Z" fill="#6d1a36" />
            <path d="M14 11 C32 9 50 17 58 23" fill="none" stroke="#b5527a" strokeWidth="1.2" opacity=".6" />
          </svg>
          <svg className="or-ribbon-tails" viewBox="0 0 80 160" aria-hidden focusable="false">
            <defs>
              <linearGradient id="or-tail" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#5d1530" />
                <stop offset=".5" stopColor="#8a2c50" />
                <stop offset="1" stopColor="#5d1530" />
              </linearGradient>
            </defs>
            <path d="M34 0 C30 50 20 110 6 150 L22 142 L30 156 C42 110 46 50 44 0Z" fill="url(#or-tail)" />
            <path d="M40 0 C44 50 54 104 70 146 L56 140 L50 156 C40 110 38 50 38 0Z" fill="url(#or-tail)" opacity=".92" />
          </svg>
          <span className="or-medal">
            <span className="or-medal-num">{AGE}</span>
            <em className="or-medal-years">{S.years}</em>
          </span>
        </span>
        <span className="or-pull">
          <span>{S.pull}</span>
          <svg viewBox="0 0 16 24" aria-hidden focusable="false"><path d="M8 2v18M3 15l5 5 5-5" /><path d="M3 23h10" /></svg>
        </span>
      </button>
    </div>
  );
}

/* ── Mes douze lumières : bougies à souffler ─────────────────────────────── */

function Candles({ S, name, canReply, onWish }: { S: Strings; name: string; canReply: boolean; onWish: (e: ReactMouseEvent) => void }) {
  const [out, setOut] = useState<boolean[]>(() => Array(AGE).fill(false));
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const left = out.filter((x) => !x).length;

  const blow = (i: number) => setOut((prev) => (prev[i] ? prev : prev.map((x, k) => (k === i ? true : x))));
  const toggle = (i: number) => setOut((prev) => prev.map((x, k) => (k === i ? !x : x)));
  const blowAll = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    if (prefersReducedMotion()) { setOut(Array(AGE).fill(true)); return; }
    timers.current = out.map((_, i) => window.setTimeout(() => blow(i), i * 90));
  };
  const relight = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    setOut(Array(AGE).fill(false));
  };

  // Le doigt (ou la souris, bouton enfoncé) qui passe sur une flamme la souffle
  const sweep = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse' && e.buttons !== 1) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-candle]');
    if (el) blow(Number(el.dataset.candle));
  };

  return (
    <>
      <div className="or-cake">
        <div className="or-candles" role="group" aria-label={S.candlesLabel} onPointerMove={sweep} onPointerDown={sweep}>
          {out.map((isOut, i) => (
            <button
              key={i}
              type="button"
              data-candle={i}
              className={`or-candle${i % 2 ? ' is-tall' : ''}${isOut ? ' is-out' : ''}`}
              style={{ '--i': i } as CSSProperties}
              aria-pressed={isOut}
              aria-label={S.candle(i + 1)}
              onClick={(e) => { if (e.detail === 0) toggle(i); else blow(i); }}
            >
              <span className="or-flame" aria-hidden />
              <span className="or-smoke" aria-hidden />
              <span className="or-wick" aria-hidden />
              <span className="or-stick" aria-hidden />
            </button>
          ))}
        </div>
        <CakeBody className="or-cake-body" count={AGE} label={String(AGE)} />
        <Orchid className="or-cake-orchid" rotate={-12} />
      </div>
      <p className="or-left" aria-live="polite">{S.left(left)}</p>
      {left ? (
        <button type="button" className="or-ghost" onClick={blowAll}>{S.blowAll}</button>
      ) : (
        <>
          <button type="button" className="or-ghost" onClick={relight}>{S.relight}</button>
          <div className="or-thanks">
            <h3>{S.thanksTitle}</h3>
            <p>{S.thanksText}</p>
            {canReply ? <a className="or-link" href="#or-reply" onClick={onWish}>{S.writeWish(name)}</a> : null}
          </div>
        </>
      )}
    </>
  );
}

/* ── Modèle ───────────────────────────────────────────────────────────────── */

export function OrchideeTemplate({ site }: WeddingTemplateProps) {
  const he = site.language === 'he';
  const S = STR[he ? 'he' : 'fr'];
  const c = site.content;
  const t = site.theme;

  const label = eventLabel(site.eventType, site.language);
  const kicker = S.my(label);
  // Site encore sans prénom (le builder met « Bat Mitsva ») : on n'écrit pas deux fois le mot
  const rawName = coupleNames(site)[0] ?? '';
  const name = rawName.trim().toLocaleLowerCase() === eventLabel(site.eventType, 'fr').toLocaleLowerCase() ? '' : rawName;
  const nameHe = (c?.brideNameHe || c?.groomNameHe || '').trim();
  const shown = he && nameHe ? nameHe : name;

  const date = toDate(site.date?.slice(0, 10));
  const dateText = date ? date.toLocaleDateString(S.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const weekday = date ? capital(date.toLocaleDateString(S.locale, { weekday: 'long' })) : '';
  const dayNum = date ? date.toLocaleDateString(S.locale, { day: 'numeric' }) : '';
  const month = date ? date.toLocaleDateString(S.locale, { month: 'long' }) : '';
  const hebrewDate = date ? hebrewDateFromIso(site.date)?.he ?? '' : '';
  const time = site.time && parseEventTime(site.time) !== null ? prettyTime(site.time, he) : '';

  const { ceremony, reception } = weddingPlaces(site);
  const venue = ceremony ?? reception;
  const city = site.city?.trim() || '';
  const placeLine = [city, time].filter(Boolean);

  const columns = getFamilyColumns(site);
  const parents = columns.flatMap((col) => col.lines);
  const familyText = c?.texts?.familyText?.trim();
  // Phrases de l'étape « Textes » : toutes affichées (le couple vide une case pour en retirer une)
  const phrase = (k: 'thanks' | 'invitation' | 'reception' | 'memorial' | 'dressCode') =>
    (he && c?.invitationTexts?.[k]?.he?.trim()) || c?.invitationTexts?.[k]?.fr?.trim() || '';
  const dressCode = phrase('dressCode') || c?.dressCode?.text?.trim() || '';
  const thanksText = phrase('thanks');
  const inviteText = phrase('invitation');
  const receptionText = phrase('reception');
  const memorialText = phrase('memorial') || c?.texts?.memorialText?.trim() || '';
  const verse = c?.hebrewQuote?.trim() ?? '';
  const logo = chosenLogo(site);
  const freeText = site.mainText?.trim() ?? '';

  const year = weddingYear(site.date);
  const events = sortEventsChronologically<JewishWeddingEvent>(
    (c?.jewishEvents ?? []).filter((e) => e.enabled), (e) => e.date, (e) => e.time, year,
  );
  const otherDay = (e: JewishWeddingEvent) => {
    const d = toDate(e.date, year);
    return d && (!date || d.toDateString() !== date.toDateString()) ? d : null;
  };

  const eventTitle = [label, shown].filter(Boolean).join(' · ');
  const href = useMemo(
    () => (date ? icsHref(eventTitle, date, parseEventTime(site.time) ?? 18 * 60, venue ? placeQuery(venue) : '') : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site.date, site.time, eventTitle, venue?.name, venue?.address],
  );
  const mapLink = venue ? (() => {
    const links = directionsLinks(placeQuery(venue), venue.googleMapsUrl, venue.wazeUrl);
    return links.google ?? links.waze;
  })() : undefined;
  const [venueA, venueB] = splitVenue(venue?.name || '');

  const form = site.rsvpForm ?? createDefaultRSVPForm(site.id, label);

  const optional: WeddingSite = useMemo(
    () => ({ ...site, sections: { ...site.sections, hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false } }),
    [site],
  );
  const surface = () => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: '0.2rem 0' });

  const rootRef = useRef<HTMLDivElement>(null);
  const isPublicPage = () => !rootRef.current?.closest('.iphone-scroll');
  const opening = t.invitation?.opening !== false;
  const [stage, setStage] = useState<'cover' | 'leaving' | 'open'>(opening ? 'cover' : 'open');
  const timer = useRef(0);
  // Aperçu du builder (non cliquable) : l'invitation s'affiche ouverte pour que le
  // couple voie ce qu'il écrit ; « ▶ Voir l'ouverture » rejoue l'enveloppe (.is-replay).
  useLayoutEffect(() => {
    const scroller = rootRef.current?.closest('.iphone-scroll');
    if (scroller && !scroller.classList.contains('is-replay')) setStage('open');
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const scrollTop = () => {
    const root = rootRef.current;
    const scroller = root?.closest('.iphone-scroll');
    if (scroller) scroller.scrollTop = 0;
    else window.scrollTo({ top: 0 });
  };
  const open = () => {
    if (stage !== 'cover') return;
    const quick = prefersReducedMotion();
    setStage('leaving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setStage('open');
      scrollTop();
      window.requestAnimationFrame(() => document.getElementById('or-title')?.focus({ preventScroll: true }));
    }, quick ? 0 : 1400);
  };
  const close = () => {
    setStage('cover');
    scrollTop();
    // Rendre le focus à l’enveloppe pour le clavier et les lecteurs d’écran
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>('.or-root .or-scene')?.focus({ preventScroll: true }));
  };

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  const navClick = (id: string) => (e: ReactMouseEvent) => {
    if (newTabClick(e)) return;
    e.preventDefault();
    go(id);
  };

  // Barre du navigateur (iPhone, Android) de la couleur de la page
  useEffect(() => {
    if (!isPublicPage()) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = stage === 'open' ? '#4f1328' : '#5a172e';
    return () => { meta.content = before; };
  }, [stage]);

  const hasParty = !!venue || events.length > 0 || !!date;
  const tabs = [
    hasParty ? { id: 'or-party', label: S.nav.party } : null,
    { id: 'or-lights', label: S.nav.lights },
    site.sections.rsvp ? { id: 'or-reply', label: S.nav.reply, pill: true } : null,
  ].filter((x): x is { id: string; label: string; pill?: boolean } => !!x);

  const hasFamily = parents.length > 0 || !!familyText;

  const vars = {
    // Couleurs du modèle (un faire-part n'a pas de couleurs à choisir)
    '--or-ink': '#6b1d3c',
    '--or-btn': '#5a172e',
    // Polices choisies à l'étape « Style » (l'hébreu garde la sienne, cf. [dir='rtl'])
    ...(!he && chosenFont(t, 'fontFamily') ? { '--or-serif': `${chosenFont(t, 'fontFamily')}, 'Bodoni Moda', serif` } : {}),
    ...(!he && chosenFont(t, 'scriptFontFamily') ? { '--or-script': `${chosenFont(t, 'scriptFontFamily')}, 'Pinyon Script', cursive` } : {}),
  } as CSSProperties;

  return (
    <div className="or-root" ref={rootRef} dir={he ? 'rtl' : 'ltr'} lang={he ? 'he' : 'fr'} style={vars}>
      <style>{OR_CSS}</style>
      {stage !== 'open' ? (
        <Opening kicker={kicker} label={label} name={shown} nameHe={he ? '' : nameHe} dateText={dateText} city={city} S={S} leaving={stage === 'leaving'} onOpen={open} />
      ) : (
        <main className="or-page">
          <section className="or-invite" aria-label={S.inviteAria(shown)}>
            <div className="or-sheet">
              <CardFrame className="or-sheet-frame" />
              <div className="or-invite-copy">
                {t.invitation?.bsd !== false ? <p className="or-bsd" lang="he" dir="rtl">{S.bsd}</p> : null}
                {verse ? <p className="or-verse" lang="he" dir="rtl">{verse}</p> : null}
                {logo ? (
                  <CoupleLogo
                    svg={tintMonogram(logo, '#6b1d3c', '#fbeef2')}
                    className="or-logo"
                    style={{ width: `${Math.round(16 + (12 * (Math.min(320, Math.max(96, c?.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }}
                  />
                ) : null}
                <h1 id="or-title" tabIndex={-1} translate="no" style={{ '--or-unit': nameUnit(shown || label) } as CSSProperties}>{breakAtHyphen(shown || label)}</h1>
                {shown ? <p className="or-kicker">{kicker}</p> : null}
                {freeText ? freeText.split(/\n\s*\n/).map((para, i) => <p key={i} className="or-text or-free">{para}</p>) : null}
                <p className="or-text">
                  {hasFamily ? (
                    <>
                      {/* « Avec mes parents, … » seulement sans phrase de l'étape Textes */}
                      {familyText || !(thanksText || inviteText) ? <span className="or-line">{familyText || S.withParents}</span> : null}
                      {parents.map((l, i) => (
                        <span key={i} className="or-line"><em>{l}{i === parents.length - 1 && !(thanksText || inviteText) ? ',' : ''}</em></span>
                      ))}
                      {date && !thanksText && !inviteText ? <span className="or-line">{S.waitWith}</span> : null}
                    </>
                  ) : date && !thanksText && !inviteText ? <span className="or-line">{S.waitAlone}</span> : null}
                </p>
                {thanksText ? <p className="or-text">{thanksText}</p> : null}
                {inviteText ? <p className="or-text">{inviteText}</p> : null}
                {date ? <p className="or-date">{dateText}</p> : null}
                {hebrewDate ? <p className="or-hebdate" lang="he" dir="rtl">{hebrewDate}</p> : null}
                {placeLine.length ? (
                  <p className="or-kicker or-where">
                    {placeLine.map((x, i) => (
                      <span key={i}>{i ? ' · ' : ''}<span className="or-nowrap"><Ordinal text={x} /></span></span>
                    ))}
                  </p>
                ) : null}
                {receptionText ? <p className="or-text">{receptionText}</p> : null}
                {memorialText ? <p className="or-text or-memorial">{memorialText}</p> : null}
              </div>
              {hasParty ? (
                <a className="or-down" href="#or-party" aria-label={S.seeEvening} onClick={navClick('or-party')}>
                  <svg viewBox="0 0 24 24" aria-hidden><path d="M5 9l7 7 7-7" /></svg>
                </a>
              ) : null}
            </div>
            <OrchidSpray variant="corner" className="or-invite-top" />
            <OrchidSpray variant="pair" className="or-invite-low" />
          </section>

          <nav className="or-nav" aria-label={S.navLabel}>
            {tabs.map((tab) => (
              <a key={tab.id} href={`#${tab.id}`} className={tab.pill ? 'is-pill' : undefined} onClick={navClick(tab.id)}>{tab.label}</a>
            ))}
          </nav>

          {hasParty ? (
            <section className="or-party" id="or-party" aria-labelledby="or-party-title">
              <OrchidSpray variant="cascade" className="or-party-spray" />
              <div className="or-party-head">
                {date ? (
                  <>
                    <p className="or-kicker">{weekday}</p>
                    <p className="or-day">
                      <span>{dayNum}</span>
                      <em>{month}</em>
                    </p>
                  </>
                ) : null}
                <h2 id="or-party-title" className="or-venue">
                  {venue?.name ? <>{venueA}{venueB ? <em>{venueB}</em> : null}</> : S.nav.party}
                </h2>
                {venue?.address ? <p className="or-address"><Ordinal text={venue.address} /></p> : null}
              </div>
              {mapLink || href ? (
                <div className="or-links">
                  {mapLink ? <a className="or-link" href={mapLink} target="_blank" rel="noopener noreferrer">{S.seeArea}</a> : null}
                  {href ? <a className="or-link" href={href} download="invitation.ics">{S.agenda}</a> : null}
                </div>
              ) : null}
              {venue?.description?.trim() ? <p className="or-note">{venue.description.trim()}</p> : null}
              {events.length ? (
                <ol className="or-timeline">
                  {events.map((ev) => {
                    const d = otherDay(ev);
                    const when = prettyTime(ev.time, he);
                    const place = ev.place?.trim() ?? '';
                    return (
                      <li key={ev.id}>
                        <time>{when}</time>
                        <div>
                          <h3>{ev.label}</h3>
                          {d ? <p className="or-note">{capital(d.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long' }))}</p> : null}
                          {ev.description?.trim() ? <p>{ev.description.trim()}</p> : null}
                          {place ? <p className="or-note">{place}</p> : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : null}
              {reception && ceremony ? (
                <p className="or-note or-reception">{reception.name}{reception.address ? ` · ${reception.address}` : ''}</p>
              ) : null}
              {dressCode ? <p className="or-note">{dressCode}</p> : null}
            </section>
          ) : null}

          <section className="or-lights" id="or-lights" aria-labelledby="or-lights-title">
            <h2 id="or-lights-title" className="or-lights-title">{S.lightsTitle}</h2>
            <p className="or-lights-intro">{S.lightsIntro}</p>
            <Candles S={S} name={shown} canReply={!!site.sections.rsvp} onWish={navClick('or-reply')} />
          </section>

          <div className="or-optional">{renderOptionalSections(optional, surface as never)}</div>

          {site.sections.rsvp ? (
            <section className="or-reply" id="or-reply" aria-labelledby="or-reply-title">
              <div className="or-reply-card">
                <Orchid className="or-reply-orchid" rotate={10} />
                <h2 id="or-reply-title" className="or-reply-title">{form.title?.trim() || S.reply}</h2>
                <div className="or-form">
                  <WeddingRSVPForm site={site} form={form} embedded />
                </div>
              </div>
            </section>
          ) : null}

          <footer className="or-footer">
            <p lang="he" dir="rtl">{S.joy}</p>
            {shown ? <p className="or-footer-name" translate="no" style={{ '--or-unit': nameUnit(shown) } as CSSProperties}>{breakAtHyphen(shown)}</p> : null}
            {opening ? <button type="button" className="or-close" onClick={close}>{S.close}</button> : null}
            <p className="or-brand">OHEVE</p>
          </footer>
        </main>
      )}

      <div className="or-music">
        <PublicMusicButton site={site} color="#5a172e" background="#f8ebee" />
      </div>
    </div>
  );
}

export default OrchideeTemplate;

/* ── Styles (préfixe .or-) ────────────────────────────────────────────────── */

const OR_CSS = `
.or-root {
  --or-serif: 'Bodoni Moda', 'GFS Didot', Didot, 'Times New Roman', serif;
  --or-script: 'Pinyon Script', 'Great Vibes', 'Bodoni Moda', cursive;
  --or-hebrew: 'Frank Ruhl Libre', 'Times New Roman', serif;
  --or-wine: #5a172e; --or-deep: #3d0d1f; --or-pink: #f6dde6; --or-paper: #fbeef2; --or-rose: #c98aa5;
  background: var(--or-wine); color: var(--or-ink); font: 400 1.12rem/1.5 var(--or-serif);
  min-height: var(--ia-vh, 100svh); -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.or-root *, .or-root *::before, .or-root *::after { box-sizing: border-box; }
:where(.or-root) :where(p, h1, h2, h3, ol) { margin: 0; padding: 0; }
.or-root a { color: inherit; }
.or-root a:focus-visible, .or-root button:focus-visible, .or-root input:focus-visible, .or-root textarea:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; }
.or-root h1:focus { outline: none; }
.or-root sup { font-size: .6em; vertical-align: .55em; line-height: 0; }
.or-root[dir='rtl'] :is(p, h1, h2, h3, span, em) { unicode-bidi: plaintext; }
.or-root[dir='rtl'] { --or-serif: 'Frank Ruhl Libre', 'Times New Roman', serif; --or-script: 'Frank Ruhl Libre', 'Times New Roman', serif; }
.or-line { display: block; }
.or-verse { font: 500 clamp(1rem, 5cqw, 1.35rem)/1.4 var(--or-hebrew); margin-top: .4rem !important; text-wrap: balance; }
.or-logo { display: block; margin: .6rem auto 0; aspect-ratio: 1; max-width: 100%; }
.or-logo svg { width: 100%; height: 100%; }
.or-memorial { font-style: italic; opacity: .85; }
.or-nowrap { white-space: nowrap; }
.or-root svg { overflow: visible; }

/* ── Ouverture ── */
.or-cover {
  position: relative; min-height: var(--ia-vh, 100svh); overflow: hidden; display: flex; justify-content: center;
  background: radial-gradient(ellipse at 50% 30%, #7b2a4a 0%, #5a172e 55%, #3f0f22 100%);
}
.or-cover::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(115deg, #ffffff05 0 2px, transparent 2px 6px); pointer-events: none; }
.or-scene {
  all: unset; position: relative; display: block; cursor: pointer; container-type: inline-size; touch-action: pan-x;
  width: min(100%, calc(var(--ia-vh, 100svh) * .56)); aspect-ratio: 500 / 900; align-self: center;
}
.or-scene:focus-visible { outline: 2px solid #f6dde6; outline-offset: -6px; }
.or-env { position: absolute; left: 10cqw; top: 13cqw; width: 80cqw; height: 125cqw; filter: drop-shadow(0 2cqw 3cqw #2a061633); transition: transform 1s cubic-bezier(.5, 0, .3, 1) .35s, opacity .7s .5s; }
.or-env-front { position: absolute; left: 10cqw; top: 118cqw; width: 80cqw; height: 20cqw; background: linear-gradient(180deg, #6a2041, #521430); clip-path: polygon(0 0, 50% 62%, 100% 0, 100% 100%, 0 100%); box-shadow: inset 0 1px 0 #a65d7c; transition: transform 1s cubic-bezier(.5, 0, .3, 1) .35s, opacity .7s .5s; }
.or-cover-top { position: absolute; left: 30cqw; top: 9cqw; width: 50cqw; transition: transform 1s .3s, opacity .7s .4s; }
.or-card { position: absolute; left: 15cqw; top: 37cqw; width: 70cqw; height: 105cqw; container-type: inline-size; filter: drop-shadow(0 1.4cqw 2cqw #2a061640); transition: transform 1.15s cubic-bezier(.55, 0, .25, 1) .3s, opacity .5s .95s; }
.or-card-frame { position: absolute; inset: 0; width: 100%; height: 100%; }
.or-card-copy { position: absolute; left: 12%; right: 12%; top: 21%; display: flex; flex-direction: column; align-items: center; text-align: center; color: var(--or-ink); }
.or-card-kicker { font: 400 4.6cqi/1.2 var(--or-serif); letter-spacing: .26em; text-transform: uppercase; }
.or-card-name { font: 400 min(30cqi, calc(136cqi / var(--or-unit, 4)))/1.1 var(--or-script); margin-top: 3cqi; overflow-wrap: normal; text-wrap: balance; max-width: 100%; }
.or-root[dir='rtl'] .or-card-name { font-size: min(20cqi, calc(118cqi / var(--or-len, 4))); font-weight: 500; white-space: nowrap; margin-top: 5cqi; }
.or-card-he { font: 400 7.4cqi/1.2 var(--or-hebrew); margin-top: 1cqi; }
.or-card-date { font: 400 7.2cqi/1.2 var(--or-serif); margin-top: 3cqi; letter-spacing: .02em; white-space: nowrap; }
.or-card-city { font: 400 3.8cqi/1.2 var(--or-serif); letter-spacing: .16em; text-transform: uppercase; margin-top: 2.6cqi; }
.or-cover-low { position: absolute; left: -2cqw; top: 104cqw; width: 50cqw; transition: transform 1s .25s, opacity .7s .35s; }
.or-ribbon { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; transform: translateY(var(--or-pull, 0px)); transition: transform .25s ease; }
.or-ribbon-band { position: absolute; left: 10cqw; top: 114cqw; width: 80cqw; height: 11cqw; border-radius: 1cqw; background:
  linear-gradient(180deg, #4d0f26 0%, #7b2246 18%, #a3456c 34%, #7a2045 52%, #5e1532 70%, #8a2d53 86%, #4d0f26 100%);
  box-shadow: 0 1.4cqw 2cqw #2a061650; transform: perspective(80cqw) rotateX(-6deg); }
.or-ribbon-band::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: repeating-linear-gradient(92deg, #ffffff00 0 .8cqw, #ffffff0f .8cqw 1cqw); }
.or-ribbon-knot { position: absolute; left: 34cqw; top: 111cqw; width: 30cqw; }
.or-ribbon-tails { position: absolute; left: 33cqw; top: 121cqw; width: 18cqw; filter: drop-shadow(0 1cqw 1.4cqw #2a061650); }
.or-medal { position: absolute; left: 41.5cqw; top: 116cqw; width: 25cqw; aspect-ratio: 1; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--or-ink);
  background: radial-gradient(circle at 40% 35%, #fdf2f6 0%, #f2d4df 60%, #e2b3c6 100%);
  box-shadow: inset 0 0 0 1cqw #f6e1e9, inset 0 0 0 1.25cqw #c98aa5, 0 1.4cqw 2.4cqw #2a061655, 0 0 0 .5cqw #d9a4bb; }
.or-medal::before { content: ''; position: absolute; top: -.4cqw; right: 6cqw; width: 2.4cqw; height: 2.4cqw; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #f7e1a8, #b6893c); box-shadow: 0 0 0 .4cqw #8a2d53; }
.or-medal-num { font: 400 10cqw/1 var(--or-serif); }
.or-medal-years { font: italic 400 4.6cqw/1.1 var(--or-serif); }
.or-pull { position: absolute; right: 8cqw; top: 152cqw; display: flex; flex-direction: column; align-items: center; gap: 1.2cqw; color: #fbeef2; animation: or-breathe 3s ease-in-out infinite; }
.or-pull span { font: italic 400 5cqw/1.2 var(--or-serif); border-bottom: 1px solid currentColor; padding: 0 1cqw .6cqw; }
.or-pull svg { width: 3.4cqw; fill: none; stroke: currentColor; stroke-width: 1.4; animation: or-nudge 1.8s ease-in-out infinite; }
@keyframes or-breathe { 0%, 100% { opacity: 1; } 50% { opacity: .6; } }
@keyframes or-nudge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(1.2cqw); } }
.or-cover.is-leaving { pointer-events: none; }
.or-cover.is-leaving .or-ribbon { transform: translateY(70cqw); opacity: 0; transition: transform .8s cubic-bezier(.5, 0, .7, .4), opacity .6s .15s; }
.or-cover.is-leaving .or-pull { animation: none; opacity: 0; transition: opacity .3s; }
.or-cover.is-leaving .or-cover-low { transform: translate(-30cqw, 30cqw); opacity: 0; }
.or-cover.is-leaving .or-cover-top { transform: translateY(-30cqw); opacity: 0; }
.or-cover.is-leaving .or-env, .or-cover.is-leaving .or-env-front { transform: translateY(60cqw); opacity: 0; }
.or-cover.is-leaving .or-card { transform: translateY(-22cqw) scale(1.12); opacity: 0; }

/* ── Invitation ── */
.or-page { container-type: inline-size; position: relative; overflow-x: clip; animation: or-in .8s ease both; background: var(--or-wine); }
@media (min-width: 820px) { .or-root:has(.or-page) { background: radial-gradient(ellipse at 50% 20%, #6b2140, #3d0d1f); } .or-page { max-width: 760px; margin-inline: auto; box-shadow: 0 0 80px #1d040e66; } }
@keyframes or-in { from { opacity: 0; } to { opacity: 1; } }
.or-kicker { font: 400 clamp(.72rem, 3.2cqw, .9rem)/1.5 var(--or-serif); letter-spacing: .26em; text-transform: uppercase; }
.or-root[dir='rtl'] :is(.or-kicker, .or-card-kicker, .or-card-city) { letter-spacing: .06em; }
.or-invite { position: relative; padding: clamp(2.4rem, 13cqw, 4.4rem) clamp(.9rem, 5cqw, 2.6rem) clamp(2.6rem, 12cqw, 4rem); background: radial-gradient(ellipse at 50% 30%, #7b2a4a 0%, #5a172e 60%, #45112a 100%); }
.or-sheet { position: relative; padding: clamp(5.4rem, 27cqw, 9rem) clamp(1.4rem, 9cqw, 4.4rem) clamp(5rem, 25cqw, 8rem); filter: drop-shadow(0 1rem 1.6rem #1d040e55); }
.or-sheet-frame { position: absolute; inset: 0; width: 100%; height: 100%; }
.or-invite-copy { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(.7rem, 4cqw, 1.2rem); color: var(--or-ink); }
.or-bsd { font: 400 1.05rem/1 var(--or-hebrew); }
.or-invite h1 { font: 400 min(25cqw, 7.4rem, calc(108cqw / var(--or-unit, 4)))/1.15 var(--or-script); overflow-wrap: normal; text-wrap: balance; margin: -.2rem 0 -.4rem; padding-inline: .2em; }
.or-root[dir='rtl'] .or-invite h1 { font-weight: 500; font-size: min(17cqw, 5.6rem, calc(80cqw / var(--or-unit, 4))); }
.or-text { font-size: clamp(1.08rem, 5.4cqw, 1.5rem); line-height: 1.42; }
.or-text:empty { display: none; }
.or-text em { font-style: italic; }
.or-free { white-space: pre-line; text-wrap: balance; }
.or-date { font: 400 clamp(1.5rem, 7.4cqw, 2.8rem)/1.15 var(--or-serif); margin-top: .3rem; text-wrap: balance; }
.or-hebdate { font: 400 clamp(1.05rem, 5.2cqw, 1.4rem)/1.3 var(--or-hebrew); }
.or-where { margin-top: .2rem; }
.or-down { position: absolute; left: 50%; bottom: clamp(1.6rem, 8cqw, 2.8rem); width: 44px; height: 44px; margin-left: -22px; display: grid; place-items: center; color: var(--or-ink); animation: or-bob 2.4s ease-in-out infinite; }
.or-down svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; }
@keyframes or-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(5px); } }
.or-invite-top { position: absolute; left: -3cqw; top: 1cqw; width: min(46cqw, 330px); pointer-events: none; }
.or-invite-low { position: absolute; right: -4cqw; bottom: -1cqw; width: min(44cqw, 320px); transform: scaleX(-1); pointer-events: none; }
.or-root[dir='rtl'] .or-invite-top { left: auto; right: -3cqw; transform: scaleX(-1); }
.or-root[dir='rtl'] .or-invite-low { right: auto; left: -4cqw; transform: none; }

.or-nav { position: sticky; top: 0; z-index: 10; display: flex; justify-content: center; align-items: center; gap: clamp(.2rem, 3.6cqw, 2.4rem); padding: .75rem .5rem; padding-inline-end: 3.9rem; background: #521429; color: #fbeef2; border-block: 1px solid #a2577a66; }
.or-nav a { text-decoration: none; font: 400 clamp(.95rem, 4.5cqw, 1.3rem)/1.2 var(--or-serif); padding: .45rem .3rem; white-space: nowrap; }
.or-nav a.is-pill { border: 1px solid #fbeef299; border-radius: 999px; padding: .45rem .9rem; transition: background-color .2s, color .2s; }

.or-party { position: relative; overflow: hidden; padding: clamp(3rem, 15cqw, 5rem) clamp(1.3rem, 8cqw, 3.6rem) clamp(3rem, 14cqw, 5rem); background: linear-gradient(180deg, #f9e3eb, #f3d6e0); color: var(--or-ink); }
.or-party > * { position: relative; }
.or-party-spray { position: absolute !important; right: -9cqw; top: 1cqw; width: min(50cqw, 360px); pointer-events: none; }
.or-root[dir='rtl'] .or-party-spray { right: auto; left: -6cqw; transform: scaleX(-1); }
.or-party-head { max-width: 70%; }
.or-day { display: flex; flex-direction: column; line-height: 1; margin-top: .3rem; }
.or-day span { font: 400 clamp(5rem, 30cqw, 9rem)/.95 var(--or-serif); letter-spacing: -.03em; }
.or-day em { font: italic 400 clamp(1.8rem, 9cqw, 2.8rem)/1.2 var(--or-serif); }
.or-venue { font: 400 clamp(1.9rem, 9.4cqw, 3.6rem)/1.04 var(--or-serif); margin: 1.6rem 0 .8rem; display: flex; flex-direction: column; text-wrap: balance; }
.or-venue em { font-style: italic; }
.or-address { font-size: clamp(1.1rem, 5.6cqw, 1.5rem); }
.or-links { display: flex; flex-wrap: wrap; gap: .6rem 1.6rem; margin-top: 1.8rem; }
.or-link { all: unset; cursor: pointer; font: inherit; font-size: clamp(1.02rem, 4.9cqw, 1.45rem); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .22em; padding-block: .3rem; }
.or-note { font-size: 1rem; opacity: .85; white-space: pre-line; margin-top: .9rem !important; }
.or-timeline { --or-tcol: clamp(4.4rem, 22cqw, 6.6rem); list-style: none; margin: clamp(2rem, 10cqw, 3rem) 0 0 !important; border-top: 1px solid #b97f98; }
.or-timeline li { display: grid; grid-template-columns: var(--or-tcol) 1fr; column-gap: clamp(.6rem, 4cqw, 1.4rem); padding: clamp(1.6rem, 8cqw, 2.4rem) 0; border-bottom: 1px solid #b97f98; }
.or-timeline li:last-child { border-bottom: 0; }
.or-timeline time { font-variant-numeric: tabular-nums; font-size: clamp(1.15rem, 6cqw, 1.7rem); line-height: 1.25; white-space: nowrap; }
.or-timeline h3 { font: italic 400 clamp(1.6rem, 8.4cqw, 2.4rem)/1.1 var(--or-serif); margin-bottom: .5rem; text-wrap: balance; }
.or-timeline p { font-size: clamp(1.05rem, 5.2cqw, 1.35rem); line-height: 1.5; }
.or-timeline .or-note { font-size: .98rem; margin-top: .3rem !important; }

.or-lights { text-align: center; color: #fbeef2; padding: clamp(3.4rem, 16cqw, 5.4rem) clamp(1rem, 6cqw, 3rem) clamp(3.4rem, 16cqw, 5rem); background: linear-gradient(180deg, #3d0d1f 0%, #571533 55%, #6c1d3f 100%); }
.or-lights-title { font: italic 400 clamp(2rem, 9.8cqw, 4rem)/1.12 var(--or-serif); text-wrap: balance; }
.or-lights-intro { font-size: clamp(1.05rem, 5.2cqw, 1.35rem); margin: 1rem auto 0 !important; max-width: 19em; text-wrap: balance; }
.or-cake { position: relative; container-type: inline-size; width: min(100%, 30rem); margin: clamp(2.4rem, 12cqw, 3.6rem) auto 0; padding-top: 36cqi; }
.or-candles { position: absolute; left: 0; right: 0; top: 0; height: 37cqi; touch-action: pan-y; cursor: pointer; }
.or-candle { all: unset; position: absolute; bottom: 0; left: calc((var(--i) + .5) * 100% / 12 - 4cqi); width: 8cqi; height: 28cqi; cursor: pointer; }
.or-candle.is-tall { height: 34cqi; }
.or-candle:focus-visible { outline: 2px solid #fbeef2; outline-offset: 2px; border-radius: 4px; }
.or-stick { position: absolute; left: 2.2cqi; right: 2.2cqi; bottom: 0; height: 16cqi; border-radius: .6cqi .6cqi 0 0; background: linear-gradient(90deg, #d7a99a 0%, #f8e0d4 35%, #fbece4 50%, #e3b7a8 80%, #c8907f 100%); box-shadow: 0 .4cqi .8cqi #2a061633; }
.or-candle.is-tall .or-stick { height: 22cqi; }
.or-wick { position: absolute; left: 50%; bottom: 16cqi; width: .4cqi; height: 1.6cqi; margin-left: -.2cqi; background: #3a2420; border-radius: .2cqi; }
.or-candle.is-tall .or-wick { bottom: 22cqi; }
.or-flame { position: absolute; left: 50%; bottom: 17.2cqi; width: 4.4cqi; height: 8.6cqi; margin-left: -2.2cqi; border-radius: 50% 50% 46% 46% / 64% 64% 36% 36%;
  background: radial-gradient(ellipse at 50% 72%, #fffbe8 0 18%, #ffe08a 38%, #f6a63c 70%, #e0702a00 100%);
  box-shadow: 0 0 3cqi 1cqi #ffc76a55, 0 0 7cqi 2cqi #ff9e4a22; transform-origin: 50% 90%;
  animation: or-flicker 1.6s ease-in-out infinite alternate; animation-delay: calc(var(--i) * -.23s); transition: opacity .25s, transform .25s; }
.or-candle.is-tall .or-flame { bottom: 23.2cqi; }
.or-candle.is-out .or-flame { opacity: 0; transform: scale(.2, .4); animation: none; }
.or-smoke { position: absolute; left: 50%; bottom: 17cqi; width: 2cqi; height: 6cqi; margin-left: -1cqi; border-radius: 50%; background: radial-gradient(ellipse, #e9d6dc66, #e9d6dc00 70%); opacity: 0; pointer-events: none; }
.or-candle.is-tall .or-smoke { bottom: 23cqi; }
.or-candle.is-out .or-smoke { animation: or-smoke 1.4s ease-out forwards; }
@keyframes or-flicker { 0% { transform: rotate(-3deg) scaleY(1); } 50% { transform: rotate(2deg) scaleY(1.06); } 100% { transform: rotate(-1deg) scaleY(.96); } }
@keyframes or-smoke { 0% { opacity: .9; transform: translateY(0) scale(.6); } 100% { opacity: 0; transform: translateY(-9cqi) translateX(1.6cqi) scale(1.8); } }
.or-cake-body { display: block; width: 100%; height: auto; margin-top: -1cqi; filter: drop-shadow(0 3cqi 4cqi #1d040e66); }
.or-cake-num { font: italic 400 70px/1 var(--or-serif); fill: #8c5641; letter-spacing: -2px; }
.or-root[dir='rtl'] .or-cake-num { font-style: normal; }
.or-cake-orchid { position: absolute; left: -6cqi; bottom: -6cqi; width: 30cqi; filter: drop-shadow(0 1cqi 1.4cqi #2a061655); pointer-events: none; }
.or-root[dir='rtl'] .or-cake-orchid { left: auto; right: -6cqi; }
.or-left { font: italic 400 clamp(1.1rem, 5.6cqw, 1.4rem)/1.4 var(--or-serif); margin-top: clamp(1.6rem, 8cqw, 2.4rem) !important; min-height: 1.4em; }
.or-ghost { all: unset; cursor: pointer; display: inline-grid; place-items: center; min-height: 3rem; padding: .5rem 1.6rem; margin-top: 1.4rem; border: 1px solid #fbeef2aa; border-radius: 999px; font: 400 clamp(1.1rem, 5.4cqw, 1.35rem)/1.2 var(--or-serif); transition: background-color .2s, color .2s; }
.or-thanks { margin: clamp(1.8rem, 9cqw, 2.6rem) auto 0; max-width: 24rem; animation: or-in .8s ease both; }
.or-thanks h3 { font: italic 400 clamp(1.8rem, 9cqw, 2.6rem)/1.2 var(--or-serif); }
.or-thanks p { font-size: clamp(1.05rem, 5.2cqw, 1.3rem); margin-top: .7rem !important; text-wrap: balance; }
.or-thanks .or-link { display: inline-block; margin-top: 1rem; font-style: italic; }

.or-optional:empty { display: none; }
.or-optional { background: var(--or-pink); color: var(--or-ink); padding: 0 1.4rem; }

.or-reply { background: radial-gradient(ellipse at 50% 0%, #6c2443, #4f1328 70%); padding: clamp(3.6rem, 17cqw, 5.6rem) clamp(.9rem, 5cqw, 1.8rem) clamp(3rem, 14cqw, 5rem); }
.or-reply-card { position: relative; max-width: 36rem; margin: 0 auto; background: linear-gradient(160deg, #fcf2f5, #f4dae3); border-radius: clamp(4rem, 20cqw, 7rem) 0 0 0; color: var(--or-ink);
  box-shadow: inset 0 0 0 .7rem transparent, 0 1.2rem 2.4rem #1d040e55; padding: clamp(3.4rem, 17cqw, 5rem) clamp(1.5rem, 8cqw, 3rem) clamp(2.4rem, 12cqw, 3.4rem); text-align: center; }
.or-reply-card::before { content: ''; position: absolute; inset: .7rem; border: 1px solid #b97f98; border-radius: calc(clamp(4rem, 20cqw, 7rem) - .7rem) 0 0 0; pointer-events: none; }
.or-root[dir='rtl'] .or-reply-card, .or-root[dir='rtl'] .or-reply-card::before { border-radius: 0 clamp(4rem, 20cqw, 7rem) 0 0; }
.or-reply-orchid { position: absolute; inset-inline-end: -4cqw; top: -11cqw; width: min(30cqw, 200px); filter: drop-shadow(0 .6rem .8rem #1d040e55); }
.or-reply-title { font: italic 400 clamp(2.1rem, 10.2cqw, 4rem)/1.1 var(--or-serif); text-wrap: balance; position: relative; }
.or-form { text-align: start; margin-top: .6rem; position: relative; }
.or-form form > p:first-of-type { text-align: center !important; font-size: clamp(1.08rem, 5.4cqw, 1.35rem) !important; color: var(--or-ink) !important; margin: .4rem auto 1.8rem !important; max-width: 17em; text-wrap: balance; }
#or-party, #or-lights, #or-reply { scroll-margin-top: 4rem; }
/* La barre de navigation collante ne doit pas cacher l’élément qui reçoit le focus au clavier */
html:has(.or-root .or-page) { scroll-padding-top: 4.5rem; }
.or-form form { background: transparent !important; box-shadow: none !important; border: 0 !important; padding: 0 !important; }
.or-form label, .or-form legend { font-family: var(--or-serif) !important; font-size: clamp(1.02rem, 5cqw, 1.25rem) !important; color: var(--or-ink) !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 400 !important; }
.or-form input:not([type='checkbox']):not([type='radio']), .or-form textarea, .or-form select {
  background: transparent !important; border: 0 !important; border-bottom: 1px solid #b97f98 !important; border-radius: 0 !important;
  color: var(--or-ink) !important; font-family: var(--or-serif) !important; font-size: 1.15rem !important; box-shadow: none !important; padding-inline: 0 !important;
}
.or-form input::placeholder, .or-form textarea::placeholder { color: #b38598; }
.or-form [role='radiogroup'] { gap: .6rem !important; flex-wrap: wrap; }
.or-form [role='radiogroup'] label { position: relative; flex: 1 1 8rem; justify-content: center; text-align: center; min-height: 3.2rem; border: 1px solid #c79aac; border-radius: 0; padding: .6rem 1rem !important; cursor: pointer; transition: background-color .2s; margin: 0 !important; }
.or-form [role='radiogroup'] label:has(input:checked) { background: #e7b9ca; border-color: var(--or-ink); }
.or-form [role='radiogroup'] label:has(input:focus-visible) { outline: 2px solid var(--or-ink); outline-offset: 3px; }
.or-form [role='radiogroup'] input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.or-form button[type='submit'] { background: var(--or-btn) !important; color: #fbeef2 !important; border: 0 !important; border-radius: 999px !important; font-family: var(--or-serif) !important; font-size: 1.2rem !important; letter-spacing: 0 !important; text-transform: none !important; padding: 1rem !important; }

.or-footer { background: var(--or-deep); color: #fbeef2; text-align: center; padding: clamp(2.6rem, 13cqw, 4rem) 1.4rem clamp(3rem, 15cqw, 4.6rem); display: flex; flex-direction: column; align-items: center; gap: .6rem; }
.or-footer p:first-child { font: 400 1.15rem/1 var(--or-hebrew); }
.or-footer-name { font: 400 min(16cqw, 4.4rem, calc(84cqw / var(--or-unit, 4)))/1.25 var(--or-script); text-wrap: balance; }
.or-close { all: unset; cursor: pointer; font: italic 400 1.1rem/1.4 var(--or-serif); padding: .5rem; }
.or-brand { font: 400 .8rem/1 var(--or-serif); letter-spacing: .4em; margin-top: 1rem !important; opacity: .85; }
@media (hover: hover) {
  .or-link:hover { text-decoration-thickness: 2px; }
  .or-nav a:not(.is-pill):hover { text-decoration: underline; text-underline-offset: .25em; }
  .or-nav a.is-pill:hover, .or-ghost:hover { background: #fbeef2; color: var(--or-wine); }
  .or-form button[type='submit']:hover { filter: brightness(1.15); }
  .or-close:hover { text-decoration: underline; }
}

.or-music { position: fixed; z-index: 20; top: max(.6rem, env(safe-area-inset-top)); inset-inline-end: .8rem; }
.iphone-scroll .or-music { position: sticky; float: right; margin-top: -100%; }
.or-music button { border: 0 !important; box-shadow: 0 2px 10px #1d040e55; width: 46px !important; height: 46px !important; }

@media (prefers-reduced-motion: reduce) {
  .or-pull, .or-pull svg, .or-down, .or-page, .or-flame, .or-thanks { animation: none !important; }
  .or-candle.is-out .or-smoke { animation: none; }
  .or-root * { transition-duration: 0s !important; transition-delay: 0s !important; }
}
`;
