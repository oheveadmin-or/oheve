/**
 * « Le Papillon » (style `faire-part-papillon`), réservé aux Bat Mitsva.
 * Reprend la maquette fournie : une enveloppe bordeaux fermée d'un papillon qui
 * s'envole quand on le touche, la lettre festonnée, « La fête », une capsule du
 * temps (« Pour mes vingt ans ») et la réponse.
 *
 * Les deux illustrations (public/faire-part-papillon) ne contiennent aucun texte :
 * tout ce qui est écrit vient du site. Le petit mot de la capsule est joint au
 * message de la réponse, enregistrée comme toutes les réponses du site.
 * Styles : harpe.css (base commune), puis papillon.css, en cqw.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { CAPSULE_PAPILLON, TODAY_PAPILLON } from '../../data/barMitsvaTexts';
import { chosenFont } from '../../utils/chosenFonts';
import { eventLabel } from '../../utils/eventType';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, capitalize, deFr, familyWords, goTo, Lettering, Lullaby, modelVars, moments, oneLine, optionalExtras, Reply, STR, useOpening } from './barMitsvaParts';
import { fairePartData } from './data';
import { chime, TUNE_PAPILLON } from './harpeSound';
import { Anchor, Hebrew } from './parts';
import './harpe.css';
import './papillon.css';

const ART = '/faire-part-papillon';
const INK = '#702132';
const PAPER = '#fcf1e0';
const CREAM = '#fff0db';
/** Durée de l'envol (cf. papillon.css) */
const OPENING_MS = 1680;

/** Le petit mot : longueur permise, et d'où on prévient l'invité */
const WISH_MAX = 300;
const WISH_NEAR = 260;

/** Mot commencé : gardé dans cet onglet seulement, effacé une fois envoyé (comme la réponse) */
const wishKey = (slug: string) => `oheve-capsule-draft-${slug}`;
function readWish(slug: string): { text: string; folded: boolean } {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(wishKey(slug)) ?? 'null') as { text?: unknown; folded?: unknown } | null;
    const text = typeof saved?.text === 'string' ? saved.text.slice(0, WISH_MAX) : '';
    return { text, folded: !!text.trim() && saved?.folded === true };
  } catch {
    return { text: '', folded: false };
  }
}
function saveWish(slug: string, text: string, folded: boolean) {
  try {
    if (text) window.sessionStorage.setItem(wishKey(slug), JSON.stringify({ text, folded }));
    else window.sessionStorage.removeItem(wishKey(slug));
  } catch { /* stockage refusé : la capsule marche sans */ }
}

const FR = {
  lure: 'Touchez le papillon',
  open: (n: string) => `Touchez le papillon pour ouvrir la lettre${n ? ` ${deFr(n)}` : ''}.`,
  letter: (n: string) => (n ? `La lettre ${deFr(n)}` : 'La lettre'),
  today: TODAY_PAPILLON,
  down: 'Lire la suite',
  nav: ['La fête', 'Un vœu', 'Répondre'],
  party: 'La fête',
  capsule: 'Ma capsule du temps',
  twenty: ['Pour mes', 'vingt ans'],
  wish: CAPSULE_PAPILLON,
  dearLater: (n: string, y: number) => `Chère ${n || 'moi'} de ${y},`,
  hope: 'J’espère que tu…',
  fold: 'Plier mon petit mot',
  empty: 'Écrivez un petit mot avant de le plier.',
  limit: `${WISH_MAX} caractères maximum.`,
  folded: (y: number) => `À ouvrir en ${y}`,
  joined: 'Le mot accompagnera votre réponse, juste en dessous.',
  unfold: 'Relire mon mot',
  marked: (y: number) => `Votre mot pour ${y} est joint à la réponse.`,
  keep: (y: number) => `À garder pour tes 20 ans, en ${y}`,
  reply: (n: string) => (n ? `Un mot pour ${n}` : 'Un mot pour moi'),
  dear: (n: string) => (n ? `Ma chère ${n}` : 'Bonjour'),
};
type Words = typeof FR;

const WORDS: Record<SiteLanguage, Words> = {
  fr: FR,
  he: {
    lure: 'געו בפרפר',
    open: (n) => `געו בפרפר כדי לפתוח את המכתב${n ? ` של ${n}` : ''}.`,
    letter: (n) => (n ? `המכתב של ${n}` : 'המכתב'),
    today: 'היום אני בת שתים־עשרה.',
    down: 'להמשך',
    nav: ['המסיבה', 'ברכה', 'אישור הגעה'],
    party: 'המסיבה',
    capsule: 'קפסולת הזמן שלי',
    twenty: ['ליום הולדת', 'עשרים'],
    wish: 'כתבו לי משפט שאקרא בעוד שמונה שנים. הוריי ישמרו אותו עם המזכרות מבת המצווה.',
    dearLater: (n, y) => `${n || 'אני'} היקרה של ${y},`,
    hope: 'אני מקווה ש…',
    fold: 'לקפל את הפתק',
    empty: 'כתבו פתק קטן לפני שמקפלים.',
    limit: `עד ${WISH_MAX} תווים.`,
    folded: (y) => `לפתוח ב־${y}`,
    joined: 'הפתק יצורף לתשובה שלכם, ממש למטה.',
    unfold: 'לקרוא שוב',
    marked: (y) => `הפתק ל־${y} מצורף לתשובה.`,
    keep: (y) => `לשמור ליום הולדת 20, ב־${y}`,
    reply: (n) => (n ? `מילה ל${n}` : 'מילה בשבילי'),
    dear: (n) => (n ? `${n} היקרה` : 'שלום'),
  },
  en: {
    lure: 'Touch the butterfly',
    open: (n) => `Touch the butterfly to open ${n ? `${n}’s` : 'the'} letter.`,
    letter: (n) => (n ? `${n}’s letter` : 'The letter'),
    today: 'Today, I am twelve.',
    down: 'Read on',
    nav: ['The party', 'A wish', 'Reply'],
    party: 'The party',
    capsule: 'My time capsule',
    twenty: ['For when', 'I’m twenty'],
    wish: 'Write me a line to read again in eight years. My parents will keep it with my Bat Mitzvah memories.',
    dearLater: (n, y) => `Dear ${n || 'me'} of ${y},`,
    hope: 'I hope that you…',
    fold: 'Fold my little note',
    empty: 'Write a little note before folding it.',
    limit: `${WISH_MAX} characters maximum.`,
    folded: (y) => `To open in ${y}`,
    joined: 'The note will go with your reply, just below.',
    unfold: 'Read my note again',
    marked: (y) => `Your note for ${y} is attached to the reply.`,
    keep: (y) => `To keep for your 20th birthday, in ${y}`,
    reply: (n) => (n ? `A note for ${n}` : 'A note for me'),
    dear: (n) => (n ? `My dear ${n}` : 'Hello'),
  },
};

/** « Paris XVIe », « 16e » : le « e » en exposant, comme sur la maquette */
function ordinals(text: string): ReactNode {
  return text.split(/(?<=\b(?:[IVX]+|\d+))(e|er)\b/).map((x, i) => (i % 2 ? <sup key={i}>{x}</sup> : x));
}

/** Hauteur de la lettre et place du texte, en centièmes de la largeur (dessin de 508 × 1024) */
const LETTER = 201.575;
const ROOM = 129;

/**
 * La lettre garde les proportions du dessin. Texte long : il se réduit d'abord un
 * peu (`--k`), puis la lettre s'allonge (`--more`), sans jamais toucher la guirlande.
 */
function useLetter(deps: unknown[]) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const flow = box?.querySelector<HTMLElement>('.bp-flow');
    if (!box || !flow) return;
    let width = -1;
    const fit = () => {
      const unit = box.clientWidth / 100;
      if (!unit) return;
      width = box.clientWidth;
      let k = 1;
      const tall = () => {
        box.style.setProperty('--k', String(k));
        return flow.offsetHeight / unit;
      };
      while (tall() > ROOM && k > 0.87) k = Math.round((k - 0.03) * 100) / 100;
      // La place du texte est une part fixe de la lettre (64 %)
      box.style.setProperty('--more', Math.max(0, ((tall() - ROOM) * LETTER) / ROOM).toFixed(2));
    };
    fit();
    const ro = new ResizeObserver(() => { if (Math.abs(box.clientWidth - width) > 0.5) fit(); });
    ro.observe(box);
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

export function PapillonTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'papillon'), [site]);
  const s = STR[d.lang] ?? STR.fr;
  const t = WORDS[d.lang] ?? FR;
  const replyWords = useMemo(() => ({ ...s, dear: t.dear }), [s, t]);
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const event = eventLabel(site.eventType, d.lang);
  const kicker = s.my(event);
  const shownName = name || event;
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close } = useOpening(OPENING_MS);
  const letter = useLetter([site, d.lang, preview || seen]);

  const date = d.date;
  const part = (o: Intl.DateTimeFormatOptions) => (date ? date.toLocaleDateString(s.locale, o) : '');
  const weekday = capitalize(part({ weekday: 'long' }));
  const fullDate = part({ day: 'numeric', month: 'long', year: 'numeric' });

  const { thanks, commonVoice, surname, parents, welcome, mainText, invitation, closing } = familyWords(site, d, s, s.withParents);
  // « Aujourd'hui, j'ai douze ans. Avec mes parents, … » : la famille peut écrire ses propres mots
  const ownIntro = c.texts?.familyText?.trim();
  const before = commonVoice ? ownIntro : ownIntro || (parents.length ? `${t.today}\n${s.withParents}` : t.today);
  const alone = !parents.length && !ownIntro;
  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;

  const [venue] = d.venues;
  const place = venue?.name || venue?.address || '';
  // Nom, adresse, ville : sans répéter la ville quand l'adresse la contient déjà
  const where = [place, venue?.name ? venue.address : '', d.city].map((w) => w?.trim() ?? '')
    .filter((w, i, all) => w && !all.slice(0, i).some((a) => a.toLowerCase().includes(w.toLowerCase())));
  const list = useMemo(() => {
    const all = moments(d, site);
    const main = d.program.find((e) => e.type === 'houppa')?.id;
    // La date, l'heure et le lieu de la fête sont déjà écrits plus haut
    const rest = all.filter((e) => e.id !== main || e.texts.length || (e.place && e.place !== place));
    return rest.length ? rest : all;
  }, [d, site, place]);
  const area = venue?.google || (d.city ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.city)}` : '');
  const agenda = useMemo(() => calendarHref(site, d, event, [name, name.includes(surname) ? '' : surname].filter(Boolean).join(' ')), [site, d, event, name, surname]);
  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site]);
  const hasDay = !!(date || where.length || list.length || d.venuePhoto || closing.length);

  // ── Capsule du temps : s'ouvre à ses 20 ans, huit ans après la Bat Mitsva ──
  const year = (date?.getFullYear() ?? new Date().getFullYear()) + 8;
  const capsuleText = (c.capsuleText && c.capsuleText !== CAPSULE_PAPILLON ? c.capsuleText : c.capsuleText === '' ? '' : t.wish).trim();
  const [savedWish] = useState(() => readWish(site.slug));
  const [wish, setWish] = useState(savedWish.text);
  const [folded, setFolded] = useState(savedWish.folded);
  const [wishError, setWishError] = useState(false);
  const [sentWish, setSentWish] = useState('');
  const later = useRef<HTMLTextAreaElement>(null);
  const unfolder = useRef<HTMLButtonElement>(null);
  const note = wish.trim();
  // Joint dès qu'il est écrit, plié ou non : un mot oublié déplié n'est pas perdu
  const pledge = note ? `${t.keep(year)}\n${t.dearLater(name, year)} ${note}` : '';
  const unsent = showRsvp && !!note && note !== sentWish;
  useEffect(() => saveWish(site.slug, unsent ? wish : '', folded), [site.slug, unsent, wish, folded]);
  const limit = !folded && wish.length >= WISH_NEAR ? t.limit : '';
  useEffect(() => {
    if (!unsent) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);
  const fold = () => {
    if (!note) {
      setWishError(true);
      later.current?.focus();
      return;
    }
    setFolded(true);
    chime([72, 1.8, 0.075], [79, 2, 0.068, 0.25]);
    window.setTimeout(() => unfolder.current?.focus({ preventScroll: true }), 0);
  };
  const unfold = () => {
    setFolded(false);
    window.setTimeout(() => later.current?.focus(), 0);
  };

  // L'enveloppe d'abord, puis la lettre pendant que l'invité la regarde
  useLayoutEffect(() => {
    const front = new Image();
    front.onload = front.onerror = () => { new Image().src = `${ART}/lettre.webp`; };
    front.setAttribute('fetchpriority', 'high');
    front.src = `${ART}/enveloppe.webp`;
  }, []);
  // Barre du navigateur (iPhone, Android) bordeaux, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const previous = meta.content;
    meta.content = '#742637';
    return () => { meta.content = previous; };
  }, [root]);

  const start = () => {
    open();
    if (phase === 'closed' && !preview) chime(...[0, 4, 7, 12].map((n, j): [number, number, number, number] => [72 + n, 1.8, 0.044, j * 0.13]));
  };
  // Anglaise grasse de la maquette ; une écriture choisie par la famille garde sa graisse
  const vars = {
    ...modelVars(site, d.rtl),
    ...(chosenFont(site.theme, 'scriptFontFamily') ? { '--script-w': 400 } : {}),
    ...(chosenFont(site.theme, 'titleFontFamily') || d.rtl ? { '--title-w': 400 } : {}),
  } as CSSProperties;
  const next = hasDay ? 'bp-party' : showRsvp ? 'bp-wish' : 'fp-invitation';

  return (
    <div ref={root} className={`hp-root bp-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background="#fffaf0" className="hp-song" /> : preview ? null : <Lullaby t={s} tune={TUNE_PAPILLON} />}
      </div>

      {preview || phase !== 'open' ? (
        <div className="hp-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{[kicker, name].filter(Boolean).join(' · ')}</h1> : null}
          <button ref={opener} type="button" className="hp-open bp-open" dir="ltr" aria-label={[guest && `${guest}.`, fullDate && `${fullDate}.`, t.open(name)].filter(Boolean).join(' ')} onClick={start}>
            <span className="hp-caps bp-pre" style={oneLine(kicker, 3.18, 56, 0.98)}>{kicker}</span>
            <Lettering as="p" fixed className="bp-cover-name">{shownName}</Lettering>
            {fullDate ? <span className="bp-dat" dir={d.rtl ? 'rtl' : 'ltr'}>{fullDate}</span> : null}
            <span className="bp-lure" dir={d.rtl ? 'rtl' : 'ltr'}>{t.lure}</span>
            <span className="bp-spark" />
            <span className="bp-morph"><i /><i /></span>
            {guest ? <Lettering as="p" fixed className="bp-guest">{guest}</Lettering> : null}
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main" hidden={!preview && phase === 'closed'}>
          <section ref={letter} className="bp-letter" id="fp-invitation" tabIndex={-1} aria-label={t.letter(name)}>
            <div className="bp-inside">
              <div className="bp-flow">
                <p className="hp-he" lang="he" dir="rtl">בס״ד</p>
                {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="bp-logo" style={{ width: `${(15 + 9 * logoScale).toFixed(1)}cqw`, aspectRatio: '1' }} /> : null}
                {d.verse ? <Hebrew className="hp-he bp-verse">{d.verse}</Hebrew> : null}
                <p className="hp-caps">{kicker}</p>
                <Lettering as="h1" className="bp-name">{shownName}</Lettering>
                {d.namesHe ? <p className="hp-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
                {welcome ? <p className="bp-text">{welcome}</p> : null}
                {mainText ? <p className="bp-text">{mainText}</p> : null}
                {before || parents.length || thanks ? (
                  <p className="bp-text">
                    {before ? `${before}${alone ? '\n' : ' '}` : null}
                    {parents.length ? <><i translate="no">{parents.join(', ')}{thanks && !commonVoice ? ',' : ''}</i> </> : null}
                    {alone ? capitalize(thanks) : thanks}
                  </p>
                ) : null}
                {invitation ? <p className="bp-text">{invitation}</p> : null}
                {date ? <p className="bp-when"><i>{weekday}</i><br />{fullDate}</p> : null}
                {d.heDate ? <Hebrew className="hp-he">{d.heDate}</Hebrew> : null}
                {d.city || d.time ? <p className="hp-caps">{ordinals([d.city, d.time].filter(Boolean).join(' · '))}</p> : null}
              </div>
            </div>
            {next === 'fp-invitation' ? null : <Anchor className="hp-down bp-down" to={next} onClick={goTo(next)}><span aria-hidden="true">⌄</span><span className="hp-sr">{t.down}</span></Anchor>}
          </section>

          <nav className="hp-nav" aria-label={s.navLabel}>
            {hasDay ? <Anchor to="bp-party" onClick={goTo('bp-party')}>{t.nav[0]}</Anchor> : null}
            {showRsvp ? <Anchor to="bp-wish" onClick={goTo('bp-wish')}>{t.nav[1]}</Anchor> : null}
            {showRsvp ? <Anchor to="bp-reply" onClick={goTo('bp-reply')}>{t.nav[2]}</Anchor> : null}
          </nav>

          {hasDay ? (
            <section className="bp-party" id="bp-party" tabIndex={-1} aria-label={t.party}>
              {date ? (
                <div className="bp-envel">
                  <div className="bp-seal" aria-hidden="true" />
                  <p className="bp-when2"><b>{date.getDate()}</b> <i>{part({ month: 'long' })}</i> <em>{date.getFullYear()}</em></p>
                </div>
              ) : null}
              <Lettering className="bp-party-title">{t.party}</Lettering>
              {where.length ? <p className="bp-venue">{where[0]}{where.slice(1).map((w) => <span key={w}><br /><i>{w}</i></span>)}</p> : null}
              {venue?.description?.trim() ? <p className="bp-venue-note">{venue.description.trim()}</p> : null}
              {area || agenda ? (
                <div className="hp-row">
                  {area ? <a href={area} target="_blank" rel="noopener noreferrer">{s.area}</a> : null}
                  {agenda ? <a href={agenda} download={`${event}${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')}>{s.agenda}</a> : null}
                </div>
              ) : null}
              {d.venuePhoto ? <img className="bp-photo" src={d.venuePhoto} alt={venue?.name ?? ''} loading="lazy" /> : null}
              {list.length ? (
                <div className="bp-folds">
                  {list.map((e, i) => {
                    const elsewhere = !!e.place && e.place !== place;
                    const texts = e.texts.filter((x) => x !== venue?.description?.trim());
                    const head = <><span className="bp-time" dir={/\d/.test(e.time) ? 'ltr' : undefined}>{e.time}</span><span className="bp-title">{e.title}</span></>;
                    // Rien de plus à lire : une simple ligne, sans « + »
                    if (!e.day && !elsewhere && !texts.length) return <p key={e.id} className="bp-fold bp-fold-head">{head}</p>;
                    return (
                      <details key={e.id} className="bp-fold" open={i === 0}>
                        <summary className="bp-fold-head">{head}</summary>
                        <div className="bp-detail">
                          {e.day ? <p><i>{capitalize(e.day)}</i></p> : null}
                          {texts.map((x, k) => <p key={k} dir="auto">{x}</p>)}
                          {elsewhere ? <p>{e.place}{e.address ? <><br /><i>{e.address}</i></> : null}</p> : null}
                          {elsewhere && (e.google || e.waze) ? (
                            <p className="hp-links">
                              {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title}`}>Maps</a> : null}
                              {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title}`}>Waze</a> : null}
                            </p>
                          ) : null}
                        </div>
                      </details>
                    );
                  })}
                </div>
              ) : null}
              {closing.length ? <div className="hp-closing">{closing.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
            </section>
          ) : null}

          {showRsvp ? (
            <section className="bp-wish" id="bp-wish" tabIndex={-1} aria-label={t.capsule}>
              <p className="hp-caps">{t.capsule}</p>
              <h2>{t.twenty[0]}<br /><i>{t.twenty[1]}</i></h2>
              {capsuleText ? <p className="bp-wish-text">{capsuleText}</p> : null}
              {/* Toujours présent : un lecteur d'écran n'annonce que ce qui change dedans */}
              <p className="hp-sr" role="status">{folded ? t.joined : limit}</p>
              {folded ? (
                <div className="bp-keep">
                  <div className="bp-packet"><span translate="no">{shownName}</span><small>{t.folded(year)}</small></div>
                  <p>{t.joined}</p>
                  <button ref={unfolder} type="button" onClick={unfold}>{t.unfold}</button>
                </div>
              ) : (
                <div className="bp-note">
                  <label htmlFor="bp-later">{t.dearLater(name, year)}</label>
                  <textarea
                    ref={later}
                    id="bp-later"
                    name="capsule"
                    rows={4}
                    maxLength={WISH_MAX}
                    autoComplete="off"
                    placeholder={t.hope}
                    value={wish}
                    onChange={(e) => { setWish(e.target.value); setWishError(false); }}
                    {...(wishError ? { 'aria-invalid': true, 'aria-describedby': 'bp-later-error' } : {})}
                  />
                  {limit ? <p className="bp-limit" aria-hidden="true">{limit}</p> : null}
                  {wishError ? <p className="hp-error" id="bp-later-error" role="alert">{t.empty}</p> : null}
                  <button type="button" onClick={fold}>{t.fold}</button>
                </div>
              )}
            </section>
          ) : null}

          {/* Vide, ce bloc ne s'affiche pas (cf. :has dans harpe.css) */}
          <section className="hp-optional"><div className="hp-extras">{extras}</div></section>

          {showRsvp ? (
            <section className="hp-reply" id="bp-reply" tabIndex={-1} aria-label={t.nav[2]}>
              <div className="hp-rpaper" id="fp-rsvp">
                <Lettering className="bp-reply-title">{site.rsvpForm?.title?.trim() || t.reply(name)}</Lettering>
                <p className="hp-by">{site.rsvpForm?.introText?.trim() || s.replyBy}</p>
                <Reply
                  site={site}
                  d={d}
                  t={replyWords}
                  name={name}
                  event={event}
                  pledge={pledge}
                  pledgeLabel={pledge ? t.marked(year) : ''}
                  onUnpledge={() => { setWish(''); setFolded(false); }}
                  onSent={() => setSentWish(note)}
                />
              </div>
            </section>
          ) : null}

          <footer className="hp-footer">
            <span lang="he" dir="rtl">{s.joy}</span>
            <button type="button" onClick={close}>{s.close}</button>
            {site.hideSignature ? null : <p className="hp-caps" translate="no">OHEVE</p>}
          </footer>
        </main>
      ) : null}
    </div>
  );
}
