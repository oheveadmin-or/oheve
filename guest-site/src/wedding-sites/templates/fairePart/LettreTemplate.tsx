/**
 * « Lettre grenat » (style `faire-part-lettre`, mariage), reproduit de la
 * maquette fournie : une enveloppe grenat au cachet d'or posée sur du satin, la
 * lettre qui en sort et devient la page, puis le lieu et son calendrier, le
 * décompte, la soirée en zigzag et la réponse.
 *
 * Les images (public/faire-part-lettre) ne contiennent aucun texte : tout ce qui
 * est écrit vient du site (cf. data.ts). Styles : lettre.css, en cqw.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { chosenFont } from '../../utils/chosenFonts';
import { parseEventTime } from '../../utils/eventOrder';
import { prefersReducedMotion, useCountdown } from '../invitationParts';
import { PublicMusicButton, renderOptionalSections, tintMonogram } from '../templateParts';
import { calendarHref, useOpening } from './barMitsvaParts';
import { fairePartData, type FairePartData, type ProgramItem, type Venue } from './data';
import { Fit, Hebrew, Names, Rsvp, rsvpIntro } from './parts';
import './lettre.css';

const ART = '/faire-part-lettre';
const INK = '#66142a';
const PAPER = '#f2e9dc';
/** Durée de l'ouverture (cf. lettre.css) */
const OPENING_MS = 3750;

const FR = {
  locale: 'fr-FR',
  weekStart: 1,
  word: 'Un mot du cœur',
  forGuest: (n: string) => `Pour ${n}`,
  lure: 'Ouvrez la lettre',
  open: (n: string) => `Ouvrir le faire-part${n ? ` de ${n}` : ''}`,
  from: 'Une lettre de',
  marry: 'Nous nous marions\u00a0!',
  title: 'La dolce vita',
  invite: 'Nous avons la joie de vous convier à notre mariage.',
  at: (t: string) => (/^\d/.test(t) ? `à ${t}` : t),
  agenda: 'Ajouter à mon agenda',
  before: 'Avant le grand jour',
  units: [['jour', 'jours'], ['heure', 'heures'], ['minute', 'minutes'], ['seconde', 'secondes']],
  /** Au singulier : 0 et 1 en français, 1 seulement ailleurs */
  one: (n: number) => n < 2,
  map: 'Voir le lieu sur la carte',
  evening: 'La soirée',
  bigDay: 'Le grand jour',
  reply: 'Votre réponse',
  respond: 'Je réponds',
  soon: 'À très vite,',
  replay: 'Revoir l’ouverture',
  stop: 'Arrêter le défilement',
  close: 'Fermer',
};
const STR: Record<SiteLanguage, typeof FR> = {
  fr: FR,
  he: {
    locale: 'he-IL',
    weekStart: 0,
    word: 'מילה מהלב',
    forGuest: (n) => `לכבוד ${n}`,
    lure: 'פתחו את המכתב',
    open: (n) => `לפתיחת ההזמנה${n ? ` של ${n}` : ''}`,
    from: 'מכתב מאת',
    marry: 'אנחנו מתחתנים!',
    title: 'לה דולצ׳ה ויטה',
    invite: 'אנו שמחים ונרגשים להזמינכם לחתונתנו.',
    at: (t) => (/^\d/.test(t) ? `בשעה ${t}` : t),
    agenda: 'הוספה ליומן',
    before: 'עד היום הגדול',
    units: [['יום', 'ימים'], ['שעה', 'שעות'], ['דקה', 'דקות'], ['שנייה', 'שניות']],
    one: (n) => n === 1,
    map: 'לצפייה במפה',
    evening: 'הערב',
    bigDay: 'היום הגדול',
    reply: 'התשובה שלכם',
    respond: 'אישור הגעה',
    soon: 'נתראה בקרוב,',
    replay: 'לצפייה חוזרת בפתיחה',
    stop: 'עצירת הגלילה',
    close: 'סגירה',
  },
  en: {
    locale: 'en-GB',
    weekStart: 1,
    word: 'A word from the heart',
    forGuest: (n) => `For ${n}`,
    lure: 'Open the letter',
    open: (n) => `Open the invitation${n ? ` from ${n}` : ''}`,
    from: 'A letter from',
    marry: 'We are getting married!',
    title: 'La dolce vita',
    invite: 'We joyfully invite you to our wedding.',
    at: (t) => (/^\d/.test(t) ? `at ${t}` : t),
    agenda: 'Add to my calendar',
    before: 'Until the big day',
    units: [['day', 'days'], ['hour', 'hours'], ['minute', 'minutes'], ['second', 'seconds']],
    one: (n) => n === 1,
    map: 'See the venue on the map',
    evening: 'The evening',
    bigDay: 'The big day',
    reply: 'Your reply',
    respond: 'Reply',
    soon: 'See you very soon,',
    replay: 'See the opening again',
    stop: 'Stop scrolling',
    close: 'Close',
  },
};
type Strings = typeof FR;

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Une heure ne se coupe jamais en fin de ligne */
const unbroken = (time: string) => time.replace(/\s+/g, '\u00a0');
/** « 17 h » → « 17 h 00 », comme sur la maquette */
const clockTime = (time: string) => unbroken(time.replace(/^(\d{1,2})\s*h$/, '$1 h 00'));

const Rule = () => <img className="lg-rule" src={`${ART}/filet.webp`} width={417} height={41} alt="" />;

/** Feuille de papier au double filet, avec ses deux volutes en haut */
function Sheet({ id, className = '', children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`lg-sheet ${className}`} id={id} data-stop>
      <i className="lg-corner" aria-hidden="true" />
      <i className="lg-corner is-right" aria-hidden="true" />
      {children}
    </section>
  );
}

/* ── Première page : la lettre qui sort de l'enveloppe ────────────────────── */

function Letter({ d, t, real }: { d: FairePartData; t: Strings; real?: boolean }) {
  const names = d.names.length ? d.names : [d.mainLabel];
  return (
    <div className={`lg-sheet lg-letter${real ? '' : ' is-card'}`} id={real ? 'fp-invitation' : undefined} tabIndex={real ? -1 : undefined}>
      <i className="lg-corner" aria-hidden="true" />
      <i className="lg-corner is-right" aria-hidden="true" />
      <img className="lg-doves" src={`${ART}/colombes.webp`} width={363} height={338} alt="" />
      {d.names.length ? <p className="lg-caps is-sienna">{t.from}</p> : null}
      <Fit as={real ? 'h1' : 'p'} line className="lg-names"><Names names={names} /></Fit>
      <p className="lg-marry">{d.wedding ? t.marry : d.mainLabel}</p>
      <img className="lg-view" src={`${ART}/vue.webp`} width={895} height={594} alt="" />
      {d.date ? (
        <p className="lg-digits" dir="ltr">
          <span>{d.date.getDate()}</span><i>·</i><span>{ROMAN[d.date.getMonth()]}</span><i>·</i><span>{d.date.getFullYear()}</span>
        </p>
      ) : null}
      {d.city ? <p className="lg-city">{d.city}</p> : null}
      <Rule />
    </div>
  );
}

/* ── Le lieu et son calendrier ────────────────────────────────────────────── */

function Calendar({ date, t }: { date: Date; t: Strings }) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const blanks = (new Date(year, month, 1).getDay() - t.weekStart + 7) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  // Le 4 janvier 2026 est un dimanche : initiales des jours dans la langue du site
  const heads = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 4 + t.weekStart + i).toLocaleDateString(t.locale, { weekday: 'narrow' }));
  return (
    <div className="lg-calendar" role="img" aria-label={date.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
      <p className="lg-caps is-month" aria-hidden="true">{date.toLocaleDateString(t.locale, { month: 'long', year: 'numeric' })}</p>
      <div className="lg-days" aria-hidden="true">
        {heads.map((h, i) => <b key={i}>{h}</b>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: days }, (_, i) => (
          <span key={i}>
            {i + 1}
            {i + 1 === date.getDate() ? <svg viewBox="0 0 60 58"><path d="M50 9C40 1 22 2 11 15 1 28 0 45 10 52c12 8 32 2 41-12C60 27 58 11 45 5 37 2 28 3 21 7" /></svg> : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function Place({ v, city, title, links }: { v: Venue; city: string; title?: string; links?: boolean }) {
  const name = v.name || v.address || '';
  const address = v.name ? v.address ?? '' : '';
  const town = city && !`${name} ${address}`.toLowerCase().includes(city.toLowerCase()) ? city : '';
  const where = [address, town].filter(Boolean).join(', ');
  return (
    <div className="lg-place">
      {title ? <p className="lg-it">{title}</p> : null}
      {name ? <p className="lg-venue">{name}</p> : null}
      {where ? <p className="lg-caps is-sienna">{where}</p> : null}
      {v.description?.trim() ? <p className="lg-text">{v.description.trim()}</p> : null}
      {links ? <Links google={v.google} waze={v.waze} place={name} /> : null}
    </div>
  );
}

/** `place` : lu avec le lien, pour distinguer les lieux sans voir la page */
function Links({ google, waze, place }: { google?: string; waze?: string; place?: string }) {
  const label = (app: string) => (place ? `${app}, ${place}` : undefined);
  if (!google && !waze) return null;
  return (
    <p className="lg-links">
      {google ? <a href={google} aria-label={label('Google Maps')} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
      {waze ? <a href={waze} aria-label={label('Waze')} target="_blank" rel="noopener noreferrer">Waze</a> : null}
    </p>
  );
}

/* ── Bandeau grenat : décompte et itinéraire ──────────────────────────────── */

function Before({ site, t, venue }: { site: WeddingSite; t: Strings; venue?: Venue }) {
  const c = useCountdown(site.date);
  const counting = c.valid && !c.done;
  const unit = (v: number, i: number) => t.units[i][t.one(v) ? 0 : 1];
  if (!counting && !venue?.google && !venue?.waze) return null;
  return (
    <section className="lg-before" data-stop>
      {counting ? (
        <>
          <h2>{t.before}</h2>
          <div className="lg-clock" role="timer" aria-live="off" aria-label={`${c.d} ${unit(c.d, 0)}`}>
            {[c.d, c.h, c.m, c.s].map((v, i) => <div key={i}>{String(v).padStart(2, '0')}<small>{unit(v, i)}</small></div>)}
          </div>
        </>
      ) : null}
      {venue?.google ? <a className="lg-map" href={venue.google} target="_blank" rel="noopener noreferrer">{t.map} <span aria-hidden="true">↗&#xFE0E;</span></a> : null}
      {venue?.waze ? <a className="lg-map is-waze" href={venue.waze} aria-label={venue.name || venue.address ? `Waze, ${venue.name || venue.address}` : undefined} target="_blank" rel="noopener noreferrer">Waze</a> : null}
    </section>
  );
}

/* ── Programme en zigzag ──────────────────────────────────────────────────── */

type Day = { key: string; same: boolean; items: ProgramItem[] };
function byDay(program: ProgramItem[]): Day[] {
  const days: Day[] = [];
  for (const e of program) {
    const key = e.sameDay ? 'same' : e.longDate;
    const day = days.find((x) => x.key === key);
    if (day) day.items.push(e);
    else days.push({ key, same: e.sameDay, items: [e] });
  }
  return days;
}

type Drawing = 'colombes' | 'verres' | 'plateau' | 'enveloppe';
const SIZE: Record<Drawing, [number, number]> = { colombes: [363, 338], verres: [283, 259], plateau: [339, 220], enveloppe: [424, 426] };
const TYPE_ART: Partial<Record<ProgramItem['type'], Drawing>> = {
  houppa: 'colombes', henne: 'plateau', mairie: 'enveloppe', 'chabbat-hatan': 'plateau', brunch: 'verres', 'sheva-berakhot': 'verres', 'pool-party': 'verres', depart: 'enveloppe',
};
/** Dessin de chaque moment : selon son type ou son nom, jamais deux fois le même de suite */
function drawings(items: ProgramItem[]): Drawing[] {
  const out: Drawing[] = [];
  for (const e of items) {
    const name = e.title.toLowerCase();
    const wish: Drawing = TYPE_ART[e.type]
      ?? (/cocktail|ap[ée]r|vin|le.?ha[iï]m|kabalat|קוקטייל|קבלת/.test(name) ? 'verres'
        : /d[iî]ner|repas|soir[ée]e|s[ée]ouda|danse|f[êe]te|סעודה|ארוחה|ריקוד/.test(name) ? 'plateau' : 'colombes');
    const last = out[out.length - 1];
    out.push(wish !== last ? wish : (['colombes', 'verres', 'plateau'] as const).find((x) => x !== last)!);
  }
  return out;
}

function Program({ day, t, d, last, children }: { day: Day; t: Strings; d: FairePartData; last?: boolean; children?: ReactNode }) {
  const single = !day.same && day.items.length === 1;
  const first = parseEventTime(day.items.find((e) => e.time)?.time.replace(/\s*h\s*$/, 'h00').replace(/\s*h\s*/, ':'));
  const title = single ? day.items[0].title : day.same && (first === null || first >= 15 * 60) ? t.evening : day.same ? t.bigDay : d.S.program;
  const label = day.same ? d.date?.toLocaleDateString(t.locale, { weekday: 'long' }) : day.key;
  const art = drawings(day.items);
  return (
    <Sheet className="lg-program" id={last ? undefined : 'fp-programme'}>
      <Rule />
      {label ? <p className="lg-caps is-sienna">{label}</p> : null}
      <Fit className="lg-script">{title}</Fit>
      <ol>
        {day.items.map((e, i) => (
          <li key={e.id} className={i % 2 ? 'is-odd' : ''}>
            <div className="lg-row">
              <div className="lg-moment">
                {e.time ? <p className="lg-hour">{clockTime(e.time)}</p> : null}
                {single ? null : <Fit as="p" className="lg-event">{e.title}</Fit>}
                {e.place ? <p className="lg-where">{e.place}</p> : null}
                {e.description ? <p className="lg-where">{e.description}</p> : null}
                {e.place && !(e.type === 'houppa' && d.venues.length) ? <Links google={e.directions} waze={e.waze} place={e.place} /> : null}
              </div>
              <img src={`${ART}/${art[i]}.webp`} width={SIZE[art[i]][0]} height={SIZE[art[i]][1]} alt="" loading="lazy" />
            </div>
            {i < day.items.length - 1 ? <svg className="lg-swoosh" viewBox="0 0 194 54" aria-hidden="true"><path d="M194 1C146 61 78 55 0 49" /></svg> : null}
          </li>
        ))}
      </ol>
      {children}
    </Sheet>
  );
}

/* ── Défilement tout seul après l'ouverture, arrêté au premier geste ──────── */

/** Pause devant chaque page puis durée du trajet (ms), relevées sur la maquette */
const DWELL = [4300, 3600, 2900, 6500];
function useAutoScroll(root: React.RefObject<HTMLDivElement>) {
  const [running, setRunning] = useState(false);
  const stop = useCallback(() => setRunning(false), []);
  const start = useCallback(() => {
    if (!prefersReducedMotion() && !root.current?.closest('.iphone-scroll')) setRunning(true);
  }, [root]);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let stopAt = 0;
    let from = 0;
    let to = 0;
    let begin = performance.now() + DWELL[0];
    let length = 0;
    const view = window.innerHeight;
    const targets: [number, number][] = [];
    root.current?.querySelectorAll<HTMLElement>('[data-stop]').forEach((el, i) => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const extra = el.offsetHeight - view;
      const wait = DWELL[Math.min(i, DWELL.length - 1)];
      if (extra < view * 0.15) targets.push([top + extra / 2, wait]);
      // Page plus haute que l'écran : on arrive en haut, puis on la descend
      else targets.push([top, wait], [top + extra, 1800]);
    });
    const step = (now: number) => {
      if (now >= begin) {
        if (!length) {
          if (stopAt >= targets.length) return stop();
          from = window.scrollY;
          to = Math.min(Math.max(targets[stopAt][0], 0), document.documentElement.scrollHeight - view);
          length = Math.max(1800, (Math.abs(to - from) / view) * 3400);
        }
        const u = Math.min(1, (now - begin) / length);
        window.scrollTo({ top: Math.round(from + (to - from) * u * u * (3 - 2 * u)), behavior: 'instant' as ScrollBehavior });
        if (u === 1) {
          stopAt += 1;
          length = 0;
          if (stopAt >= targets.length) return stop();
          begin = now + targets[stopAt][1];
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const gestures = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const;
    gestures.forEach((g) => window.addEventListener(g, stop, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      gestures.forEach((g) => window.removeEventListener(g, stop));
    };
  }, [running, root, stop]);
  return { running, start, stop };
}

export function LettreTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'lettre'), [site]);
  const t = STR[d.lang] ?? FR;
  const c = site.content ?? {};
  const { root, opener, phase, seen, preview, open, close, finish } = useOpening(OPENING_MS);
  // Toucher pendant l'ouverture la passe ; un double toucher au départ ne compte pas
  const openedAt = useRef(0);
  const touchCover = () => {
    if (phase === 'opening') {
      if (Date.now() - openedAt.current > 500) finish();
      return;
    }
    openedAt.current = Date.now();
    open();
  };
  const auto = useAutoScroll(root);
  const dialog = useRef<HTMLDialogElement>(null);

  // La page défile seule une fois la lettre ouverte (jamais dans l'aperçu du builder)
  const { start, stop } = auto;
  useEffect(() => {
    if (phase === 'open') start();
    else stop();
  }, [phase, start, stop]);
  useEffect(() => { new Image().src = `${ART}/papier.webp`; }, []);
  // Barre du navigateur (iPhone, Android) à la couleur du satin puis du papier, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const previous = meta.content;
    meta.content = PAPER;
    return () => { meta.content = previous; };
  }, [root]);

  const names = d.names.length ? d.names : [d.mainLabel];
  // Trop longs pour une ligne : deux lignes plus petites, au-dessus de l'enveloppe
  const longNames = d.label.length > 26;
  const thanks = d.phrases.thanks;
  const invitation = c.invitationTexts ? d.phrases.invitation : t.invite;
  const { reception, memorial, dressCode } = d.phrases;
  const [venue, ...otherVenues] = d.venues;
  const days = byDay(d.program);
  const agenda = useMemo(() => calendarHref(site, d, d.wedding ? { fr: 'Mariage', he: 'חתונה', en: 'Wedding' }[d.lang] : d.mainLabel, d.names.join(' & ')), [site, d]);
  const showRsvp = site.sections?.rsvp !== false;
  const logo = chosenLogo(site);

  // Rubriques facultatives (hôtels, questions, cadeaux…) : seulement si le couple les a remplies
  const gifts = c.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: INK, secondaryColor: '#9c4a35', textColor: INK },
      sections: {
        ...site.sections,
        hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false, gallery: false,
        giftRegistry: !!site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
      },
    }),
    [site, gifts],
  );

  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const script = chosenFont(site.theme, 'scriptFontFamily');
  const title = chosenFont(site.theme, 'titleFontFamily');
  const serif = chosenFont(site.theme, 'fontFamily');
  const vars = {
    ...(serif ? { '--serif': serif, '--plain': serif } : {}),
    ...(title ? { '--title': title } : {}),
    ...(script ? { '--names': script } : {}),
    // Un prénom resté en lettres latines garde l'anglaise, même sur le site en hébreu
    ...(d.rtl ? { '--serif': hebrew, '--plain': hebrew, '--title': hebrew, '--names': `${script ?? "'Snell Roundhand', 'Oheve Anglaise', 'Pinyon Script'"}, ${hebrew}` } : {}),
  } as CSSProperties;

  const lastWords = memorial || dressCode ? (
    <div className="lg-last">
      {memorial ? <p className="lg-text">{memorial}</p> : null}
      {dressCode ? <p className="lg-caps">{dressCode}</p> : null}
    </div>
  ) : null;

  const hasPlace = !!(d.date || venue || d.verse || d.own.length || d.families.length || thanks || d.namesHe || invitation || reception || (!days.length && lastWords));

  return (
    <div ref={root} className={`lg-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="lg-page">
        {preview || phase !== 'open' ? (
          <div className="lg-cover">
            <div className="lg-scene">
              <div className="lg-cover-words" aria-hidden="true">
                <p className="lg-caps">{guestName?.trim() ? t.forGuest(guestName.trim()) : t.word}</p>
                <Fit as="p" line={!longNames} className={`lg-cover-names${longNames ? ' is-long' : ''}`}><Names names={names} /></Fit>
              </div>
              <i className="lg-inside" />
              <i className="lg-flap-back" />
              {preview ? null : <div className="lg-card" aria-hidden="true"><div><Letter d={d} t={t} /></div></div>}
              <div className="lg-pocket"><p className="lg-caps is-lure" aria-hidden="true">{t.lure}</p></div>
              <div className="lg-flap"><i /><img src={`${ART}/sceau.webp`} width={160} height={165} alt="" /></div>
            </div>
            <button ref={opener} type="button" className="lg-open" aria-label={[guestName?.trim() ? t.forGuest(guestName.trim()) : '', t.open(d.names.join(' & '))].filter(Boolean).join('. ')} onClick={touchCover} />
          </div>
        ) : null}

        {preview || seen ? (
          <main hidden={!preview && phase !== 'open'}>
            <header data-hero><Letter d={d} t={t} real /></header>

            {hasPlace ? (
            <Sheet id="fp-lieu" className="lg-venue-page">
              <img className="lg-small-letter" src={`${ART}/enveloppe.webp`} width={424} height={426} alt="" />
              <Fit className="lg-script">{t.title}</Fit>
              <Hebrew className="lg-he">{d.verse}</Hebrew>
              {d.own.map((m, i) => <p className="lg-quote" key={i}>{m}</p>)}
              {d.families.length ? (
                <div className={`lg-families${d.families.length === 1 ? ' is-one' : ''}`}>
                  {d.families.map((f, i) => <div key={i}>{f.map((l, j) => <p key={j}>{l}</p>)}</div>)}
                </div>
              ) : null}
              {thanks ? <p className="lg-quote">{thanks}</p> : null}
              <Hebrew className="lg-he is-names">{d.namesHe}</Hebrew>
              {invitation ? <p className="lg-quote">{invitation}</p> : null}
              {d.date ? (
                <div className="lg-when">
                  <p>{d.date.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  {d.time ? <p>{unbroken(t.at(d.time))}</p> : null}
                  {d.rtl || d.namesHe ? <Hebrew className="lg-he">{d.heDate}</Hebrew> : null}
                </div>
              ) : null}
              {reception ? <p className="lg-quote">{reception}</p> : null}
              {venue ? <Place v={venue} city={d.city} /> : null}
              {otherVenues.map((v, i) => <Place key={i} v={v} city="" title={v.title} links />)}
              {d.date ? (<><Rule /><Calendar date={d.date} t={t} /></>) : null}
              {agenda ? <a className="lg-cta" href={agenda} download="Oheve-Mariage.ics">{t.agenda}</a> : null}
              {days.length ? null : lastWords}
            </Sheet>
            ) : null}

            <Before site={site} t={t} venue={venue} />

            {days.map((day, i) => (
              <Program key={day.key} day={day} t={t} d={d} last={i > 0}>{i === days.length - 1 ? lastWords : null}</Program>
            ))}

            <section className="lg-sheet lg-extras"><div className="lg-optional">{renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never)}</div></section>

            <Sheet id="fp-rsvp" className="lg-reply">
              {showRsvp ? (
                <>
                  <img className="lg-big-letter" src={`${ART}/enveloppe.webp`} width={424} height={426} alt="" loading="lazy" />
                  <Fit className="lg-script">{t.reply}</Fit>
                  <p className="lg-question">{site.rsvpForm?.title?.trim() || d.S.rsvp}</p>
                  <p className="lg-text">{rsvpIntro(site, d)}</p>
                  <button type="button" className="lg-cta is-reply" onClick={() => dialog.current?.showModal()}>{t.respond}</button>
                </>
              ) : null}
              <Rule />
              <p className="lg-soon">{t.soon}</p>
              {d.names.length ? <Fit as="p" line className="lg-signature"><Names names={names} /></Fit> : null}
              {logo ? (
                <CoupleLogo
                  svg={tintMonogram(logo, INK, PAPER)}
                  className="lg-logo"
                  style={{ width: `${Math.round(18 + (14 * (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }}
                />
              ) : null}
              {preview ? null : <button type="button" className="lg-replay" onClick={close}>{t.replay}</button>}
            </Sheet>
          </main>
        ) : null}

        {showRsvp ? (
          // Un clic à côté de la carte la ferme ; la réponse commencée reste écrite
          <dialog ref={dialog} className="lg-dialog" aria-label={t.reply} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
            <div>
              <button type="button" className="lg-close" aria-label={t.close} onClick={() => dialog.current?.close()}>×</button>
              <Fit as="h2" className="lg-dialog-names"><Names names={names} /></Fit>
              <Rsvp site={site} d={d} />
            </div>
          </dialog>
        ) : null}

        <div className="lg-nav">
          <PublicMusicButton site={site} color={PAPER} background={INK} className="lg-music" />
          {auto.running ? <button type="button" className="lg-pause" aria-label={t.stop} onClick={stop} /> : null}
        </div>
      </div>
    </div>
  );
}
