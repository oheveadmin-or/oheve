/**
 * GrenatTemplate — faire-part « La Lettre Grenat » (style `faire-part-grenat`),
 * proposé aux Bat Mitsva seulement.
 *
 * Ouverture : sur un fond de soie crème, une enveloppe grenat fermée par un
 * sceau de cire frappé d'un papillon, un bouquet de marguerites, un timbre et
 * un papillon qui volette. On touche le sceau : il se détache, le rabat
 * s'ouvre et la lettre aux bords festonnés sort de l'enveloppe. Ensuite :
 * « La fête » (date, lieu, programme dépliable), « Un vœu » (une capsule du
 * temps : l'invité écrit un mot pour ses vingt ans, joint à sa réponse), la
 * réponse, puis le pied de page qui referme l'invitation.
 *
 * Les rubriques vides n'apparaissent pas. Tailles en `cqw` (container
 * queries) : le même code sert dans l'aperçu iPhone du builder.
 */
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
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
import { Butterfly, Daisy, Garland, GrenatSeal, LeafSprig, MiniDaisyDefs, Rosette, scallopBorder, Stamp, vineTile } from './grenatArt';

/** Une Bat Mitsva à douze ans : la capsule du temps se relit à vingt ans */
const YEARS_TO_TWENTY = 8;

const STR = {
  fr: {
    locale: 'fr-FR',
    my: (label: string) => `Ma ${label}`,
    touch: 'Touchez le sceau',
    openAria: (name: string) => `Touchez le sceau de cire pour ouvrir la lettre${name ? ` de ${name}` : ''}.`,
    letterAria: (name: string) => (name ? `La lettre de ${name}` : 'La lettre'),
    bsd: 'בס״ד',
    twelve: 'Aujourd’hui, j’ai douze ans.',
    withParents: 'Avec mes parents,',
    invite: 'je vous invite à partager cette joie.',
    inviteAlone: 'Je vous invite à partager cette joie.',
    nav: { party: 'La fête', wish: 'Un vœu', reply: 'Répondre' },
    navLabel: 'Sommaire de l’invitation',
    readMore: 'Lire la suite',
    party: 'La fête',
    seeArea: 'Voir le quartier',
    agenda: 'Ajouter à l’agenda',
    wishKicker: 'Ma capsule du temps',
    wishTitle: ['Pour mes', 'vingt ans'],
    wishIntro: 'Écrivez-moi une phrase à relire dans huit ans. Elle partira avec votre réponse, et mes parents la garderont avec les souvenirs de ma Bat Mitsva.',
    dear: (name: string, year: number | null) => (name ? `Chère ${name}${year ? ` de ${year}` : ''},` : year ? `Pour ${year},` : 'Pour mes vingt ans,'),
    placeholder: 'J’espère que tu…',
    fold: 'Plier mon petit mot',
    emptyNote: 'Écrivez d’abord votre petit mot.',
    folded: 'Votre petit mot est plié.',
    foldedHint: 'Il partira avec votre réponse.',
    unfold: 'Le relire',
    attached: (year: number | null) => (year ? `Votre mot pour ${year} est joint à votre réponse.` : 'Votre petit mot est joint à votre réponse.'),
    noteInMessage: (year: number | null) => `Capsule du temps${year ? ` (${year})` : ''} : `,
    reply: (name: string) => (name ? `Un mot pour ${name}` : 'Votre réponse'),
    joy: 'בשמחות',
    close: 'Refermer l’invitation',
  },
  he: {
    locale: 'he-IL',
    my: () => 'בת המצווה שלי',
    touch: 'געו בחותם',
    openAria: (name: string) => `געו בחותם השעווה כדי לפתוח את המכתב${name ? ` של ${name}` : ''}.`,
    letterAria: (name: string) => (name ? `המכתב של ${name}` : 'המכתב'),
    bsd: 'בס״ד',
    twelve: 'היום אני בת שתים עשרה.',
    withParents: 'יחד עם הוריי,',
    invite: 'אני מזמינה אתכם לשמוח איתי.',
    inviteAlone: 'אני מזמינה אתכם לשמוח איתי.',
    nav: { party: 'החגיגה', wish: 'משאלה', reply: 'אישור הגעה' },
    navLabel: 'תפריט ההזמנה',
    readMore: 'להמשך',
    party: 'החגיגה',
    seeArea: 'לצפייה במפה',
    agenda: 'הוספה ליומן',
    wishKicker: 'קפסולת הזמן שלי',
    wishTitle: ['לגיל', 'עשרים'],
    wishIntro: 'כתבו לי משפט שאקרא בעוד שמונה שנים. הוא יישלח עם אישור ההגעה שלכם, והוריי ישמרו אותו עם המזכרות מבת המצווה.',
    dear: (name: string, year: number | null) => (name ? `${name} היקרה${year ? ` של ${year}` : ''},` : year ? `לשנת ${year},` : 'לגיל עשרים,'),
    placeholder: 'אני מקווה ש…',
    fold: 'לקפל את הפתק',
    emptyNote: 'כתבו קודם את הפתק.',
    folded: 'הפתק שלכם מקופל.',
    foldedHint: 'הוא יישלח עם אישור ההגעה.',
    unfold: 'לקרוא שוב',
    attached: (year: number | null) => (year ? `הפתק שלכם ל־${year} מצורף לתשובה.` : 'הפתק שלכם מצורף לתשובה.'),
    noteInMessage: (year: number | null) => `קפסולת הזמן${year ? ` (${year})` : ''}: `,
    reply: () => 'אישור הגעה',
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
    `UID:grenat-${at(minutes)}-${encodeURIComponent(title).length}@oheve`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${at(minutes)}`, `DTEND:${at(minutes + 300)}`, `SUMMARY:${clean(title)}`,
    place ? `LOCATION:${clean(place)}` : '', 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.filter((l, i) => l || i === lines.length - 1).join('\r\n'))}`;
}

/** « Lyon 6e » : le « e » / « er » des arrondissements passe en exposant */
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

const SCALLOP = scallopBorder();
const VINE = vineTile();

/* ── Ouverture : enveloppe grenat et sceau ───────────────────────────────── */

function Opening({ kicker, name, nameHe, dateText, S, leaving, onOpen }: {
  kicker: string; name: string; nameHe: string; dateText: string; S: Strings; leaving: boolean; onOpen: () => void;
}) {
  return (
    <div className={`gr-cover${leaving ? ' is-leaving' : ''}`}>
      <div className="gr-column">
        <button type="button" className="gr-scene" aria-label={S.openAria(name)} onClick={onOpen}>
          <Butterfly className="gr-fly" flutter />
          <span className="gr-peek" aria-hidden>
            <LeafSprig className="gr-peek-sprig" />
            <LeafSprig className="gr-peek-sprig is-low" count={5} />
          </span>
          <Stamp className="gr-stamp" />
          <span className="gr-env" aria-hidden>
            <span className="gr-env-back" />
            <span className="gr-env-sheet" style={{ borderImageSource: SCALLOP }}>
              <Garland className="gr-env-garland" />
            </span>
            <span className="gr-env-front">
              <svg className="gr-env-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M0 100 L50 50 L100 100" />
              </svg>
            </span>
            <span className="gr-env-flap">
              <svg className="gr-env-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
                <path d="M0 0 L50 92 L100 0" />
              </svg>
              <Rosette className="gr-rosette is-l" />
              <Rosette className="gr-rosette is-r" />
              <span className="gr-env-kicker">{kicker}</span>
            </span>
            <span className="gr-env-text">
              {name ? <span className="gr-env-name" translate="no" style={{ '--gr-unit': nameUnit(name) } as CSSProperties}>{breakAtHyphen(name)}</span> : null}
              {nameHe ? <span className="gr-env-he" lang="he" dir="rtl" translate="no">{nameHe}</span> : null}
              {dateText ? <span className="gr-env-date">{dateText}</span> : null}
            </span>
          </span>
          <GrenatSeal className="gr-cover-seal" />
          <span className="gr-bouquet" aria-hidden>
            <svg className="gr-stems" viewBox="0 0 100 100" aria-hidden>
              <path d="M28 40 C40 60 52 78 70 100 M50 30 C54 55 60 78 72 100 M74 46 C74 66 74 82 76 100" />
            </svg>
            <Daisy className="gr-daisy is-a" seed={3} />
            <Daisy className="gr-daisy is-b" seed={9} petals={16} />
            <Daisy className="gr-daisy is-c" seed={14} petals={15} />
          </span>
          <Daisy className="gr-daisy is-ground" seed={21} petals={16} />
          <span className="gr-touch">{S.touch}</span>
        </button>
      </div>
    </div>
  );
}

/* ── Un vœu : la capsule du temps ────────────────────────────────────────── */

function Capsule({ S, dear, note, setNote, folded, setFolded }: {
  S: Strings; dear: string; note: string; setNote: (v: string) => void; folded: boolean; setFolded: (v: boolean) => void;
}) {
  const [warn, setWarn] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const unfoldRef = useRef<HTMLButtonElement>(null);
  const fold = () => {
    if (!note.trim()) {
      setWarn(true);
      areaRef.current?.focus();
      return;
    }
    setWarn(false);
    setFolded(true);
    window.requestAnimationFrame(() => unfoldRef.current?.focus({ preventScroll: true }));
  };
  const unfold = () => {
    setFolded(false);
    window.requestAnimationFrame(() => areaRef.current?.focus({ preventScroll: true }));
  };
  if (folded) {
    return (
      <div className="gr-note is-folded" aria-live="polite">
        <span className="gr-note-env" aria-hidden>
          <GrenatSeal className="gr-note-seal" seed={9} />
        </span>
        <p className="gr-note-done">{S.folded}</p>
        <p className="gr-note-hint">{S.foldedHint}</p>
        <button ref={unfoldRef} type="button" className="gr-link" onClick={unfold}>{S.unfold}</button>
      </div>
    );
  }
  return (
    <div className="gr-note">
      <label className="gr-note-dear" htmlFor="gr-note-text">{dear}</label>
      <textarea
        id="gr-note-text"
        ref={areaRef}
        className="gr-note-text"
        value={note}
        onChange={(e) => { setNote(e.target.value); if (warn) setWarn(false); }}
        placeholder={S.placeholder}
        rows={4}
        maxLength={600}
        dir="auto"
        aria-describedby={warn ? 'gr-note-warn' : undefined}
        aria-invalid={warn || undefined}
      />
      {warn ? <p id="gr-note-warn" className="gr-note-warn" role="alert">{S.emptyNote}</p> : null}
      <button type="button" className="gr-link gr-note-fold" onClick={fold}>{S.fold}</button>
    </div>
  );
}

/* ── Modèle ───────────────────────────────────────────────────────────────── */

export function GrenatTemplate({ site }: WeddingTemplateProps) {
  const he = site.language === 'he';
  const S = STR[he ? 'he' : 'fr'] as Strings;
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
  const dayNum = date ? String(date.getDate()) : '';
  const monthName = date ? date.toLocaleDateString(S.locale, { month: 'long' }) : '';
  const yearNum = date ? date.getFullYear() : null;
  const hebrewDate = date ? hebrewDateFromIso(site.date)?.he ?? '' : '';
  const time = site.time && parseEventTime(site.time) !== null ? prettyTime(site.time, he) : '';

  const { ceremony, reception } = weddingPlaces(site);
  const venue = ceremony ?? reception;
  const city = site.city?.trim() || '';
  const placeLine = [city, time].filter(Boolean);

  const columns = getFamilyColumns(site);
  const parents = columns.flatMap((col) => col.lines);
  const familyText = c?.texts?.familyText?.trim();
  // Phrases de l'étape « Textes » : toutes affichées (vider une case la retire)
  const phrase = (k: 'thanks' | 'invitation' | 'reception' | 'memorial' | 'dressCode') =>
    (he && c?.invitationTexts?.[k]?.he?.trim()) || c?.invitationTexts?.[k]?.fr?.trim() || '';
  const dressCode = phrase('dressCode') || c?.dressCode?.text?.trim() || '';
  const thanksText = phrase('thanks');
  const inviteText = phrase('invitation');
  const receptionText = phrase('reception');
  const memorialText = phrase('memorial') || c?.texts?.memorialText?.trim() || '';
  const custom = !!(thanksText || inviteText);
  const verse = c?.hebrewQuote?.trim() ?? '';
  const logo = chosenLogo(site);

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

  const form = site.rsvpForm ?? createDefaultRSVPForm(site.id, label);

  const optional: WeddingSite = useMemo(
    () => ({ ...site, sections: { ...site.sections, hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false } }),
    [site],
  );
  const surface = () => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: '0.2rem 0' });

  // Capsule du temps : le mot plié part avec la réponse (champ « message »)
  const twentyYear = yearNum ? yearNum + YEARS_TO_TWENTY : null;
  const [note, setNote] = useState('');
  const [folded, setFolded] = useState(false);
  const attachedNote = folded && note.trim() ? `${S.noteInMessage(twentyYear)}${note.trim()}` : '';

  const rootRef = useRef<HTMLDivElement>(null);
  const isPublicPage = () => !rootRef.current?.closest('.iphone-scroll');
  const opening = t.invitation?.opening !== false;
  const [stage, setStage] = useState<'cover' | 'leaving' | 'open'>(opening ? 'cover' : 'open');
  const timer = useRef(0);
  // Aperçu du builder (non cliquable) : la lettre s'affiche ouverte pour que la
  // famille voie ce qu'elle écrit ; « ▶ Voir l'ouverture » rejoue l'enveloppe (.is-replay).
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
      window.requestAnimationFrame(() => document.getElementById('gr-title')?.focus({ preventScroll: true }));
    }, quick ? 0 : 2100);
  };
  const close = () => {
    setStage('cover');
    scrollTop();
    window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>('.gr-scene')?.focus({ preventScroll: true }));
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
    meta.content = '#742637';
    return () => { meta.content = before; };
  }, []);

  const hasParty = !!venue || events.length > 0 || !!date;
  const hasReply = site.sections.rsvp;
  const tabs = [
    hasParty ? { id: 'gr-party', label: S.nav.party } : null,
    hasReply ? { id: 'gr-wish', label: S.nav.wish } : null,
    hasReply ? { id: 'gr-reply', label: S.nav.reply, pill: true } : null,
  ].filter((x): x is { id: string; label: string; pill?: boolean } => !!x);
  const firstSection = tabs[0]?.id;

  const vars = {
    '--gr-ink': t.textColor || '#6b1f31',
    '--gr-btn': t.primaryColor || '#742637',
    // Polices changées à l'étape « Style » (l'hébreu garde la sienne)
    ...(!he && chosenFont(t, 'fontFamily') ? { '--gr-serif': `${chosenFont(t, 'fontFamily')}, Georgia, serif` } : {}),
    ...(!he && chosenFont(t, 'scriptFontFamily') ? { '--gr-script': `${chosenFont(t, 'scriptFontFamily')}, cursive` } : {}),
  } as CSSProperties;

  return (
    <div className="gr-root" ref={rootRef} dir={he ? 'rtl' : 'ltr'} lang={he ? 'he' : 'fr'} style={vars}>
      <style>{GR_CSS}</style>
      <MiniDaisyDefs />
      {stage !== 'open' ? (
        <Opening kicker={kicker} name={shown} nameHe={he ? '' : nameHe} dateText={dateText} S={S} leaving={stage === 'leaving'} onOpen={open} />
      ) : (
        <main className="gr-page">
          <section className="gr-invite" aria-label={S.letterAria(shown)}>
            <div className="gr-letter" style={{ borderImageSource: SCALLOP }}>
              <span className="gr-vine is-start" aria-hidden style={{ backgroundImage: VINE }} />
              <span className="gr-vine is-end" aria-hidden style={{ backgroundImage: VINE }} />
              <Garland className="gr-garland is-top" />
              <Garland className="gr-garland is-bottom" flip />
              <div className="gr-letter-copy">
                {t.invitation?.bsd !== false ? <p className="gr-bsd" lang="he" dir="rtl">{S.bsd}</p> : null}
                {verse ? <p className="gr-verse" lang="he" dir="rtl">{verse}</p> : null}
                {logo ? (
                  <CoupleLogo
                    svg={tintMonogram(logo, '#6b1f31', '#fbf1e4')}
                    className="gr-logo"
                    style={{ width: `${Math.round(16 + (12 * (Math.min(320, Math.max(96, c?.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }}
                  />
                ) : null}
                <p className="gr-kicker">{kicker}</p>
                <h1 id="gr-title" tabIndex={-1} translate="no" style={{ '--gr-unit': nameUnit(shown || label) } as CSSProperties}>{breakAtHyphen(shown || label)}</h1>
                {site.mainText?.trim() ? <p className="gr-text">{site.mainText.trim()}</p> : null}
                {!custom || parents.length || familyText ? (
                  <p className="gr-text">
                    {custom ? null : <span className="gr-line">{S.twelve}</span>}
                    {parents.length || familyText ? (
                      <>
                        <span className="gr-line">{familyText || !custom ? `${familyText || S.withParents} ` : ''}{parents.map((l, i) => (
                          <span key={i}><em><bdi>{l}</bdi></em>{i < parents.length - 1 ? (i === parents.length - 2 ? (he ? ' ו' : ' et ') : ', ') : custom ? '' : ','}</span>
                        ))}</span>
                        {custom ? null : <span className="gr-line">{S.invite}</span>}
                      </>
                    ) : <span className="gr-line">{S.inviteAlone}</span>}
                  </p>
                ) : null}
                {thanksText ? <p className="gr-text">{thanksText}</p> : null}
                {inviteText ? <p className="gr-text">{inviteText}</p> : null}
                {date ? (
                  <p className="gr-when">
                    <em>{weekday}</em>
                    <span>{dateText}</span>
                  </p>
                ) : null}
                {hebrewDate ? <p className="gr-hebdate" lang="he" dir="rtl">{hebrewDate}</p> : null}
                {placeLine.length ? (
                  <p className="gr-kicker gr-where">
                    {placeLine.map((x, i) => (
                      <span key={i}>{i ? ' · ' : ''}<span className="gr-nowrap"><Ordinal text={x} /></span></span>
                    ))}
                  </p>
                ) : null}
                {receptionText ? <p className="gr-text">{receptionText}</p> : null}
                {memorialText ? <p className="gr-text gr-memorial">{memorialText}</p> : null}
              </div>
            </div>
            {firstSection ? (
              <a className="gr-down" href={`#${firstSection}`} aria-label={S.readMore} onClick={navClick(firstSection)}>
                <svg viewBox="0 0 24 24" aria-hidden><path d="M5 9l7 7 7-7" /></svg>
              </a>
            ) : null}
            <Butterfly className="gr-perch" flutter />
          </section>

          {tabs.length ? (
            <nav className="gr-nav" aria-label={S.navLabel}>
              {tabs.map((tab) => (
                <a key={tab.id} href={`#${tab.id}`} className={tab.pill ? 'is-pill' : undefined} onClick={navClick(tab.id)}>{tab.label}</a>
              ))}
            </nav>
          ) : null}

          {hasParty ? (
            <section className="gr-party" id="gr-party" aria-labelledby="gr-party-title">
              {date ? (
                <div className="gr-datebox">
                  <span className="gr-mini-env" aria-hidden>
                    <GrenatSeal className="gr-mini-seal" seed={13} />
                  </span>
                  <p className="gr-bigdate">
                    <span className="gr-day">{dayNum}</span>
                    <em className="gr-month">{monthName}</em>
                    <span className="gr-year">{yearNum}</span>
                  </p>
                </div>
              ) : null}
              <h2 id="gr-party-title" className="gr-script">{S.party}</h2>
              {venue?.name ? <p className="gr-venue">{venue.name}</p> : null}
              {venue?.address ? <p className="gr-address"><Ordinal text={venue.address} /></p> : null}
              {mapLink || href ? (
                <div className="gr-links">
                  {mapLink ? <a className="gr-link" href={mapLink} target="_blank" rel="noopener noreferrer">{S.seeArea}</a> : null}
                  {href ? <a className="gr-link" href={href} download="invitation.ics">{S.agenda}</a> : null}
                </div>
              ) : null}
              {venue?.description?.trim() ? <p className="gr-note-line">{venue.description.trim()}</p> : null}
              {events.length ? (
                <div className="gr-program">
                  {events.map((ev, i) => {
                    const d = otherDay(ev);
                    const when = prettyTime(ev.time, he);
                    const place = ev.place?.trim() ?? '';
                    const desc = ev.description?.trim() ?? '';
                    const more = !!(d || desc || place);
                    return (
                      <details key={ev.id} className="gr-step" open={i === 0 && more ? true : undefined}>
                        <summary className={more ? undefined : 'is-plain'} onClick={more ? undefined : (e) => e.preventDefault()}>
                          <time>{when}</time>
                          <span className="gr-step-label">{ev.label}</span>
                          {more ? <span className="gr-step-sign" aria-hidden /> : null}
                        </summary>
                        {more ? (
                          <div className="gr-step-body">
                            {d ? <p className="gr-note-line">{capital(d.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long' }))}</p> : null}
                            {desc ? <p>{desc}</p> : null}
                            {place ? <p className="gr-note-line">{place}</p> : null}
                          </div>
                        ) : null}
                      </details>
                    );
                  })}
                </div>
              ) : null}
              {reception && ceremony ? (
                <p className="gr-note-line gr-reception">{reception.name}{reception.address ? ` · ${reception.address}` : ''}</p>
              ) : null}
              {dressCode ? <p className="gr-note-line">{dressCode}</p> : null}
            </section>
          ) : null}

          {hasReply ? (
            <section className="gr-wish" id="gr-wish" aria-labelledby="gr-wish-title">
              <p className="gr-kicker">{S.wishKicker}</p>
              <h2 id="gr-wish-title" className="gr-wish-title">
                <span className="gr-line">{S.wishTitle[0]}</span>
                <em className="gr-line">{S.wishTitle[1]}</em>
              </h2>
              <p className="gr-wish-intro">{S.wishIntro}</p>
              <Capsule S={S} dear={S.dear(shown, twentyYear)} note={note} setNote={setNote} folded={folded} setFolded={setFolded} />
            </section>
          ) : null}

          <div className="gr-optional">{renderOptionalSections(optional, surface as never)}</div>

          {hasReply ? (
            <section className="gr-reply" id="gr-reply" aria-labelledby="gr-reply-title">
              <div className="gr-reply-card">
                <h2 id="gr-reply-title" className="gr-script">{form.title?.trim() || S.reply(shown)}</h2>
                {attachedNote ? <p className="gr-attached">{S.attached(twentyYear)}</p> : null}
                <div className="gr-form">
                  <WeddingRSVPForm site={site} form={form} embedded extraMessage={attachedNote} />
                </div>
              </div>
            </section>
          ) : null}

          <footer className="gr-footer">
            <p lang="he" dir="rtl">{S.joy}</p>
            {opening ? <button type="button" className="gr-close" onClick={close}>{S.close}</button> : null}
            <p className="gr-brand">OHEVE</p>
          </footer>
        </main>
      )}

      <div className="gr-music">
        <PublicMusicButton site={site} color="#742637" background="#fbf1e4" />
      </div>
    </div>
  );
}

export default GrenatTemplate;

/* ── Styles (préfixe .gr-) ────────────────────────────────────────────────── */

const GR_CSS = `
.gr-root {
  --gr-serif: 'EB Garamond', 'Cormorant Garamond', Garamond, Georgia, serif;
  --gr-didone: 'Bodoni Moda', 'GFS Didot', Didot, 'Times New Roman', serif;
  --gr-script: 'Pinyon Script', 'Great Vibes', 'Bodoni Moda', cursive;
  --gr-hebrew: 'Frank Ruhl Libre', 'Times New Roman', serif;
  --gr-wine: #742637; --gr-deep: #4e1424; --gr-cream: #fbf1e4; --gr-peach: #fbeadb; --gr-gold: #f2dcae;
  background: var(--gr-wine); color: var(--gr-ink); font: 400 1.18rem/1.45 var(--gr-serif);
  min-height: var(--ia-vh, 100svh); -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.gr-root *, .gr-root *::before, .gr-root *::after { box-sizing: border-box; }
.gr-root p, .gr-root h1, .gr-root h2, .gr-root h3, .gr-root figure { margin: 0; padding: 0; }
.gr-root a { color: inherit; }
.gr-root a:focus-visible, .gr-root button:focus-visible, .gr-root textarea:focus-visible, .gr-root summary:focus-visible { outline: 2px solid var(--gr-btn); outline-offset: 4px; }
.gr-root h1:focus { outline: none; }
.gr-root sup { font-size: .6em; vertical-align: .55em; line-height: 0; }
.gr-root[dir='rtl'] :is(p, h1, h2, span, em, label) { unicode-bidi: plaintext; }
.gr-root[dir='rtl'] { --gr-serif: 'Frank Ruhl Libre', 'Times New Roman', serif; --gr-didone: 'Frank Ruhl Libre', 'Times New Roman', serif; --gr-script: 'Frank Ruhl Libre', 'Times New Roman', serif; }
.gr-line { display: block; }
.gr-nowrap { white-space: nowrap; }

/* Papillon : battement d'ailes */
.gr-flutter .gr-wing { transform-box: fill-box; animation: gr-flap 2.6s ease-in-out infinite; }
.gr-flutter .gr-wing { transform-origin: 0% 50%; }
.gr-flutter .gr-wing.is-left { animation-name: gr-flap-l; }
@keyframes gr-flap { 0%, 60%, 100% { transform: scaleX(1); } 70% { transform: scaleX(.35); } 80% { transform: scaleX(1); } 88% { transform: scaleX(.55); } }
@keyframes gr-flap-l { 0%, 60%, 100% { transform: scale(-1, 1); } 70% { transform: scale(-.35, 1); } 80% { transform: scale(-1, 1); } 88% { transform: scale(-.55, 1); } }

/* ── Ouverture ── */
.gr-cover {
  position: relative; min-height: var(--ia-vh, 100svh); overflow: hidden; display: flex; justify-content: center;
  background: radial-gradient(ellipse at 50% 40%, #8d3447 0%, #5f1b2c 70%, #4a1322 100%);
}
.gr-column {
  position: relative; display: flex; align-items: center; justify-content: center; width: min(100%, calc(var(--ia-vh, 100svh) * .58));
  min-height: var(--ia-vh, 100svh);
  background:
    linear-gradient(115deg, transparent 0 20%, #ffffff66 30%, transparent 40%),
    linear-gradient(70deg, transparent 0 50%, #ffffff40 60%, transparent 70%),
    linear-gradient(160deg, #e7dacb 0%, #f3ebe0 35%, #e9dfd2 70%, #ddd0c0 100%);
  box-shadow: 0 0 60px #2a0a1366;
}
.gr-scene {
  all: unset; position: relative; display: block; cursor: pointer; container-type: inline-size;
  width: 100%; aspect-ratio: 500 / 860;
}
.gr-scene:focus-visible { outline: 2px solid var(--gr-wine); outline-offset: -6px; }
.gr-fly { position: absolute; right: 7cqw; top: 3cqw; width: 19cqw; transform: rotate(14deg); filter: drop-shadow(0 1.2cqw 1.4cqw #4e142455); animation: gr-drift 7s ease-in-out infinite; transition: transform 1.4s ease, opacity 1s .4s; }
@keyframes gr-drift { 0%, 100% { translate: 0 0; } 50% { translate: -2cqw 2.4cqw; } }

.gr-env { position: absolute; left: 6cqw; top: 22cqw; width: 88cqw; aspect-ratio: 440 / 545; container-type: inline-size; perspective: 900px; }
.gr-env-back { position: absolute; inset: 0; background: linear-gradient(160deg, #5c1828, #42101d); box-shadow: 0 3cqw 6cqw #3a0c1866, 0 .5cqw 1cqw #3a0c1844; }
.gr-env-sheet {
  position: absolute; left: 5cqi; right: 5cqi; top: 4cqi; height: 92%; border: 3.4cqi solid transparent; border-image-slice: 15 fill; border-image-repeat: round;
  border-image-width: 3.4cqi; transition: transform 1.1s cubic-bezier(.45, 0, .2, 1) .85s;
}
.gr-env-garland { position: absolute; left: 6%; width: 88%; top: 6%; }
.gr-env-front {
  position: absolute; inset: 0; clip-path: polygon(0 0, 50% 47%, 100% 0, 100% 100%, 0 100%);
  background:
    linear-gradient(118deg, transparent 0 30%, #ffffff14 40%, transparent 52%),
    linear-gradient(160deg, #8c2c41 0%, #742637 45%, #5e1b2c 100%);
}
.gr-env-lines { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.gr-env-lines path { fill: none; stroke: #f0b9c1; stroke-opacity: .35; stroke-width: 1; vector-effect: non-scaling-stroke; }
.gr-env-flap {
  position: absolute; z-index: 3; left: 0; right: 0; top: 0; height: 51%; transform-origin: 50% 0;
  clip-path: polygon(0 0, 100% 0, 50% 92%);
  background:
    linear-gradient(118deg, transparent 0 34%, #ffffff1e 44%, transparent 56%),
    linear-gradient(170deg, #93304a 0%, #7a2838 60%, #6a2032 100%);
}
.gr-env-back { z-index: 0; } .gr-env-sheet { z-index: 1; } .gr-env-front { z-index: 2; } .gr-env-text { z-index: 4; }
.gr-rosette, .gr-env-kicker { transition: opacity .3s; }
@keyframes gr-flap-open { 0% { transform: rotateX(0); z-index: 3; } 50% { transform: rotateX(90deg); z-index: 3; } 51% { z-index: 0; } 100% { transform: rotateX(180deg); z-index: 0; } }
.gr-rosette { position: absolute; top: 6cqi; width: 15cqi; opacity: .9; }
.gr-rosette.is-l { left: 3cqi; }
.gr-rosette.is-r { right: 3cqi; transform: scaleX(-1); }
.gr-env-kicker { position: absolute; left: 0; right: 0; top: 14cqi; text-align: center; font: 400 3.6cqi/1.3 var(--gr-serif); letter-spacing: .26em; text-transform: uppercase; color: #fbeee3; }
.gr-root[dir='rtl'] .gr-env-kicker { letter-spacing: .04em; font-size: 4.6cqi; }
.gr-env-text { position: absolute; left: 6cqi; right: 6cqi; top: 60%; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 1.4cqi; transition: opacity .5s .2s; }
.gr-env-name { font: 400 min(21cqi, calc(108cqi / var(--gr-unit, 4)))/1.05 var(--gr-script); color: #f6dfae; text-shadow: 0 .4cqi .8cqi #3a0c1866; overflow-wrap: normal; text-wrap: balance; max-width: 100%; }
.gr-env-he { font: 400 6cqi/1.2 var(--gr-hebrew); color: #f6dfae; }
.gr-env-date { font: italic 400 5.6cqi/1.2 var(--gr-serif); color: #fbeee3; }
.gr-cover-seal { position: absolute; left: 36cqw; top: 52cqw; width: 28cqw; filter: drop-shadow(0 1.4cqw 1.6cqw #2a0a1388); transition: transform .7s cubic-bezier(.5, 0, .3, 1), opacity .5s .15s; animation: gr-pulse 3s ease-in-out infinite; }
@keyframes gr-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.04); } }
.gr-touch {
  position: absolute; left: 0; right: 0; top: 149cqw; margin-inline: auto; width: max-content; z-index: 3;
  font: italic 400 5.6cqw/1.2 var(--gr-serif); color: var(--gr-wine); border-bottom: 1px solid currentColor; padding-bottom: .4cqw; animation: gr-breathe 3s ease-in-out infinite;
}
@keyframes gr-breathe { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
.gr-bouquet { position: absolute; left: 62cqw; top: 104cqw; width: 42cqw; aspect-ratio: 1; z-index: 2; transition: transform 1.2s ease, opacity 1s .3s; }
.gr-stems { position: absolute; inset: 0; overflow: visible; }
.gr-stems path { fill: none; stroke: #4c5a36; stroke-width: 1.6; stroke-linecap: round; }
.gr-daisy { position: absolute; filter: drop-shadow(0 .8cqw 1cqw #4e142440); }
.gr-daisy.is-a { left: 14%; top: 0; width: 58%; }
.gr-daisy.is-b { left: -6%; top: 40%; width: 44%; }
.gr-daisy.is-c { left: 52%; top: 46%; width: 38%; }
.gr-daisy.is-ground { left: 52cqw; top: 156cqw; width: 14cqw; transition: opacity .8s; }
.gr-peek {
  position: absolute; left: 40cqw; top: 116cqw; width: 54cqw; height: 26cqw; transform: rotate(-11deg);
  background: linear-gradient(170deg, #fbf4ea, #efe2d2); box-shadow: 0 1.4cqw 2.6cqw #4e142433; transition: transform 1.2s ease, opacity 1s .3s;
}
.gr-peek-sprig { position: absolute; left: 6%; top: 34%; width: 52%; }
.gr-peek-sprig.is-low { left: 46%; top: 50%; width: 42%; transform: rotate(-12deg); }
.gr-stamp { position: absolute; left: 8cqw; top: 138cqw; width: 17cqw; transform: rotate(-7deg); filter: drop-shadow(0 .8cqw 1.2cqw #4e142440); transition: transform 1.2s ease, opacity 1s .3s; }

.gr-cover.is-leaving .gr-cover-seal { animation: none; transform: translateY(-16cqw) scale(.6) rotate(-35deg); opacity: 0; }
.gr-cover.is-leaving .gr-touch { opacity: 0; transition: opacity .3s; animation: none; }
.gr-cover.is-leaving .gr-env-flap { animation: gr-flap-open .9s cubic-bezier(.5, 0, .3, 1) .35s both; }
.gr-cover.is-leaving :is(.gr-rosette, .gr-env-kicker) { opacity: 0; }
.gr-cover.is-leaving .gr-env-text { opacity: 0; }
.gr-cover.is-leaving .gr-env-sheet { transform: translateY(-70cqi); }
.gr-cover.is-leaving .gr-fly { transform: translate(-30cqw, -40cqw) rotate(-10deg); opacity: 0; }
.gr-cover.is-leaving .gr-bouquet { transform: translate(30cqw, 20cqw) rotate(18deg); opacity: 0; }
.gr-cover.is-leaving .gr-peek, .gr-cover.is-leaving .gr-stamp { transform: translateY(30cqw); opacity: 0; }
.gr-cover.is-leaving .gr-daisy.is-ground { opacity: 0; }
.gr-cover.is-leaving .gr-column { animation: gr-out .5s ease 1.6s both; }
@keyframes gr-out { to { opacity: 0; } }

/* ── Page ── */
.gr-page { container-type: inline-size; position: relative; animation: gr-in .8s ease both; background: var(--gr-peach); }
@media (min-width: 820px) { .gr-root:has(.gr-page) { background: radial-gradient(ellipse at 50% 30%, #8d3447, #4a1322); } .gr-page { max-width: 760px; margin-inline: auto; box-shadow: 0 0 70px #2a0a1366; } }
@keyframes gr-in { from { opacity: 0; } to { opacity: 1; } }
.gr-kicker { font: 400 clamp(.72rem, 3.2cqw, .92rem)/1.5 var(--gr-serif); letter-spacing: .24em; text-transform: uppercase; }
.gr-root[dir='rtl'] .gr-kicker { letter-spacing: .04em; font-size: clamp(.95rem, 4.4cqw, 1.15rem); }

.gr-invite {
  position: relative; padding: clamp(3.4rem, 15cqw, 5rem) clamp(.9rem, 5cqw, 2.4rem) clamp(3.6rem, 15cqw, 4.6rem);
  background: radial-gradient(ellipse at 50% 0%, #93354b 0%, #742637 45%, #561727 100%);
}
.gr-letter {
  position: relative; border: clamp(12px, 3.6cqw, 22px) solid transparent; border-image-slice: 15 fill; border-image-repeat: round;
  border-image-width: clamp(12px, 3.6cqw, 22px); filter: drop-shadow(0 1rem 1.6rem #2a0a1355);
  padding: clamp(4.6rem, 25cqw, 9rem) clamp(2.6rem, 13cqw, 5rem) clamp(4.4rem, 22cqw, 8rem);
}
.gr-letter::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 30%, #fffaf3 0, #f9eddd 80%); pointer-events: none; }
.gr-vine { position: absolute; top: clamp(3rem, 16cqw, 6rem); bottom: clamp(2.6rem, 13cqw, 5rem); width: clamp(26px, 8cqw, 44px); background-repeat: repeat-y; background-size: 100% auto; background-position: center top; pointer-events: none; }
.gr-vine.is-start { left: clamp(2px, 1cqw, 10px); }
.gr-vine.is-end { right: clamp(2px, 1cqw, 10px); transform: scaleX(-1); }
.gr-garland { position: absolute; left: 4%; width: 92%; pointer-events: none; overflow: visible; }
.gr-garland.is-top { top: clamp(.2rem, 2cqw, 1rem); }
.gr-garland.is-bottom { bottom: clamp(.2rem, 2cqw, 1rem); }
.gr-letter-copy { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(.6rem, 3.6cqw, 1.2rem); color: var(--gr-ink); }
.gr-bsd { font: 400 clamp(1rem, 4.8cqw, 1.3rem)/1 var(--gr-hebrew); }
.gr-invite h1 { font: 400 min(25cqw, 8rem, calc(100cqw / var(--gr-unit, 4)))/1.08 var(--gr-script); overflow-wrap: normal; text-wrap: balance; color: var(--gr-ink); margin: .1rem 0 -.1rem; padding-inline: .2em; }
.gr-root[dir='rtl'] .gr-invite h1 { font-size: min(18cqw, 6rem, calc(80cqw / var(--gr-unit, 4))); font-weight: 500; }
.gr-text { font-size: clamp(1.12rem, 5.6cqw, 1.6rem); line-height: 1.36; text-wrap: balance; }
.gr-text em { font-style: italic; }
.gr-when { display: flex; flex-direction: column; align-items: center; line-height: 1.15; margin-top: .3rem; }
.gr-when em { font-size: clamp(1.4rem, 7cqw, 2.1rem); }
.gr-when span { font-size: clamp(1.6rem, 8.4cqw, 2.6rem); text-wrap: balance; }
.gr-hebdate { font: 400 clamp(1.05rem, 5cqw, 1.4rem)/1.3 var(--gr-hebrew); }
.gr-where { margin-top: .2rem; }
.gr-verse { font: 500 clamp(1rem, 5cqw, 1.35rem)/1.4 'Frank Ruhl Libre', 'Times New Roman', serif; text-wrap: balance; }
.gr-logo { display: block; margin: .4rem auto 0; aspect-ratio: 1; max-width: 100%; }
.gr-logo svg { width: 100%; height: 100%; }
.gr-memorial { font-style: italic; opacity: .85; }
.gr-invite .gr-down { position: absolute; left: 50%; bottom: clamp(.4rem, 2.5cqw, 1rem); width: 44px; height: 44px; margin-left: -22px; display: grid; place-items: center; color: #f6e3d6; animation: gr-bob 2.4s ease-in-out infinite; }
.gr-root .gr-invite .gr-down:focus-visible { outline-color: #f6e3d6; }
.gr-down svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.6; }
@keyframes gr-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(5px); } }
.gr-perch { position: absolute; left: 50%; top: clamp(.6rem, 3cqw, 1.4rem); width: clamp(5.6rem, 30cqw, 11rem); transform: translateX(-50%) rotate(-4deg); filter: drop-shadow(0 .6rem .8rem #2a0a1355); }

.gr-nav { position: sticky; top: 0; z-index: 10; display: flex; justify-content: center; align-items: center; gap: clamp(.4rem, 6cqw, 2.6rem); padding: .7rem 1rem; padding-inline-end: 4.4rem; background: #fdf0e1; border-bottom: 1px solid #c79a9f; color: var(--gr-ink); }
.gr-nav a { text-decoration: none; font: 400 clamp(1.05rem, 5.2cqw, 1.35rem)/1.2 var(--gr-serif); padding: .45rem .5rem; white-space: nowrap; }
.gr-nav a.is-pill { border: 1px solid currentColor; border-radius: 999px; padding: .5rem .9rem; }

.gr-party { position: relative; text-align: center; padding: clamp(2.6rem, 13cqw, 4.6rem) clamp(1.2rem, 7cqw, 3.4rem) clamp(2.8rem, 13cqw, 4.6rem); background: var(--gr-peach); color: var(--gr-ink); }
#gr-party, #gr-wish, #gr-reply { scroll-margin-top: 4rem; }
.gr-datebox { display: flex; align-items: center; justify-content: center; gap: clamp(1rem, 7cqw, 2.4rem); margin-bottom: clamp(1rem, 5cqw, 1.8rem); }
.gr-mini-env {
  position: relative; width: clamp(7rem, 38cqw, 12rem); aspect-ratio: 1 / .86; border-radius: 48% 48% 6px 6px / 40% 40% 6px 6px;
  background: linear-gradient(160deg, #8c2c41, #5e1b2c); box-shadow: 0 .8rem 1.4rem #4e142444; transform: rotate(-5deg);
}
.gr-mini-env::after { content: ''; position: absolute; right: -4px; bottom: -4px; width: 22%; height: 26%; background: linear-gradient(135deg, transparent 50%, #f5e7d6 50%); }
.gr-mini-seal { position: absolute; left: 50%; top: 42%; width: 46%; transform: translate(-50%, -50%); filter: drop-shadow(0 .3rem .4rem #2a0a1366); }
.gr-bigdate { display: flex; flex-direction: column; align-items: center; line-height: 1; }
.gr-day { font: 400 clamp(4rem, 23cqw, 7.4rem)/.9 var(--gr-didone); }
.gr-month { font: italic 400 clamp(1.5rem, 7.6cqw, 2.4rem)/1.1 var(--gr-serif); }
.gr-year { font: 400 clamp(1.05rem, 5cqw, 1.5rem)/1.2 var(--gr-serif); letter-spacing: .28em; margin-top: .2rem; }
.gr-script { font: 400 clamp(2.8rem, 15cqw, 5rem)/1.2 var(--gr-script); color: var(--gr-ink); text-wrap: balance; }
.gr-root[dir='rtl'] .gr-script { font-size: clamp(2.2rem, 11cqw, 3.6rem); font-weight: 500; }
.gr-venue { font-size: clamp(1.3rem, 6.6cqw, 1.9rem); margin-top: .4rem; }
.gr-address { font-style: italic; font-size: clamp(1.1rem, 5.4cqw, 1.5rem); }
.gr-links { display: flex; justify-content: center; flex-wrap: wrap; gap: .4rem clamp(1.4rem, 9cqw, 3rem); margin: clamp(1.2rem, 6cqw, 2rem) 0 .4rem; }
.gr-link { all: unset; cursor: pointer; font: inherit; font-size: clamp(1.05rem, 5.2cqw, 1.35rem); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .22em; padding-block: .3rem; }
.gr-note-line { font-style: italic; font-size: clamp(1rem, 4.8cqw, 1.25rem); margin-top: .8rem !important; }
.gr-program { margin-top: clamp(1.6rem, 8cqw, 2.6rem); border-top: 1px solid #c9a4a2; text-align: start; }
.gr-step { border-bottom: 1px solid #c9a4a2; }
.gr-step summary { list-style: none; display: grid; grid-template-columns: clamp(3.6rem, 18cqw, 5.4rem) 1fr auto; align-items: baseline; gap: .6rem; padding: clamp(1rem, 5.4cqw, 1.6rem) 0; cursor: pointer; }
.gr-step summary.is-plain { cursor: default; }
.gr-step summary::-webkit-details-marker { display: none; }
.gr-step time { font-size: clamp(1.1rem, 5.4cqw, 1.45rem); }
.gr-step-label { font: italic 400 clamp(1.4rem, 7cqw, 2rem)/1.2 var(--gr-serif); }
.gr-step-sign { width: 1rem; height: 1rem; position: relative; align-self: center; }
.gr-step-sign::before, .gr-step-sign::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 1.4px; background: currentColor; transition: transform .25s; }
.gr-step-sign::after { transform: rotate(90deg); }
.gr-step[open] .gr-step-sign::after { transform: rotate(0deg); }
.gr-step-body { padding: 0 0 clamp(1rem, 5.4cqw, 1.6rem); padding-inline-start: calc(clamp(3.6rem, 18cqw, 5.4rem) + .6rem); font-size: clamp(1.05rem, 5cqw, 1.3rem); line-height: 1.45; }
.gr-step-body .gr-note-line { margin-top: .3rem !important; }

.gr-wish { position: relative; overflow: hidden; text-align: center; color: #fbeee3; padding: clamp(3rem, 15cqw, 5.4rem) clamp(1.2rem, 7cqw, 3.4rem) clamp(3.4rem, 16cqw, 5.4rem); background: radial-gradient(ellipse at 50% 0%, #93354b 0%, #742637 40%, #561727 100%); }
.gr-wish-title { font: 400 clamp(2.6rem, 13.5cqw, 4.6rem)/1.02 var(--gr-didone); letter-spacing: -.02em; margin: .9rem 0 1.2rem !important; }
.gr-wish-title em { font-style: italic; }
.gr-wish-intro { font-size: clamp(1.05rem, 5.2cqw, 1.35rem); line-height: 1.45; max-width: 30rem; margin: 0 auto; text-wrap: balance; }
.gr-note {
  position: relative; max-width: 30rem; margin: clamp(2rem, 10cqw, 3rem) auto 0; padding: clamp(1.6rem, 8cqw, 2.4rem) clamp(1.3rem, 7cqw, 2.2rem) clamp(1.2rem, 6cqw, 1.8rem);
  background: #fcf1e3; color: var(--gr-ink); transform: rotate(-1.8deg); text-align: start;
  box-shadow: inset 0 0 0 .45rem #fcf1e3, inset 0 0 0 calc(.45rem + 1px) #b97b86, 0 1rem 2rem #2a0a1355;
}
.gr-note-dear { display: block; font: italic 400 clamp(1.3rem, 6.6cqw, 1.8rem)/1.2 var(--gr-serif); margin-bottom: .6rem; }
.gr-note-text {
  display: block; width: 100%; resize: vertical; min-height: 7.4rem; border: 0; outline: none; padding: .1rem .2rem; color: var(--gr-ink); font: 400 clamp(1.05rem, 5.2cqw, 1.3rem)/1.85rem var(--gr-serif);
  background: repeating-linear-gradient(to bottom, transparent 0 calc(1.85rem - 1px), #d2b5ad calc(1.85rem - 1px) 1.85rem);
}
.gr-note-text:focus-visible { box-shadow: 0 0 0 2px var(--gr-btn); outline: none !important; }
.gr-note-text::placeholder { color: #a8828a; }
.gr-note-warn { color: #a3122a; font-size: 1rem; margin-top: .4rem !important; }
.gr-note-fold { display: block; margin: 1rem auto 0; font-style: italic; }
.gr-note.is-folded { text-align: center; transform: rotate(1.2deg); animation: gr-fold .6s ease both; display: flex; flex-direction: column; align-items: center; gap: .3rem; }
@keyframes gr-fold { from { transform: rotate(1.2deg) scaleY(.4); opacity: 0; } to { transform: rotate(1.2deg) scaleY(1); opacity: 1; } }
.gr-note-env { position: relative; width: clamp(6rem, 30cqw, 8.5rem); aspect-ratio: 1.45; background: linear-gradient(160deg, #8c2c41, #5e1b2c); margin-bottom: .6rem; box-shadow: 0 .5rem 1rem #4e142444; }
.gr-note-env::before { content: ''; position: absolute; inset: 0; background: linear-gradient(160deg, #9a3449, #742637); clip-path: polygon(0 0, 100% 0, 50% 58%); }
.gr-note-seal { position: absolute; left: 50%; top: 56%; width: 38%; transform: translate(-50%, -50%); }
.gr-note-done { font: italic 400 clamp(1.25rem, 6cqw, 1.6rem)/1.3 var(--gr-serif); }
.gr-note-hint { font-size: clamp(1rem, 4.8cqw, 1.2rem); }

.gr-optional:empty { display: none; }
.gr-optional { background: var(--gr-peach); padding: 0 1.4rem; color: var(--gr-ink); }

.gr-reply { padding: clamp(2.6rem, 13cqw, 4.6rem) clamp(.9rem, 5cqw, 1.8rem); background: repeating-linear-gradient(90deg, #f2d6d0 0 clamp(14px, 5cqw, 26px), #f9e6dc clamp(14px, 5cqw, 26px) clamp(28px, 10cqw, 52px)); }
.gr-reply-card {
  max-width: 36rem; margin: 0 auto; background: #fcf1e3; color: var(--gr-ink); text-align: center;
  box-shadow: inset 0 0 0 .5rem #fcf1e3, inset 0 0 0 calc(.5rem + 1px) #9c4a5a, inset 0 0 0 calc(.5rem + 4px) #fcf1e3, inset 0 0 0 calc(.5rem + 5px) #9c4a5a88, 0 1rem 2rem #4e14241f;
  padding: clamp(2.4rem, 12cqw, 3.4rem) clamp(1.4rem, 8cqw, 3rem) clamp(2rem, 10cqw, 3rem);
}
.gr-attached { font-style: italic; font-size: clamp(1rem, 4.8cqw, 1.2rem); margin-top: .4rem !important; }
.gr-form { text-align: start; margin-top: .6rem; }
.gr-form form > p:first-of-type { text-align: center !important; font-size: clamp(1.05rem, 5.2cqw, 1.3rem) !important; color: var(--gr-ink) !important; margin: .2rem auto 1.4rem !important; }
.gr-form form p { color: var(--gr-ink) !important; }
.gr-form form { background: transparent !important; box-shadow: none !important; border: 0 !important; padding: 0 !important; }
.gr-form label, .gr-form legend { font-family: var(--gr-serif) !important; font-size: clamp(1.02rem, 5cqw, 1.25rem) !important; color: var(--gr-ink) !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 400 !important; }
.gr-form input:not([type='checkbox']):not([type='radio']), .gr-form textarea, .gr-form select {
  background: transparent !important; border: 0 !important; border-bottom: 1px solid #b98c90 !important; border-radius: 0 !important;
  color: var(--gr-ink) !important; font-family: var(--gr-serif) !important; font-size: 1.2rem !important; box-shadow: none !important; padding-inline: 0 !important;
}
.gr-form input::placeholder, .gr-form textarea::placeholder { color: #ad8a8f; }
.gr-form [role='radiogroup'] { gap: .6rem !important; flex-wrap: wrap; }
.gr-form [role='radiogroup'] label { position: relative; flex: 1 1 9rem; justify-content: center; text-align: center; min-height: 3rem; border: 1px solid #b98c90; border-radius: 2px; padding: .6rem 1rem !important; cursor: pointer; transition: background-color .2s; margin: 0 !important; }
.gr-form [role='radiogroup'] label:has(input:checked) { background: #f3d3d2; border-color: var(--gr-ink); }
.gr-form [role='radiogroup'] label:has(input:focus-visible) { outline: 2px solid var(--gr-btn); outline-offset: 3px; }
.gr-form [role='radiogroup'] input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.gr-form button[type='submit'] { background: var(--gr-btn) !important; color: #fcf1e3 !important; border: 0 !important; border-radius: 2px !important; font-family: var(--gr-serif) !important; font-size: 1.25rem !important; letter-spacing: 0 !important; text-transform: none !important; padding: 1rem !important; }

.gr-footer { background: var(--gr-wine); color: #fbeee3; text-align: center; padding: clamp(2.6rem, 13cqw, 4rem) 1.4rem clamp(3rem, 15cqw, 4.6rem); display: flex; flex-direction: column; align-items: center; gap: .9rem; }
.gr-footer p:first-child { font: 400 1.3rem/1 var(--gr-hebrew); }
.gr-close { all: unset; cursor: pointer; font: italic 400 1.15rem/1.4 var(--gr-serif); padding: .5rem; }
.gr-close:focus-visible { outline: 2px solid #fbeee3 !important; outline-offset: 2px; }
.gr-brand { font: 400 .8rem/1 var(--gr-serif); letter-spacing: .4em; margin-top: .6rem !important; opacity: .85; }
@media (hover: hover) {
  .gr-link:hover { text-decoration-thickness: 2px; }
  .gr-nav a:not(.is-pill):hover { text-decoration: underline; text-underline-offset: .25em; }
  .gr-nav a.is-pill:hover { background: var(--gr-wine); color: #fdf0e1; }
  .gr-form button[type='submit']:hover { filter: brightness(1.15); }
  .gr-close:hover { text-decoration: underline; }
}

.gr-music { position: fixed; z-index: 20; top: max(.6rem, env(safe-area-inset-top)); inset-inline-end: .8rem; }
.iphone-scroll .gr-music { position: sticky; float: right; margin-top: -100%; }
.gr-music button { border: 0 !important; box-shadow: 0 2px 10px #2a0a1344; width: 46px !important; height: 46px !important; }

@media (prefers-reduced-motion: reduce) {
  .gr-fly, .gr-cover-seal, .gr-touch, .gr-down, .gr-page, .gr-note.is-folded, .gr-flutter .gr-wing, .gr-env-flap, .gr-column { animation: none !important; }
  .gr-root * { transition-duration: 0s !important; transition-delay: 0s !important; }
}
`;
