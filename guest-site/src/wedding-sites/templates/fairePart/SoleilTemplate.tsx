/**
 * « Le Soleil » (style `faire-part-soleil`), réservé à la Coupe de cheveux (Halaké).
 * Reprend la maquette fournie : un paysage au soleil couchant ; on fait glisser le
 * soleil vers le haut (ou on le touche), il se lève, les collines s'effacent et
 * découvrent la carte en arche. La réponse s'ouvre dans une fenêtre, comme sur la
 * maquette ; elle est enregistrée comme toutes les réponses du site.
 *
 * Les dessins (public/faire-part-soleil) ne contiennent aucun texte : tout ce qui
 * est écrit vient du site. Sous la carte, le paysage continue et porte ce que la
 * maquette ne montre pas (itinéraires, programme, petits mots, rubriques remplies).
 * Styles : harpe.css (base commune), puis soleil.css, en cqw (500 du dessin = 100cqw).
 */
import type { CSSProperties, PointerEvent } from 'react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { chosenFont } from '../../utils/chosenFonts';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, capitalize, deFr, familyWords, Lettering, Lullaby, modelVars, moments, oneLine, optionalExtras, ordinals, Reply, STR, useOpening } from './barMitsvaParts';
import type { HarpeStrings } from './barMitsvaParts';
import { fairePartData } from './data';
import { chime, TUNE_SOLEIL } from './harpeSound';
import { Hebrew } from './parts';
import './harpe.css';
import './soleil.css';

const ART = '/faire-part-soleil';
const INK = '#0b4538';
const PAPER = '#fff5d9';
const CREAM = '#fff7d9';
/** Durée de l'ouverture (cf. soleil.css) */
const OPENING_MS = 1440;

const FR = {
  cover: 'Ma première coupe',
  age: '3 ans',
  lure: 'Faites lever le soleil',
  open: (n: string) => `Faites lever le soleil pour découvrir l’invitation${n ? ` ${deFr(n)}` : ''}.`,
  kicker: 'Ma ‘Halaka',
  answer: 'Je réponds',
  back: 'Revoir la couverture',
  leave: 'Fermer',
  title: (n: string) => (n ? `Les 3 ans ${deFr(n)}` : 'Mes 3 ans'),
  event: (n: string) => `Première coupe de cheveux${n ? ` ${deFr(n)}` : ''} – 3 ans`,
  program: 'Le programme',
  way: 'Pour venir',
  map: (p: string) => `${p} · voir le plan`,
  reply: {
    who: 'Votre nom',
    whoPh: 'Prénom et nom',
    coming: 'Serez-vous là\u00a0?',
    no: 'Non, désolé(e)',
    pax: 'Nombre de personnes',
    dear: () => 'Bonjour',
  } as Partial<HarpeStrings>,
  thanks: (n: string, day: string) => `Merci pour l’invitation à la première coupe de cheveux${n ? ` ${deFr(n)}` : ''}${day ? ` le ${day}` : ''}\u00a0!`,
};
type Words = typeof FR;

export const WORDS: Record<SiteLanguage, Words> = {
  fr: FR,
  he: {
    cover: 'התספורת הראשונה שלי',
    age: 'בן 3',
    lure: 'הרימו את השמש',
    open: (n) => `הרימו את השמש כדי לגלות את ההזמנה${n ? ` של ${n}` : ''}.`,
    kicker: 'החלאקה שלי',
    answer: 'אישור הגעה',
    back: 'חזרה לפתיחה',
    leave: 'סגירה',
    title: (n) => (n ? `${n} בן 3` : 'בן 3'),
    event: (n) => `החלאקה${n ? ` של ${n}` : ''}`,
    program: 'תוכנית האירוע',
    way: 'דרכי הגעה',
    map: (p) => `${p} · לצפייה במפה`,
    reply: { dear: () => 'שלום' },
    thanks: (n, day) => `תודה על ההזמנה לחלאקה${n ? ` של ${n}` : ''}${day ? ` ב־${day}` : ''}!`,
  },
  en: {
    cover: 'My first haircut',
    age: '3 years old',
    lure: 'Make the sun rise',
    open: (n) => `Make the sun rise to discover ${n ? `${n}’s` : 'the'} invitation.`,
    kicker: 'My Upsherin',
    answer: 'Reply',
    back: 'See the cover again',
    leave: 'Close',
    title: (n) => (n ? `${n} turns 3` : 'Turning 3'),
    event: (n) => `${n ? `${n}’s` : 'My'} first haircut – 3 years old`,
    program: 'The schedule',
    way: 'Getting there',
    map: (p) => `${p} · see the map`,
    reply: { who: 'Your name', whoPh: 'First and last name', coming: 'Will you be there?', no: 'Sorry, no', pax: 'Number of guests', dear: () => 'Hello' },
    thanks: (n, day) => `Thank you for the invitation to ${n ? `${n}’s` : 'the'} first haircut${day ? ` on ${day}` : ''}!`,
  },
};

// `first` : dessin de la couverture, à charger avant le reste (premier écran)
const Img = ({ src, w = 500, h = 960, className, first = false }: { src: string; w?: number; h?: number; className: string; first?: boolean }) => (
  <img className={className} {...(first ? { fetchpriority: 'high' } : {})} src={`${ART}/${src}.svg`} width={w} height={h} alt="" draggable={false} decoding="async" />
);

/** Une branche des ciseaux, avec son anneau */
const Blade = () => (
  <>
    <path d="M-28 11L-3 -4Q12 -13 45 -19Q49 -19 47 -15Q31 -3 2 4L-25 16Z" fill="#dc9237" stroke="#174b3e" strokeWidth="2.1" />
    <path d="M7 -3L39 -15" fill="none" stroke="#fff2c4" strokeWidth="1.8" />
    <circle cx="-33" cy="15" r="12" fill="#cb502a" stroke="#174b3e" strokeWidth="2.2" />
    <circle cx="-33" cy="15" r="6.6" fill="#fff6db" stroke="#174b3e" strokeWidth="2" />
  </>
);

/** Les petits ciseaux entre deux pointillés */
export const Scissors = () => (
  <div className="sl-divider" aria-hidden="true" dir="ltr">
    <svg className="sl-snip" viewBox="-51 -31 102 62" fill="none" focusable="false">
      <g transform="scale(1 -1)"><g className="sl-blade"><Blade /></g></g>
      <g className="sl-blade"><Blade /></g>
      <circle r="4.7" fill="#ffcc6d" stroke="#174b3e" strokeWidth="2.2" />
      <circle cx="-.6" cy="-.6" r="1.3" fill="#174b3e" />
    </svg>
  </div>
);

export function SoleilTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'soleil'), [site]);
  const s = STR[d.lang] ?? STR.fr;
  const t = WORDS[d.lang] ?? FR;
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close } = useOpening(OPENING_MS);

  const date = d.date;
  const part = (o: Intl.DateTimeFormatOptions) => (date ? date.toLocaleDateString(s.locale, o) : '');
  const fullDate = part({ day: 'numeric', month: 'long', year: 'numeric' });
  const longDate = capitalize(part({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));

  const { thanks, commonVoice, parents, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, s, t === FR ? 'Je vous attends avec mes parents,' : s.withParents);
  // Seul le nom de famille est connu : « Famille Cohen », sans « avec mes parents »
  const onlySurname = !d.families.flat().length && !c.texts?.familyText?.trim();
  const family = parents.length || parentsIntro ? (
    <p className="sl-note">
      {parentsIntro && !onlySurname ? <span className="hp-line">{parentsIntro}</span> : null}
      {parents.map((p, i) => <span className="hp-line" key={i}><i>{p}</i></span>)}
    </p>
  ) : null;
  const note = [welcome, mainText, commonVoice ? '' : thanks].filter(Boolean);

  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;

  const list = useMemo(() => moments(d, site), [d, site]);
  // Un seul moment, sans lieu ni détail : la carte dit déjà tout
  const hasProgram = list.length > 1 || list.some((e) => e.place || e.address || e.texts.length);
  const venue = d.venues[0];
  const place = venue?.name || venue?.address || '';
  const agenda = useMemo(() => calendarHref(site, d, t.event(name), ''), [site, d, t, name]);
  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site]);

  const vars = {
    ...modelVars(site, d.rtl),
    ...(chosenFont(site.theme, 'scriptFontFamily') && !d.rtl ? { '--hand': chosenFont(site.theme, 'scriptFontFamily') } : {}),
  } as CSSProperties;

  // Mêmes questions que la maquette, mêmes réponses enregistrées que le reste du site
  const words = useMemo<HarpeStrings>(() => ({ ...s, ...t.reply, thanks: (_event, day) => t.thanks(name, day) }), [s, t, name]);

  // Barre du navigateur (iPhone, Android) de la couleur du ciel, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const before = meta.content;
    meta.content = '#82cdc0';
    return () => { meta.content = before; };
  }, [root]);

  // ── Le « retour » du téléphone referme d'abord la réponse, puis le faire-part ──
  // Chaque étape ajoute une entrée à l'historique (fpStep 1 = faire-part ouvert,
  // 2 = réponse ouverte) au lieu de quitter le site. Pas dans l'aperçu du builder.
  const stepOf = () => (window.history.state as { fpStep?: number } | null)?.fpStep ?? 0;
  const pushStep = (n: number) => {
    if (root.current?.closest('.iphone-scroll') || stepOf() >= n) return;
    window.history.pushState({ ...((window.history.state as object | null) ?? {}), fpStep: n }, '');
  };
  const latest = useRef({ phase, close });
  latest.current = { phase, close };
  useEffect(() => {
    const onBack = () => {
      const n = stepOf();
      if (n < 2 && dialog.current?.open) dialog.current.close();
      if (n < 1 && latest.current.phase === 'open') latest.current.close();
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  // La flèche ← passe par l'historique quand le faire-part y a son entrée
  const leave = () => { if (stepOf() >= 1) window.history.back(); else close(); };

  // ── Faire lever le soleil : un glissé vers le haut, ou un simple toucher ────
  const from = useRef<number | null>(null);
  const pulled = useRef(0);
  const start = () => {
    open();
    if (phase === 'closed' && !preview) pushStep(1);
    if (phase === 'closed' && !preview) chime(...[0, 4, 7, 12].map((n, j): [number, number, number, number] => [72 + n, 1.8, 0.044, j * 0.13]));
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (phase !== 'closed') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = e.clientY;
    pulled.current = 0;
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (from.current === null) return;
    pulled.current = Math.max(0, Math.min(105, from.current - e.clientY));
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
    pushStep(2);
  };
  // Refermée par ×, Échap ou un toucher à côté : on retire aussi son entrée de l'historique
  const dialogClosed = () => { if (stepOf() === 2) window.history.back(); };
  const outside = (e: { target: EventTarget; clientX: number; clientY: number }) => {
    const box = dialog.current;
    if (!box || e.target !== box) return;
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close();
  };
  const intro = site.rsvpForm?.introText?.trim();
  const reply = (
    <>
      <h2 id="sl-title">{site.rsvpForm?.title?.trim() || t.title(name)}</h2>
      {intro ? <p className="sl-intro">{intro}</p> : null}
      <Reply site={site} d={d} t={words} name={name} event={t.event(name)} />
    </>
  );

  const showCover = preview || phase !== 'open';
  const coverDate = [t.age, fullDate].filter(Boolean).join(' · ');

  return (
    <div ref={root} className={`hp-root sl-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background={CREAM} className="hp-song" /> : preview ? null : <Lullaby t={s} tune={TUNE_SOLEIL} />}
      </div>

      {showCover ? (
        <div className="hp-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{[t.cover, name].filter(Boolean).join(' · ')}</h1> : null}
          <button
            ref={opener}
            type="button"
            className="hp-open sl-open"
            dir="ltr"
            aria-label={[guest && `${guest}.`, t.open(name), `${coverDate}.`].filter(Boolean).join(' ')}
            onClick={start}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
          >
            <Img src="ciel" first className="hp-art" />
            <span className="sl-sun"><Img src="soleil" first className="hp-art" /></span>
            <Img src="collines" first className="hp-art sl-hills" />
            <Img src="fleurs" first className="hp-art sl-field" />
            <span className="hp-he sl-bsd" lang="he" dir="rtl">בס״ד</span>
            <span className="sl-pre" style={oneLine(t.cover, 3.46, 84, 0.98)}>{t.cover}</span>
            {name ? <Lettering as="p" fixed className="sl-cover-name">{name}</Lettering> : null}
            <span className="sl-cover-date" dir={d.rtl ? 'rtl' : 'ltr'}>{coverDate}</span>
            <span className="sl-hint"><bdi>{t.lure}</bdi></span>
            {guest ? <Lettering as="p" fixed className="sl-guest">{guest}</Lettering> : null}
            <span className="hp-art sl-film" />
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main sl-main" hidden={!preview && phase === 'closed'}>
          <section className="sl-letter" id="fp-invitation" tabIndex={-1} aria-label={s.letter(name)}>
            <Img src="ciel" className="sl-sky" />
            <div className="sl-arch" aria-hidden="true" />
            <div className="sl-land" aria-hidden="true"><Img src="collines" className="hp-art" /><Img src="prairie" h={1100} className="hp-art" /></div>
            {logo ? (
              <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="sl-logo" style={{ width: `${(17 + 7 * logoScale).toFixed(1)}cqw`, aspectRatio: '1' }} />
            ) : <Img src="flamme" w={166} h={226} className="sl-flame" />}
            <Img src="coquelicot" w={68} h={68} className="sl-poppy is-left" />
            <Img src="coquelicot" w={68} h={68} className="sl-poppy is-right" />

            <div className="sl-inside">
              {d.verse ? <Hebrew className="hp-he sl-verse">{d.verse}</Hebrew> : null}
              <p className="sl-caps">{t.kicker}</p>
              {name ? <Lettering as="h1" className="sl-name">{name}</Lettering> : null}
              {d.namesHe ? <p className="hp-he sl-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
              {note.length ? <p className="sl-note">{note.map((x, i) => <span className="hp-line" key={i}>{x}</span>)}</p> : null}
              {family}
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
                      {place ? (venue?.google ? <a href={venue.google} target="_blank" rel="noopener noreferrer" aria-label={t.map(place)}><bdi>{place}</bdi></a> : <bdi>{place}</bdi>) : null}
                    </p>
                  ) : null}
                  {d.city ? <p className="sl-town">{ordinals(d.city)}</p> : null}
                </div>
              ) : null}
              {showRsvp || agenda ? (
                <div className="sl-actions">
                  {showRsvp ? <button type="button" className="sl-answer" aria-haspopup="dialog" onClick={ask}>{t.answer}</button> : null}
                  {agenda ? (
                    <a className="sl-agenda" href={agenda} download={`3-ans${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')} aria-label={s.agenda} title={s.agenda}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" /></svg>
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>

          <div className="hp-art sl-film" aria-hidden="true" />

          <section className="sl-more">
            {hasProgram ? (
              <>
                <h2>{list.length > 1 ? t.program : t.way}</h2>
                {list.map((e, i) => (
                  <Fragment key={e.id}>
                    {i ? <Scissors /> : null}
                    <article>
                      {e.day || (e.place && e.title) ? <p className="sl-caps">{[e.day, e.place ? e.title : ''].filter(Boolean).join(' · ')}</p> : null}
                      {e.time ? <p className="sl-time" dir={/\d/.test(e.time) ? 'ltr' : undefined}>{e.time}</p> : null}
                      <h3><bdi>{e.place || e.title}</bdi></h3>
                      {e.address && e.address.toLowerCase() !== d.city.toLowerCase() ? <p dir="auto">{e.address}</p> : null}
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
            {/* Vide, ce bloc ne s'affiche pas (cf. :has dans harpe.css) */}
            <div className="hp-optional sl-optional"><div className="hp-extras">{extras}</div></div>
            {/* Aperçu du builder, sans clic : le formulaire se voit sans ouvrir la fenêtre */}
            {preview && showRsvp ? <div className="sl-sheet">{reply}</div> : null}
            {site.hideSignature ? null : <p className="sl-caps sl-sign" translate="no">OHEVE</p>}
          </section>
        </main>
      ) : null}

      {phase === 'open' && !preview ? (
        <button type="button" className="sl-close" aria-label={t.back} title={t.back} onClick={leave}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
        </button>
      ) : null}

      {showRsvp && !preview ? (
        <dialog ref={dialog} className="sl-sheet" id="fp-rsvp" aria-labelledby="sl-title" onClick={outside} onClose={dialogClosed}>
          <button type="button" className="sl-leave" aria-label={t.leave} onClick={() => dialog.current?.close()}>×</button>
          {asked ? reply : null}
        </dialog>
      ) : null}
    </div>
  );
}
