/**
 * Les 4 faire-part Oheve, reproduits à l'identique des maquettes fournies :
 *  - Bleu poudré          (faire-part-bleu)
 *  - Le Médaillon         (faire-part-medaillon)
 *  - Les Jardins de Minuit (faire-part-minuit)
 *  - Olive et Cire        (faire-part-olive)
 *
 * Décor, couleurs et déroulé sont fixes ; seul le contenu vient du couple
 * (cf. data.ts). Styles : fairePart.css, en unités de conteneur (cqw) pour que
 * l'aperçu iPhone du builder soit fidèle.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { prefersReducedMotion } from '../invitationParts';
import { tintMonogram } from '../templateParts';
import { fairePartData, type FairePartData, type FairePartVariant, type Stay } from './data';
import { Anchor, bg, Count, Fit, Hebrew, Names, Nav, Ornament, Rsvp, rsvpIntro, scrollToId, useShowCountdown } from './parts';
import './fairePart.css';

type P = { site: WeddingSite; d: FairePartData };

/** Calligraphie des maquettes, quand le couple laisse la police sur « Auto » */
const SCRIPT = "'Apple Chancery', 'Oheve Chancery', Georgia, serif";

/** « M M », « M A »… : lettres larges, à écrire plus petit dans l'ovale ou le cachet */
const wideInitials = (initials: string[]) => initials.length > 1 && initials.some((x) => /[MW]/i.test(x));

/** Logo choisi à l'étape Mariés, aux couleurs de l'endroit où il est posé ; sinon l'emblème du modèle */
function logoFor(site: WeddingSite, ink: string, paper: string): string | null {
  const svg = chosenLogo(site);
  return svg ? tintMonogram(svg, ink, paper) : null;
}
/** Taille XS → XL du builder (96 → 320 px), ramenée à l'échelle du faire-part */
const logoSize = (site: WeddingSite): CSSProperties => {
  const px = Math.round(26 + 0.4 * Math.min(320, Math.max(96, site.content?.monogramSizePx ?? 190)));
  return { width: px, height: px };
};

const VARIANTS: Record<string, FairePartVariant> = {
  'faire-part-bleu': 'bleu',
  'faire-part-medaillon': 'medaillon',
  'faire-part-minuit': 'minuit',
  'faire-part-olive': 'olive',
};

function Lines({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((l, i) => (
        <span className="line" key={i}>{l}</span>
      ))}
    </>
  );
}

/** Familles : sur une ligne comme la maquette, en colonnes si les noms des parents sont détaillés */
function Families({ d, className }: { d: FairePartData; className: string }) {
  if (!d.families.length) return null;
  const detailed = d.families.some((f) => f.length > 1);
  return (
    <div className={`${className}${detailed ? ' is-detailed' : ''}${d.families.length === 1 ? ' is-one' : ''}`}>
      {d.families.map((f, i) => (
        <span key={i}><Lines lines={f} /></span>
      ))}
    </div>
  );
}

function Directions({ v, className, extra = '' }: { v: { google?: string; waze?: string }; className: string; extra?: string }) {
  if (!v.google && !v.waze) return null;
  return (
    <div className={`actions${extra}`}>
      {v.google ? <a className={className} href={v.google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
      {v.waze ? <a className={className} href={v.waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
    </div>
  );
}

/** Programme : heure (et jour s'il y en a plusieurs), titre, lieu */
function When({ day, time }: { day: string; time: string }) {
  return <>{day ? <span className="line">{day}</span> : null}{time}</>;
}
function Detail({ place, description }: { place: string; description: string }) {
  return (
    <>
      {place ? <p>{place}</p> : null}
      {description ? <p>{description}</p> : null}
    </>
  );
}
/**
 * Google Maps / Waze d'un événement du programme (liens saisis à l'étape Date & lieu,
 * sinon recherche sur son lieu). La houppa a déjà les siens dans la rubrique du lieu.
 */
function EventLinks({ e, d, className }: { e: FairePartData['program'][number]; d: FairePartData; className: string }) {
  if (e.type === 'houppa' && d.venues.length) return null;
  return <Directions v={{ google: e.directions, waze: e.waze }} className={className} extra=" ev-links" />;
}
function BlueTimeline({ d }: { d: FairePartData }) {
  /* Bleu poudré et Le Médaillon */
  return (
    <ol className="timeline">
      {d.program.map((e) => (
        <li key={e.id}>
          <span className="time"><When day={e.day} time={e.time} /></span>
          <div><strong>{e.title}</strong><Detail place={e.place} description={e.description} /><EventLinks e={e} d={d} className="btn secondary" /></div>
        </li>
      ))}
    </ol>
  );
}

/**
 * Hébergements (étape Invités) : un bloc par hôtel, aux classes du modèle
 * (`.venue`, `.hint`, boutons) ; les hôtels « Chabbat » à part.
 */
function StayList({ list, btn, S }: { list: Stay[]; btn: string; S: FairePartData['S'] }) {
  return (
    <>
      {list.map((h) => (
        <div className="venue stay" key={h.id}>
          <p className="stay-name"><strong>{h.name}</strong>{h.address ? <><br />{h.address}</> : null}</p>
          {h.distance ? <p className="small stay-distance">{h.distance}</p> : null}
          {h.description ? <p className="hint">{h.description}</p> : null}
          <div className="actions">
            {h.book ? <a className={btn} href={h.book} target="_blank" rel="noopener noreferrer">{S.book}</a> : null}
            {h.google ? <a className={btn} href={h.google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
            {h.waze ? <a className={btn} href={h.waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
            {h.phone ? <a className={btn} href={`tel:${h.phone.replace(/[^\d+]/g, '')}`}>{S.call}</a> : null}
          </div>
        </div>
      ))}
    </>
  );
}
function Stays({ d, btn, heading }: { d: FairePartData; btn: string; heading: (text: string) => ReactNode }) {
  const st = d.stays;
  if (!st.any) return null;
  const list = (l: Stay[]) => <StayList list={l} btn={btn} S={d.S} />;
  return (
    <>
      {heading(d.S.stays)}
      {st.intro ? <p className="stay-intro">{st.intro}</p> : null}
      {list(st.hotels)}
      {st.shabbat.length ? (
        <>
          <p className="day stay-group">{st.shabbatLabel}</p>
          {list(st.shabbat)}
        </>
      ) : null}
    </>
  );
}

/** « Houppa à 19 h 30, suivie de la réception » ; « Houppa à 19 h 30 » si la phrase de réception le dit déjà */
const ceremonyLine = (d: FairePartData) => (d.phrases.reception ? d.S.mainAt(d.mainLabel, d.time) : d.ceremonyLine);

/* ══ Bleu poudré ═════════════════════════════════════════════════════════════ */

function Bleu({ site, d }: P) {
  const { S } = d;
  const showCount = useShowCountdown(site);
  const logo = logoFor(site, '#263d55', '#fbf6ed');
  const dressText = site.content?.dressCode?.text?.trim() || d.phrases.dressCode;
  return (
    <div className="stage">
      <Nav d={d} stays />
      <main id="fp-accueil">
        <header className="hero">
          <div className="hero-frame" aria-hidden="true" dir="ltr"><span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" /></div>
          <div className="hero-content">
            {logo ? <CoupleLogo svg={logo} className="couple-logo" style={logoSize(site)} /> : d.initials.length ? <div className={`monogram${wideInitials(d.initials) ? ' is-wide' : ''}`} aria-hidden="true">{d.initials.join(' ')}</div> : null}
            <Hebrew className="hebrew kicker">{d.verse}</Hebrew>
            <Families d={d} className="families" />
            {d.phrases.thanks ? <p className="invite-line">{d.phrases.thanks}</p> : null}
            <Fit as="h1" line><Names names={d.names.length ? d.names : [d.mainLabel]} /></Fit>
            <Hebrew className="names-he hebrew">{d.namesHe}</Hebrew>
            <Ornament />
            {d.phrases.invitation ? <p className="invite-line">{d.phrases.invitation}</p> : null}
            {d.longDate ? <p className="date day">{[d.longDate, d.time].filter(Boolean).join(' · ')}</p> : null}
            {d.heDate ? <span className="he-date" lang="he" dir="rtl">{d.heDate}</span> : null}
            {d.ceremonyShort ? <p className="place">{d.ceremonyTitle}<br /><em>{d.ceremonyShort}</em></p> : null}
            {d.phrases.reception || d.receptionShort ? <p className="place">{d.phrases.reception || S.reception}{d.receptionShort ? <><br /><em>{d.receptionShort}</em></> : null}</p> : null}
            <div className="actions"><Anchor className="btn" to="fp-rsvp">{S.confirm}</Anchor></div>
          </div>
        </header>
        <section className="panel tint"><div className="message">
          <Ornament /><Fit>{S.dear}</Fit>
          {d.message.map((m, i) => <p key={i}>{m}</p>)}
          {d.phrases.memorial ? <p>{d.phrases.memorial}</p> : null}
        </div></section>
        {d.program.length ? (
          <section className="panel" id="fp-programme">
            <Ornament /><Fit>{S.program}</Fit>
            {d.weekday ? <p className="day">{S.dayOf(d.dayMonth)}</p> : null}
            <BlueTimeline d={d} />
          </section>
        ) : null}
        {d.venues.length ? (
          <section className="panel tint" id="fp-lieu"><div className="message">
            <Ornament /><Fit>{S.place}</Fit>
            {d.venues.map((v, i) => (
              <div className="venue" key={i}>
                {d.venues.length > 1 ? <p className="day">{v.title}</p> : null}
                <p><strong>{v.name || v.address}</strong>{v.name && v.address ? <><br />{v.address}</> : null}</p>
                {v.description?.trim() ? <p className="hint">{v.description.trim()}</p> : null}
                <Directions v={v} className="btn secondary" />
              </div>
            ))}
          </div></section>
        ) : null}
        {dressText || d.dress.colors.length ? (
          <section className="panel">
            <Ornament /><Fit>{S.dress}</Fit>
            {dressText ? <p>{dressText}</p> : null}
            {d.dress.colors.length ? (
              <div className="swatches" aria-hidden="true">
                {d.dress.colors.map((c, i) => <span key={i} style={{ '--swatch': c } as CSSProperties} />)}
              </div>
            ) : null}
          </section>
        ) : null}
        {showCount ? (
          <section className="panel tint"><Ornament /><Fit>{S.soon}</Fit><Count site={site} d={d} /></section>
        ) : null}
        {d.stays.any ? (
          <section className="panel tint" id="fp-sejour"><div className="message">
            <Stays d={d} btn="btn secondary" heading={(t) => <><Ornament /><Fit>{t}</Fit></>} />
          </div></section>
        ) : null}
        <section className="panel" id="fp-rsvp">
          <Ornament /><Fit>{S.rsvp}</Fit>
          <p>{rsvpIntro(site, d)}</p>
          <Rsvp site={site} d={d} />
        </section>
        <footer><span className="brand">{d.label}</span></footer>
      </main>
    </div>
  );
}

/* ══ Le Médaillon ════════════════════════════════════════════════════════════ */

/** Ruban sur le côté : le médaillon descend avec la lecture ; un appui mène à la partie suivante */
function ScrollRibbon({ S }: { S: FairePartData['S'] }) {
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [atEnd, setAtEnd] = useState(false);
  const next = useRef<Element | null>(null);

  useEffect(() => {
    const ribbon = root.current;
    const medallion = button.current;
    if (!ribbon || !medallion) return;
    // Dans l'aperçu du builder, c'est l'écran de l'iPhone qui défile, pas la page
    const box = ribbon.closest<HTMLElement>('.iphone-scroll');
    const target: HTMLElement | Window = box ?? window;
    let raf = 0;
    const place = () => {
      raf = 0;
      const scroller = box ?? document.documentElement;
      const max = scroller.scrollHeight - scroller.clientHeight;
      const f = Math.max(0, Math.min(1, (box ? box.scrollTop : window.scrollY) / Math.max(1, max)));
      const track = Math.max(0, ribbon.clientHeight - medallion.offsetHeight);
      medallion.style.setProperty('--ribbon-offset', `${(prefersReducedMotion() ? 0 : f * track).toFixed(2)}px`);
      const chapters = Array.from(ribbon.closest('.stage')?.querySelectorAll('main [data-chapter]') ?? []);
      const limit = Math.min(155, window.innerHeight * 0.3);
      const found = f < 0.995 ? chapters.find((c) => c.getBoundingClientRect().top > limit) : undefined;
      next.current = found ?? chapters[0] ?? null;
      setAtEnd(!found);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    place();
    target.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      target.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const label = atEnd ? S.chapters.start : S.chapters.see;
  return (
    <div className="scroll-ribbon-anchor">
      <div className="scroll-ribbon" ref={root}>
        <span className="ribbon-thread" aria-hidden="true" />
        <button
          ref={button}
          className="ribbon-medallion"
          type="button"
          aria-label={label}
          title={label}
          onClick={() => next.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })}
        />
      </div>
    </div>
  );
}

function Medaillon({ site, d }: P) {
  const { S } = d;
  const showCount = useShowCountdown(site);
  const logo = logoFor(site, '#2e465d', '#fbf3e5');
  return (
    <div className="stage">
      <ScrollRibbon S={S} />
      <Nav d={d} stays />
      <main>
        <header className="flow-hero" id="fp-accueil" data-chapter="">
          <span className="flower-wash flower-entrance" aria-hidden="true" />
          <div className="flow-wrap">
            {logo ? <CoupleLogo svg={logo} className="couple-logo" style={logoSize(site)} /> : <div className="cameo-crest" aria-hidden="true" />}
            <Hebrew>{d.verse}</Hebrew>
            <Families d={d} className="flow-families day" />
            {d.phrases.thanks ? <p className="invitation-wording">{d.phrases.thanks}</p> : null}
            <Fit as="h1" line><Names names={d.names.length ? d.names : [d.mainLabel]} /></Fit>
            <Hebrew>{d.namesHe}</Hebrew>
            {d.phrases.invitation ? <p className="invitation-wording">{d.phrases.invitation}</p> : null}
            {d.longDate ? <p className="hero-date day">{d.longDate}</p> : null}
            <Hebrew className="he-date">{d.heDate}</Hebrew>
            <p className="hero-location">{ceremonyLine(d)}{d.ceremonyShort ? <><br /><em>{d.ceremonyShort}</em></> : null}</p>
            {d.phrases.reception || d.receptionShort ? <p className="hero-location">{d.phrases.reception || S.reception}{d.receptionShort ? <><br /><em>{d.receptionShort}</em></> : null}</p> : null}
            <div className="actions">
              <Anchor className="btn" to="fp-rsvp">{S.confirm}</Anchor>
              {d.program.length ? <Anchor className="btn secondary" to="fp-programme">{S.seeProgram}</Anchor> : null}
            </div>
          </div>
        </header>
        <div className="flow-wrap">
          <section className="flow-transition" data-chapter="">
            <Ornament />
            <Fit>{S.dear}</Fit>
            {d.message.map((m, i) => <p key={i}>{m}</p>)}
            {d.phrases.memorial ? <p className="remembrance">{d.phrases.memorial}</p> : null}
            {d.phrases.dressCode ? <p>{d.phrases.dressCode}</p> : null}
          </section>
          {d.program.length ? (
            <section className="flow-story" id="fp-programme" data-chapter="">
              <div><Fit className="flow-heading">{S.program}</Fit>{d.weekday ? <p className="day">{S.dayOf(d.dayMonth)}</p> : null}</div>
              <BlueTimeline d={d} />
            </section>
          ) : null}
          {d.venues.length ? (
            <section className="flow-story flow-place" id="fp-lieu" data-chapter="">
              <div>
                <Fit className="flow-heading">{S.place}</Fit>
                {d.venues.map((v, i) => (
                  <div className="venue" key={i}>
                    {d.venues.length > 1 ? <p className="day">{v.title}</p> : null}
                    <p className="venue-name">{v.name || v.address}</p>
                    {v.name && v.address ? <p className="kicker">{v.address}</p> : null}
                    {v.description?.trim() ? <p className="hint">{v.description.trim()}</p> : null}
                    <Directions v={v} className="btn secondary" />
                  </div>
                ))}
              </div>
              <div className="estate-art" aria-hidden="true" style={d.venuePhoto ? bg(d.venuePhoto) : undefined} />
            </section>
          ) : null}
          {d.stays.any ? (
            <section className="flow-story flow-stays" id="fp-sejour" data-chapter="">
              <div><Stays d={d} btn="btn secondary" heading={(t) => <Fit className="flow-heading">{t}</Fit>} /></div>
            </section>
          ) : null}
          {showCount ? <section className="flow-count" data-chapter=""><Fit>{S.soon}</Fit><Count site={site} d={d} /></section> : null}
        </div>
        <div className="response-wrap">
          <span className="flower-wash flower-response" aria-hidden="true" />
          <section className="flow-wrap flow-rsvp" id="fp-rsvp" data-chapter="">
            <Ornament />
            <Fit className="flow-heading">{S.rsvp}</Fit>
            <p>{rsvpIntro(site, d)}</p>
            <Rsvp site={site} d={d} />
          </section>
        </div>
        <footer className="flow-footer"><span className="brand">{d.label}</span></footer>
      </main>
    </div>
  );
}

/* ══ Les Jardins de Minuit ═══════════════════════════════════════════════════ */

/**
 * Carte bordeaux : dans la maquette, le texte est peint dans l'image. Ici il est
 * écrit par-dessus, aux mêmes places, et rétrécit si le couple a beaucoup de texte.
 */
function MidnightCard({ d, unlock, logo }: { d: FairePartData; unlock: boolean; logo: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let alive = true;
    const fit = () => {
      if (!alive) return;
      for (let k = 1; k >= 0.4; k -= 0.05) {
        el.style.setProperty('--k', String(k));
        if (el.scrollHeight <= el.clientHeight + 1) break;
      }
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.fonts?.ready.then(fit);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [d, logo]);
  return (
    <figure className={`cover-frame${unlock ? ' unlock' : ''}`} id="fp-cover">
      <img src="/faire-part-oheve/minuit.webp" width={1024} height={1536} alt="" />
      <div className="cover-text" ref={box}><div className="cover-inner">
        {logo ? <CoupleLogo svg={logo} className="couple-logo cv-logo" /> : null}
        <Hebrew className="cv-he">{d.verse}</Hebrew>
        <Families d={d} className="cv-families" />
        {d.phrases.thanks ? <p className="cv-text">{d.phrases.thanks}</p> : null}
        <Fit as="p" line className="cv-names"><Names names={d.names.length ? d.names : [d.mainLabel]} /></Fit>
        <Hebrew className="cv-he cv-names-he">{d.namesHe}</Hebrew>
        {d.phrases.invitation ? <p className="cv-text">{d.phrases.invitation}</p> : null}
        {d.longDate ? <p className="cv-date">{d.longDate}</p> : null}
        <Hebrew className="cv-he cv-date-he">{d.heDate}</Hebrew>
        <p className="cv-text cv-line">{ceremonyLine(d)}</p>
        {d.ceremonyShort ? <p className="cv-place">{d.ceremonyShort}</p> : null}
        {d.phrases.reception || d.receptionShort ? <p className="cv-text">{d.phrases.reception || d.S.reception}</p> : null}
        {d.receptionShort ? <p className="cv-place">{d.receptionShort}</p> : null}
      </div></div>
      <span className="door-leaf" aria-hidden="true" /><span className="door-leaf" aria-hidden="true" />
    </figure>
  );
}

function Minuit({ site, d }: P) {
  const { S } = d;
  const showCount = useShowCountdown(site);
  const [unlock, setUnlock] = useState(false);
  // Posé sur la carte bordeaux : or sur bordeaux
  const logo = logoFor(site, '#e4c08a', '#4a1520');
  // Les portes du jardin s'ouvrent, puis la page descend au programme
  const enter = () => {
    if (prefersReducedMotion() || unlock) return true;
    setUnlock(true);
    window.setTimeout(() => {
      scrollToId('fp-programme');
      setUnlock(false);
    }, 820);
    return false;
  };
  return (
    <>
      <Nav d={d} inner="shell nav-inner" stays />
      <main id="fp-accueil">
        <header className="hero">
          <div className="shell hero-layout">
            {/* Logo, פסוק, prénoms et date sont sur la carte : on ne les répète pas dessous */}
            <MidnightCard d={d} unlock={unlock} logo={logo} />
            <div className="hero-copy">
              {d.meet.map((m, i) => <p key={i}>{m}</p>)}
              {d.phrases.memorial ? <p>{d.phrases.memorial}</p> : null}
              {d.phrases.dressCode ? <p>{d.phrases.dressCode}</p> : null}
              <div className="actions">
                {d.program.length ? <Anchor className="btn" to="fp-programme" onClick={enter}>{S.discover}</Anchor> : null}
                <Anchor className="btn secondary" to="fp-rsvp">{S.confirm}</Anchor>
              </div>
            </div>
          </div>
        </header>
        <div className="shell flow">
          {d.program.length ? (
            <section className="itinerary" id="fp-programme">
              <div><Fit>{S.programMinuit}</Fit>{d.weekday ? <p className="small">{d.weekday}</p> : null}</div>
              <ol className="timeline">
                {d.program.map((e) => (
                  <li key={e.id}><span className="small"><When day={e.day} time={e.time} /></span><Fit as="h3">{e.title}</Fit><Detail place={e.place} description={e.description} /><EventLinks e={e} d={d} className="btn" /></li>
                ))}
              </ol>
            </section>
          ) : null}
          {d.venues.length || showCount ? (
            <div className="details">
              {d.venues.length ? (
                <section id="fp-lieu">
                  {d.venues.map((v, i) => (
                    <div className="venue" key={i}>
                      {d.venues.length > 1 ? <p className="small">{v.title}</p> : null}
                      <Fit>{v.name || v.address}</Fit>
                      {v.name && v.address ? <p className="small">{v.address}</p> : null}
                      {v.description?.trim() ? <p className="hint">{v.description.trim()}</p> : null}
                      <Directions v={v} className="btn" />
                    </div>
                  ))}
                </section>
              ) : null}
              {showCount ? <section className="count-block"><Fit>{S.before}</Fit><Count site={site} d={d} /></section> : null}
            </div>
          ) : null}
          {d.stays.any ? (
            <section className="stays" id="fp-sejour">
              <Stays d={d} btn="btn" heading={(t) => <Fit>{t}</Fit>} />
            </section>
          ) : null}
          <section className="rsvp" id="fp-rsvp">
            <Fit>{S.rsvp}</Fit>
            <p>{rsvpIntro(site, d)}</p>
            <Rsvp site={site} d={d} />
          </section>
        </div>
      </main>
      <footer><span className="brand">{d.label}</span></footer>
    </>
  );
}

/* ══ Olive et Cire ═══════════════════════════════════════════════════════════ */

const SYMBOLS: Record<string, string> = { mairie: '♢', houppa: '✧', henne: '❦', custom: '❦', brunch: '❦', 'pool-party': '♫', 'sheva-berakhot': '♫', chabbat: '✧', 'chabbat-hatan': '✧' };
function symbolFor(type: string, title: string): string {
  if (/d[iî]ner|soir[ée]e|f[êe]te|danse/i.test(title) && type !== 'houppa') return '♫';
  return SYMBOLS[type] ?? '♢';
}

/** Photo du couple (galerie) ; sans photo, un détail du paysage en noir et blanc */
function Photo({ photos, i }: { photos: string[]; i: number }) {
  const url = photos.length ? photos[i % photos.length] : '';
  return <div className={url ? 'photo has-photo' : `photo slot-${i + 1}`} aria-hidden="true" style={url ? bg(url) : undefined} />;
}

/** Lien d'évitement : invisible, il n'apparaît qu'au clavier (touche Tab) */
const SKIP: Record<string, string> = { fr: 'Aller au faire-part', he: 'דילוג להזמנה', en: 'Skip to the invitation' };

function Olive({ site, d }: P) {
  const { S } = d;
  const showCount = useShowCountdown(site);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);
  // Si l'invité fait défiler la page pendant l'ouverture, on ne l'emmène pas de force plus bas
  const stopAuto = useRef<(() => void) | null>(null);
  useEffect(() => () => stopAuto.current?.(), []);
  const breakSeal = () => {
    if (timer.current !== null) return;
    // Le rabat s'ouvre (0,65 s), puis la carte sort (jusqu'à 1,45 s) : on descend ensuite
    const wait = open || prefersReducedMotion() ? 0 : 1700;
    setOpen(true);
    const events = ['wheel', 'touchmove', 'keydown'] as const;
    const cancel = () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
      events.forEach((e) => window.removeEventListener(e, cancel));
      stopAuto.current = null;
    };
    timer.current = window.setTimeout(() => {
      cancel();
      scrollToId('fp-invitation');
    }, wait);
    if (wait) events.forEach((e) => window.addEventListener(e, cancel, { passive: true }));
    stopAuto.current = cancel;
  };
  const monogram: ReactNode = d.initials.length > 1 ? <>{d.initials[0]}<i>&amp;</i>{d.initials[1]}</> : d.initials[0] ?? '♡';
  const sealLogo = logoFor(site, '#ede8bc', '#636a45');
  const bridgeLogo = logoFor(site, '#fff4de', '#5d604c');
  const nameNode = <Names names={d.names.length ? d.names : [d.mainLabel]} />;
  // Deux lieux comme sur la maquette (mairie, houppa) ; les autres à la suite
  const stops = d.program.filter((e) => e.place && (e.type === 'mairie' || e.type === 'houppa'));
  const venue = d.venues[0];
  const main = stops.find((e) => e.type === 'houppa');
  const cards = [
    ...stops.filter((e) => e !== main).map((e) => ({ id: e.id, title: e.title, time: e.time, lines: [e.place], google: e.directions, waze: e.waze })),
    ...(venue ? [{ id: 'main', title: d.ceremonyTitle, time: main?.time ?? d.time, lines: [venue.name, venue.address].filter(Boolean), google: venue.google, waze: venue.waze }] : []),
    ...d.venues.slice(1).map((v, i) => ({ id: `r${i}`, title: v.title, time: '', lines: [v.name, v.address].filter(Boolean), google: v.google, waze: v.waze })),
  ];
  const arch = <div className="location-arch" key="arch" aria-hidden="true" style={d.venuePhoto ? bg(d.venuePhoto) : undefined} />;
  const card = (c: (typeof cards)[number]) => (
    <div key={c.id}>
      <Fit as="h3">{c.title}</Fit>
      {c.time ? <span className="small">{c.time}</span> : null}
      <p><Lines lines={c.lines} /></p>
      <Directions v={c} className="btn light" />
    </div>
  );
  const n = d.program.length;
  // Pas de galerie sur ce modèle : les polaroïds gardent toujours les paysages du modèle
  const photos: string[] = [];
  return (
    <>
      <Anchor className="fp-skip" to="fp-invitation" onClick={() => { document.getElementById('fp-invitation')?.focus({ preventScroll: true }); return true; }}>{SKIP[d.lang] ?? SKIP.fr}</Anchor>
      <Nav d={d} inner="wrap nav-row" placeFirst stays />
      <main id="fp-accueil">
        <header className="opening">
          <div className="wrap">
            <Fit as="h1" line className="opening-title">{nameNode}</Fit>
            <div className={`still-life${open ? ' open' : ''}`} dir="ltr">
              <figure className="polaroid photo-left" aria-hidden="true"><Photo photos={photos} i={0} /></figure>
              <figure className="polaroid photo-right" aria-hidden="true"><Photo photos={photos} i={1} /></figure>
              <span className="opening-flowers" aria-hidden="true" />
              {/* La carte est DANS l'enveloppe : derrière la poche et le rabat fermé, devant le rabat ouvert */}
              <div className="envelope" aria-hidden="true">
                <span className="liner" />
                <div className="paper-invitation">
                  <span className="small">{d.longDate}</span><em>{d.label}</em><span className="small">{venue?.name}</span>
                </div>
                <span className="pocket" /><span className="flap" />
              </div>
              <button className={`wax${wideInitials(d.initials) ? ' is-wide' : ''}`} type="button" aria-label={open ? S.seeInvitation : S.openSealLabel} onClick={breakSeal}>{sealLogo ? <CoupleLogo svg={sealLogo} className="seal-logo" /> : <span aria-hidden="true">{monogram}</span>}</button>
            </div>
            <p className="open-label small">{open ? S.seeInvitation : S.openSeal}</p>
          </div>
        </header>
        <section className="invitation wrap" id="fp-invitation" tabIndex={-1}>
          <div className="album" aria-hidden="true">
            {d.dateParts ? <aside className="date-label"><span>{d.dateParts.month}</span><strong>{d.dateParts.day}</strong><span>{d.dateParts.year}</span></aside> : null}
            <div className="photo-strip"><Photo photos={photos} i={0} /><Photo photos={photos} i={2} /><Photo photos={photos} i={3} /></div>
          </div>
          <div className="letter-copy">
            <Hebrew>{d.verse}</Hebrew>
            <Families d={d} className="small families" />
            {d.phrases.thanks ? <p>{d.phrases.thanks}</p> : null}
            <Fit>{nameNode}</Fit>
            <Hebrew>{d.namesHe}</Hebrew>
            {d.phrases.invitation ? <p>{d.phrases.invitation}</p> : null}
            {d.longDate ? <p className="small">{d.longDate}</p> : null}
            <Hebrew>{d.heDate}</Hebrew>
            <p>{ceremonyLine(d)}{/[.!?]$/.test(ceremonyLine(d)) ? '' : '.'}</p>
            {d.phrases.reception ? <p>{d.phrases.reception}</p> : null}
            {d.own.map((m, i) => <p key={i}>{m}</p>)}
            {d.phrases.memorial ? <p>{d.phrases.memorial}</p> : null}
            {d.phrases.dressCode ? <p>{d.phrases.dressCode}</p> : null}
          </div>
        </section>
        {cards.length ? (
          <section className="wine location" id="fp-lieu" aria-labelledby="fp-lieu-titre"><div className="wrap">
            <h2 className="fp-sr-only" id="fp-lieu-titre">{S.nav.place}</h2>
            <div className={`locations-grid${cards.length === 1 ? ' is-one' : ''}`}>
              {cards.length === 1 ? <>{arch}{card(cards[0])}</> : <>{card(cards[0])}{arch}{cards.slice(1).map(card)}</>}
            </div>
            {venue?.description?.trim() ? <p className="location-note">{venue.description.trim()}</p> : null}
          </div></section>
        ) : null}
        <div className="landscape landscape-bridge" aria-hidden="true">{bridgeLogo ? <CoupleLogo svg={bridgeLogo} className="bridge-logo" /> : <span>{monogram}</span>}</div>
        {n ? (
          <section className="wine programme" id="fp-programme"><div className="wrap">
            {d.weekday ? <p className="small programme-date">{d.weekday}</p> : null}
            <Fit>{S.program}</Fit>
            <ol className={`timeline${n > 4 ? ' is-long' : ''}`} style={{ '--n': Math.min(n, n > 4 ? 3 : 4) } as CSSProperties}>
              {d.program.map((e) => (
                <li key={e.id}>
                  <span className="symbol" aria-hidden="true">{symbolFor(e.type, e.title)}</span><Fit as="h3">{e.title}</Fit><span className="small"><When day={e.day} time={e.time} /></span>
                  {/* Lieu (s'il n'a pas déjà sa carte plus haut) et description de chaque événement */}
                  {e.place && !stops.includes(e) && e.type !== 'houppa' ? <p className="ev-place">{e.place}</p> : null}
                  {e.description ? <p className="ev-desc">{e.description}</p> : null}
                  {/* Les lieux qui ont déjà leur carte plus haut y ont aussi leurs boutons */}
                  {!stops.includes(e) ? <EventLinks e={e} d={d} className="btn light" /> : null}
                </li>
              ))}
            </ol>
          </div></section>
        ) : null}
        {d.stays.any ? (
          <section className="wine stays" id="fp-sejour"><div className="wrap">
            <Stays d={d} btn="btn light" heading={(t) => <Fit>{t}</Fit>} />
          </div></section>
        ) : null}
        <section className="rsvp wrap" id="fp-rsvp">
          <div className="rsvp-copy"><Fit>{S.rsvp}</Fit><p>{rsvpIntro(site, d)}</p></div>
          <Rsvp site={site} d={d} />
        </section>
      </main>
      <footer className="landscape closing"><div className="wrap">
        {showCount ? <><Fit>{S.soon}</Fit><Count site={site} d={d} /></> : null}
        <Anchor className="back" to="fp-accueil">{S.back}</Anchor>
      </div></footer>
    </>
  );
}

/* ══ Aiguillage ══════════════════════════════════════════════════════════════ */

const VIEWS = { bleu: Bleu, medaillon: Medaillon, minuit: Minuit, olive: Olive };

export function FairePartTemplate({ site }: WeddingTemplateProps) {
  const variant = VARIANTS[site.theme.style] ?? 'bleu';
  const d = useMemo(() => fairePartData(site, variant), [site, variant]);
  const View = VIEWS[variant];
  const base = variant === 'bleu' || variant === 'medaillon' ? ' fp-base' : '';
  const t = site.theme;
  // Hébreu : police hébraïque des maquettes, la calligraphie latine n'a pas ces lettres
  const vars: Record<string, string | undefined> = d.rtl
    ? { '--names': `${t.scriptFontFamily ? `${t.scriptFontFamily}, ` : ''}'Frank Ruhl Libre', serif`, '--script': "'Frank Ruhl Libre', 'Times New Roman', serif", '--serif': "'Frank Ruhl Libre', 'Times New Roman', serif" }
    : { '--script': t.titleFontFamily || t.scriptFontFamily || SCRIPT, '--names': t.scriptFontFamily || SCRIPT, '--serif': t.fontFamily || 'Baskerville, Georgia, serif' };
  return (
    <div className={`fp-root${base} fp-${variant}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars as CSSProperties}>
      <View site={site} d={d} />
    </div>
  );
}
