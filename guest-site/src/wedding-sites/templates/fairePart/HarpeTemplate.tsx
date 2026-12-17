/**
 * « La Harpe de David » (style `faire-part-harpe`), réservé aux Bar Mitsva.
 * Reprend la maquette fournie : un carton bleu à faire glisser découvre le
 * carton rayé, qui devient le faire-part ovale ; puis les horaires, la harpe à
 * treize cordes que l'invité peut jouer, et la réponse sous l'arche.
 *
 * Les dessins (public/faire-part-harpe) ne contiennent aucun texte : tout ce qui
 * est écrit vient du site, et tout ce que la famille remplit dans le builder est
 * affiché (logo, passouk, phrases, programme, lieux, itinéraires, photos…).
 * Styles : harpe.css, en cqw.
 */
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { HARPE_WELCOME } from '../../data/barMitsvaTexts';
import { eventLabel } from '../../utils/eventType';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, capitalize, familyWords, goTo, type HarpeStrings as T, Lettering, Lullaby, modelVars, moments, optionalExtras, pad, Reply, STR, useOpening } from './barMitsvaParts';
import { fairePartData } from './data';
import { BEAT, LENGTHS, melodyWav, NOTES_FR, NOTES_HE, pluckSound, wakeAudio } from './harpeSound';
import { Anchor, Hebrew } from './parts';
import './harpe.css';

const ART = '/faire-part-harpe';
const INK = '#0c1e39';
const PAPER = '#fbf5eb';
const CREAM = '#f1ead9';
const NAVY = '#0a1934';
/** Durée de l'ouverture (cf. harpe.css) */
const OPENING_MS = 1680;

const Art = ({ name, className = '' }: { name: string; className?: string }) => (
  <img className={`hp-art ${className}`} src={`${ART}/${name}.svg`} alt="" draggable={false} decoding="async" />
);

/* ── Le texte reste dans l'ovale ──────────────────────────────────────────── */

/**
 * Aux proportions de la maquette quand le texte tient ; sinon l'ovale s'allonge
 * (le texte n'est jamais réduit ni coupé). Chaque ligne est limitée à la largeur
 * de l'ovale à sa hauteur : rien ne passe sur les rayures.
 */
function useOval(deps: unknown[]) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const flow = box?.querySelector<HTMLElement>('.hp-flow');
    if (!box || !flow) return;
    let frame = 0;
    let width = 0;
    let height = 0;
    let turns = 0;
    const fit = () => {
      const W = box.clientWidth;
      if (!W) return;
      const rows = [...flow.children] as HTMLElement[];
      rows.forEach((r) => { r.style.maxWidth = ''; });
      for (let turn = 0; turn < 4; turn += 1) {
        const h = flow.offsetHeight;
        const H = Math.max(W * 1.92, h / 0.74);
        box.style.height = `${H}px`;
        const top = 0.13 * H + (0.72 * H - h) / 2;
        rows.forEach((r) => {
          // Les extrémités d'une ligne peuvent frôler l'ovale, pas son milieu
          const inset = Math.min(r.offsetHeight * 0.3, W * 0.03);
          const y1 = (top + r.offsetTop + inset) / H - 0.5;
          const y2 = (top + r.offsetTop + r.offsetHeight - inset) / H - 0.5;
          const n = Math.min(0.98, Math.max(Math.abs(y1), Math.abs(y2)) / 0.432);
          r.style.maxWidth = `${Math.min(0.73 * W, 0.844 * W * Math.sqrt(1 - n * n) - 0.035 * W)}px`;
        });
      }
      width = W;
      height = flow.offsetHeight;
    };
    fit();
    const ro = new ResizeObserver(() => {
      if (frame || (Math.abs(box.clientWidth - width) < 1 && Math.abs(flow.offsetHeight - height) < 1)) return;
      // Un prénom sur plusieurs lignes change de hauteur avec la largeur : on s'arrête vite
      if (Math.abs(box.clientWidth - width) >= 1) turns = 0;
      else if ((turns += 1) > 5) return;
      frame = requestAnimationFrame(() => { frame = 0; fit(); });
    });
    ro.observe(box);
    ro.observe(flow);
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/* ── Les horaires ─────────────────────────────────────────────────────────── */

/** « 8 h 30 » → 08<i>h</i>30 comme sur la maquette ; texte libre : tel quel */
function Hour({ time }: { time: string }) {
  const m = /^(\d{1,2})\s*h(?:\s*(\d{2}))?$/.exec(time.trim());
  if (!m) return <>{time}</>;
  return <>{m[1].padStart(2, '0')}<small>h</small>{m[2] ?? '00'}</>;
}

/* ── La harpe ─────────────────────────────────────────────────────────────── */

function Harp({ t, name, lang, onPlay }: { t: T; name: string; lang: SiteLanguage; onPlay: () => void }) {
  const notes = lang === 'he' ? NOTES_HE : NOTES_FR;
  const [tune, setTune] = useState<number[]>([]);
  const [listening, setListening] = useState(false);
  const [wav, setWav] = useState('');
  const strings = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const last = useRef(-1);
  const timers = useRef<number[]>([]);

  const wake = () => { onPlay(); wakeAudio(); };
  const strike = (k: number) => {
    const key = strings.current?.children[k] as HTMLElement | undefined;
    if (key) {
      key.classList.remove('is-ringing');
      void key.offsetWidth;
      key.classList.add('is-ringing');
    }
    pluckSound(k);
  };
  const stop = () => {
    timers.current.forEach((x) => window.clearTimeout(x));
    timers.current = [];
    setListening(false);
  };
  const pluck = (k: number) => {
    stop();
    strike(k);
    setTune((p) => (p.length >= 13 ? [k] : [...p, k]));
  };
  const glide = (e: ReactPointerEvent) => {
    const r = strings.current?.getBoundingClientRect();
    if (!r) return;
    const k = Math.min(12, Math.max(0, Math.floor((13 * (e.clientX - r.left)) / r.width)));
    if (k === last.current) return;
    const step = Math.sign(k - last.current);
    if (last.current !== -1) for (let l = last.current + step; l !== k; l += step) pluck(l);
    last.current = k;
    pluck(k);
  };
  const release = (e: ReactPointerEvent) => { if (pointer.current === e.pointerId) pointer.current = null; };

  // Le fichier se prépare une fois que l'invité a fini de jouer
  useEffect(() => {
    if (!tune.length) return;
    let url = '';
    const id = window.setTimeout(() => { url = URL.createObjectURL(melodyWav(tune)); setWav(url); }, 140);
    return () => {
      window.clearTimeout(id);
      setWav('');
      if (url) URL.revokeObjectURL(url);
    };
  }, [tune]);
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      timers.current.forEach((x) => window.clearTimeout(x));
    };
  }, []);

  const listen = () => {
    if (timers.current.length) { stop(); return; }
    wake();
    setListening(true);
    timers.current = tune.map((k, i) => window.setTimeout(() => strike(k), i * BEAT * 1000));
    timers.current.push(window.setTimeout(stop, tune.length * BEAT * 1000 + 580));
  };

  return (
    <>
      <div className="hp-harp" dir="ltr">
        <div
          className="hp-strings"
          role="group"
          aria-label={t.strings}
          ref={strings}
          onPointerDown={(e) => {
            if (pointer.current !== null) return;
            wake();
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current = e.pointerId;
            last.current = -1;
            glide(e);
          }}
          onPointerMove={(e) => { if (e.pointerId === pointer.current) glide(e); }}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {LENGTHS.map((len, k) => (
            <button
              key={k}
              type="button"
              aria-label={t.string(k + 1, notes[k])}
              style={{ height: `${len}%` }}
              // Au clavier seulement : au doigt et à la souris, c'est le glissé qui joue
              onClick={(e) => { if (e.detail === 0) { wake(); pluck(k); } }}
            />
          ))}
        </div>
        <Art name="harpe" className="hp-wood" />
      </div>
      <p className="hp-notes" aria-live="polite">{tune.length ? tune.map((k) => notes[k]).join(' · ') : t.play}</p>
      {tune.length ? (
        <div className="hp-player">
          <div className="hp-row">
            <button type="button" onClick={listen}>{listening ? t.stop : t.listen}</button>
            <button type="button" onClick={() => { stop(); setTune([]); }}>{t.erase}</button>
          </div>
          <a className="hp-choice" href={wav || undefined} download={`${name ? `${name}-` : ''}${t.file}.wav`.replace(/\s+/g, '-')}>{t.save}</a>
        </div>
      ) : null}
    </>
  );
}

/* ── Le modèle ────────────────────────────────────────────────────────────── */

export function HarpeTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'harpe'), [site]);
  const t = STR[d.lang] ?? STR.fr;
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const event = eventLabel(site.eventType, d.lang);
  const kicker = t.my(event);
  const shownName = name || event;
  // Lien au nom d'un invité : « Pour Famille Cohen » sous les cartons
  const guest = guestName?.trim() ? t.forGuest(guestName.trim()) : '';
  const signature = !site.hideSignature;

  const { root, opener, phase, seen, preview, open, close } = useOpening(OPENING_MS);
  const letter = useOval([site, d.lang, preview || seen]);

  // Le carton bleu suit le doigt ; relâché assez loin, il s'envole
  const drag = useRef<{ x: number; diff: number } | null>(null);
  const pull = (px: number | null) => {
    if (px === null) opener.current?.style.removeProperty('--pull');
    else opener.current?.style.setProperty('--pull', `${px}px`);
  };

  // Toucher la harpe met la musique en pause
  const hush = () => {
    const btn = root.current?.querySelector<HTMLElement>('[data-music-toggle]');
    if (btn?.getAttribute('aria-pressed') === 'true') btn.click();
  };

  const date = d.date;
  const digits = date ? [pad(date.getDate()), pad(date.getMonth() + 1), pad(date.getFullYear() % 100)] : [];
  const weekday = date ? capitalize(date.toLocaleDateString(t.locale, { weekday: 'long' })) : '';
  const dayText = date ? date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  const { thanks, commonVoice, surname, parents, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, t, t.withParents);

  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;
  const list = useMemo(() => moments(d, site), [d, site]);
  const [venue] = d.venues;
  const area = venue?.google || (d.city ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.city)}` : '');
  const agenda = useMemo(() => calendarHref(site, d, event, [name, name.includes(surname) ? '' : surname].filter(Boolean).join(' ')), [site, d, event, name, surname]);
  const showRsvp = site.sections?.rsvp !== false;

  const extras = useMemo(() => optionalExtras(site, INK, PAPER, '#fff8e9'), [site]);
  const vars = modelVars(site, d.rtl);

  const showCover = preview || phase !== 'open';
  const line = (text: string, className: string): ReactNode => <p className={className}>{text}</p>;

  return (
    <div ref={root} className={`hp-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background="#fff8e9" className="hp-song" /> : preview ? null : <Lullaby t={t} />}
      </div>

      {showCover ? (
        <div className="hp-outer" id="fp-accueil">
          <button
            ref={opener}
            type="button"
            className="hp-open"
            dir="ltr"
            aria-label={[guest && `${guest}.`, t.open(name, event)].filter(Boolean).join(' ')}
            onClick={open}
            onPointerDown={(e) => { if (phase === 'closed' && !preview) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, diff: 0 }; } }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              drag.current.diff = Math.max(-158, Math.min(0, e.clientX - drag.current.x));
              pull(drag.current.diff);
            }}
            onPointerUp={() => {
              const far = (drag.current?.diff ?? 0) < -19;
              drag.current = null;
              if (far) open();
              else pull(null);
            }}
            onPointerCancel={() => { drag.current = null; pull(null); }}
          >
            <span className="hp-layer hp-striped">
              <Art name="carton-raye" className="hp-sha" />
              <span className="hp-thirteen">13</span>
              <span className="hp-caps hp-years">{t.years}</span>
            </span>
            <span className="hp-layer hp-slate">
              <Art name="carton-bleu" className="hp-sha" />
              <span className="hp-caps hp-pre">{kicker}</span>
              <Lettering as="p" fixed className="hp-cover-name">{shownName}</Lettering>
              {d.namesHe ? <span className="hp-he" lang="he" dir="rtl">{d.namesHe}</span> : null}
              {logo ? (
                <span className={`hp-cover-logo${logo.startsWith('data:') ? ' is-image' : ''}`}><CoupleLogo svg={tintMonogram(logo, CREAM, NAVY)} style={{ width: `${(20 + 7 * logoScale).toFixed(1)}cqw`, aspectRatio: '1' }} /></span>
              ) : (
                <Art name="lyre" />
              )}
              {digits.length ? <span className="hp-date">{digits.join('.')}</span> : null}
              {d.city ? <span className="hp-caps hp-town">{d.city}</span> : null}
            </span>
            <Art name="grain" className="hp-film" />
            <span className="hp-hint"><bdi>{t.lure}</bdi></span>
            {guest ? <Lettering as="p" fixed className="hp-guest">{guest}</Lettering> : null}
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main" hidden={!preview && phase === 'closed'}>
          <section className="hp-letter" id="fp-invitation" ref={letter} tabIndex={-1} aria-label={t.letter(name)}>
            <Art name="ovale" />
            <div className="hp-inside">
              <div className="hp-flow">
                <span className="hp-he" lang="he" dir="rtl">בס״ד</span>
                {line(t.help, 'hp-caps')}
                {d.verse ? <Hebrew className="hp-he hp-verse">{d.verse}</Hebrew> : null}
                {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="hp-logo" style={{ width: `${(19 + 11 * logoScale).toFixed(1)}cqw` }} /> : null}
                <Lettering as="h1" className="hp-name">{shownName}</Lettering>
                {d.namesHe ? <Hebrew className="hp-he">{d.namesHe}</Hebrew> : null}
                {line(kicker, 'hp-caps hp-what')}
                {welcome === HARPE_WELCOME && d.lang === 'fr' ? (
                  <p>Treize ans, treize cordes,<br />et une mélodie à écrire<br /><i>avec vous.</i></p>
                ) : welcome ? line(welcome, 'hp-text') : null}
                {mainText ? line(mainText, 'hp-text') : null}
                {parentsIntro || parents.length || thanks ? (
                  <p className="hp-text">
                    {parentsIntro ? <span className="hp-line">{parentsIntro}</span> : null}
                    {parents.map((p, i) => <span className="hp-line" key={i}><i>{p}{i === parents.length - 1 && thanks && !commonVoice ? ',' : ''}</i></span>)}
                    {thanks ? <span className="hp-line">{parents.length || parentsIntro ? thanks : capitalize(thanks)}</span> : null}
                  </p>
                ) : null}
                {invitation ? line(invitation, 'hp-text') : null}
                {date ? <p className="hp-when"><i>{weekday}</i><br />{dayText}</p> : null}
                {d.heDate ? <Hebrew className="hp-he">{d.heDate}</Hebrew> : null}
                {d.city || d.time ? line([d.city, d.time].filter(Boolean).join(' · '), 'hp-caps') : null}
              </div>
            </div>
            <Art name="grain" className="hp-film" />
            <Anchor className="hp-down" to="hp-party" onClick={goTo('hp-party')}><span aria-hidden="true">⌄</span><span className="hp-sr">{t.down}</span></Anchor>
          </section>

          <nav className="hp-nav" aria-label={t.navLabel}>
            <Anchor to="hp-party" onClick={goTo('hp-party')}>{t.nav[0]}</Anchor>
            <Anchor to="hp-music" onClick={goTo('hp-music')}>{t.nav[1]}</Anchor>
            {showRsvp ? <Anchor to="hp-reply" onClick={goTo('hp-reply')}>{t.nav[2]}</Anchor> : null}
          </nav>

          <section className="hp-party" id="hp-party" tabIndex={-1} aria-label={t.nav[0]}>
            <header>
              {d.city ? <p className="hp-caps">{d.city}</p> : null}
              {digits.length ? (
                <h2><span className="hp-sr">{weekday} {dayText}</span><bdi className="hp-digits" dir="ltr" aria-hidden="true">{digits[0]}<span>✧</span>{digits[1]}<span>✧</span>{digits[2]}</bdi></h2>
              ) : <h2>{event}</h2>}
            </header>
            {list.length ? (
              <div className={`hp-times${list.length === 1 ? ' is-one' : ''}`}>
                {list.map((e) => (
                  <article key={e.id}>
                    {e.day ? <p className="hp-caps hp-day">{e.day}</p> : null}
                    {e.time ? <p className="hp-hour" dir={/\d/.test(e.time) ? 'ltr' : undefined}><Hour time={e.time} /></p> : null}
                    <h3><bdi>{e.title}</bdi>{e.place ? <><br /><i><bdi>{e.place}</bdi></i></> : null}</h3>
                    {e.address ? <p className="hp-address" dir="auto">{e.address}</p> : null}
                    {e.texts.map((x, i) => <p key={i} dir="auto">{x}</p>)}
                    {e.google || e.waze ? (
                      <p className="hp-links">
                        {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title}`}>Maps</a> : null}
                        {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title}`}>Waze</a> : null}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : null}
            {d.venuePhoto ? <div className="hp-photo"><img src={d.venuePhoto} alt={venue?.name ?? ''} loading="lazy" /></div> : null}
            {area || agenda ? (
              <div className="hp-row">
                {area ? <a href={area} target="_blank" rel="noopener noreferrer">{t.area}</a> : null}
                {agenda ? <a href={agenda} download={`${event}${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')}>{t.agenda}</a> : null}
              </div>
            ) : null}
            {closing.length ? (
              <div className="hp-closing">
                {closing.map((x, i) => <p key={i}>{x}</p>)}
              </div>
            ) : null}
          </section>

          <section className="hp-music" id="hp-music" tabIndex={-1} aria-label={t.nav[1]}>
            <Lettering className="hp-harp-title">{t.harp(name)}</Lettering>
            <p className="hp-intro">{t.harpText}</p>
            <Harp t={t} name={name} lang={d.lang} onPlay={hush} />
          </section>

          {/* Vide, ce bloc ne s'affiche pas (cf. :has dans harpe.css) */}
          <section className="hp-optional"><div className="hp-extras">{extras}</div></section>

          {showRsvp ? (
            <section className="hp-reply" id="hp-reply" tabIndex={-1} aria-label={t.nav[2]}>
              <div className="hp-rpaper" id="fp-rsvp">
                <Lettering className="hp-reply-title">{site.rsvpForm?.title?.trim() || t.reply}</Lettering>
                <p className="hp-by">{site.rsvpForm?.introText?.trim() || t.replyBy}</p>
                <Reply site={site} d={d} t={t} name={name} event={event} />
              </div>
            </section>
          ) : null}

          <footer className="hp-footer">
            <span lang="he" dir="rtl">{t.joy}</span>
            <Lettering as="p" className="hp-autograph">{shownName}</Lettering>
            <button type="button" onClick={close}>{t.close}</button>
            {signature ? <p className="hp-caps" translate="no">OHEVE</p> : null}
          </footer>
        </main>
      ) : null}
    </div>
  );
}