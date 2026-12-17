/**
 * « La Flamme » (style `faire-part-flamme`), réservé aux Bar Mitsva.
 * Reprend la maquette fournie : une carte ivoire au cadre de fleurs bleues ; on
 * touche la flamme de Rabbi Na'hman de Breslev, la carte tourne comme une page et
 * découvre le faire-part ; puis la journée, trois bénédictions à offrir, la réponse.
 *
 * Les dessins (public/faire-part-flamme) ne contiennent aucun texte : tout ce qui
 * est écrit vient du site. La bénédiction choisie est jointe au message de la
 * réponse, enregistrée comme toutes les réponses du site.
 * Styles : harpe.css (base commune aux Bar Mitsva), puis flamme.css, en cqw.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { chosenFont } from '../../utils/chosenFonts';
import { parseEventTime } from '../../utils/eventOrder';
import { eventLabel } from '../../utils/eventType';
import { BLESSING_FLAMME, THANKS_FLAMME } from '../../data/barMitsvaTexts';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, capitalize, deFr, familyWords, goTo, Lettering, Lullaby, modelVars, moments, oneLine, optionalExtras, Reply, STR, useOpening, withItalic } from './barMitsvaParts';
import { fairePartData } from './data';
import { chime, TUNE_FLAMME } from './harpeSound';
import { Anchor, Hebrew } from './parts';
import './harpe.css';
import './flamme.css';

const ART = '/faire-part-flamme';
const INK = '#1a3b6a';
const PAPER = '#fdf8e9';
const CREAM = '#fffaf0';
/** Durée de l'ouverture (cf. flamme.css) */
const OPENING_MS = 1680;

const FR = {
  lure: 'Touchez la flamme',
  open: (n: string, ev: string) => `Touchez la flamme pour ouvrir la ${ev}${n ? ` ${deFr(n)}` : ''}.`,
  down: 'Découvrir le programme',
  nav: ['Le jour J', 'La flamme', 'Répondre'],
  day: ['De l’office', 'à la fête'],
  rabbi: 'Rabbi Na’hman de Breslev',
  light: ['Une lumière', 'pour mes treize ans'],
  question: BLESSING_FLAMME,
  touch: 'Touchez une fleur.',
  blessings: [
    ['Joie', 'Que tu saches trouver une raison de te réjouir chaque jour et partager cette joie autour de toi.'],
    ['Confiance', 'Que tu avances avec confiance, même lorsque tu ne connais pas encore la suite du chemin.'],
    ['Bonté', 'Que tu aies toujours un mot doux pour celui qui en a besoin, et un ami qui en ait un pour toi.'],
  ],
  keep: 'Joindre à ma réponse',
  blessing: 'Bénédiction',
  reply: 'Votre réponse',
};
type Words = typeof FR;

const WORDS: Record<SiteLanguage, Words> = {
  fr: FR,
  he: {
    lure: 'געו בלהבה',
    open: (n, ev) => `געו בלהבה כדי לפתוח את ההזמנה ל${ev}${n ? ` של ${n}` : ''}.`,
    down: 'לתוכנית היום',
    nav: ['היום הגדול', 'הלהבה', 'אישור הגעה'],
    day: ['מהתפילה', 'אל השמחה'],
    rabbi: 'רבי נחמן מברסלב',
    light: ['אור אחד', 'לגיל שלוש־עשרה'],
    question: 'לכבוד בר המצווה שלי, איזו ברכה תרצו לתת לי?',
    touch: 'געו בפרח.',
    blessings: [
      ['שמחה', 'שתדע למצוא בכל יום סיבה לשמוח, ולחלוק את השמחה עם סביבתך.'],
      ['ביטחון', 'שתתקדם בביטחון, גם כשעדיין אינך יודע את המשך הדרך.'],
      ['טוב לב', 'שתמיד תהיה לך מילה טובה למי שזקוק לה, וחבר שתהיה לו מילה טובה בשבילך.'],
    ],
    keep: 'לצרף לתשובה שלי',
    blessing: 'ברכה',
    reply: 'התשובה שלכם',
  },
  en: {
    lure: 'Touch the flame',
    open: (n, ev) => `Touch the flame to open ${n ? `${n}’s` : 'the'} ${ev} invitation.`,
    down: 'See the schedule',
    nav: ['The day', 'The flame', 'Reply'],
    day: ['From the service', 'to the party'],
    rabbi: 'Rabbi Nachman of Breslov',
    light: ['A light', 'for my thirteen years'],
    question: 'For my Bar Mitzvah, which blessing would you like to give me?',
    touch: 'Touch a flower.',
    blessings: [
      ['Joy', 'May you find a reason to rejoice every day, and share that joy with those around you.'],
      ['Trust', 'May you move forward with confidence, even when you do not yet know the rest of the way.'],
      ['Kindness', 'May you always have a gentle word for those who need one, and a friend who has one for you.'],
    ],
    keep: 'Add to my reply',
    blessing: 'Blessing',
    reply: 'Your reply',
  },
};

const FLAME = 'M-42 76C-29 47-73 58-72 23Q-72 12-60 3C-65 30-9 45-42 76M-24 99C-35 88-18 75-19 61C-21 39-56 37-42 12Q-35 4-30-13C-15 17-38 16-18 28C28 65-29 75-24 99M-6 87C-12 75 13 64-3 37C-17 16 1 11-3-5C20 7 4 35 17 26C36 4 2-1 9-26C23-4 46-1 28 26C18 45 58 26 41-4Q27-30 42-52C40-28 73-15 64 19C57 59-9 49-6 87M-48 24C-48 0-74 0-61-31C-54-41-65-51-47-70C-54-53-38-57-51-32C-55-23-40-18-42-33C-46-48-37-55-41-66Q-42-76-32-90C-34-73-20-60-37-37C-39-25-28-32-27-50Q-26-97-14-108C-26-83-5-77-26-37Q-26-19-34-13Q-35-1-48 24M-17 11C-11-7-28-11-21-34C-11-60-18-75-13-93C-10-69 1-66 0-77C-8-95-8-106 2-119C-10-86 21-94 5-61C0-48 12-43 4-12C-6-20 2-38-9-43C-21-43-13-25-10-21Q-2-3-17 11M9-50Q12-43 21-37C31-27 20-22 22-17C23-26 11-26 9-50M8-87C26-64 42-54 30-20C31-59 9-42 8-87';

/** La flamme « Na Nah Nahma », d'une couleur (celle du texte) ou en dégradé de feu */
function Flame({ className, fire = false }: { className: string; fire?: boolean }) {
  const id = `fl-${useId().replace(/\W/g, '')}`;
  return (
    <svg className={className} viewBox="-83 -123 166 226" aria-hidden="true" focusable="false">
      {fire ? (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffed98" /><stop offset=".333" stopColor="#f5b339" /><stop offset=".667" stopColor="#ea7827" /><stop offset="1" stopColor="#bf4318" /></linearGradient>
        </defs>
      ) : null}
      {FLAME.split(/(?=M)/).map((path) => <path key={path} d={path} fill={fire ? `url(#${id})` : 'currentColor'} />)}
    </svg>
  );
}

/** Le filet au losange */
const Rule = ({ className = '' }: { className?: string }) => (
  <svg className={`fl-rule ${className}`} viewBox="-91 -7 182 14" aria-hidden="true" focusable="false">
    <path d="M-84 0H84" fill="none" stroke="#1c3e70" strokeWidth=".8" />
    <path d="M-25 0L-8-1L0-5L8-1L25 0L8 1L0 5L-8 1Z" fill="#1c3e70" />
    <circle cx="-29" r="1.65" fill="#1c3e70" /><circle cx="29" r="1.65" fill="#1c3e70" />
  </svg>
);

/** `later` : dessin du bas de page, chargé quand on s'en approche */
const Img = ({ src, w, h, className, later = false }: { src: string; w: number; h: number; className: string; later?: boolean }) => (
  <img className={className} loading={later ? 'lazy' : undefined} src={src} width={w} height={h} alt="" draggable={false} decoding="async" />
);

/** « Paris XVIe », « 16e » : le « e » en exposant, comme sur la maquette */
function ordinals(text: string): ReactNode {
  return text.split(/(?<=\b(?:[IVX]+|\d+))(e|er)\b/).map((x, i) => (i % 2 ? <sup key={i}>{x}</sup> : x));
}

/** Hauteur d'un motif du cadre, en centièmes de la largeur (161,2 sur un dessin de 500) */
const MOTIF = 32.24;

/**
 * Le cadre fleuri s'allonge avec le texte : le dessin de la maquette tant que tout
 * tient, puis un motif de fleurs en plus à chaque fois (jamais étiré).
 */
function useFrame(deps: unknown[]) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState(0);
  useLayoutEffect(() => {
    const box = ref.current;
    const flow = box?.querySelector<HTMLElement>('.fl-flow');
    if (!box || !flow) return;
    const fit = () => {
      const unit = box.clientWidth / 100;
      if (unit) setMore(Math.max(0, Math.ceil((flow.offsetHeight / unit - 136.5) / MOTIF)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(flow);
    ro.observe(box);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { ref, more };
}

export function FlammeTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'flamme'), [site]);
  const s = STR[d.lang] ?? STR.fr;
  const t = WORDS[d.lang] ?? FR;
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const event = eventLabel(site.eventType, d.lang);
  const kicker = s.my(event);
  const shownName = name || event;
  // Capitales de la maquette, sauf si la famille a choisi une autre écriture pour le prénom
  const ownScript = chosenFont(site.theme, 'scriptFontFamily');
  const capsName = ownScript ? shownName : shownName.toLocaleUpperCase(s.locale);
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close } = useOpening(OPENING_MS);
  const letter = useFrame([site, d.lang, preview || seen]);
  const [bud, setBud] = useState(-1);
  const [pledge, setPledge] = useState(-1);

  const date = d.date;
  const part = (o: Intl.DateTimeFormatOptions) => (date ? date.toLocaleDateString(s.locale, o) : '');
  const weekday = capitalize(part({ weekday: 'long' }));
  const fullDate = part({ day: 'numeric', month: 'long', year: 'numeric' });

  const { thanks, commonVoice, surname, parents, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, s, s.withParents);
  const sentence = thanks === THANKS_FLAMME ? thanks.replace('inviter à', 'inviter\nà') : thanks;

  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;

  const list = useMemo(() => moments(d, site), [d, site]);
  // « De l'office à la fête » : seulement si la journée commence vraiment le matin
  const allDay = list.length > 1 && (parseEventTime(list[0].time) ?? 1440) < 13 * 60;
  const [venue] = d.venues;
  const area = venue?.google || (d.city ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.city)}` : '');
  const agenda = useMemo(() => calendarHref(site, d, event, [name, name.includes(surname) ? '' : surname].filter(Boolean).join(' ')), [site, d, event, name, surname]);
  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site]);
  const question = (c.blessingText && c.blessingText !== BLESSING_FLAMME ? c.blessingText : c.blessingText === '' ? '' : t.question).trim();

  const vars = {
    ...modelVars(site, d.rtl),
    ...(ownScript && !d.rtl ? { '--hand': ownScript } : {}),
    // Titre de la réponse : la police choisie par la famille passe devant celle du modèle
    ...(chosenFont(site.theme, 'titleFontFamily') || d.rtl ? { '--reply': 'var(--title)' } : {}),
  } as CSSProperties;
  // Carte fermée : la date et la ville, dessinées sur la carte, sont dites au lecteur d'écran
  const coverFacts = [weekday && `${weekday} ${fullDate}`, d.city].filter(Boolean).join(', ');
  // Site à peine commencé : pas de rubrique « Le jour J » vide
  const hasDay = !!(date || d.city || list.length || d.venuePhoto || area || closing.length);
  const next = hasDay ? 'fl-party' : 'fl-wish';

  // Le cadre du faire-part est prêt avant que la carte tourne
  useEffect(() => { new Image().src = `${ART}/cadre.svg`; }, []);
  // Barre du navigateur (iPhone, Android) de la couleur du papier, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const before = meta.content;
    meta.content = '#f9f4e3';
    return () => { meta.content = before; };
  }, [root]);

  const showCover = preview || phase !== 'open';
  const start = () => {
    open();
    if (phase === 'closed' && !preview) chime(...[0, 4, 7, 12].map((n, j): [number, number, number, number] => [72 + n, 1.8, 0.044, j * 0.13]));
  };

  return (
    <div ref={root} className={`hp-root fl-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background={CREAM} className="hp-song" /> : preview ? null : <Lullaby t={s} tune={TUNE_FLAMME} />}
      </div>

      {showCover ? (
        <div className="hp-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{[kicker, name].filter(Boolean).join(' · ')}</h1> : null}
          <button ref={opener} type="button" className="hp-open fl-open" dir="ltr" aria-label={[guest && `${guest}.`, t.open(name, event), coverFacts && `${coverFacts}.`].filter(Boolean).join(' ')} onClick={start}>
            <span className="fl-unfold">
              <Img src={`${ART}/carte.svg`} w={500} h={960} className="hp-art fl-card" />
              <Img src="/faire-part-770/grain.svg" w={500} h={960} className="hp-art hp-film" />
              <span className="hp-he fl-bsd" lang="he" dir="rtl">בס״ד</span>
              <span className="hp-caps fl-pre" style={oneLine(kicker, 3.34, 56, 0.98)}>{kicker}</span>
              <Lettering as="p" fixed className="fl-cover-name">{capsName}</Lettering>
              {d.namesHe ? <span className="hp-he fl-he" lang="he" dir="rtl" translate="no" style={oneLine(d.namesHe, 5.1, 54, 0.66)}>{d.namesHe}</span> : null}
              {date ? <span className="fl-cover-date" dir={d.rtl ? 'rtl' : 'ltr'} style={oneLine(`${weekday} ${fullDate}`, 5.67, 57, 0.52)}><i>{weekday}</i> {fullDate}</span> : null}
              {d.city ? <span className="hp-caps fl-town" style={oneLine(d.city, 3.3, 56, 0.98)}>{ordinals(d.city)}</span> : null}
              <span className="fl-hint"><bdi>{t.lure}</bdi></span>
              <Flame className="fl-fire" />
              <Flame className="fl-fire fl-sparkles" fire />
            </span>
            {guest ? <Lettering as="p" fixed className="hp-guest fl-guest">{guest}</Lettering> : null}
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main" hidden={!preview && phase === 'closed'}>
          <section ref={letter.ref} className="fl-letter" id="fp-invitation" tabIndex={-1} aria-label={s.letter(name)} style={{ '--more': letter.more } as CSSProperties}>
            <div className="fl-paper" aria-hidden="true" />
            <div className="fl-frame" aria-hidden="true">
              {['is-top', ...Array.from({ length: letter.more }, () => 'is-motif'), 'is-bottom'].map((k, i) => (
                <div key={i} className={k}><Img src={`${ART}/cadre.svg`} w={500} h={960} className="" /></div>
              ))}
            </div>
            <div className="fl-inside">
              <div className="fl-flow">
                <p className="hp-he" lang="he" dir="rtl">בס״ד</p>
                {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="fl-logo" style={{ width: `${(17 + 9 * logoScale).toFixed(1)}cqw`, aspectRatio: '1' }} /> : null}
                <p className="hp-caps">{s.help}</p>
                {d.verse ? <Hebrew className="hp-he fl-verse">{d.verse}</Hebrew> : null}
                <Lettering as="h1" className="fl-name" label={shownName}>{capsName}</Lettering>
                {d.namesHe ? <p className="hp-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
                {welcome ? <p className="hp-text">{welcome}</p> : null}
                {mainText ? <p className="hp-text">{mainText}</p> : null}
                {parentsIntro || parents.length || sentence ? (
                  <p className="hp-text">
                    {parentsIntro ? <span className="hp-line">{parentsIntro}</span> : null}
                    {parents.map((p, i) => <span className="hp-line" key={i}><i>{p}{i === parents.length - 1 && sentence && !commonVoice ? ',' : ''}</i></span>)}
                    {sentence ? <span className="hp-line">{withItalic(parents.length || parentsIntro ? sentence : capitalize(sentence), event)}</span> : null}
                  </p>
                ) : null}
                {invitation ? <p className="hp-text">{invitation}</p> : null}
                {date ? <p className="fl-dates"><Rule /><i>{weekday}</i><br />{fullDate}</p> : null}
                {d.heDate ? <Hebrew className="hp-he">{d.heDate}</Hebrew> : null}
                {d.city || d.time ? <p className="hp-caps">{ordinals([d.city, d.time].filter(Boolean).join(' · '))}</p> : null}
              </div>
            </div>
            <Img src="/faire-part-770/grain.svg" w={500} h={960} className="hp-art hp-film" />
            <Anchor className="hp-down" to={next} onClick={goTo(next)}><span aria-hidden="true">⌄</span><span className="hp-sr">{t.down}</span></Anchor>
          </section>

          <nav className="hp-nav" aria-label={s.navLabel}>
            {hasDay ? <Anchor to="fl-party" onClick={goTo('fl-party')}>{t.nav[0]}</Anchor> : null}
            <Anchor to="fl-wish" onClick={goTo('fl-wish')}>{t.nav[1]}</Anchor>
            {showRsvp ? <Anchor to="fl-reply" onClick={goTo('fl-reply')}>{t.nav[2]}</Anchor> : null}
          </nav>

          {hasDay ? <section className="fl-party" id="fl-party" tabIndex={-1} aria-label={t.nav[0]}>
            <Img src={`${ART}/branche.svg`} w={120} h={80} later className="fl-bough" />
            {date || d.city ? <p className="hp-caps">{ordinals([date ? `${weekday} ${part({ day: 'numeric', month: 'long' })}` : '', d.city].filter(Boolean).join(' · '))}</p> : null}
            <h2>{allDay ? <>{t.day[0]}<br /><i>{t.day[1]}</i></> : <i>{kicker}</i>}</h2>
            {list.map((e, i) => (
              <Fragment key={e.id}>
                {i ? <Rule className="fl-between" /> : null}
                <article>
                  {e.day || (e.place && e.title) ? <p className="hp-caps">{[e.day, e.place ? e.title : ''].filter(Boolean).join(' · ')}</p> : null}
                  {e.time ? <p className="fl-time" dir={/\d/.test(e.time) ? 'ltr' : undefined}>{e.time}</p> : null}
                  <h3><bdi>{e.place || e.title}</bdi></h3>
                  {e.address && e.address.toLowerCase() !== d.city.toLowerCase() ? <p className="fl-text fl-address" dir="auto">{e.address}</p> : null}
                  {e.texts.map((x, k) => <p key={k} className="fl-text" dir="auto">{x}</p>)}
                  {e.google || e.waze ? (
                    <p className="hp-links">
                      {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title}`}>Maps</a> : null}
                      {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title}`}>Waze</a> : null}
                    </p>
                  ) : null}
                </article>
              </Fragment>
            ))}
            {d.venuePhoto ? <div className="fl-photo"><img src={d.venuePhoto} alt={venue?.name ?? ''} loading="lazy" /></div> : null}
            {area || agenda ? (
              <div className="hp-row">
                {area ? <a href={area} target="_blank" rel="noopener noreferrer">{s.area}</a> : null}
                {agenda ? <a href={agenda} download={`${event}${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')}>{s.agenda}</a> : null}
              </div>
            ) : null}
            {closing.length ? <div className="hp-closing">{closing.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
          </section> : null}

          <section className="fl-wish" id="fl-wish" tabIndex={-1} aria-label={t.nav[1]}>
            <Flame className={`fl-torch${bud >= 0 ? ' is-lit' : ''}`} />
            <p className="hp-he" lang="he" dir="rtl">האש שלי תוקד עד ביאת המשיח</p>
            <p className="hp-caps">{t.rabbi}</p>
            <h2>{t.light[0]}<br /><i>{t.light[1]}</i></h2>
            {question ? <p className="fl-question">{question}</p> : null}
            <div className="fl-buds">
              {t.blessings.map(([label], i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={bud === i}
                  onClick={() => { setBud(i); chime(...[62, 66, 69, 74].map((n, j): [number, number, number, number] => [n + i * 2, 1.35, 0.04, j * 0.112])); }}
                >
                  <Img src={`${ART}/fleur-claire.svg`} w={42} h={42} later className="fl-bloom" />
                  {label}
                </button>
              ))}
            </div>
            <p className="fl-blessing" aria-live="polite">{bud < 0 ? t.touch : t.blessings[bud][1]}</p>
            {bud >= 0 && showRsvp ? <button type="button" className="fl-keep" onClick={() => { setPledge(bud); goTo('fl-reply')(); }}>{t.keep}</button> : null}
          </section>

          {/* Vide, ce bloc ne s'affiche pas (cf. :has dans harpe.css) */}
          <section className="hp-optional"><div className="hp-extras">{extras}</div></section>

          {showRsvp ? (
            <section className="hp-reply" id="fl-reply" tabIndex={-1} aria-label={t.nav[2]}>
              <div className="hp-rpaper" id="fp-rsvp">
                <div className="fl-emblem" aria-hidden="true">
                  {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="fl-emblem-logo" style={{ width: '78%', aspectRatio: '1' }} /> : <Img src={`${ART}/fleur.svg`} w={42} h={42} later className="" />}
                </div>
                <Lettering className="hp-reply-title">{site.rsvpForm?.title?.trim() || t.reply}</Lettering>
                <p className="hp-by">{site.rsvpForm?.introText?.trim() || s.replyBy}</p>
                <Reply
                  site={site}
                  d={d}
                  t={s}
                  name={name}
                  event={event}
                  pledge={pledge < 0 ? '' : t.blessings[pledge][1]}
                  pledgeLabel={pledge < 0 ? '' : `${t.blessing} · ${t.blessings[pledge][0]}`}
                  onUnpledge={() => setPledge(-1)}
                />
              </div>
            </section>
          ) : null}

          <footer className="hp-footer">
            <span lang="he" dir="rtl">{s.joy}</span>
            <Lettering as="p" className="hp-autograph">{shownName}</Lettering>
            <button type="button" onClick={close}>{s.close}</button>
            {site.hideSignature ? null : <p className="hp-caps" translate="no">OHEVE</p>}
          </footer>
        </main>
      ) : null}
    </div>
  );
}
