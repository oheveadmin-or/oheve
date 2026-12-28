/**
 * « Les Portes du Château » (style `faire-part-chateau`), reproduit d'une
 * maquette Oheve : deux battants de velours olive réunis par un ruban de perles
 * et une plaque rose aux initiales. On touche la plaque, les battants
 * s'écartent sur le carton au château ; puis le rendez-vous et son calendrier,
 * le compte à rebours, la réception et ses gravures, la réponse.
 *
 * Décor et couleurs sont fixes, tout le contenu vient du couple (cf. data.ts).
 * Styles : chateau.css, en cqw de la colonne (1cqw = 10,8 px de la maquette).
 */
import type { CSSProperties, ReactNode } from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { themePhraseDefault } from '../../data/themeFields';
import { parseEventTime } from '../../utils/eventOrder';
import { placeQuery } from '../../utils/places';
import { useCountdown, prefersReducedMotion } from '../invitationParts';
import { renderOptionalSections, tintMonogram, usePublicMusic } from '../templateParts';
import { fairePartData, type FairePartData, type ProgramItem, type Venue } from './data';
import { Fit, Hebrew, Names, Rsvp, rsvpIntro, useShowCountdown } from './parts';
import './chateau.css';

const STYLE = 'faire-part-chateau';
const INK = '#514626';
const PAPER = '#eee8dc';
/** Durée de l'ouverture (s), comme la maquette */
const OPENING = 4.7;

const FR = {
  hint: 'Touchez le monogramme',
  open: 'Ouvrir le faire-part',
  weddingOf: 'Le mariage de',
  ours: 'Notre mariage',
  invitation: 'L’invitation',
  meet: 'Le rendez-vous',
  agenda: 'Ajouter à mon agenda',
  before: 'Avant le grand jour',
  map: 'Voir le lieu sur la carte',
  party: 'La réception',
  others: 'Les festivités',
  reply: 'Votre réponse',
  answer: 'Je réponds',
  close: 'Fermer',
  love: 'Tendrement,',
  again: 'Revoir l’ouverture',
  stop: 'Arrêter le défilement',
  music: ['Jouer la musique', 'Couper la musique'],
  days: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  locale: 'fr-FR',
};
const STR: Record<SiteLanguage, typeof FR> = {
  fr: FR,
  he: {
    hint: 'לחצו על המונוגרמה',
    open: 'לפתיחת ההזמנה',
    weddingOf: 'החתונה של',
    ours: 'החתונה שלנו',
    invitation: 'ההזמנה',
    meet: 'נפגשים',
    agenda: 'הוספה ליומן',
    before: 'עד היום הגדול',
    map: 'למיקום במפה',
    party: 'קבלת הפנים',
    others: 'החגיגות',
    reply: 'אישור הגעה',
    answer: 'לאישור הגעה',
    close: 'סגירה',
    love: 'באהבה,',
    again: 'לצפייה חוזרת בפתיחה',
    stop: 'עצירת הגלילה',
    music: ['הפעלת המוזיקה', 'השתקת המוזיקה'],
    days: ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'],
    locale: 'he-IL',
  },
  en: {
    hint: 'Tap the monogram',
    open: 'Open the invitation',
    weddingOf: 'The wedding of',
    ours: 'Our wedding',
    invitation: 'The invitation',
    meet: 'Save the day',
    agenda: 'Add to my calendar',
    before: 'Until the big day',
    map: 'See the venue on the map',
    party: 'The reception',
    others: 'The festivities',
    reply: 'Your reply',
    answer: 'Reply',
    close: 'Close',
    love: 'With love,',
    again: 'Replay the opening',
    stop: 'Stop scrolling',
    music: ['Play the music', 'Pause the music'],
    days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    locale: 'en-GB',
  },
};

/* ── Ornements ────────────────────────────────────────────────────────────── */

const Flourish = () => (
  <svg className="cht-flourish" viewBox="0 0 392 26" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.7">
      {[undefined, 'matrix(-1 0 0 1 392 0)'].map((t, i) => (
        <g key={i} transform={t}>
          <path d="M1 15C46-9 116 27 174 13" />
          <path d="M1 15C22 7 38 9 48 20" />
          <path d="M114 3C130-1 144 6 156 13" />
        </g>
      ))}
    </g>
    <path fill="currentColor" d="M196 23C190 17 184 13 184 8.500C188 6 192 7 196 8.500C200 7 204 6 208 8.500C208 13 202 17 196 23Z" />
  </svg>
);

/** Taille choisie dans le builder (96 → 320, 190 par défaut), bornée pour rester dans le blason */
const logoScale = (site: WeddingSite) =>
  Math.min(1.25, Math.max(0.75, 1 + ((site.content?.monogramSizePx ?? 190) - 190) / 400));

/** Emblème : le logo choisi par le couple, sinon ses initiales */
function Emblem({ site, d, color, amp }: { site: WeddingSite; d: FairePartData; color: string; amp?: boolean }) {
  const logo = chosenLogo(site);
  if (logo) return <CoupleLogo svg={tintMonogram(logo, color, amp ? '#dcb8a8' : PAPER)} className="cht-logo" style={{ scale: String(logoScale(site)) }} />;
  // Pas encore de prénoms : un cœur, jamais un emblème vide
  if (!d.initials.length) return <svg className="cht-heart" viewBox="0 0 24 15" fill={color}><path d="M12 14.500C6 8.500 0 4.500 0 0C4-2.500 8-1.500 12 0C16-1.500 20-2.500 24 0C24 4.500 18 8.500 12 14.500Z" /></svg>;
  const he = d.initials.some((l) => /[א-ת]/.test(l));
  const wide = d.initials.some((l) => /[MWŒÆ]/i.test(l));
  return (
    <span className={`cht-letters${he ? ' is-he' : ''}${wide ? ' is-wide' : ''}`} dir={he ? 'rtl' : 'ltr'}>
      {d.initials.map((l, i) => <span key={i}>{i && amp ? <i>&amp;</i> : null}{l}</span>)}
    </span>
  );
}

const Crest = ({ site, d }: { site: WeddingSite; d: FairePartData }) => (
  <div className="cht-crest" aria-hidden="true"><Emblem site={site} d={d} color={INK} /></div>
);

function Card({ id, className = '', children }: { id?: string; className?: string; children: ReactNode }) {
  return <section className={`cht-card ${className}`} id={id}><div className="cht-body">{children}</div></section>;
}

/* ── Le rendez-vous ───────────────────────────────────────────────────────── */

function Calendar({ date, t, lang }: { date: Date; t: typeof FR; lang: SiteLanguage }) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  // Semaine du lundi au dimanche ; du dimanche au samedi en hébreu
  const blank = lang === 'he' ? first : (first + 6) % 7;
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return (
    <div className="cht-calendar">
      <p className="cht-month">{date.toLocaleDateString(t.locale, { month: 'long', year: 'numeric' })}</p>
      <div className="cht-days" role="img" aria-label={date.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
        {t.days.map((x, i) => <b key={`d${i}`}>{x}</b>)}
        {Array.from({ length: count }, (_, i) => (
          <span key={i} style={i ? undefined : { gridColumnStart: blank + 1 }}>
            {i + 1}
            {i + 1 === date.getDate() ? (
              <svg viewBox="0 0 92 90" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" aria-hidden="true">
                <path pathLength="1" d="M14 26C30 2 74-4 86 16C98 42 76 82 46 86C16 90 0 70 4 44C7 22 30 4 56 5" />
              </svg>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function icsHref(title: string, date: Date, minutes: number | null, place: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const day = (x: Date) => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}`;
  const at = (min: number) => {
    const x = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, min);
    return `${day(x)}T${p(x.getHours())}${p(x.getMinutes())}00`;
  };
  const clean = (s: string) => s.replace(/[\\,;\r\n]+/g, ' ').trim();
  // Heure inconnue : toute la journée, sans inventer d'horaire
  const when = minutes === null
    ? [`DTSTART;VALUE=DATE:${day(date)}`]
    : [`DTSTART:${at(minutes)}`, `DTEND:${at(minutes + 360)}`];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent([
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oheve//Faire-part//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:chateau-${day(date)}-${encodeURIComponent(title).length}@oheve`, `DTSTAMP:${day(new Date())}T000000Z`,
    ...when, `SUMMARY:${clean(title)}`, ...(place ? [`LOCATION:${clean(place)}`] : []), 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n'))}`;
}

function Place({ v, city, title }: { v: Venue; city: string; title?: string }) {
  const name = v.name || v.address || '';
  const address = v.name ? v.address?.trim() ?? '' : '';
  const town = city && !`${name} ${address}`.toLowerCase().includes(city.toLowerCase()) ? city : '';
  return (
    <div className="cht-place">
      {title ? <p className="cht-it">{title}</p> : null}
      <Fit as="h3" className="cht-venue">{name}</Fit>
      {address ? <p className="cht-caps">{address}</p> : null}
      {town ? <p className="cht-caps">{town}</p> : null}
      {v.description?.trim() ? <p className="cht-text">{v.description.trim()}</p> : null}
    </div>
  );
}

function Links({ google, waze }: { google?: string; waze?: string }) {
  if (!google && !waze) return null;
  return (
    <p className="cht-links">
      {google ? <a href={google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
      {waze ? <a href={waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
    </p>
  );
}

/* ── Compte à rebours ─────────────────────────────────────────────────────── */

function Clock({ site, d, t }: { site: WeddingSite; d: FairePartData; t: typeof FR }) {
  const c = useCountdown(site.date);
  return (
    <>
      <p className="cht-caps">{t.before}</p>
      <div className="cht-clock" role="timer" aria-label={d.S.countdown}>
        {[c.d, c.h, c.m, c.s].map((v, i) => <div key={i}>{String(v).padStart(2, '0')}<small>{d.S.units[i].toLowerCase()}</small></div>)}
      </div>
    </>
  );
}

/* ── La réception ─────────────────────────────────────────────────────────── */

type Art = 'coussin' | 'coupes' | 'chandelier';
const ART_RATIO: Record<Art, string> = { coussin: '310 / 220', coupes: '282 / 294', chandelier: '268 / 316' };

/** Gravure de l'événement, d'après son type puis son nom */
function artOf(e: ProgramItem, i: number): Art {
  if (e.type === 'houppa' || e.type === 'mairie') return 'coussin';
  if (/cocktail|vin d|ap[ée]ro|kabbal|accueil|brunch|קבלת|קוקטייל/i.test(e.title) || e.type === 'brunch' || e.type === 'pool-party') return 'coupes';
  if (/d[îi]ner|d[ée]jeuner|danse|soir[ée]e|repas|chabbat|shabbat|henn[ée]|dinner|party|סעודה|ריקוד|שבת|חינה/i.test(e.title) || e.type === 'henne' || e.type.startsWith('chabbat') || e.type === 'sheva-berakhot') return 'chandelier';
  return (['coussin', 'coupes', 'chandelier'] as const)[i % 3];
}

/** « 17 h » → « 17 H 00 », comme sur la maquette */
const clockTime = (s: string) => s.replace(/^(\d{1,2})\sh$/, '$1 h 00');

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

/* ── Le modèle ────────────────────────────────────────────────────────────── */

export function ChateauTemplate({ site }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'chateau'), [site]);
  const t = STR[d.lang] ?? FR;
  const c = site.content ?? {};
  // closed : battants fermés ; opening : ils s'écartent ; open : on lit
  const [stage, setStage] = useState<'closed' | 'opening' | 'open'>('closed');
  const [preview, setPreview] = useState(false);
  const [auto, setAuto] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const startedAt = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const { hasMusic, playing, toggle } = usePublicMusic(site);

  // Aperçu du builder (non cliquable) : déjà ouvert, sauf pendant « ▶ Voir l'ouverture »
  useLayoutEffect(() => {
    const scroller = root.current?.closest('.iphone-scroll');
    if (!scroller) return;
    setPreview(true);
    if (!scroller.classList.contains('is-replay')) setStage('open');
  }, []);

  // Battants fermés : ni défilement, ni clavier, ni lecteur d'écran derrière
  useEffect(() => {
    if (stage === 'open') inside.current?.removeAttribute('inert');
    else inside.current?.setAttribute('inert', '');
    if (root.current?.closest('.iphone-scroll')) return;
    if (stage === 'open') {
      // La plaque touchée n'existe plus : clavier et lecteur d'écran reprennent au premier carton
      title.current?.focus({ preventScroll: true });
      return;
    }
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = before; };
  }, [stage]);

  const start = () => {
    if (stage !== 'closed') return;
    startedAt.current = performance.now();
    if (!preview) window.scrollTo({ top: 0, behavior: 'instant' });
    setStage(prefersReducedMotion() ? 'open' : 'opening');
  };
  const finish = useCallback(() => {
    setStage('open');
    if (!root.current?.closest('.iphone-scroll')) setAuto(true);
  }, []);
  useEffect(() => {
    if (stage !== 'opening') return;
    const id = window.setTimeout(finish, OPENING * 1000);
    return () => window.clearTimeout(id);
  }, [stage, finish]);
  /** Toucher de nouveau pendant l'ouverture la termine ; un double toucher sur la plaque ne compte pas */
  const skip = () => { if (stage === 'opening' && performance.now() - startedAt.current > 700) finish(); };

  /**
   * Visite guidée de la maquette : la page descend seule, carton après carton,
   * et s'arrête pour de bon au premier geste de l'invité.
   */
  const stop = useCallback(() => setAuto(false), []);
  useEffect(() => {
    if (!auto) return;
    const stops = [...(root.current?.querySelectorAll<HTMLElement>('[data-stop]') ?? [])];
    let i = 0;
    let frame = 0;
    let wait = 0;
    const go = (to: () => number, ms: number, then: () => void) => {
      const from = window.scrollY;
      const t0 = performance.now();
      const step = (now: number) => {
        const u = Math.min(1, (now - t0) / ms);
        // instant : le défilement doux du site annulerait chaque petit pas
        window.scrollTo({ top: Math.round(from + (to() - from) * u * u * (3 - 2 * u)), behavior: 'instant' });
        if (u < 1) frame = requestAnimationFrame(step);
        else then();
      };
      frame = requestAnimationFrame(step);
    };
    const next = () => {
      const el = stops[i++];
      if (!el) { setAuto(false); return; }
      const hold = Number(el.dataset.stop) * 1000;
      const box = () => el.getBoundingClientRect();
      const extra = () => box().height - window.innerHeight;
      // Un carton plus haut que l'écran : arrivée en haut, puis lecture jusqu'en bas
      const tall = extra() > 90;
      go(() => window.scrollY + box().top + (tall ? 0 : extra() / 2), 3000, () => {
        if (!tall) { wait = window.setTimeout(next, hold); return; }
        wait = window.setTimeout(() => go(() => window.scrollY + box().top + extra(), Math.max(2500, extra() * 14), () => {
          wait = window.setTimeout(next, hold * 0.6);
        }), hold * 0.6);
      });
    };
    wait = window.setTimeout(next, 3300);
    const events = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const;
    const onGesture = (e: Event) => { if (!(e.target as Element | null)?.closest?.('.cht-tools')) stop(); };
    events.forEach((e) => window.addEventListener(e, onGesture, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(wait);
      events.forEach((e) => window.removeEventListener(e, onGesture));
    };
  }, [auto, stop]);

  const again = () => {
    stop();
    window.scrollTo({ top: 0, behavior: 'instant' });
    setStage('closed');
    // La plaque revient à l'écran au rendu suivant
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('.cht-open')?.focus({ preventScroll: true }));
  };

  const named = d.names.length > 0;
  const names = named ? d.names : [t.ours];
  const label = named ? d.label : t.ours;
  const weekday = d.date ? d.date.toLocaleDateString(t.locale, { weekday: 'long' }) : '';
  const [ceremony] = d.venues;
  const otherVenues = d.venues.slice(1);

  // Phrase restée au texte du modèle : sa version hébraïque sur un site en hébreu
  const local = (key: 'invitation' | 'dressCode', he: string) =>
    d.rtl && d.phrases[key] === themePhraseDefault(STYLE, key) ? he : d.phrases[key];
  const invitation = local('invitation', 'בואו לפסוע איתנו בין הגנים,\nמן החופה ועד הריקוד האחרון.');
  const dress = local('dressCode', 'לבוש ערב') || c.dressCode?.text?.trim() || '';
  const verse = c.hebrewQuote?.trim() ?? '';
  const showCard = !!(verse || d.families.length || d.phrases.thanks || d.namesHe || d.own.length || d.phrases.memorial);
  const showCountdown = useShowCountdown(site);
  const showRsvp = site.sections?.rsvp !== false;
  const days = byDay(d.program);
  const agenda = d.date
    ? icsHref(named ? `${t.weddingOf} ${d.label}` : t.ours, d.date, parseEventTime(site.time), ceremony ? placeQuery(ceremony) : d.city)
    : '';
  const dressBlock = dress || d.dress.colors.length ? (
    <div className="cht-dress">
      {dress ? <p className={`cht-caps${dress.length > 34 ? ' is-long' : ''}`}>{dress}</p> : null}
      {d.dress.colors.length ? <div aria-hidden="true">{d.dress.colors.map((x, i) => <i key={i} style={{ background: x }} />)}</div> : null}
    </div>
  ) : null;

  // Rubriques facultatives (hôtels, questions, cagnotte…) : seulement si le couple les a remplies
  const gifts = c.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: '#7d5626', textColor: INK },
      sections: {
        ...site.sections,
        hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false, gallery: false,
        giftRegistry: site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site],
  );

  const serif = site.theme.fontFamily || "Baskerville, 'Baskervville', Georgia, serif";
  const script = site.theme.scriptFontFamily || "'Snell Roundhand', 'Oheve Roundhand', 'Pinyon Script', cursive";
  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const vars = {
    '--cht-serif': d.rtl ? hebrew : serif,
    '--cht-script': d.rtl ? hebrew : site.theme.titleFontFamily || script,
    // Un prénom resté en lettres latines garde l'anglaise, même sur le site en hébreu
    '--cht-names': d.rtl ? `${script}, ${hebrew}` : script,
  } as CSSProperties;

  const form = <Rsvp site={site} d={d} />;

  return (
    <div className={`cht-root is-${stage}`} ref={root} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="cht-page">
        <div ref={inside}>
          <header className="cht-card cht-hero" id="fp-accueil">
            <div className="cht-hero-body">
              <Crest site={site} d={d} />
              {named ? <p className="cht-caps">{t.weddingOf}</p> : null}
              <h1 className="cht-names" ref={title} tabIndex={-1} aria-label={label} translate="no">
                {names.map((n, i) => (
                  <span key={i}>
                    {i ? <i className="cht-amp">&amp;</i> : null}
                    <Fit as="span" line className="cht-name">{n}</Fit>
                  </span>
                ))}
              </h1>
              <img className="cht-castle" src="/faire-part-chateau/chateau.webp" width={831} height={556} alt="" {...{ fetchpriority: 'high' }} />
              {d.date ? <Fit as="p" line className="cht-date">{d.date.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Fit> : null}
              {d.city ? <p className="cht-city">{d.city}</p> : null}
            </div>
          </header>

          <main>
            {showCard ? (
              <Card id="fp-invitation" className="is-invitation">
                <div data-stop="5" className="cht-stop" />
                <Flourish />
                <Hebrew className="cht-verse">{verse}</Hebrew>
                <Fit className="cht-script">{t.invitation}</Fit>
                {d.families.length ? (
                  <div className={`cht-families${d.families.length === 1 ? ' is-one' : ''}`}>
                    {d.families.map((f, i) => <div key={i}>{f.map((l, j) => <p key={j}>{l}</p>)}</div>)}
                  </div>
                ) : null}
                {d.phrases.thanks ? <p className="cht-text">{d.phrases.thanks}</p> : null}
                <Hebrew className="cht-he">{d.namesHe}</Hebrew>
                {d.own.map((m, i) => <p className="cht-text" key={i}>{m}</p>)}
                {d.phrases.memorial ? <p className="cht-quote is-small">{d.phrases.memorial}</p> : null}
              </Card>
            ) : null}

            {invitation || ceremony || otherVenues.length || d.city || d.date || (!days.length && dressBlock) ? (<Card id="fp-lieu" className="is-meet">
              <div data-stop="3.6" className="cht-stop" />
              <span className="cht-art is-cushion" aria-hidden="true" />
              <Fit line className="cht-script">{t.meet}</Fit>
              {invitation ? <p className="cht-quote">{invitation}</p> : null}
              {ceremony ? <Place v={ceremony} city={d.city} /> : d.city ? <div className="cht-place"><p className="cht-venue">{d.city}</p></div> : null}
              {otherVenues.map((v, i) => (
                <div key={i} className="cht-other"><Place v={v} city="" title={v.title} /><Links google={v.google} waze={v.waze} /></div>
              ))}
              {d.date ? (
                <>
                  <Flourish />
                  <Calendar date={d.date} t={t} lang={d.lang} />
                  {d.rtl || d.namesHe ? <Hebrew className="cht-he is-date">{d.heDate}</Hebrew> : null}
                  <a className="cht-btn" href={agenda} download="invitation.ics">{t.agenda}</a>
                </>
              ) : null}
              {days.length ? null : dressBlock}
            </Card>) : null}

            {showCountdown || ceremony?.google || ceremony?.waze ? (
              <section className="cht-band" data-stop="2.9">
                {showCountdown ? <Clock site={site} d={d} t={t} /> : null}
                {ceremony?.google ? <a className="cht-map" href={ceremony.google} target="_blank" rel="noopener noreferrer">{t.map} <span aria-hidden="true">↗{'\uFE0E'}</span></a> : null}
                {ceremony?.waze ? <a className="cht-map is-waze" href={ceremony.waze} target="_blank" rel="noopener noreferrer">Waze <span aria-hidden="true">↗{'\uFE0E'}</span></a> : null}
              </section>
            ) : null}

            {days.map((day, n) => {
              const single = !day.same && day.items.length === 1;
              return (
                <Card key={day.key} id={n ? undefined : 'fp-programme'} className={`is-day${day.items.length < 2 ? ' is-short' : ''}`}>
                  <div data-stop="6.5" className="cht-stop" />
                  <Flourish />
                  <p className="cht-caps">{day.same ? weekday : day.key}</p>
                  <Fit className="cht-script">{day.same ? t.party : single ? day.items[0].title : t.others}</Fit>
                  {day.same && d.phrases.reception ? <p className="cht-quote is-small">{d.phrases.reception}</p> : null}
                  <ul>
                    {day.items.map((e, i) => {
                      const art = artOf(e, i);
                      return (
                        <li key={e.id} className={i % 2 ? 'is-flip' : undefined}>
                          <span className="cht-art" style={{ backgroundImage: `url(/faire-part-chateau/${art}.webp)`, aspectRatio: ART_RATIO[art] }} aria-hidden="true" />
                          <div>
                            {e.time ? <p className="cht-time">{clockTime(e.time)}</p> : null}
                            {single ? null : <Fit as="h3" className="cht-event">{e.title}</Fit>}
                            {e.place ? <p className="cht-text">{e.place}</p> : null}
                            {e.description ? <p className="cht-note">{e.description}</p> : null}
                            {e.place && !(e.type === 'houppa' && ceremony) ? <Links google={e.directions} waze={e.waze} /> : null}
                          </div>
                          {i < day.items.length - 1 ? (
                            <svg className="cht-curve" viewBox="0 0 302 82" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M1 1C70 92 180 88 301 74" /></svg>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                  {n === days.length - 1 ? dressBlock : null}
                </Card>
              );
            })}

            <Card className="is-optional"><div className="cht-optional">{renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never)}</div></Card>

            <Card id="fp-rsvp" className="is-reply">
              <div data-stop="1" className="cht-stop" />
              <Crest site={site} d={d} />
              {showRsvp ? (
                <>
                  <Fit className="cht-script">{site.rsvpForm?.title?.trim() || t.reply}</Fit>
                  <p className="cht-ask">{d.S.rsvp}</p>
                  <p className="cht-text">{rsvpIntro(site, d)}</p>
                  {/* Aperçu du builder : le formulaire est déplié, pour que le couple voie ses champs */}
                  {preview ? <div className="cht-form">{form}</div> : <button type="button" className="cht-btn" onClick={() => { stop(); dialog.current?.showModal(); }}>{t.answer}</button>}
                </>
              ) : null}
              {named ? (
                <>
                  <Flourish />
                  <p className="cht-love">{t.love}</p>
                  <Fit as="p" line className="cht-sign"><span translate="no"><Names names={names} /></span></Fit>
                </>
              ) : null}
            </Card>
          </main>
          {preview ? null : <footer className="cht-footer"><button type="button" onClick={again}>{t.again}</button></footer>}
          {showRsvp && !preview ? (
            <dialog ref={dialog} className="cht-dialog cht-form" aria-label={t.reply} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
              <div>
                <button type="button" className="cht-close" aria-label={t.close} onClick={() => dialog.current?.close()}>×</button>
                <h2 translate="no">{label}</h2>
                {form}
              </div>
            </dialog>
          ) : null}
        </div>

        {stage === 'open' ? null : (
          <div className="cht-cover" onClick={skip}>
            <link rel="preload" as="image" href="/faire-part-chateau/velours.webp" {...{ fetchpriority: 'high' }} />
            <div className="cht-door is-left" />
            <div className="cht-door is-right" />
            <button type="button" className="cht-open" aria-label={`${t.open} · ${label}`} aria-disabled={stage !== 'closed'} onClick={start}>
              <span className="cht-plaque" aria-hidden="true"><Emblem site={site} d={d} color="#a3752a" amp /></span>
            </button>
            <p className="cht-hint" aria-hidden="true">{t.hint}</p>
          </div>
        )}
      </div>

      {stage === 'open' ? (
        <div className="cht-tools">
          {hasMusic ? (
            <button type="button" data-music-toggle onClick={toggle} aria-label={t.music[playing ? 1 : 0]} title={t.music[playing ? 1 : 0]} style={{ opacity: playing ? 1 : 0.65 }}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M8 5.200 20 3v13.200a3.100 2.600 0 1 1-1.700-2.300V7.600L9.700 9.200v9.400A3.100 2.600 0 1 1 8 16.300Z" /></svg>
            </button>
          ) : null}
          {auto ? (
            <button type="button" onClick={stop} aria-label={t.stop} title={t.stop}>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M7 5h3.200v14H7zM13.800 5H17v14h-3.200z" /></svg>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
