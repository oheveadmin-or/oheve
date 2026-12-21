/**
 * NacreTemplate — modèle « Un Fil de Nacre » (style `faire-part-nacre`).
 *
 * Reprend la mise en page de la maquette OHEVE : barre de navigation, accueil
 * sur fond de soie avec l'enveloppe au cachet de cire (elle s'ouvre au clic),
 * « Chers proches » + calendrier du mois, le lieu, « Le fil de la journée »
 * (collier de perles qui s'illumine au défilement), la réponse et le compte à
 * rebours. Rien d'autre n'est ajouté : une rubrique vide n'apparaît pas, et les
 * rubriques facultatives (hôtels, galerie…) seulement si le couple les a remplies.
 *
 * Tailles en `cqw` + container queries (jamais vw / @media) : le même code sert
 * dans l'aperçu iPhone du builder, mis à l'échelle.
 */
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { JewishWeddingEvent, WeddingSite, WeddingTemplateProps } from '../types';
import { parseEventDate, parseEventTime, sortEventsChronologically, weddingYear } from '../utils/eventOrder';
import { directionsLinks } from '../utils/directions';
import { placeQuery, weddingPlaces } from '../utils/places';
import type { WeddingPlace } from '../utils/places';
import { hebrewDateFromIso } from '../utils/hebrewDate';
import { isWeddingEvent, mainEventLabel } from '../utils/eventType';
import { WeddingRSVPForm } from '@guest/rsvp/WeddingRSVPForm';
import { createDefaultRSVPForm } from '@guest/rsvp/types';
import { rsvpStrings } from '@guest/rsvp/rsvpI18n';
import { getFamilyColumns, PublicMusicButton, renderOptionalSections, tintMonogram } from './templateParts';
import { chosenLogo, CoupleLogo } from '../components/CoupleLogo';
import { coupleNames, initialsOf, longestNameUnit, prefersReducedMotion, useCountdown } from './invitationParts';

const ART = '/faire-part-nacre';
const DEFAULT_VERSE = 'אֲנִי לְדוֹדִי וְדוֹדִי לִי';

/* ── Version Bat Mitsva : mêmes perles, autres couleurs ─────────────────────
 * Le mariage reste en tons nacre et terre cuite. Pour une Bat Mitsva, toutes
 * les couleurs du modèle passent en lavande et prune : on tourne leur teinte
 * (même clarté, mêmes contrastes), donc le texte reste aussi lisible. */
const BAT_HUE_SHIFT = 262;

/** #rgb, #rgba, #rrggbb ou #rrggbbaa → même couleur, teinte tournée vers le lavande */
function lavenderHex(hex: string): string {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = Array.from(h).map((x) => x + x).join('');
  if (h.length !== 6 && h.length !== 8) return hex;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const alpha = h.slice(6);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return hex; // gris, blanc, noir : inchangés
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = ((hue * 60 + BAT_HUE_SHIFT) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const ch = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    const v = u < 1 / 6 ? p + (q - p) * 6 * u : u < 1 / 2 ? q : u < 2 / 3 ? p + (q - p) * (2 / 3 - u) * 6 : p;
    return Math.round(v * 255).toString(16).padStart(2, '0');
  };
  return `#${ch(hue + 1 / 3)}${ch(hue)}${ch(hue - 1 / 3)}${alpha}`;
}

const recolor = (css: string) => css.replace(/#[0-9a-f]{3,8}\b/gi, lavenderHex);

const STR = {
  fr: {
    locale: 'fr-FR',
    nav: { date: 'Date', place: 'Lieu', program: 'Programme', rsvp: 'RSVP' },
    open: 'Cliquez sur le cachet pour ouvrir',
    openTouch: 'Touchez le cachet pour ouvrir',
    opened: 'Voir le faire-part',
    openAria: 'Ouvrir le faire-part',
    dear: 'Chers proches',
    families: (a: string, b: string) => `Familles ${a} et ${b}`,
    days: ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'],
    agenda: 'Ajouter à mon calendrier',
    place: 'Le lieu',
    places: 'Les lieux',
    party: 'Réception',
    program: 'Le fil de la journée',
    programMulti: 'Le fil de la fête',
    rsvp: 'Serez-vous des nôtres\u00a0?',
    count: 'Jusqu’au grand jour',
    units: ['Jours', 'Heures', 'Minutes', 'Secondes'],
    back: 'Revenir à l’enveloppe',
    navLabel: 'Sommaire du faire-part',
    skip: 'Aller à l’invitation',
  },
  he: {
    locale: 'he-IL',
    nav: { date: 'תאריך', place: 'מקום', program: 'תוכנית', rsvp: 'אישור הגעה' },
    open: 'לחצו על החותם לפתיחה',
    openTouch: 'לחצו על החותם לפתיחה',
    opened: 'לצפייה בהזמנה',
    openAria: 'לפתיחת ההזמנה',
    dear: 'משפחה וחברים יקרים',
    families: (a: string, b: string) => `משפחות ${a} ו${/^[\u0590-\u05ff]/.test(b) ? '' : '־'}${b}`,
    days: ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'],
    agenda: 'הוספה ליומן',
    place: 'המקום',
    places: 'המקומות',
    party: 'קבלת פנים',
    program: 'סדר היום',
    programMulti: 'סדר האירועים',
    rsvp: 'תבואו לחגוג איתנו?',
    count: 'עד ליום הגדול',
    units: ['ימים', 'שעות', 'דקות', 'שניות'],
    back: 'חזרה למעטפה',
    navLabel: 'תפריט ההזמנה',
    skip: 'דילוג להזמנה',
  },
};
type Strings = (typeof STR)['fr'];

/* ── Utilitaires ──────────────────────────────────────────────────────────── */

/** Date reconnue → Date (midi local), sinon null */
function toDate(raw: string | undefined, fallbackYear?: number): Date | null {
  const key = parseEventDate(raw, fallbackYear);
  if (!key || key < 10000000) return null;
  return new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100, 12);
}

/** « 18:30 » → « 18 h 30 » (« 18:30 » en hébreu) ; texte libre laissé tel quel */
function prettyTime(raw: string | undefined, he: boolean): string {
  const min = parseEventTime(raw);
  if (min === null) return raw?.trim() ?? '';
  const h = Math.floor(min / 60);
  const m = String(min % 60).padStart(2, '0');
  if (he) return `${h}:${m}`;
  return m === '00' ? `${h} h` : `${h} h ${m}`;
}

/** Écran tactile (téléphone) : « Touchez » plutôt que « Cliquez » */
const coarsePointer = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

/** Clic « ouvrir dans un nouvel onglet » (Cmd/Ctrl/Maj, clic molette) : on laisse faire le navigateur */
const newTabClick = (e: ReactMouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function icsHref(title: string, date: Date, minutes: number, place: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = (d: Date) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const at = (min: number) => stamp(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, min));
  const clean = (s: string) => s.replace(/[\\,;\r\n]+/g, ' ').trim();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oheve//Faire-part//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:nacre-${at(minutes)}-${encodeURIComponent(title).length}@oheve`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${at(minutes)}`, `DTEND:${at(minutes + 360)}`, `SUMMARY:${clean(title)}`,
    place ? `LOCATION:${clean(place)}` : '', 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.filter((l, i) => l || i === lines.length - 1).join('\r\n'))}`;
}

/** Longueur du plus long mot (pour que les prénoms ne débordent jamais) */
const lenVar = (names: string[], glue?: string) =>
  ({ '--nc-len': longestNameUnit(names.map((text, i) => ({ text, glue: i ? glue : undefined }))) }) as CSSProperties;

/* ── Petits éléments ──────────────────────────────────────────────────────── */

const Heart = () => (
  <div className="nc-ornament" aria-hidden>
    {/* FE0E : cœur en caractère, jamais en emoji */}
    ♡{'\uFE0E'}
  </div>
);

function Envelope({ logo, names, initials, dateText, S, onOpen, startOpen = false }: { logo: string | null; names: string[]; initials: string[]; dateText: string; S: Strings; onOpen: () => void; startOpen?: boolean }) {
  // startOpen : sur la 2e page, l'enveloppe est déjà ouverte (elle l'a été sur la 1re)
  const [open, setOpen] = useState(startOpen);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const click = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(onOpen, open || prefersReducedMotion() ? 0 : 950);
    setOpen(true);
  };
  return (
    <div className="nc-opening-art">
      <span className="nc-pearls nc-pearl-cover" aria-hidden />
      <div className={`nc-stationery${open ? ' is-open' : ''}`}>
        <span className="nc-letter" aria-hidden>
          <em style={lenVar(names)} translate="no">{names.join(' & ')}</em>
          <span className="nc-day">{dateText}</span>
        </span>
        <div className="nc-envelope" aria-hidden>
          <span className="nc-envelope-liner" />
          <span className="nc-envelope-pocket" />
          <span className="nc-envelope-flap" />
        </div>
        <button type="button" className="nc-wax" aria-label={open ? S.opened : S.openAria} onClick={click}>
          {logo ? <CoupleLogo svg={logo} className="nc-wax-logo" /> : <span aria-hidden dir="auto">
            {initials[0] ?? '♡\uFE0E'}
            {initials[1] ? (
              <>
                <i>&amp;</i>
                {initials[1]}
              </>
            ) : null}
          </span>}
        </button>
      </div>
      <p className="nc-day nc-cover-label" aria-live="polite">{open ? S.opened : coarsePointer() ? S.openTouch : S.open}</p>
      <span className="nc-opening-accent" aria-hidden />
    </div>
  );
}

/** Mois de l'événement, jour entouré (clic = ajout au calendrier) */
function MonthCalendar({ date, href, S, he }: { date: Date; href: string; S: Strings; he: boolean }) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const title = capital(new Date(y, m, 1, 12).toLocaleDateString(S.locale, { month: 'long', year: 'numeric' }));
  const sunday = new Date(y, m, 1).getDay();
  const lead = he ? sunday : (sunday + 6) % 7; // semaine du lundi en français, du dimanche en hébreu
  const total = new Date(y, m + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((lead + total) / 7) * 7 }, (_, i) => {
    const d = i - lead + 1;
    return d >= 1 && d <= total ? d : null;
  });
  return (
    <section className="nc-calendar-section" id="nc-date" aria-labelledby="nc-date-title">
      <h2 id="nc-date-title">{title}</h2>
      <table className="nc-calendar" aria-labelledby="nc-date-title">
        <thead>
          <tr>{S.days.map((d) => <th key={d} scope="col">{d}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: cells.length / 7 }, (_, r) => (
            <tr key={r}>
              {cells.slice(r * 7, r * 7 + 7).map((d, c) => (
                <td key={c}>
                  {d === date.getDate() ? (
                    <a className="nc-calendar-day" href={href} download="invitation.ics" aria-label={`${d} ${title} — ${S.agenda}`}>{d}</a>
                  ) : d}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <a className="nc-btn is-secondary" href={href} download="invitation.ics">{S.agenda}</a>
    </section>
  );
}

function PlaceLines({ place, label }: { place: WeddingPlace; label?: string }) {
  const links = directionsLinks(placeQuery(place), place.googleMapsUrl, place.wazeUrl);
  return (
    <div className="nc-place">
      {label ? <p className="nc-day">{label}</p> : null}
      <p className="nc-venue-name">{place.name || place.address}</p>
      {place.name && place.address ? <p className="nc-day">{place.address}</p> : null}
      <div className="nc-actions">
        {links.google ? <a className="nc-btn is-secondary" href={links.google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
        {links.waze ? <a className="nc-btn is-secondary" href={links.waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
      </div>
      {place.description?.trim() ? <p className="nc-hint">{place.description.trim()}</p> : null}
    </div>
  );
}

/** Collier : les perles s'illuminent au fil du défilement */
function PearlThread({ count }: { count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setLit(count);
      return;
    }
    let raf = 0;
    const read = () => {
      raf = 0;
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const p = (window.innerHeight * 0.74 - box.top) / Math.max(1, box.height);
      setLit(Math.round(Math.max(0, Math.min(1, p)) * count));
    };
    const on = () => {
      if (!raf) raf = window.requestAnimationFrame(read);
    };
    read();
    // capture : dans l'aperçu du builder, c'est le cadre iPhone qui défile
    window.addEventListener('scroll', on, { passive: true, capture: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on, { capture: true });
      window.removeEventListener('resize', on);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [count]);
  return (
    <div className="nc-pearl-thread" ref={ref} aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const p = i / Math.max(1, count - 1);
        return (
          <i
            key={i}
            className={i < lit ? 'is-lit' : undefined}
            style={{ left: `${(47 + 28 * Math.sin(p * Math.PI * 3.2 - 0.7)).toFixed(2)}%`, top: `${(2 + 96 * p).toFixed(2)}%` }}
          />
        );
      })}
    </div>
  );
}

function Countdown({ iso, S, children }: { iso: string; S: Strings; children: (visible: ReactNode) => ReactNode }) {
  const c = useCountdown(iso);
  if (!c.valid || c.done) return <>{children(null)}</>;
  return (
    <>
      {children(
        <div className="nc-count" role="timer" aria-live="off" aria-label={S.count}>
          {[c.d, c.h, c.m, c.s].map((n, i) => (
            <div key={i}>
              <strong>{String(n).padStart(2, '0')}</strong>
              <span>{S.units[i]}</span>
            </div>
          ))}
        </div>,
      )}
    </>
  );
}

/* ── Modèle ───────────────────────────────────────────────────────────────── */

export function NacreTemplate({ site }: WeddingTemplateProps) {
  const he = site.language === 'he';
  const S = STR[he ? 'he' : 'fr'];
  const c = site.content;
  const t = site.theme;
  const wedding = isWeddingEvent(site.eventType);
  // Bat Mitsva : palette lavande & prune (cf. BAT_HUE_SHIFT)
  const bat = site.eventType === 'bat_mitsva';
  const tone = (hex: string) => (bat ? lavenderHex(hex) : hex);

  const namesHe = [c?.brideNameHe, c?.groomNameHe].map((n) => n?.trim() ?? '').filter(Boolean);
  const latin = coupleNames(site);
  // En hébreu : les prénoms hébreux quand ils sont tous saisis
  const names = he && namesHe.length === latin.length ? namesHe : latin;
  const initials = names === latin ? initialsOf(site) : names.map((n) => Array.from(n)[0]);
  const logo = chosenLogo(site);
  const coupleHe = names === latin ? namesHe.join(' ו') : '';

  const date = toDate(site.date?.slice(0, 10));
  const longDate = date ? date.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const shortDate = date ? date.toLocaleDateString(S.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const hebrewDate = date ? hebrewDateFromIso(site.date)?.he : '';
  const verse = c?.hebrewQuote?.trim() || (wedding ? DEFAULT_VERSE : '');

  const { ceremony, reception } = weddingPlaces(site);
  const mainTitle = mainEventLabel(site.eventType, site.language);
  const texts = c?.invitationTexts ?? {};
  const pick = (x?: { fr: string; he?: string }) => (he && x?.he?.trim() ? x.he.trim() : x?.fr?.trim() ?? '');
  const columns = getFamilyColumns(site);
  const famNames = [c?.brideFamilyName, c?.groomFamilyName].map((n) => n?.trim() ?? '').filter(Boolean);

  const year = weddingYear(site.date);
  const events = sortEventsChronologically<JewishWeddingEvent>(
    (c?.jewishEvents ?? []).filter((e) => e.enabled), (e) => e.date, (e) => e.time, year,
  );
  const otherDay = (e: JewishWeddingEvent) => {
    const d = toDate(e.date, year);
    return d && (!date || d.toDateString() !== date.toDateString()) ? d : null;
  };
  const multiDay = events.some(otherDay);
  const beads = Math.max(16, Math.min(90, events.length * 9 - 2));

  const eventTitle = [mainTitle, names.join(' & ')].filter(Boolean).join(' · ');
  const href = useMemo(
    () => (date ? icsHref(eventTitle, date, parseEventTime(site.time) ?? 18 * 60, ceremony ? placeQuery(ceremony) : '') : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site.date, site.time, eventTitle, ceremony?.name, ceremony?.address],
  );

  const form = site.rsvpForm ?? createDefaultRSVPForm(site.id, wedding ? undefined : mainTitle);
  const rsvpIntro = form.introText?.trim() || rsvpStrings(site.language).subtitle;

  // Le programme, le lieu et la réponse sont déjà dans la mise en page ; seules
  // restent les rubriques facultatives que le couple a lui-même remplies.
  const optional: WeddingSite = useMemo(
    () => ({ ...site, sections: { ...site.sections, hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, gallery: false } }),
    [site],
  );
  const surface = () => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: '0.2rem 0' });

  const rootRef = useRef<HTMLDivElement>(null);
  // Dans l'aperçu iPhone du builder, on ne touche ni à l'adresse ni à la couleur du navigateur
  const isPublicPage = () => !rootRef.current?.closest('.iphone-scroll');

  // Deux pages : d'abord l'enveloppe seule (l'ouverture), puis le faire-part.
  // Aperçu du builder : faire-part directement, sauf pendant « ▶ Voir l'ouverture » (.is-replay).
  // Lien direct vers une rubrique (#nc-lieu…) : faire-part directement.
  const [opened, setOpened] = useState(false);
  useLayoutEffect(() => {
    const scroller = rootRef.current?.closest('.iphone-scroll');
    if (scroller ? !scroller.classList.contains('is-replay') : window.location.hash.startsWith('#nc-')) setOpened(true);
  }, []);
  const enter = () => {
    setOpened(true);
    if (isPublicPage()) window.scrollTo({ top: 0 });
  };

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    // L'adresse suit la rubrique : un lien partagé (…#nc-lieu) mène directement au lieu
    if (isPublicPage()) window.history.replaceState(window.history.state, '', id === 'nc-top' ? window.location.pathname + window.location.search : `#${id}`);
  };
  const navClick = (id: string) => (e: ReactMouseEvent) => {
    if (newTabClick(e)) return;
    e.preventDefault();
    go(id);
  };

  // Lien direct vers une rubrique (#nc-programme…) : la page est rendue après le chargement
  useEffect(() => {
    if (!opened) return;
    if (!isPublicPage()) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id.startsWith('nc-')) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  // Barre du navigateur (iPhone, Android) de la couleur du papier
  // Bat Mitsva : le fond (et la barre du navigateur) passent aussi en lavande
  const paper = tone(t.backgroundColor || '#f6ebdf');
  useEffect(() => {
    if (!isPublicPage()) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = paper;
    return () => { meta.content = before; };
  }, [paper]);
  const openLetter = () => {
    go('nc-invitation');
    document.getElementById('nc-invite-title')?.focus({ preventScroll: true });
  };

  const brandText = names.join(' & ') || mainTitle;
  const tabs = [
    date ? { id: 'nc-date', label: S.nav.date } : null,
    ceremony || reception ? { id: 'nc-lieu', label: S.nav.place } : null,
    events.length ? { id: 'nc-programme', label: S.nav.program } : null,
    site.sections.rsvp ? { id: 'nc-rsvp', label: S.nav.rsvp } : null,
  ].filter((x): x is { id: string; label: string } => !!x);

  const vars = {
    '--nc-ivory': paper,
    '--nc-brown': tone(t.textColor || '#4d2d27'),
    '--nc-btn': tone(t.primaryColor || '#724938'),
    '--nc-rose': tone(t.secondaryColor || '#a16c53'),
  } as CSSProperties;

  return (
    <div className={`nc-root${bat ? ' is-bat' : ''}`} ref={rootRef} dir={he ? 'rtl' : 'ltr'} lang={he ? 'he' : 'fr'} style={vars}>
      <style>{bat ? NC_BAT_CSS : NC_CSS}</style>
      {/* Préchargement : police des titres et soie de l'accueil (évite le saut de police au 1er affichage) */}
      <link rel="preload" as="font" type="font/woff2" href={`${ART}/chancery.woff2`} crossOrigin="anonymous" />
      <link rel="preload" as="image" href={`${ART}/silk.webp`} />
      {!opened ? (
        <div className="nc-page nc-gate">
          <Envelope logo={logo ? tintMonogram(logo, tone('#573221'), tone('#d9a27d')) : null} names={names} initials={initials} dateText={shortDate} S={S} onOpen={enter} />
        </div>
      ) : (
      <div className="nc-page nc-entered" id="nc-top">
        <a className="nc-skip" href="#nc-invitation" onClick={(e) => { if (newTabClick(e)) return; e.preventDefault(); openLetter(); }}>{S.skip}</a>
        <nav className="nc-nav" aria-label={S.navLabel}>
          <div className="nc-nav-row">
            {brandText ? <a className="nc-brand" href="#nc-top" translate={names.length ? 'no' : undefined} onClick={navClick('nc-top')}>{brandText}</a> : <span />}
            <div className="nc-nav-links">
              {tabs.map((tab) => (
                <a key={tab.id} href={`#${tab.id}`} onClick={navClick(tab.id)}>{tab.label}</a>
              ))}
            </div>
          </div>
        </nav>

        <header className="nc-cover">
          <div className="nc-cover-spread">
            <div className="nc-cover-copy">
              {verse ? <p className="nc-verse" lang="he" dir="rtl">{verse}</p> : null}
              {names.length ? (
                <h1 style={lenVar(names, '& ')} translate="no">
                  <span className="nc-first-name">{names[0]}</span>
                  {names[1] ? (
                    <>
                      {' '}
                      <span className="nc-second-name"><i>&amp;</i>{'\u00a0'}{names[1]}</span>
                    </>
                  ) : null}
                </h1>
              ) : null}
              <Heart />
              {longDate ? <p className="nc-day nc-cover-date">{longDate}</p> : null}
              {hebrewDate ? <p className="nc-verse" lang="he" dir="rtl">{hebrewDate}</p> : null}
            </div>
            <Envelope startOpen logo={logo ? tintMonogram(logo, tone('#573221'), tone('#d9a27d')) : null} names={names} initials={initials} dateText={shortDate} S={S} onOpen={openLetter} />
          </div>
        </header>

        <div className={`nc-note-spread${date ? '' : ' is-single'}`}>
          <section className="nc-invitation" id="nc-invitation" aria-labelledby="nc-invite-title">
            <Heart />
            <h2 id="nc-invite-title" tabIndex={-1}>{S.dear}</h2>
            {columns.length ? (
              <div className={`nc-families${columns.length > 1 ? '' : ' is-one'}`}>
                {columns.map((col, i) => (
                  <div key={i}>{col.lines.map((l, j) => <p key={j}>{l}</p>)}</div>
                ))}
              </div>
            ) : famNames.length ? (
              <p className="nc-day nc-family">{famNames[1] ? S.families(famNames[0], famNames[1]) : `${he ? 'משפחת' : 'Famille'} ${famNames[0]}`}</p>
            ) : null}
            {c?.texts?.familyText?.trim() ? <p>{c.texts.familyText.trim()}</p> : null}
            {pick(texts.thanks) ? <p>{pick(texts.thanks)}</p> : null}
            {pick(texts.invitation) ? <p>{pick(texts.invitation)} {longDate ? `${longDate}${site.time && parseEventTime(site.time) !== null ? `${he ? ' בשעה ' : ' à '}${prettyTime(site.time, he)}` : ''}.` : ''}</p> : null}
            {pick(texts.reception) ? <p>{pick(texts.reception)}</p> : null}
            {site.mainText?.trim() ? <p>{site.mainText.trim()}</p> : null}
            {pick(texts.memorial) ? <p>{pick(texts.memorial)}</p> : null}
            {pick(texts.dressCode) ? <p>{pick(texts.dressCode)}</p> : null}
            {names.length ? <p className="nc-signature" translate="no">{names.join(' & ')}</p> : null}
            {coupleHe ? <p className="nc-verse" lang="he" dir="rtl" translate="no">{coupleHe}</p> : null}
          </section>
          {date ? <MonthCalendar date={date} href={href} S={S} he={he} /> : null}
        </div>

        {ceremony || reception ? (
          <section className="nc-venue" id="nc-lieu" aria-labelledby="nc-venue-title">
            {/* Pas de photo du lieu sur ce modèle : la villa dessinée du modèle */}
            <div className="nc-villa" aria-hidden />
            <div className="nc-venue-copy">
              <Heart />
              <h2 id="nc-venue-title">{ceremony && reception ? S.places : S.place}</h2>
              {ceremony ? <PlaceLines place={ceremony} label={reception ? mainTitle : undefined} /> : null}
              {reception ? <PlaceLines place={reception} label={S.party} /> : null}
            </div>
          </section>
        ) : null}

        {events.length ? (
          <section className="nc-programme" id="nc-programme" aria-labelledby="nc-program-title">
            <div className="nc-programme-grid">
              <div>
                <Heart />
                <h2 id="nc-program-title">{multiDay ? S.programMulti : S.program}</h2>
                <span className="nc-shell" aria-hidden />
              </div>
              <div className="nc-timeline">
                <PearlThread count={beads} />
                <ol>
                  {events.map((ev) => {
                    const d = otherDay(ev);
                    const place = ev.place?.trim() ?? '';
                    const links = place || ev.googleMapsUrl || ev.wazeUrl ? directionsLinks(place, ev.googleMapsUrl, ev.wazeUrl) : {};
                    const time = prettyTime(ev.time, he);
                    return (
                      <li key={ev.id}>
                        <div>
                          <h3>{ev.label}</h3>
                          {d || (ev.date?.trim() && !toDate(ev.date, year)) ? (
                            <p className="nc-day">{d ? d.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long' }) : ev.date.trim()}</p>
                          ) : null}
                          {time ? <span className="nc-time">{time}</span> : null}
                          {place ? <p className="nc-hint">{place}</p> : null}
                          {ev.description?.trim() ? <p className="nc-hint">{ev.description.trim()}</p> : null}
                          {links.google || links.waze ? (
                            <div className="nc-ev-links">
                              {links.google ? <a className="nc-btn is-secondary" href={links.google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
                              {links.waze ? <a className="nc-btn is-secondary" href={links.waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
                            </div>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </section>
        ) : null}

        <div className="nc-optional">{renderOptionalSections(optional, surface as never)}</div>

        {site.sections.rsvp ? (
          <section className="nc-rsvp" id="nc-rsvp" aria-labelledby="nc-rsvp-title">
            <div>
              <Heart />
              <h2 id="nc-rsvp-title">{form.title?.trim() || S.rsvp}</h2>
              <p>{rsvpIntro}</p>
            </div>
            <div className="nc-form">
              <WeddingRSVPForm site={site} form={form} embedded />
            </div>
          </section>
        ) : null}

        <footer className="nc-closing">
          <span className="nc-pearls nc-pearl-closing" aria-hidden />
          <Heart />
          <Countdown iso={site.date} S={S}>
            {(count) => (
              <>
                {count || brandText ? <h2 translate={count ? undefined : 'no'}>{count ? S.count : brandText}</h2> : null}
                {count}
              </>
            )}
          </Countdown>
          <a className="nc-back" href="#nc-top" onClick={navClick('nc-top')}>{S.back}</a>
        </footer>
      </div>
      )}

      <div className="nc-music">
        <PublicMusicButton site={site} color={tone('#fff4e5')} background={tone(t.primaryColor || '#724938')} />
      </div>
    </div>
  );
}

export default NacreTemplate;

/* ── Styles (préfixe .nc-) ────────────────────────────────────────────────── */

const NC_CSS = `
@font-face { font-family: 'Oheve Chancery'; src: url('${ART}/chancery.woff2') format('woff2'); font-style: italic; font-weight: 400; font-display: swap; }
.nc-root {
  --nc-ink: #382821; --nc-line: #b190756d;
  --nc-script: 'Apple Chancery', 'Oheve Chancery', 'Frank Ruhl Libre', Georgia, serif;
  --nc-serif: Baskerville, 'Baskervville', 'Libre Baskerville', 'Frank Ruhl Libre', Georgia, serif;
  --nc-sans: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: var(--nc-ivory); color: var(--nc-ink);
  font: 400 1.16rem/1.53 var(--nc-serif); min-height: var(--ia-vh, 100svh);
  touch-action: manipulation; -webkit-tap-highlight-color: #a4776026;
}
/* La barre du haut reste collée : l'élément atteint au clavier ne doit pas passer dessous */
html:has(.nc-root) { scroll-padding-top: 72px; }
.nc-skip { position: absolute; z-index: 30; top: .5rem; inset-inline-start: .5rem; padding: .7rem 1rem; background: var(--nc-btn); color: #fff4e5 !important; font: 640 .75rem/1.4 var(--nc-sans); text-decoration: none; transform: translateY(-200%); }
.nc-skip:focus-visible { transform: none; }
/* Hébreu : police hébraïque d'abord (la ponctuation de la calligraphie mordait sur les lettres) */
.nc-root[dir='rtl'] { --nc-script: 'Frank Ruhl Libre', 'Times New Roman', serif; }
.nc-root[dir='rtl'] .nc-invitation p, .nc-root[dir='rtl'] .nc-rsvp p, .nc-root[dir='rtl'] .nc-hint { unicode-bidi: plaintext; text-align: right; }
.nc-root *, .nc-root *::before, .nc-root *::after { box-sizing: border-box; }
.nc-root p, .nc-root figure { margin: 0; }
.nc-root a { color: inherit; }
.nc-root a:focus-visible, .nc-root button:focus-visible, .nc-root input:focus-visible, .nc-root textarea:focus-visible, .nc-root select:focus-visible, .nc-root [tabindex]:not([tabindex='-1']):focus-visible { outline: 2px solid #a47760; outline-offset: 4px; }
.nc-root h2:focus { outline: none; }
.nc-root [id^='nc-'] { scroll-margin-top: 72px; }
.nc-page { /* container ici et non sur la racine : sinon Safari ancre le bouton musique (fixed) dessus */
  container-type: inline-size; position: relative; isolation: isolate; overflow: clip;
  background: radial-gradient(ellipse at 86% 12%, #ecd3c780 0, transparent 37%), radial-gradient(ellipse at 1% 72%, #eedacf 0, transparent 46%),
    repeating-linear-gradient(120deg, #8e674b04 0 1px, transparent 1px 5px), var(--nc-ivory);
}
.nc-day, .nc-nav-links a { font: 640 .7rem/1.45 var(--nc-sans); letter-spacing: .11em; text-transform: uppercase; }
.nc-hint { font: 400 .76rem/1.43 var(--nc-sans); color: #645046; white-space: pre-line; overflow-wrap: anywhere; }
.nc-root h1, .nc-root h2 { font: italic 400 clamp(2.4rem, 7.2cqw, 4.25rem)/1.07 var(--nc-script); margin: .14em 0 .28em; letter-spacing: -.052em; color: var(--nc-brown); overflow-wrap: break-word; text-wrap: balance; }
.nc-root:lang(he) h1, .nc-root:lang(he) h2, .nc-root:lang(he) h3, .nc-root:lang(he) em { font-style: normal; letter-spacing: 0; }
.nc-verse { font: 1.09rem/1.46 'Frank Ruhl Libre', 'Times New Roman', serif; color: #765346; }

/* Barre du haut */
.nc-nav { position: sticky; z-index: 5; top: 0; background: #f9eee2f7; border-bottom: 1px solid #b08c7370; }
.nc-nav-row { width: min(calc(100% - 2rem), 1120px); margin-inline: auto; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .68rem 0; }
.nc-brand { font: italic 1.24rem/1.53 var(--nc-script); text-decoration: none; white-space: nowrap; color: var(--nc-brown); min-width: 0; overflow: hidden; text-overflow: ellipsis; padding-inline: 2px 8px; }
.nc-nav-links { display: flex; gap: clamp(.65rem, 3cqw, 2rem); flex: none; }
/* Zone à toucher de 44 px sans changer la place du texte (marges négatives) */
.nc-nav-links a { text-decoration: none; display: inline-flex; align-items: center; min-height: 44px; padding-inline: .35rem; margin-block: -.6rem; margin-inline: -.35rem; }
.nc-nav-links a:hover { text-decoration: underline; text-underline-offset: .35em; }

.nc-ornament { display: flex; gap: .45rem; align-items: center; justify-content: flex-start; color: #8f6452; font: 400 1.12rem/1.1 Georgia, serif; margin: .3rem 0 .5rem; }
.nc-ornament::before, .nc-ornament::after { content: ''; width: 2.5rem; height: 1px; background: linear-gradient(90deg, transparent, currentColor); opacity: .62; }
.nc-ornament::after { transform: rotate(180deg); }

/* Accueil */
.nc-cover { isolation: isolate; position: relative; }
.nc-cover::before {
  content: ''; position: absolute; inset: 0 0 -2.75rem; z-index: -3;
  background: linear-gradient(90deg, #f8eddfce, #f3e3d386 40%, #f0ded448 72%, #f1e4d780), url('${ART}/silk.webp') center 47% / cover;
  -webkit-mask-image: linear-gradient(to bottom, #000 0 75%, transparent 100%); mask-image: linear-gradient(to bottom, #000 0 75%, transparent 100%);
}
.nc-cover-spread {
  position: relative; width: min(calc(100% - 4.5rem), 1070px); margin-inline: auto; display: grid; grid-template-columns: minmax(0, 1.04fr) minmax(0, .96fr);
  align-items: center; gap: clamp(1rem, 5cqw, 4rem); padding: clamp(3rem, 7cqw, 6.35rem) 0 clamp(3rem, 7.2cqw, 6.45rem);
}
.nc-cover-copy { text-align: start; isolation: isolate; min-width: 0; }
.nc-cover-copy .nc-ornament { margin: .45rem 0 .72rem; }
.nc-cover-copy .nc-ornament::before { width: 1.8rem; }
.nc-cover-copy .nc-ornament::after { width: 3.8rem; }
.nc-cover-copy > .nc-verse { text-align: left; }
.nc-root[dir='rtl'] .nc-cover-copy > .nc-verse { text-align: right; }
.nc-root .nc-cover h1 { font-size: min(clamp(4.05rem, 8cqw, 7.65rem), calc(min(41cqw, 530px) / (var(--nc-len, 8) * .47))); line-height: .94; margin: .14em 0 .18em; letter-spacing: -.07em; }
.nc-first-name, .nc-second-name { display: block; }
.nc-cover h1 i { font-size: .51em; margin-inline-end: -.1em; color: #9a6050; }
.nc-cover .nc-day { color: #644235; }
.nc-cover .nc-verse { color: #6e493d; }
.nc-cover-date { display: inline-flex; align-items: center; gap: .55rem; border-top: 1px solid #a477606c; padding-top: .7rem; margin: .5rem 0 .18rem !important; }
.nc-cover-date::before { content: ''; width: .29rem; height: .29rem; flex: none; transform: rotate(45deg); background: #a66b58; }

/* Enveloppe */
.nc-pearls { position: absolute; pointer-events: none; background: url('${ART}/pearls.webp') center / contain no-repeat; z-index: -1; }
.nc-opening-art { position: relative; text-align: center; isolation: isolate; min-width: 0; }
.nc-pearl-cover { width: min(120%, 625px); aspect-ratio: 1.65; top: -34%; right: -17%; transform: rotate(-12deg); opacity: .91; }
.nc-stationery { position: relative; width: min(94%, 440px); aspect-ratio: 1.56; margin: .6rem auto 0; transform: rotate(-5deg); isolation: isolate; }
.nc-envelope { position: absolute; inset: 15% 0 1%; z-index: 2; perspective: 700px; background: #d9c0ad; box-shadow: 0 26px 42px #57312b37, 0 5px 8px #69433524; border: 1px solid #9c746470; }
.nc-envelope-liner, .nc-envelope-pocket, .nc-envelope-flap { position: absolute; display: block; inset: 0; }
.nc-envelope-liner { background: repeating-linear-gradient(39deg, #d9baabd6 0 1px, #fff0e168 1px 12px), linear-gradient(120deg, #ead3c6, #f3e3d5); clip-path: polygon(0 0, 100% 0, 55% 78%, 50% 82%, 45% 78%); transform-origin: top; transition: transform .65s ease; }
.nc-envelope-pocket { background: repeating-linear-gradient(62deg, #9973600b 0 1px, transparent 1px 4px), linear-gradient(146deg, #fff5e4 0 33%, #ecdbca 34% 64%, #e1cbb9 65%, #f7ecdd 100%); clip-path: polygon(0 0, 50% 63%, 100% 0, 100% 100%, 0 100%); }
.nc-envelope-flap { background: repeating-linear-gradient(61deg, #fffdfa20 0 1px, transparent 1px 4px), linear-gradient(148deg, #fff5e7, #e9d8c6 87%); clip-path: polygon(0 0, 100% 0, 53% 61%, 50% 64%, 47% 61%); transform-origin: top; transition: transform .65s ease, opacity .36s ease; filter: drop-shadow(0 3px 4px #6f48384a); }
.nc-letter {
  position: absolute; z-index: 1; left: 15%; bottom: 12%; width: 70%; height: 72%; opacity: 0; transform: translateY(17%);
  display: grid; align-content: start; justify-items: center; gap: .5rem; padding: clamp(.65rem, 2.1cqw, 1.3rem) .9rem .3rem; background: #fff9ee; border: 1px solid var(--nc-line);
  outline: 1px solid #bf9c8091; outline-offset: -6px; color: var(--nc-brown); box-shadow: 0 8px 18px #3e291f24; transition: opacity .32s ease, transform .6s ease;
}
.nc-letter em { font: italic clamp(1.13rem, 4cqw, 2rem)/1.2 var(--nc-script); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; padding-inline: 6px 10px; }
.nc-wax {
  position: absolute; z-index: 3; left: 50%; bottom: 33%; transform: translate(-50%, 50%); width: clamp(3.1rem, 9cqw, 4.7rem); aspect-ratio: 1; padding: 0; cursor: pointer;
  border-radius: 49% 53% 47% 54% / 49% 47% 53% 50%; border: 2px solid #9e6248; color: #573221;
  background: radial-gradient(circle at 34% 22%, #f5c69c 0, #e5af88 30%, #bb7c5c 65%, #96543b 97%);
  box-shadow: inset 0 0 0 2px #c38b6c, inset 0 0 0 4px #e6af8a, inset 0 0 0 5px #8e503887, 0 9px 16px #63332266;
  font: italic 1.32rem/1 var(--nc-script); transition: transform .5s ease; -webkit-tap-highlight-color: transparent;
}
.nc-wax > .nc-wax-logo { width: 78%; height: 78%; margin: auto; transform: none; }
.nc-wax > span:not(.nc-wax-logo) { display: inline-block; white-space: nowrap; transform: translateX(-3%); }
.nc-wax::after { content: ''; position: absolute; inset: .48rem; border: 1px dotted #8f5039b5; border-radius: 49%; pointer-events: none; }
.nc-wax i { font-size: .53em; vertical-align: .12em; }
.nc-wax:hover { filter: brightness(1.12); }
.nc-stationery.is-open .nc-envelope-liner { transform: rotateX(180deg) scaleY(.55); }
.nc-stationery.is-open .nc-envelope-flap { transform: rotateX(180deg); opacity: 0; }
.nc-stationery.is-open .nc-letter { opacity: 1; z-index: 3; transform: translateY(-56%) rotate(-1deg); clip-path: inset(0 0 44% 0); }
.nc-stationery.is-open .nc-wax { transform: translate(24%, 83%) rotate(9deg) scale(.8); }
/* Page 1 : l'ouverture seule, sur la soie, à la hauteur de l'écran */
.nc-gate { min-height: var(--ia-vh, 100svh); display: grid; place-items: center; padding: 2rem 0; }
.nc-gate::before { content: ''; position: absolute; inset: 0; z-index: -3; background: linear-gradient(90deg, #f8eddfb0, #f3e3d370 50%, #f1e4d780), url('${ART}/silk.webp') center / cover; }
.nc-gate .nc-opening-art { width: min(calc(100% - 2.5rem), 560px); }
.nc-gate .nc-stationery { width: min(100%, 480px); }
/* Page 2 : le faire-part apparaît en fondu une fois l'enveloppe ouverte */
.nc-entered { animation: nc-enter .7s ease both; }
@keyframes nc-enter { from { opacity: 0; } to { opacity: 1; } }
.nc-cover-label { position: relative; z-index: 4; margin: .92rem auto 0 !important; font-size: .7rem !important; }
.nc-opening-accent { position: absolute; z-index: 3; pointer-events: none; right: -3%; bottom: -1%; width: 32%; aspect-ratio: 1.26; background: url('${ART}/shells.webp') center / contain no-repeat; transform: rotate(-9deg); filter: drop-shadow(0 7px 4px #6e50302b); }

/* Chers proches + calendrier */
.nc-note-spread { width: min(calc(100% - 4.6rem), 950px); margin: -.15rem auto 0; position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .85fr); align-items: center; gap: clamp(1.45rem, 6cqw, 5.25rem); padding: clamp(2rem, 4cqw, 3.8rem) 0 clamp(2.2rem, 5cqw, 4.4rem); }
.nc-note-spread.is-single { grid-template-columns: minmax(0, 1fr); }
.nc-invitation { text-align: start; }
.nc-invitation p { margin: .44rem 0; max-width: 31rem; white-space: pre-line; overflow-wrap: break-word; }
.nc-invitation .nc-family { color: #775446; }
.nc-families { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: .4rem 1.4rem; max-width: 31rem; margin: .5rem 0 .8rem; color: #775446; font-size: .98rem; line-height: 1.35; }
.nc-families p { margin: .12rem 0; }
.nc-families > div + div { border-inline-start: 1px solid var(--nc-line); padding-inline-start: 1.4rem; }
.nc-invitation .nc-signature { margin: .95rem 0 0; font: italic 1.76rem/1.35 var(--nc-script); color: var(--nc-brown); }
.nc-invitation .nc-verse { margin: .15rem 0 0; text-align: left; }
.nc-calendar-section { position: relative; isolation: isolate; text-align: center; }
.nc-calendar-section::before { content: ''; position: absolute; inset: -.85rem -1.05rem -.8rem; z-index: -1; background: radial-gradient(ellipse, #fffbf0e2 0, #fdf2e6a1 48%, transparent 76%); }
.nc-root .nc-calendar-section h2 { font-size: clamp(1.95rem, 5.4cqw, 3.1rem); }
.nc-calendar { border-collapse: collapse; table-layout: fixed; margin: 1rem auto .4rem; width: min(100%, 345px); border-block: 1px solid #b3846f; font-size: 1.01rem; font-variant-numeric: lining-nums tabular-nums; }
.nc-calendar th, .nc-calendar td { padding: .22rem .15rem; text-align: center; }
.nc-calendar th { padding-block: .32rem; color: #735547; font-size: .74rem; font-weight: 600; border-bottom: 1px solid var(--nc-line); }
.nc-calendar-day { display: grid; place-items: center; margin: auto; width: 2.5rem; min-height: 44px; background: #f0d1bf; border: 1px solid #9a5d49; box-shadow: 0 0 0 2px #f7e9da inset; border-radius: 50%; font-weight: 600; text-decoration: none; }
.nc-calendar-section .nc-btn { margin-top: .65rem; }

.nc-btn { display: inline-flex; justify-content: center; align-items: center; min-height: 43px; background: var(--nc-btn); color: #fff4e5; border: 1px solid var(--nc-btn); padding: .52rem .88rem; font: 640 .7rem/1.35 var(--nc-sans); letter-spacing: .085em; text-transform: uppercase; text-decoration: none; }
.nc-root a.nc-btn.is-secondary { background: transparent; color: #5f4137; border-color: #a47d646e; }
.nc-ev-links { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .5rem; }
.nc-ev-links .nc-btn { min-height: 38px; padding: .35rem .7rem; font-size: .62rem; }
.nc-root a.nc-btn:hover, .nc-calendar-day:hover { background: #9a6b55 !important; color: #fff7e7 !important; }

/* Lieu */
.nc-venue, .nc-programme, .nc-rsvp { width: min(calc(100% - 4.6rem), 950px); margin-inline: auto; border-top: 1px solid var(--nc-line); }
.nc-venue { position: relative; padding: 2.35rem 0 2.85rem; display: grid; grid-template-columns: minmax(0, .73fr) minmax(0, 1.27fr); gap: clamp(1.25rem, 4cqw, 3.3rem); align-items: center; text-align: start; }
.nc-villa { order: 2; width: 100%; aspect-ratio: 1.48; background: url('${ART}/villa.webp') center 55% / cover; mix-blend-mode: multiply; -webkit-mask-image: radial-gradient(ellipse at center, #000 29%, #000e 52%, transparent 73%); mask-image: radial-gradient(ellipse at center, #000 29%, #000e 52%, transparent 73%); }
.nc-villa.is-photo { mix-blend-mode: normal; background-position: center; }
.nc-root .nc-venue h2 { margin-bottom: .26em; }
.nc-venue-name { font-size: 1.52rem; line-height: 1.3; color: var(--nc-brown); overflow-wrap: break-word; }
.nc-venue .nc-day { color: #765648; }
.nc-place + .nc-place { margin-top: 1.2rem; }
.nc-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin: .85rem 0 .65rem; }

/* Programme */
.nc-programme { position: relative; isolation: isolate; padding: 2.65rem 0 3rem; }
.nc-programme-grid { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: clamp(1rem, 5cqw, 4.3rem); align-items: center; text-align: start; }
.nc-programme-grid h2 { max-width: 15rem; }
.nc-timeline { position: relative; width: 100%; max-width: 480px; margin-top: .35rem; }
.nc-timeline ol { list-style: none; margin: 0; padding: 0; padding-inline-start: clamp(4rem, 9cqw, 7.1rem); text-align: start; }
.nc-timeline li { min-height: 4.85rem; display: flex; align-items: center; position: relative; padding: .7rem 0; }
.nc-timeline li > div { min-width: 0; }
.nc-timeline li + li { border-top: 1px solid #b1907538; }
.nc-root .nc-timeline h3 { margin: 0; color: #50352d; font: 500 1.31rem/1.35 var(--nc-serif); letter-spacing: 0; overflow-wrap: break-word; }
.nc-timeline .nc-day { color: #765648; margin: .1rem 0; }
.nc-time { color: #8b5a48; font: italic 1.33rem/1.4 var(--nc-script); }
.nc-pearl-thread { position: absolute; inset-block: 0; inset-inline-start: .2rem; width: clamp(3.9rem, 8cqw, 6rem); pointer-events: none; }
.nc-pearl-thread i { position: absolute; width: .9rem; height: .9rem; border-radius: 50%; transform: translate(-50%, -50%); border: 1px solid #b28067a1; background: radial-gradient(circle at 31% 21%, #fffdfa 1%, #fceada 25%, #e9c2a8 62%, #bd8e75 94%); box-shadow: 0 3px 4px #57322940; opacity: .5; transition: opacity .24s ease; }
.nc-pearl-thread i.is-lit { opacity: 1; filter: brightness(1.08); }
.nc-shell { display: block; margin: .6rem 0 -1rem; width: min(78%, 260px); aspect-ratio: 1.6; background: url('${ART}/shells.webp') center / contain no-repeat; transform: rotate(-9deg); filter: drop-shadow(0 9px 6px #6f4a3522); }

/* Rubriques facultatives remplies par le couple */
.nc-optional { width: min(calc(100% - 4.6rem), 950px); margin-inline: auto; border-top: 1px solid var(--nc-line); padding-bottom: 2.4rem; }
.nc-optional:empty { display: none; }

/* Réponse */
.nc-rsvp { padding: 2.65rem 0 2.75rem; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .94fr); gap: clamp(1.2rem, 5cqw, 4.4rem); align-items: start; text-align: start; }
.nc-form { margin-top: .35rem; }
.nc-form form { display: grid; grid-template-columns: 1fr 1fr; gap: 0 .68rem; max-width: 27rem !important; margin: 0 !important; padding: 0 !important; background: transparent !important; border: 0 !important; box-shadow: none !important; border-radius: 0 !important; }
.nc-form form > * { grid-column: 1 / -1; }
.nc-form form > p:first-child { display: none; }
.nc-form form > p:first-child + label { grid-column: 1; }
.nc-form form > p:first-child + label + label { grid-column: 2; margin-top: 0 !important; }
.nc-form label { font: 400 .98rem/1.45 var(--nc-serif) !important; color: var(--nc-ink); margin-bottom: 0 !important; }
.nc-form input:not([type='radio']):not([type='checkbox']), .nc-form textarea { margin-top: .2rem; padding: .48rem .6rem !important; min-height: 43px; background: #fffaf0 !important; color: var(--nc-ink) !important; border: 1px solid #a47d6491 !important; border-radius: 1px !important; font: 400 1rem/1.5 var(--nc-serif) !important; }
.nc-form form > div { border-top: 0 !important; margin-top: .84rem !important; padding-top: 0 !important; }
.nc-form form > div > p:first-child { display: none; }
.nc-form fieldset { border-top: 1px solid var(--nc-line) !important; margin: 0 0 .7rem !important; padding: .48rem 0 .12rem !important; min-width: 0; }
.nc-form legend { padding-inline-end: .45rem; color: #765648 !important; font: 640 .7rem/1.45 var(--nc-sans) !important; letter-spacing: .11em; text-transform: uppercase; margin: 0 !important; }
.nc-form [role='radiogroup'] { flex-wrap: wrap; gap: .22rem .8rem !important; }
.nc-root[dir='rtl'] .nc-form [role='radiogroup'] { flex-direction: row !important; }
.nc-form [role='radiogroup'] label { min-height: 44px; gap: .35rem !important; }
.nc-form input[type='radio'] { accent-color: #88604d; width: 1.05rem; height: 1.05rem; margin: 0; }
.nc-form [style*='254, 202, 202'], .nc-form [style*='252, 165, 165'] { color: #a2352b !important; }
.nc-form button[type='submit'] { justify-self: start; width: auto !important; min-height: 43px; margin-top: .9rem !important; background: var(--nc-btn) !important; color: #fff4e5 !important; border: 1px solid var(--nc-btn) !important; border-radius: 0 !important; box-shadow: none !important; padding: .52rem .88rem !important; font: 640 .7rem/1.35 var(--nc-sans) !important; letter-spacing: .085em !important; text-transform: uppercase; }
.nc-form .rsvp-success-pop { background: #f1ddcf !important; border: 1px solid var(--nc-line) !important; border-radius: 0 !important; box-shadow: none !important; padding: 1.3rem 1rem !important; }
.nc-form .rsvp-success-pop > p:first-child { display: none; }
.nc-root .nc-form .rsvp-success-title { font-size: 2rem !important; font-weight: 400 !important; color: var(--nc-brown) !important; margin: 0 0 .4rem !important; }

/* Compte à rebours */
.nc-closing { position: relative; isolation: isolate; overflow: clip; padding: 2.35rem 1.6rem 2.4rem; text-align: center; border-top: 1px solid var(--nc-line); }
.nc-closing::before { content: ''; position: absolute; z-index: -2; inset: 0; background: linear-gradient(#fbefdfdd, #f3e2d4be), url('${ART}/silk.webp') center 80% / cover; -webkit-mask-image: linear-gradient(180deg, transparent 0, #000 38%); mask-image: linear-gradient(180deg, transparent 0, #000 38%); }
.nc-closing .nc-ornament { justify-content: center; }
.nc-pearl-closing { width: min(42%, 515px); aspect-ratio: 1.6; left: -5%; bottom: -32%; opacity: .94; transform: rotate(-15deg); }
.nc-count { display: grid; grid-template-columns: repeat(4, 1fr); margin: 1rem auto 1.15rem; max-width: 21rem; gap: .3rem; font-variant-numeric: lining-nums tabular-nums; }
.nc-count div + div { border-inline-start: 1px solid var(--nc-line); }
.nc-count strong { display: block; color: var(--nc-brown); font-size: clamp(1.75rem, 4.5cqw, 2.52rem); font-weight: 400; line-height: 1; }
.nc-count span { display: block; font: 600 .66rem/1.53 var(--nc-sans); letter-spacing: .02em; text-transform: uppercase; color: #6b5549; margin: .35rem 0 0; }
.nc-back { display: inline-flex; align-items: center; min-height: 44px; padding: .35rem .7rem; font: 620 .68rem/1.5 var(--nc-sans); text-underline-offset: .28em; }
.nc-back:hover { color: var(--nc-btn); text-decoration-thickness: 2px; }
.nc-music { position: fixed; z-index: 20; inset-inline-end: max(16px, env(safe-area-inset-right), env(safe-area-inset-left)); bottom: calc(16px + env(safe-area-inset-bottom)); }

@container (max-width: 700px) {
  .nc-cover-spread { width: calc(100% - 2rem); grid-template-columns: minmax(0, 1fr); gap: .7rem; padding: 2.4rem 0 1.8rem; }
  .nc-cover-copy, .nc-cover-copy > .nc-verse, .nc-root[dir='rtl'] .nc-cover-copy > .nc-verse, .nc-invitation .nc-verse { text-align: center; }
  .nc-root .nc-cover h1 { font-size: min(clamp(3rem, 12.5cqw, 5.35rem), calc(88cqw / (var(--nc-len, 8) * .47))); margin: .1em 0 .12em; }
  .nc-first-name, .nc-second-name { display: inline-block; }
  .nc-ornament, .nc-cover-copy .nc-ornament { justify-content: center; margin: .3rem auto .5rem; }
  .nc-cover-date { margin: .2rem 0 .13rem !important; padding-top: .46rem; }
  .nc-stationery { width: min(71%, 350px); margin: .1rem auto 0; }
  .nc-pearl-cover { width: 67%; right: -15%; top: -21%; opacity: .85; }
  .nc-opening-accent { width: 26%; right: 1%; bottom: -1%; }
  .nc-note-spread, .nc-programme-grid, .nc-rsvp, .nc-venue { grid-template-columns: minmax(0, 1fr); gap: .9rem; text-align: center; }
  .nc-note-spread, .nc-venue, .nc-programme, .nc-rsvp, .nc-optional { width: calc(100% - 2.1rem); }
  .nc-note-spread { padding: 1.45rem 0 1.75rem; }
  .nc-invitation { text-align: center; }
  .nc-invitation p, .nc-families { margin-inline: auto; }
  .nc-root[dir='rtl'] .nc-invitation p, .nc-root[dir='rtl'] .nc-rsvp > div:first-child p, .nc-root[dir='rtl'] .nc-venue .nc-hint { text-align: center; }
  .nc-invitation p { margin-block: .4rem; }
  .nc-families p { margin-block: .12rem; }
  .nc-venue, .nc-programme, .nc-rsvp { padding-block: 1.65rem 1.95rem; }
  .nc-villa { width: min(100%, 480px); margin: -.5rem auto 0 !important; order: -1; aspect-ratio: 1.9; }
  .nc-actions { justify-content: center; }
  .nc-venue .nc-hint { max-width: 22rem; margin: auto; }
  .nc-programme-grid h2 { max-width: none; }
  .nc-shell { width: 105px; margin: .3rem auto .1rem; }
  .nc-timeline { margin: auto; }
  .nc-timeline ol { padding-inline-start: 5rem; }
  .nc-timeline li { min-height: 4.2rem; }
  .nc-pearl-thread { width: 4.15rem; }
  .nc-form { width: 100%; max-width: 27rem; margin: .1rem auto 0; }
  .nc-form button[type='submit'] { justify-self: center; }
}
@container (max-width: 540px) {
  .nc-nav-row { gap: .6rem; }
  .nc-nav-links { gap: .49rem; }
  .nc-nav-links a { font-size: .62rem; letter-spacing: .035em; padding-inline: .2rem; margin-inline: -.2rem; }
  .nc-brand { font-size: 1.08rem; }
}
@media (prefers-reduced-motion: reduce) { .nc-root *, .nc-root *::before, .nc-root *::after { transition: none !important; } }
`;

/** Bat Mitsva : tout le décor en lavande et prune ; les coquillages suivent */
const NC_BAT_CSS = `${recolor(NC_CSS)}
.nc-root.is-bat .nc-shell, .nc-root.is-bat .nc-opening-accent { filter: hue-rotate(${BAT_HUE_SHIFT}deg) saturate(.85) drop-shadow(0 8px 5px #4a35602b); }
/* La soie de l'accueil et de la fin, et le dessin du lieu, passent aussi en lavande :
   on garde ici le voile d'origine pour que toute la couche tourne d'un seul bloc. */
.nc-root.is-bat .nc-cover::before {
  background: linear-gradient(90deg, #f8eddfce, #f3e3d386 40%, #f0ded448 72%, #f1e4d780), url('${ART}/silk.webp') center 47% / cover;
  filter: hue-rotate(${BAT_HUE_SHIFT}deg) saturate(.8);
}
.nc-root.is-bat .nc-closing::before {
  background: linear-gradient(#fbefdfdd, #f3e2d4be), url('${ART}/silk.webp') center 80% / cover;
  filter: hue-rotate(${BAT_HUE_SHIFT}deg) saturate(.8);
}
.nc-root.is-bat .nc-villa:not(.is-photo) { filter: hue-rotate(${BAT_HUE_SHIFT}deg) saturate(.7); }
`;
