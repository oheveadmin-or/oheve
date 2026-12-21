/**
 * « Le Grand Escalier » (style `faire-part-escalier`), reproduit d'une vidéo :
 * les mariés de dos sur l'escalier d'un palais, une enveloppe au trait doré
 * fermée d'un cachet de cire, les prénoms qui s'écrivent, le carton au cadre
 * baroque, « Le grand jour », puis de nouveau les mariés.
 *
 * La photo reste en place derrière la page et s'assombrit au défilement. Décor
 * et couleurs sont fixes ; le contenu vient du couple (cf. data.ts). Les textes
 * facultatifs (familles, pensée, tenue…) n'apparaissent sur le carton que si le
 * couple les a remplis. Styles : escalier.css, en cqw.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { BilingualText, InvitationTexts, SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { PublicMusicButton, renderOptionalSections, tintMonogram } from '../templateParts';
import { fairePartData, type FairePartData, type ProgramItem, type Venue } from './data';
import { Anchor, Fit, Hebrew, Names, Rsvp, rsvpIntro } from './parts';
import './escalier.css';

const INK = '#3a2414';
const PAPER = '#f6e8cd';

const FR = {
  invitation: 'L’invitation',
  open: 'Ouvrir l’invitation',
  hint: 'Touchez le cachet pour ouvrir',
  next: 'Lire le faire-part',
  marry: 'Nous nous marions',
  help: 'Avec l’aide d’Hachem',
  invite: 'Nous avons la joie de vous convier\nà notre mariage',
  at: (t: string) => (/^\d/.test(t) ? `à ${t}` : t),
  bigDay: 'Le grand jour',
  locale: 'fr-FR',
};
const STR: Record<SiteLanguage, typeof FR> = {
  fr: FR,
  he: {
    invitation: 'ההזמנה',
    open: 'לפתיחת ההזמנה',
    hint: 'לחצו על החותם לפתיחה',
    next: 'להזמנה',
    marry: 'אנחנו מתחתנים',
    help: 'בעזרת השם',
    invite: 'אנו שמחים ונרגשים להזמינכם\nלחתונתנו',
    at: (t) => (/^\d/.test(t) ? `בשעה ${t}` : t),
    bigDay: 'היום הגדול',
    locale: 'he-IL',
  },
  en: {
    invitation: 'The invitation',
    open: 'Open the invitation',
    hint: 'Tap the seal to open',
    next: 'Read the invitation',
    marry: 'We are getting married',
    help: 'With the help of Hashem',
    invite: 'We joyfully invite you\nto our wedding',
    at: (t) => (/^\d/.test(t) ? `at ${t}` : t),
    bigDay: 'The big day',
    locale: 'en-GB',
  },
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));

const Rule = () => <div className="es-rule" aria-hidden="true"><i /></div>;

/** Poussière d'or : positions fixes (pas de hasard au rendu) */
const DUST = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  animationDelay: `${-((i * 1.7) % 11)}s`,
  animationDuration: `${9 + (i % 5) * 1.6}s`,
  '--s': `${1 + (i % 3) * 0.6}px`,
} as CSSProperties));

/** Cachet de cire : le logo choisi par le couple, sinon ses initiales entrelacées */
function Seal({ site, d }: { site: WeddingSite; d: FairePartData }) {
  const logo = chosenLogo(site);
  const letters = d.initials;
  const hebrew = letters.some((l) => /[א-ת]/.test(l));
  const kind = `${letters.length === 1 ? ' is-one' : letters.some((l) => /[MW]/i.test(l)) ? ' is-wide' : ''}${hebrew ? ' is-he' : ''}`;
  return (
    <span className="es-seal" aria-hidden="true">
      {logo ? (
        <CoupleLogo svg={tintMonogram(logo, '#8a5524', '#cda270')} className="es-seal-logo" />
      ) : (
        <span className={`es-initials${kind}`} dir={hebrew ? 'rtl' : 'ltr'}>
          {letters.map((l, i) => <span key={i}>{l}</span>)}
        </span>
      )}
    </span>
  );
}

function Frame({ id, className = '', children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`es-card ${className}`} id={id}>
      <div className="es-frame"><div className="es-body">{children}</div></div>
    </section>
  );
}

function Links({ google, waze }: { google?: string; waze?: string; label?: string }) {
  if (!google && !waze) return null;
  return (
    <p className="es-links">
      {google ? <a href={google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
      {waze ? <a href={waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
    </p>
  );
}

function Place({ v, city, title, label }: { v: Venue; city: string; title?: string; label: string }) {
  const name = v.name || v.address || '';
  const address = v.name ? v.address ?? '' : '';
  const town = city && !`${name} ${address}`.toLowerCase().includes(city.toLowerCase()) ? city : '';
  return (
    <div className="es-place">
      {title ? <p className="es-it">{title}</p> : null}
      {name ? <p className="es-venue">{name}</p> : null}
      {address ? <p className="es-it">{address}</p> : null}
      {town ? <p className="es-it">{town}</p> : null}
      {v.description?.trim() ? <p className="es-small">{v.description.trim()}</p> : null}
      <Links google={v.google} waze={v.waze} label={label} />
    </div>
  );
}

/** Programme par jour : « Le grand jour » pour le mariage, le nom de la fête pour les autres */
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

/** Les lignes du programme montent l'une après l'autre quand elles arrivent à l'écran */
function Reveal({ as: Tag = 'div', className = '', children }: { as?: 'div' | 'li'; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setSeen(true);
      io.disconnect();
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref as never} className={`es-reveal${seen ? ' is-in' : ''} ${className}`}>{children}</Tag>;
}

export function EscalierTemplate({ site }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'escalier'), [site]);
  const t = STR[d.lang] ?? FR;
  const c = site.content ?? {};
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const closing = useRef<HTMLElement>(null);

  // Aperçu du builder (non cliquable) : cachet déjà ouvert, sauf pendant « ▶ Voir l'ouverture »
  useLayoutEffect(() => {
    const scroller = root.current?.closest('.iphone-scroll');
    if (scroller && !scroller.classList.contains('is-replay')) setOpen(true);
  }, []);

  // La photo s'assombrit quand le carton monte et s'éclaire à nouveau à la fin.
  // Mesuré sur la photo (toujours à l'écran) : marche aussi dans l'aperçu du builder.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const s = stage.current?.getBoundingClientRect();
      const a = content.current?.getBoundingClientRect();
      const z = closing.current?.getBoundingClientRect();
      if (!s || !a || !z || !s.height) return;
      const rise = (s.bottom - a.top) / s.height;
      const dark = clamp(rise / 0.75) * (1 - clamp((s.bottom - z.top) / s.height / 0.85));
      root.current?.style.setProperty('--dark', dark.toFixed(3));
      // L'invité qui fait défiler sans toucher le cachet l'ouvre aussi
      if (rise > 0.03) setOpen(true);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    // 1re mesure à l'image suivante : l'aperçu a le temps de remonter en haut (« ▶ Voir l'ouverture »)
    frame = requestAnimationFrame(measure);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const names = d.names.length ? d.names : [d.mainLabel];
  const digits = d.date ? [d.date.getDate(), d.date.getMonth() + 1].map((n) => String(n).padStart(2, '0')).concat(String(d.date.getFullYear())) : [];
  const weekday = d.date ? d.date.toLocaleDateString(t.locale, { weekday: 'long' }) : '';
  const dayText = d.date ? d.date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  // Phrases du faire-part : TOUTES celles de l'étape « Textes » s'affichent,
  // préremplies comprises (le couple vide une case pour retirer la phrase).
  const texts = c.invitationTexts;
  const phrase = (k: keyof InvitationTexts) => {
    const v: BilingualText | undefined = texts?.[k];
    return (d.lang === 'he' && v?.he?.trim()) || v?.fr?.trim() || '';
  };
  const thanks = phrase('thanks');
  // Ancien site sans phrases enregistrées : la phrase d'accueil du modèle
  const invitation = texts ? phrase('invitation') : t.invite;
  const reception = phrase('reception');
  const memorial = phrase('memorial') || c.texts?.memorialText?.trim() || '';
  const dress = phrase('dressCode') || c.dressCode?.text?.trim() || '';
  const logo = chosenLogo(site);
  const chosenVerse = c.hebrewQuote?.trim() || d.verse;

  const [ceremony] = d.venues;
  const otherVenues = d.venues.slice(1);
  const showRsvp = site.sections?.rsvp !== false;

  // Un seul événement, déjà écrit en entier sur le carton : pas de programme en double
  const days = byDay(d.program).filter((day) => !(day.same && day.items.length === 1 && day.items[0].type === 'houppa' && !day.items[0].description));

  // Rubriques facultatives (hôtels, questions, photos…) : seulement si le couple les a remplies
  const gifts = c.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: '#8a5a22', textColor: INK },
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
  const script = site.theme.scriptFontFamily || "'Snell Roundhand', 'Oheve Roundhand', 'Oheve Anglaise', 'Pinyon Script', cursive";
  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const vars = {
    '--es-serif': d.rtl ? hebrew : serif,
    '--es-script': d.rtl ? hebrew : site.theme.titleFontFamily || script,
    // Un prénom resté en lettres latines garde l'anglaise, même sur le site en hébreu
    '--es-names': d.rtl ? `${script}, ${hebrew}` : script,
  } as CSSProperties;

  return (
    <div className={`es-root${open ? ' is-open' : ''}`} ref={root} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="es-page">
        <div className="es-stage" ref={stage} aria-hidden="true">
          <div className="es-photo" />
          <div className="es-shade" />
          <div className="es-dust">{DUST.map((s, i) => <i key={i} style={s} />)}</div>
        </div>

        <header className="es-hero" id="fp-accueil">
          {/* L'enveloppe : quatre traits qui se rejoignent sous le cachet */}
          <div className="es-envelope">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {['M0 0 50 50', 'M100 0 50 50', 'M0 100 50 50', 'M100 100 50 50'].map((p) => <path key={p} d={p} style={{ transformOrigin: p.split(' 50')[0].replace(/^M/, '').split(' ').map((v) => `${v}px`).join(' ') }} vectorEffect="non-scaling-stroke" />)}
            </svg>
            <Fit as="p" line className="es-cover-title">{t.invitation}</Fit>
            <button type="button" className="es-open" aria-label={t.open} tabIndex={open ? -1 : undefined} onClick={() => setOpen(true)}><Seal site={site} d={d} /></button>
            <div className="es-cover-date">
              {digits.length ? (<><Rule /><p className="es-digits" dir="ltr"><span>{digits[0]}</span><i>·</i><span>{digits[1]}</span><i>·</i><span>{digits[2]}</span></p></>) : null}
              <p className="es-hint" aria-hidden="true">{t.hint}</p>
            </div>
          </div>

          <div className="es-title">
            <Hebrew className="es-verse">{chosenVerse}</Hebrew>
            <div className={`es-names${names.length > 1 ? '' : ' is-one'}`} role="heading" aria-level={1} aria-label={d.label}>
              {names.map((n, i) => (
                <div key={i} className="es-name">
                  {i ? <i className="es-amp">&amp;</i> : null}
                  <Fit as="p" line>{n}</Fit>
                </div>
              ))}
            </div>
            <div className="es-marry">
              <Rule />
              <p>{d.wedding ? t.marry : d.mainLabel}</p>
              <Anchor className="es-next" to="fp-invitation"><span className="es-sr">{t.next}</span></Anchor>
            </div>
          </div>
        </header>

        <main ref={content}>
          <Frame id="fp-invitation">
            {logo ? (
              <CoupleLogo
                svg={tintMonogram(logo, INK, PAPER)}
                className="es-logo"
                style={{ width: `${Math.round(18 + (14 * (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }}
              />
            ) : null}
            <Fit as="p" line className="es-script">{t.help}</Fit>
            {d.families.length ? (
              <div className={`es-families${d.families.length === 1 ? ' is-one' : ''}`}>
                {d.families.map((f, i) => <div key={i}>{f.map((l, j) => <p key={j}>{l}</p>)}</div>)}
              </div>
            ) : null}
            {thanks ? <p className="es-text">{thanks}</p> : null}
            {/* Les prénoms, dans la police « prénoms » choisie à l'étape Style */}
            <Fit as="p" line className="es-card-names"><Names names={names} /></Fit>
            <Hebrew className="es-he">{d.namesHe}</Hebrew>
            {invitation ? <p className="es-text">{invitation}</p> : null}
            {d.own.map((m, i) => <p className="es-text" key={i}>{m}</p>)}
            {d.date ? (
              <div className="es-when">
                <p className="es-it is-day">{weekday}</p>
                <Fit as="p" line className="es-date">{dayText}</Fit>
                {d.time ? <p className="es-it is-hour">{t.at(d.time)}</p> : null}
                {d.rtl || d.namesHe ? <Hebrew className="es-he">{d.heDate}</Hebrew> : null}
              </div>
            ) : null}
            {ceremony ? <Place v={ceremony} city={d.city} label={d.S.directions} /> : d.city ? <p className="es-venue">{d.city}</p> : null}
            {reception ? <p className="es-text">{reception}</p> : null}
            {otherVenues.map((v, i) => <Place key={i} v={v} city="" title={v.title} label={d.S.directions} />)}
            {memorial ? <p className="es-small">{memorial}</p> : null}
            {dress ? <p className="es-small">{dress}</p> : null}
          </Frame>

          {days.map((day, i) => {
            const single = !day.same && day.items.length === 1;
            return (
              <section className={`es-day${day.same ? '' : ' is-other'}`} key={day.key} id={i ? undefined : 'fp-programme'}>
                <Reveal><Fit line className="es-script is-big">{day.same ? t.bigDay : single ? day.items[0].title : day.key}</Fit><Rule /></Reveal>
                {single ? <Reveal><p className="es-it">{day.key}</p></Reveal> : null}
                <ul>
                  {day.items.map((e) => (
                    <Reveal as="li" key={e.id}>
                      {e.time ? <p className="es-time">{e.time}</p> : null}
                      {single ? null : <p className="es-it">{e.title}</p>}
                      {e.description ? <p className="es-small">{e.description}</p> : null}
                      {e.place && !(e.type === 'houppa' && ceremony) ? (
                        <>
                          <p className="es-small">{e.place}</p>
                          <Links google={e.directions} waze={e.waze} />
                        </>
                      ) : null}
                    </Reveal>
                  ))}
                </ul>
              </section>
            );
          })}

          <Frame className="is-optional"><div className="es-optional">{renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never)}</div></Frame>

          {showRsvp ? (
            <Frame id="fp-rsvp" className="is-rsvp">
              <Fit className="es-script">{site.rsvpForm?.title?.trim() || d.S.rsvp}</Fit>
              <p className="es-text">{rsvpIntro(site, d)}</p>
              <Rsvp site={site} d={d} />
            </Frame>
          ) : null}
        </main>

        <footer className="es-closing" ref={closing}>
          <Reveal>
            <Fit as="p" line className="es-closing-names"><Names names={names} /></Fit>
            <Rule />
            {dayText ? <p className="es-closing-date">{dayText}</p> : null}
            {d.city ? <p className="es-it">{d.city}</p> : null}
            <Seal site={site} d={d} />
          </Reveal>
        </footer>
      </div>
      <div className="es-music"><PublicMusicButton site={site} color={PAPER} background="#2a1608" /></div>
    </div>
  );
}
