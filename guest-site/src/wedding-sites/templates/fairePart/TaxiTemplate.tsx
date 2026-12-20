/**
 * « Le Taxi Jaune » (style `faire-part-taxi`), réservé à la Coupe de cheveux (Halaké).
 * Reprend la maquette fournie : un taxi devant le 770 à Brooklyn ; on le touche (ou on
 * le fait glisser vers la droite), il démarre, on s'approche de l'immeuble et la carte
 * « par avion » apparaît. La réponse s'ouvre dans une fenêtre, comme sur la maquette ;
 * elle est enregistrée comme toutes les réponses du site.
 *
 * Les dessins (public/faire-part-taxi) ne portent que les mots du décor (770, TAXI) :
 * tout le reste vient du site. Ce que la maquette ne montre pas (itinéraires, programme,
 * petits mots, rubriques remplies) est sur une seconde carte, dessous, si besoin.
 * Styles : harpe.css et soleil.css (bases communes), puis taxi.css, en cqw (500 du dessin = 100cqw).
 */
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { chosenFont } from '../../utils/chosenFonts';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, capitalize, deFr, familyWords, Lettering, Lullaby, modelVars, moments, oneLine, optionalExtras, ordinals, Reply, STR, useOpening } from './barMitsvaParts';
import type { HarpeStrings } from './barMitsvaParts';
import { fairePartData } from './data';
import { chime, TUNE_TAXI } from './harpeSound';
import { Hebrew } from './parts';
import { Scissors, WORDS as HALAKE } from './SoleilTemplate';
import './harpe.css';
import './soleil.css';
import './taxi.css';

const ART = '/faire-part-taxi';
const INK = '#132d50';
const PAPER = '#fff5da';
const CREAM = '#fff6dd';
/** Durée de l'ouverture (cf. taxi.css) */
const OPENING_MS = 1440;

/** Les mots propres au taxi ; les autres sont ceux de la Coupe de cheveux */
const WORDS: Record<SiteLanguage, { lure: string; open: (n: string) => string; kicker: string; withParents: string }> = {
  fr: {
    lure: 'Touchez le taxi jaune',
    open: (n) => `Touchez le taxi jaune pour découvrir l’invitation${n ? ` ${deFr(n)}` : ''}.`,
    kicker: 'Mes 3 ans',
    withParents: 'Avec mes parents,',
  },
  he: {
    lure: 'געו במונית הצהובה',
    open: (n) => `געו במונית הצהובה כדי לגלות את ההזמנה${n ? ` של ${n}` : ''}.`,
    kicker: 'בן 3',
    withParents: STR.he.withParents,
  },
  en: {
    lure: 'Tap the yellow taxi',
    open: (n) => `Tap the yellow taxi to discover ${n ? `${n}’s` : 'the'} invitation.`,
    kicker: 'Turning 3',
    withParents: STR.en.withParents,
  },
};

const Img = ({ src, w = 500, h = 960, className }: { src: string; w?: number; h?: number; className: string }) => (
  <img className={className} src={`${ART}/${src}.svg`} width={w} height={h} alt="" draggable={false} decoding="async" />
);

export function TaxiTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'taxi'), [site]);
  const s = STR[d.lang] ?? STR.fr;
  const h = HALAKE[d.lang] ?? HALAKE.fr;
  const t = WORDS[d.lang] ?? WORDS.fr;
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close } = useOpening(OPENING_MS);

  const date = d.date;
  const part = (o: Intl.DateTimeFormatOptions) => (date ? date.toLocaleDateString(s.locale, o) : '');
  const coverDate = [h.age, part({ day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(' · ');
  const longDate = capitalize(part({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));

  const { thanks, commonVoice, parents, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, s, t.withParents);
  // Seul le nom de famille est connu : « Famille Cohen », sans « avec mes parents »
  const onlySurname = !d.families.flat().length && !c.texts?.familyText?.trim();
  const note = [welcome, mainText, commonVoice ? '' : thanks].filter(Boolean);

  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;

  const list = useMemo(() => moments(d, site), [d, site]);
  const venue = d.venues[0];
  const place = venue?.name || venue?.address || '';
  // Un seul moment, au lieu déjà écrit (et relié au plan) sur la carte, sans autre détail : elle dit tout
  const otherAddress = (a: string) => a && a.toLowerCase() !== d.city.toLowerCase();
  const hasProgram = list.length > 1 || list.some((e) => otherAddress(e.address) || e.texts.length || (e.place && e.place !== place));
  const agenda = useMemo(() => calendarHref(site, d, h.event(name), ''), [site, d, h, name]);
  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site]);

  // Une calligraphie choisie à l'étape « Style » remplace celle du prénom, sur la carte et la couverture
  const script = d.rtl ? undefined : chosenFont(site.theme, 'scriptFontFamily');
  const vars = { ...modelVars(site, d.rtl), ...(script ? { '--hand': script, '--poster': script } : {}) } as CSSProperties;
  const poster = script ? name : name.toLocaleUpperCase(s.locale);

  // Mêmes questions que la maquette, mêmes réponses enregistrées que le reste du site
  const words = useMemo<HarpeStrings>(() => ({ ...s, ...h.reply, thanks: (_event, day) => h.thanks(name, day) }), [s, h, name]);

  // Barre du navigateur (iPhone, Android) de la couleur du ciel, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const before = meta.content;
    meta.content = '#a5daf4';
    return () => { meta.content = before; };
  }, [root]);

  // ── Faire partir le taxi : un glissé vers la droite, ou un simple toucher ───
  const from = useRef<number | null>(null);
  const pulled = useRef(0);
  const start = () => {
    open();
    if (phase === 'closed' && !preview) chime(...[0, 4, 7, 12].map((n, j): [number, number, number, number] => [72 + n, 1.8, 0.044, j * 0.13]));
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'closed') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = e.clientX;
    pulled.current = 0;
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (from.current === null) return;
    pulled.current = Math.max(0, Math.min(105, e.clientX - from.current));
    e.currentTarget.style.setProperty('--pull', `${pulled.current}px`);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    if (from.current === null) return;
    from.current = null;
    // Sur téléphone, un glissé ne produit pas de clic
    if (pulled.current > 17) start();
    else e.currentTarget.style.removeProperty('--pull');
  };
  const cancel = (e: PointerEvent<HTMLButtonElement>) => {
    from.current = null;
    e.currentTarget.style.removeProperty('--pull');
  };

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
  const intro = site.rsvpForm?.introText?.trim();
  const reply = (
    <>
      <h2 id="tx-title">{site.rsvpForm?.title?.trim() || h.title(name)}</h2>
      {intro ? <p className="sl-intro">{intro}</p> : null}
      <Reply site={site} d={d} t={words} name={name} event={h.event(name)} />
    </>
  );

  return (
    <div ref={root} className={`hp-root sl-root tx-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background={CREAM} className="hp-song" /> : preview ? null : <Lullaby t={s} tune={TUNE_TAXI} />}
      </div>

      {preview || phase !== 'open' ? (
        <div className="hp-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{[h.cover, name].filter(Boolean).join(' · ')}</h1> : null}
          <button
            ref={opener}
            type="button"
            className="hp-open sl-open tx-open"
            dir="ltr"
            aria-label={[guest && `${guest}.`, t.open(name), `${coverDate}.`].filter(Boolean).join(' ')}
            onClick={start}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
          >
            <Img src="ciel" className="hp-art" />
            <Img src="ville" className="hp-art tx-city" />
            <span className="hp-art tx-taxi"><Img src="taxi" className="hp-art" /></span>
            <Img src="cadre" className="hp-art tx-frame" />
            <span className="tx-pre" style={oneLine(h.cover, 4.12, 84, 0.76)}>{h.cover}</span>
            {name ? <Lettering as="p" fixed className="tx-cover-name" label={name}>{poster}</Lettering> : null}
            <span className="tx-cover-date" dir={d.rtl ? 'rtl' : 'ltr'}>{coverDate}</span>
            <span className="tx-hint"><span><bdi>{t.lure}</bdi> &nbsp; →</span></span>
            {guest ? <Lettering as="p" fixed className="tx-guest">{guest}</Lettering> : null}
            <span className="hp-art sl-film" />
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main sl-main" hidden={!preview && phase === 'closed'}>
          <section className="sl-letter tx-paper" id="fp-invitation" tabIndex={-1} aria-label={s.letter(name)}>
            <div className="tx-line" aria-hidden="true" />
            <Img src="timbre" w={88} h={88} className="tx-stamp" />
            <Img src="immeuble" w={400} h={184} className="tx-house" />

            <div className="sl-inside tx-inside">
              {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="tx-logo" style={{ width: `${(19 + 9 * logoScale).toFixed(1)}cqw`, aspectRatio: '1' }} /> : null}
              {d.verse ? <Hebrew className="hp-he sl-verse">{d.verse}</Hebrew> : null}
              <p className="tx-kicker" dir="ltr"><span lang="he">ב״ה</span> &nbsp; · &nbsp; <bdi>{t.kicker}</bdi></p>
              {name ? <Lettering as="h1" className="tx-name">{name}</Lettering> : null}
              {d.namesHe ? <p className="hp-he sl-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
              {note.length ? <p className="sl-note">{note.map((x, i) => <span className="hp-line" key={i}>{x}</span>)}</p> : null}
              {parents.length || parentsIntro ? (
                <p className="sl-note">
                  {parentsIntro && !onlySurname ? <span className="hp-line">{parentsIntro}</span> : null}
                  {parents.map((p, i) => <span className="hp-line" key={i}><i>{p}</i></span>)}
                </p>
              ) : null}
              {/* « Remercient Hachem… » (phrase commune) se lit après les noms */}
              {commonVoice ? <p className="sl-note">{thanks}</p> : null}
              {invitation ? <p className="sl-note">{invitation}</p> : null}
              <Scissors />
              {date || d.time || place || d.city ? (
                <div className="sl-where">
                  {longDate ? <p className="sl-date" style={oneLine(longDate, 5.85, 80, 0.58)}>{longDate}</p> : null}
                  {d.time || place ? (
                    <p className="sl-hour">
                      {d.time ? <bdi>{d.time}</bdi> : null}
                      {d.time && place ? ' \u00a0·\u00a0 ' : null}
                      {place ? (venue?.google ? <a href={venue.google} target="_blank" rel="noopener noreferrer" aria-label={h.map(place)}><bdi>{place}</bdi></a> : <bdi>{place}</bdi>) : null}
                    </p>
                  ) : null}
                  {d.city ? <p className="sl-town">{ordinals(d.city)}</p> : null}
                </div>
              ) : null}
              {showRsvp || agenda ? (
                <div className="sl-actions">
                  {showRsvp ? <button type="button" className="sl-answer" aria-haspopup="dialog" onClick={ask}>{h.answer}</button> : null}
                  {agenda ? (
                    <a className="sl-agenda" href={agenda} download={`3-ans${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')} aria-label={s.agenda} title={s.agenda}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" /></svg>
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="hp-art sl-film" aria-hidden="true" />
          </section>

          {/* Seconde carte : elle ne s'affiche que si elle contient quelque chose (cf. :has dans taxi.css) */}
          <section className="sl-more tx-more tx-paper">
            <div className="tx-line" aria-hidden="true" />
            {hasProgram ? (
              <>
                <h2>{list.length > 1 ? h.program : h.way}</h2>
                {list.map((e, i) => (
                  <Fragment key={e.id}>
                    {i ? <Scissors /> : null}
                    <article>
                      {e.day || (e.place && e.title) ? <p className="sl-caps">{[e.day, e.place ? e.title : ''].filter(Boolean).join(' · ')}</p> : null}
                      {e.time ? <p className="sl-time" dir={/\d/.test(e.time) ? 'ltr' : undefined}>{e.time}</p> : null}
                      <h3><bdi>{e.place || e.title}</bdi></h3>
                      {otherAddress(e.address) ? <p dir="auto">{e.address}</p> : null}
                      {e.texts.map((x, k) => <p key={k} dir="auto">{x}</p>)}
                      {e.google || e.waze ? (
                        <p className="hp-links">
                          {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title}`}>Maps</a> : null}
                          {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title}`}>Waze</a> : null}
                        </p>
                      ) : null}
                    </article>
                  </Fragment>
                ))}
              </>
            ) : null}
            {d.venuePhoto ? <img className="sl-photo" src={d.venuePhoto} alt={venue?.name ?? ''} loading="lazy" /> : null}
            {closing.length ? <div className="sl-closing">{closing.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
            <div className="hp-optional sl-optional"><div className="hp-extras">{extras}</div></div>
            {/* Aperçu du builder, sans clic : le formulaire se voit sans ouvrir la fenêtre */}
            {preview && showRsvp ? <div className="sl-sheet">{reply}</div> : null}
          </section>
          {site.hideSignature ? null : <p className="sl-caps tx-sign" translate="no">OHEVE</p>}
        </main>
      ) : null}

      {phase === 'open' && !preview ? (
        <button type="button" className="sl-close" aria-label={h.back} title={h.back} onClick={close}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
        </button>
      ) : null}

      {showRsvp && !preview ? (
        <dialog ref={dialog} className="sl-sheet" id="fp-rsvp" aria-labelledby="tx-title" onClick={outside}>
          <button type="button" className="sl-leave" aria-label={h.leave} onClick={() => dialog.current?.close()}>×</button>
          {asked ? reply : null}
        </dialog>
      ) : null}
    </div>
  );
}
