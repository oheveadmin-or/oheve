/**
 * « Le Jardin des Lys » (style `faire-part-lys`), reproduit d'une maquette :
 * deux battants fleuris fermés d'un sceau olive, puis de longues cartes ivoire
 * à l'arche dorée (les prénoms et la serre, le lieu et le calendrier, le
 * programme illustré, la réponse), séparées par un bandeau vert.
 *
 * Décor et couleurs sont fixes ; le contenu vient du couple (cf. data.ts). Ce
 * qui n'était pas dans la maquette (familles, passouk, hôtels…) n'apparaît que
 * si le couple l'a rempli. Styles : lys.css, en cqw (1 cqw = 10,8 px maquette).
 */
import type { CSSProperties, ReactNode } from 'react';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { defaultInvitationTexts, INVITATION_TEXT_FIELDS, type InvitationTextKey } from '../../data/invitationTexts';
import { themePhraseFields } from '../../data/themeFields';
import { chosenFont } from '../../utils/chosenFonts';
import { parseEventTime } from '../../utils/eventOrder';
import { prefersReducedMotion, useCountdown } from '../invitationParts';
import { PublicMusicButton, renderOptionalSections, tintMonogram } from '../templateParts';
import { calendarHref } from './barMitsvaParts';
import { fairePartData, type FairePartData, type ProgramItem } from './data';
import { Fit, Hebrew, Names, Rsvp, rsvpIntro } from './parts';
import './lys.css';

const INK = '#2c4a3b';
const PAPER = '#faf2e3';

const FR = {
  locale: 'fr-FR',
  hint: 'Touchez le sceau',
  open: (n: string) => `Ouvrir le faire-part${n ? ` de ${n}` : ''}`,
  under: 'Sous la houppa',
  invitation: 'L’invitation',
  place: 'Le lieu',
  weekStart: 1,
  agenda: 'Ajouter à mon agenda',
  wedding: 'Mariage',
  before: 'Avant le grand jour',
  units: ['jours', 'heures', 'minutes', 'secondes'],
  map: 'Voir le lieu sur la carte',
  waze: 'Ouvrir dans Waze',
  program: 'Le programme',
  reply: 'Votre réponse',
  join: 'Serez-vous des nôtres\u00a0?',
  answer: 'Je réponds',
  close: 'Fermer',
  love: 'Avec tout notre amour,',
  replay: 'Revoir l’ouverture',
  pause: 'Arrêter le défilement',
};
const STR: Record<SiteLanguage, typeof FR> = {
  fr: FR,
  he: {
    locale: 'he-IL',
    hint: 'לחצו על החותם',
    open: (n) => `לפתיחת ההזמנה${n ? ` של ${n}` : ''}`,
    under: 'תחת החופה',
    invitation: 'ההזמנה',
    place: 'המקום',
    weekStart: 0,
    agenda: 'הוספה ליומן',
    wedding: 'חתונה',
    before: 'עד היום הגדול',
    units: ['ימים', 'שעות', 'דקות', 'שניות'],
    map: 'למיקום במפה',
    waze: 'לפתיחה ב-Waze',
    program: 'תוכנית האירוע',
    reply: 'אישור הגעה',
    join: 'תהיו איתנו?',
    answer: 'לאישור הגעה',
    close: 'סגירה',
    love: 'באהבה רבה,',
    replay: 'לצפות שוב בפתיחה',
    pause: 'עצירת הגלילה',
  },
  en: {
    locale: 'en-GB',
    hint: 'Touch the seal',
    open: (n) => `Open the invitation${n ? ` of ${n}` : ''}`,
    under: 'Under the chuppah',
    invitation: 'The invitation',
    place: 'The venue',
    weekStart: 1,
    agenda: 'Add to my calendar',
    wedding: 'Wedding',
    before: 'Until the big day',
    units: ['days', 'hours', 'minutes', 'seconds'],
    map: 'See the venue on the map',
    waze: 'Open in Waze',
    program: 'The programme',
    reply: 'Your reply',
    join: 'Will you join us?',
    answer: 'Reply',
    close: 'Close',
    love: 'With all our love,',
    replay: 'See the opening again',
    pause: 'Stop scrolling',
  },
};

const Flourish = () => (
  <svg className="ly-flourish" viewBox="0 0 392 30" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    {[undefined, 'matrix(-1 0 0 1 392 0)'].map((t, i) => (
      <path key={i} transform={t} d="M1 15C52-5 112 28 173 14M1 15C24 9 40 12 48 20M114 3C130 1 146 5 155 12" />
    ))}
    <path d="M196 24C189 17 184 14 184 10C184 6 191 5 196 9C201 5 208 6 208 10C208 14 203 17 196 24Z" fill="currentColor" stroke="none" />
  </svg>
);

/** Carte ivoire à l'arche : traits dorés en haut, montants répétés jusqu'en bas */
function Card({ id, className = '', lily, stop, children }: { id?: string; className?: string; lily?: boolean; stop?: boolean; children: ReactNode }) {
  return (
    <section className={`ly-card ${className}`} id={id} data-ly-stop={stop ? '' : undefined}>
      <div className="ly-traits" aria-hidden="true" />
      {lily ? <img className="ly-lily" src="/faire-part-lys/lys.webp" alt="" width={416} height={447} /> : null}
      {children}
    </section>
  );
}

/** Le mois en entier, le jour J entouré à la plume */
function MonthCalendar({ date, locale, weekStart }: { date: Date; locale: string; weekStart: number }) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const blanks = (new Date(y, m, 1).getDay() - weekStart + 7) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  // 4 janvier 1970 = un dimanche
  const heads = Array.from({ length: 7 }, (_, i) => new Date(1970, 0, 4 + weekStart + i).toLocaleDateString(locale, { weekday: 'narrow' }));
  return (
    <div className="ly-calendar">
      <p className="ly-month">{date.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</p>
      <div className="ly-days" role="img" aria-label={date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}>
        {heads.map((h, i) => <b key={`h${i}`}>{h}</b>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => (
          <span key={i}>
            {i + 1}
            {i + 1 === date.getDate() ? (
              <svg viewBox="0 0 92 90" aria-hidden="true"><path d="M12 28C24 8 52 0 72 6C92 12 92 40 80 60C68 80 40 92 18 82C-2 72 0 44 14 24C24 10 40 5 55 5" /></svg>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function Clock({ iso, t, names }: { iso: string; t: typeof FR; names: string[] }) {
  const c = useCountdown(iso);
  if (!c.valid) return null;
  if (c.done) return <Fit as="p" line className="ly-clock-names"><Names names={names} /></Fit>;
  return (
    <>
      <p className="ly-caption">{t.before}</p>
      <div className="ly-clock" role="timer" aria-label={t.before}>
        {[c.d, c.h, c.m, c.s].map((v, i) => <div key={i}>{String(v).padStart(2, '0')}<small>{t.units[i]}</small></div>)}
      </div>
    </>
  );
}

type Art = 'alliances' | 'coupes' | 'gramophone';
function artOf(e: ProgramItem): Art {
  if (e.type === 'houppa' || e.type === 'mairie') return 'alliances';
  if (['chabbat', 'chabbat-hatan', 'brunch', 'sheva-berakhot'].includes(e.type) || /cocktail|vin d.honneur|ap[ée]ro|kabbalat|kiddouch|kidouch|קבלת|קידוש/i.test(e.title)) return 'coupes';
  return 'gramophone';
}

/** Deux initiales gravées dans la cire, ou le logo choisi par le couple */
function Seal({ site, d }: { site: WeddingSite; d: FairePartData }) {
  const logo = chosenLogo(site);
  return (
    <span className="ly-seal" aria-hidden="true">
      {logo
        ? <CoupleLogo svg={tintMonogram(logo, '#b7ae78', '#626033')} className="ly-seal-logo" />
        : <Fit as="p" line className="ly-initials">{d.initials.map((l, i) => <span key={i}>{i ? <small>&amp;</small> : null}{l}</span>)}</Fit>}
    </span>
  );
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function LysTemplate({ site }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'lys'), [site]);
  const t = STR[d.lang] ?? FR;
  const c = site.content ?? {};
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  const [preview, setPreview] = useState(false);
  const [rolling, setRolling] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const replayed = useRef(false);
  const title = useRef<HTMLDivElement>(null);
  const openedByGuest = useRef(false);

  // Aperçu du builder (non cliquable) : battants déjà ouverts, sauf pendant « ▶ Voir l'ouverture »
  useLayoutEffect(() => {
    const scroller = root.current?.closest('.iphone-scroll');
    if (!scroller) return;
    setPreview(true);
    if (!scroller.classList.contains('is-replay')) setPhase('open');
  }, []);

  function start() {
    if (phase !== 'closed') return;
    openedByGuest.current = true;
    if (prefersReducedMotion()) setPhase('open');
    else setPhase('opening');
  }
  useEffect(() => {
    if (phase !== 'opening') return;
    const timer = window.setTimeout(() => {
      setPhase('open');
      if (!root.current?.closest('.iphone-scroll')) setRolling(true);
    }, 4700);
    return () => window.clearTimeout(timer);
  }, [phase]);
  useEffect(() => {
    if (phase === 'closed' && replayed.current) openButton.current?.focus({ preventScroll: true });
    // Le bouton du sceau disparaît : clavier et lecteur d'écran reprennent sur les prénoms
    if (phase === 'open' && openedByGuest.current && !root.current?.closest('.iphone-scroll')) title.current?.focus({ preventScroll: true });
  }, [phase]);

  // Après l'ouverture, la page défile seule, carte par carte, jusqu'à la réponse.
  // Le moindre geste de l'invité lui rend la main.
  useEffect(() => {
    if (!rolling) return;
    let frame = 0;
    const stop = (e?: Event) => {
      if (e?.target instanceof Element && e.target.closest('[data-music-toggle]')) return;
      setRolling(false);
    };
    const events = ['touchstart', 'pointerdown', 'wheel', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
    const stops = [...(root.current?.querySelectorAll<HTMLElement>('[data-ly-stop]') ?? [])];
    let at = 3.3;
    const steps = stops.map((el) => {
      const move = el.classList.contains('ly-band') ? 2.1 : 3.3;
      const rest = el.classList.contains('ly-band') ? 2.9 : el.classList.contains('is-program') ? 6.5 : 3.6;
      const step = { el, from: at, to: at + move };
      at += move + rest;
      return step;
    });
    const t0 = performance.now();
    const tick = (now: number) => {
      const s = (now - t0) / 1000;
      let y = 0;
      for (const step of steps) {
        if (s < step.from) break;
        const r = step.el.getBoundingClientRect();
        const spare = r.height - window.innerHeight;
        const target = r.top + window.scrollY + (spare > window.innerHeight * 0.2 ? 0 : spare / 2);
        const u = clamp((s - step.from) / (step.to - step.from));
        y += (target - y) * u * u * (3 - 2 * u);
      }
      if (steps.length && s >= steps[0].from) window.scrollTo(0, Math.round(y));
      if (steps.length && s < steps[steps.length - 1].to) frame = requestAnimationFrame(tick);
      else setRolling(false);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, [rolling]);

  function replay() {
    replayed.current = true;
    window.scrollTo(0, 0);
    setRolling(false);
    setPhase('closed');
  }

  // ── Phrases : celles du couple, sinon celles du modèle (themeFields.ts › PHRASES) ──
  const fields = useMemo(() => themePhraseFields('faire-part-lys', INVITATION_TEXT_FIELDS), []);
  const phrase = (k: InvitationTextKey) => {
    const text = d.phrases[k];
    const field = fields.find((f) => f.key === k);
    // Phrase du modèle jamais modifiée, sur un site en hébreu : sa version hébraïque
    return d.rtl && text && field && text === field.fr.trim() ? field.he : text;
  };
  // « Remercient Hachem… » n'a pas de sujet sans les noms des familles
  const thanksUntouched = d.phrases.thanks === (defaultInvitationTexts(site.eventType).thanks?.fr ?? '').trim();
  const thanks = d.families.length || !thanksUntouched ? phrase('thanks') : '';
  const hasInvitation = !!(d.verse || d.families.length || thanks || d.own.length);

  const names = d.names.length ? d.names : [d.mainLabel];
  const [ceremony] = d.venues;
  const placeName = ceremony ? ceremony.name || ceremony.address : '';
  const cityApart = d.city && !d.venues.some((v) => `${v.name} ${v.address}`.toLowerCase().includes(d.city.toLowerCase())) ? d.city : '';
  const agenda = calendarHref(site, d, t.wedding, names.join(' & '));
  const minutes = parseEventTime(site.time) ?? 0;
  const target = d.date ? new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate(), Math.floor(minutes / 60), minutes % 60).toISOString() : '';
  const maps = d.venues.filter((v) => v.google || v.waze);
  // Itinéraire sous un moment du programme : lien donné par le couple, autre jour ou vraie adresse
  // (« Sous la verrière » n'est pas un lieu à chercher sur une carte)
  const mapped = new Set((c.jewishEvents ?? []).filter((e) => e.googleMapsUrl?.trim() || e.wazeUrl?.trim()).map((e) => e.id));
  const showRsvp = site.sections?.rsvp !== false;
  const logo = chosenLogo(site);
  const invitation = phrase('invitation');
  const reception = phrase('reception');
  const memorial = phrase('memorial');
  const dress = phrase('dressCode') || c.dressCode?.text?.trim() || '';

  // Sans programme, la tenue rejoint la carte du lieu au lieu d'occuper une carte vide
  const looseDress = d.program.length ? '' : dress;

  // Rubriques facultatives (hôtels, questions, liste…) : seulement si le couple les a remplies
  const gifts = c.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: '#84591c', textColor: INK },
      sections: {
        ...site.sections,
        hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false, gallery: false,
        giftRegistry: site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site],
  );

  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const serif = chosenFont(site.theme, 'fontFamily') || "'Bodoni 72', 'Bodoni Moda', Didot, Georgia, serif";
  const script = "'Snell Roundhand', 'Oheve Roundhand', 'Pinyon Script', cursive";
  const ownNames = chosenFont(site.theme, 'scriptFontFamily');
  const vars = {
    '--ly-serif': d.rtl ? hebrew : serif,
    // Italiques et petites capitales de la maquette
    '--ly-ital': d.rtl ? hebrew : chosenFont(site.theme, 'fontFamily') || "'Baskervville', Baskerville, 'Bodoni Moda', Georgia, serif",
    '--ly-script': d.rtl ? hebrew : chosenFont(site.theme, 'titleFontFamily') || script,
    // Un prénom resté en lettres latines garde sa police, même sur le site en hébreu
    '--ly-names': d.rtl ? `${ownNames || serif}, ${hebrew}` : ownNames || serif,
    '--ly-sign': d.rtl ? `${ownNames || script}, ${hebrew}` : ownNames || script,
  } as CSSProperties;
  const open = phase === 'open';

  return (
    <div className={`ly-root is-${phase}${ownNames ? ' is-own-names' : ''}`} ref={root} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="ly-page">
        <header className="ly-hero" id="fp-accueil">
          <Card className="is-hero" lily>
            <Hebrew className="ly-verse is-hero">{d.namesHe}</Hebrew>
            {d.wedding ? <p className="ly-caps is-gold ly-under">{t.under}</p> : null}
            <div className="ly-names" ref={title} tabIndex={-1}>
              {/* Un seul bloc : si un prénom est trop long, les deux gardent la même taille */}
              <Fit as="h1" line>
                {names.map((n, i) => <Fragment key={i}>{i ? <>{' '}<i className="ly-amp">&amp;</i>{' '}</> : null}<span>{n}</span></Fragment>)}
              </Fit>
            </div>
            <img className="ly-serre" src="/faire-part-lys/serre.webp" alt="" width={814} height={541} />
            {d.longDate ? <Fit as="p" line className="ly-caps ly-date">{d.longDate}</Fit> : null}
            {d.longDate && (d.rtl || d.namesHe) ? <Hebrew className="ly-verse">{d.heDate}</Hebrew> : null}
            {d.city ? <p className="ly-it">{d.city}</p> : null}
          </Card>

          {open ? null : (
            <div className="ly-doors">
              {(['gauche', 'droite'] as const).map((s) => <div key={s} className={`ly-door is-${s}`} aria-hidden="true"><i /></div>)}
              <button type="button" className="ly-open" ref={openButton} aria-label={t.open(d.label)} disabled={phase !== 'closed'} onClick={start}>
                <Seal site={site} d={d} />
                <span className="ly-hint" aria-hidden="true">{t.hint}</span>
              </button>
            </div>
          )}
        </header>

        {open ? (
          <main>
            {hasInvitation ? (
              <Card id="fp-invitation" lily stop>
                <Fit line className="ly-script">{t.invitation}</Fit>
                <Hebrew className="ly-verse">{d.verse}</Hebrew>
                {d.families.length ? (
                  <div className={`ly-families${d.families.length === 1 ? ' is-one' : ''}`}>
                    {d.families.map((f, i) => <div key={i}>{f.map((l, j) => <p key={j}>{l}</p>)}</div>)}
                  </div>
                ) : null}
                {thanks ? <p className="ly-text is-it">{thanks}</p> : null}
                {d.own.map((m, i) => <p className="ly-text" key={i}>{m}</p>)}
                <Flourish />
              </Card>
            ) : null}

            {ceremony || d.date || invitation || cityApart || reception || looseDress ? (
              <Card id="fp-lieu" className={d.date ? '' : 'is-short'} lily stop>
                {ceremony || d.city ? <Fit line className="ly-script">{t.place}</Fit> : null}
                {invitation ? <p className="ly-text is-it">{invitation}</p> : null}
                {d.venues.map((v, i) => (
                  <div className="ly-place" key={i}>
                    {d.venues.length > 1 ? <p className="ly-it">{v.title}</p> : null}
                    <Fit as="p" className="ly-venue">{v.name || v.address}</Fit>
                    {v.name && v.address ? <p className="ly-caps is-gold">{v.address}</p> : null}
                    {i === 0 && cityApart ? <p className="ly-caps is-gold">{cityApart}</p> : null}
                    {v.description?.trim() ? <p className="ly-small">{v.description.trim()}</p> : null}
                  </div>
                ))}
                {!ceremony && d.city ? <p className="ly-venue">{d.city}</p> : null}
                {reception ? <p className="ly-text is-it">{reception}</p> : null}
                {d.date ? (
                  <>
                    <Flourish />
                    <MonthCalendar date={d.date} locale={t.locale} weekStart={t.weekStart} />
                    {agenda ? <a className="ly-btn" href={agenda} download="mariage.ics">{t.agenda}</a> : null}
                  </>
                ) : null}
                {looseDress ? <p className="ly-caps ly-dress">{looseDress}</p> : null}
              </Card>
            ) : null}

            {d.date || maps.length ? (
              <section className="ly-band" data-ly-stop="">
                {target ? <Clock iso={target} t={t} names={names} /> : null}
                {maps.map((v, i) => (
                  <p className="ly-maps" key={i}>
                    {maps.length > 1 ? <span>{v.title}</span> : null}
                    {v.google ? <a href={v.google} aria-label={`${t.map} : ${v.name || v.title}`} target="_blank" rel="noopener noreferrer">{t.map}{' ↗\uFE0E'}</a> : null}
                    {v.waze ? <a href={v.waze} aria-label={`${t.waze} : ${v.name || v.title}`} target="_blank" rel="noopener noreferrer">{t.waze}{' ↗\uFE0E'}</a> : null}
                  </p>
                ))}
              </section>
            ) : null}

            {d.program.length ? (
              <Card id="fp-programme" className="is-program" lily stop>
                <Fit line className="ly-script">{t.program}</Fit>
                <ul className="ly-program">
                    {d.program.map((e, i) => (
                      <li key={e.id} className={i % 2 ? 'is-flip' : undefined}>
                        <img src={`/faire-part-lys/${artOf(e)}.webp`} alt="" width={306} height={306} />
                        <div>
                          {e.day ? <p className="ly-small">{e.day}</p> : null}
                          {e.time ? <p className="ly-time">{e.time.replace(/\sh$/, ' h 00')}</p> : null}
                          <Fit as="h3" className="ly-event">{e.title}</Fit>
                          {e.place ? <p className="ly-small">{e.place}</p> : null}
                          {e.description ? <p className="ly-small">{e.description}</p> : null}
                          {e.place && e.place !== placeName && (mapped.has(e.id) || !e.sameDay || /\d/.test(e.place)) && (e.directions || e.waze) ? (
                            <p className="ly-links">
                              {e.directions ? <a href={e.directions} aria-label={`Google Maps : ${e.title}`} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
                              {e.waze ? <a href={e.waze} aria-label={`Waze : ${e.title}`} target="_blank" rel="noopener noreferrer">Waze</a> : null}
                            </p>
                          ) : null}
                        </div>
                        {i < d.program.length - 1 ? <svg className="ly-curve" viewBox="0 0 300 82" aria-hidden="true"><path d="M1 1C62 78 150 90 299 74" /></svg> : null}
                      </li>
                    ))}
                </ul>
                {dress ? <p className="ly-caps ly-dress">{dress}</p> : null}
              </Card>
            ) : null}

            <Card className="is-optional"><div className="ly-optional">{renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never)}</div></Card>

            <Card id="fp-rsvp" className="is-reply" lily stop>
              {showRsvp ? (
                <>
                  <Fit line className="ly-script">{t.reply}</Fit>
                  <Fit className="ly-join">{site.rsvpForm?.title?.trim() || t.join}</Fit>
                  <p className="ly-text">{rsvpIntro(site, d)}</p>
                  <button type="button" className="ly-btn" onClick={() => { setRolling(false); dialog.current?.showModal(); }}>{t.answer}</button>
                  {/* Dans l'aperçu du builder, rien n'est cliquable : le formulaire est montré sous le bouton */}
                  {preview ? <div className="ly-form is-inline"><Rsvp site={site} d={d} /></div> : null}
                  <Flourish />
                </>
              ) : null}
              {memorial ? <p className="ly-small ly-memorial">{memorial}</p> : null}
              <p className="ly-text is-it">{t.love}</p>
              <Fit as="p" line className="ly-sign"><Names names={names} /></Fit>
              {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="ly-logo" /> : null}
            </Card>
            {preview ? null : <footer className="ly-footer"><button type="button" onClick={replay}>{t.replay}</button></footer>}
          </main>
        ) : null}
      </div>

      {showRsvp && open && !preview ? (
        <dialog className="ly-dialog" ref={dialog} aria-labelledby="ly-dialog-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
          <div className="ly-form">
            <button type="button" className="ly-close" aria-label={t.close} onClick={() => dialog.current?.close()}>×</button>
            <h2 id="ly-dialog-title"><Names names={names} /></h2>
            <Rsvp site={site} d={d} />
          </div>
        </dialog>
      ) : null}
      <div className="ly-tools">
        <PublicMusicButton site={site} color={PAPER} background={INK} note />
        {rolling ? <button type="button" className="ly-pause" aria-label={t.pause} title={t.pause} onClick={() => setRolling(false)}><i /><i /></button> : null}
      </div>
    </div>
  );
}
