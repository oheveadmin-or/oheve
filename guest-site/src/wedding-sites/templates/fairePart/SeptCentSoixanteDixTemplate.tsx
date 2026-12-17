/**
 * « Le 770 » (style `faire-part-770`), réservé aux Bar Mitsva.
 * Reprend la maquette fournie : une carte ivoire posée sur une enveloppe bleu
 * nuit et des fleurs ; on touche le médaillon doré, la carte s'agrandit et
 * devient le faire-part ; puis la journée, la boîte de tsédaka où l'invité
 * glisse une pièce pour découvrir une bonne action, et la réponse.
 *
 * Les dessins (public/faire-part-770) ne contiennent que le « 770 » : tout ce
 * qui est écrit vient du site. La bonne action choisie est jointe au message de
 * la réponse, enregistrée comme toutes les réponses du site.
 * Styles : harpe.css (base commune aux Bar Mitsva), puis 770.css, en cqw.
 */
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { chosenFont } from '../../utils/chosenFonts';
import { eventLabel } from '../../utils/eventType';
import { THANKS_770, TSEDAKA_770 } from '../../data/barMitsvaTexts';
import { prefersReducedMotion } from '../invitationParts';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, capitalize, deFr, familyWords, goTo, Lettering, Lullaby, modelVars, moments, optionalExtras, Reply, STR, useOpening } from './barMitsvaParts';
import { fairePartData } from './data';
import { chime, TUNE_770 } from './harpeSound';
import { Anchor, Hebrew } from './parts';
import './harpe.css';
import './770.css';

const ART = '/faire-part-770';
const INK = '#243248';
const PAPER = '#fbf4e8';
const CREAM = '#fffaf0';
/** Durée de l'ouverture (cf. 770.css) */
const OPENING_MS = 1680;

const FR = {
  lure: 'Touchez le médaillon 770',
  open: (n: string, ev: string) => `Touchez le médaillon 770 pour ouvrir la ${ev}${n ? ` ${deFr(n)}` : ''}.`,
  myParents: 'Mes parents,',
  alone: (ev: string) => `J’ai la joie de vous inviter à célébrer ma ${ev}.`,
  down: 'Afficher le programme',
  nav: ['La journée', 'Le 770', 'Répondre'],
  homage: 'En hommage au\nRabbi de Loubavitch',
  tsedaka: 'La tsédaka',
  text: TSEDAKA_770,
  give: 'Déposer la pièce symbolique dans la boîte de tsédaka',
  help: 'Glissez la pièce vers la boîte ou touchez-la pour découvrir une bonne action.',
  acts: (ev: string) => [
    `Je mettrai une pièce dans une boîte de tsédaka en l’honneur de ta ${ev}.`,
    'J’appellerai une personne qui se sent seule pour prendre de ses nouvelles.',
    'Je partagerai un repas avec quelqu’un qui en a besoin.',
    'Je consacrerai un moment à étudier un passage de la Torah avec un proche.',
  ],
  pledge: 'Joindre ce geste à ma réponse',
  pledged: (act: string) => `Une bonne action · ${act}`,
  other: 'Voir une autre idée',
  reply: 'Je réponds',
};
type T770 = typeof FR;

const STR_770: Record<SiteLanguage, T770> = {
  fr: FR,
  he: {
    lure: 'געו במדליון 770',
    open: (n, ev) => `געו במדליון 770 כדי לפתוח את ההזמנה ל${ev}${n ? ` של ${n}` : ''}.`,
    myParents: 'הוריי,',
    alone: (ev) => `אני שמח להזמין אתכם לחגוג איתי את ה${ev}.`,
    down: 'לתוכנית היום',
    nav: ['היום', '770', 'אישור הגעה'],
    homage: 'לכבוד\nהרבי מליובאוויטש',
    tsedaka: 'הצדקה',
    text: 'ב־770 נתן הרבי לכל מבקר דולר כדי שיתן אותו לצדקה. לכבוד גיל שלוש־עשרה, הייתי רוצה שנמשיך יחד את המעשה הזה.',
    give: 'להכניס את המטבע הסמלי לקופת הצדקה',
    help: 'החליקו את המטבע אל הקופה או געו בו כדי לגלות מעשה טוב.',
    acts: (ev) => [
      `אשים מטבע בקופת צדקה לכבוד ה${ev} שלך.`,
      'אתקשר לאדם שמרגיש לבד כדי לשאול לשלומו.',
      'אחלוק ארוחה עם מי שזקוק לה.',
      'אקדיש זמן ללימוד קטע מהתורה עם אדם קרוב.',
    ],
    pledge: 'לצרף את המעשה לתשובה שלי',
    pledged: (act) => `מעשה טוב · ${act}`,
    other: 'רעיון אחר',
    reply: 'התשובה שלי',
  },
  en: {
    lure: 'Touch the 770 medallion',
    open: (n, ev) => `Touch the 770 medallion to open ${n ? `${n}’s` : 'the'} ${ev} invitation.`,
    myParents: 'My parents,',
    alone: (ev) => `I am delighted to invite you to celebrate my ${ev}.`,
    down: 'Show the schedule',
    nav: ['The day', '770', 'Reply'],
    homage: 'In tribute to\nthe Lubavitcher Rebbe',
    tsedaka: 'Tzedakah',
    text: 'At 770, the Rebbe gave each visitor a dollar to pass on to tzedakah. For my thirteen years, I would love that gesture to continue with us.',
    give: 'Drop the symbolic coin into the tzedakah box',
    help: 'Slide the coin towards the box or tap it to discover a good deed.',
    acts: (ev) => [
      `I will put a coin in a tzedakah box in honour of your ${ev}.`,
      'I will call someone who feels lonely to ask how they are.',
      'I will share a meal with someone who needs it.',
      'I will spend some time studying a passage of Torah with someone close.',
    ],
    pledge: 'Add this gesture to my reply',
    pledged: (act) => `A good deed · ${act}`,
    other: 'See another idea',
    reply: 'My reply',
  },
};

/** Dessins et leurs dimensions : le navigateur réserve la place avant le chargement */
const SIZES = { enveloppe: [800, 1120], medaillon: [112, 112], bouquet: [276, 375], '770': [1520, 936], couronne: [100, 100], grain: [500, 960] } as const;
const Img = ({ name, className }: { name: keyof typeof SIZES; className: string }) => (
  <img className={className} src={`${ART}/${name}.svg`} width={SIZES[name][0]} height={SIZES[name][1]} alt="" draggable={false} decoding="async" />
);

/** Ligne unique de la carte : un texte long se réduit au lieu d'en sortir (`em` = largeur moyenne d'une lettre) */
const oneLine = (text: string, size: number, room: number, em: number): CSSProperties => ({ fontSize: `${Math.min(size, room / (text.length * em)).toFixed(2)}cqw` });

/** Met « Bar Mitsva » en italique dans la phrase, comme sur la maquette */
function withItalic(text: string, word: string): ReactNode {
  const i = text.lastIndexOf(word);
  if (!word || i < 0) return text;
  const end = /^[.!]/.test(text.slice(i + word.length)) ? i + word.length + 1 : i + word.length;
  return <>{text.slice(0, i)}<i>{text.slice(i, end)}</i>{text.slice(end)}</>;
}

/** « 8 h » → « 08 h 00 », « 19 h 30 » inchangé ; texte libre : tel quel */
function fullHour(time: string): string {
  const m = /^(\d{1,2})\s*h(?:\s*(\d{2}))?$/.exec(time.trim());
  return m ? `${m[1].padStart(2, '0')} h ${m[2] ?? '00'}` : time.trim();
}

/* ── La boîte de tsédaka ──────────────────────────────────────────────────── */

function Tsedaka({ t, event, onPledge }: { t: T770; event: string; onPledge: (act: string) => void }) {
  const acts = t.acts(event);
  const [act, setAct] = useState(0);
  const [filled, setFilled] = useState(false);
  const [found, setFound] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const coin = useRef<HTMLButtonElement>(null);
  const deed = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  const move = useRef(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!found) return;
    const calm = prefersReducedMotion();
    // La pièce a disparu : le clavier et le lecteur d'écran passent à la bonne action
    deed.current?.focus({ preventScroll: true });
    deed.current?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }, [found]);

  const fall = (px: number | null) => {
    if (px === null) coin.current?.style.removeProperty('--fall');
    else coin.current?.style.setProperty('--fall', `${px}px`);
  };
  const drop = () => {
    if (filled) return;
    setFilled(true);
    timer.current = window.setTimeout(() => {
      chime([88, 1.52, 0.053], [93, 1.17, 0.029, 0.08]);
      setFound(true);
    }, prefersReducedMotion() ? 0 : 715);
  };

  return (
    <>
      <div ref={box} className={`ss-box${filled ? ' is-filled' : ''}`}>
        <button
          ref={coin}
          type="button"
          className="ss-give"
          aria-label={t.give}
          disabled={filled}
          onClick={drop}
          onPointerDown={(e) => { if (!filled) { start.current = e.clientY; move.current = 0; e.currentTarget.setPointerCapture(e.pointerId); } }}
          onPointerMove={(e) => {
            if (start.current === null) return;
            move.current = Math.max(0, Math.min((box.current?.clientHeight ?? 0) * 0.15, e.clientY - start.current));
            fall(move.current);
          }}
          onPointerUp={() => {
            start.current = null;
            if (move.current > 12) drop();
            else fall(null);
          }}
          onPointerCancel={() => { start.current = null; fall(null); }}
        >
          <Img name="medaillon" className="ss-coin" />
        </button>
        <div className="ss-lid" aria-hidden="true" />
        <div className="ss-kupah">
          <span dir="rtl" lang="he">צדקה</span>
          <Img name="770" className="ss-postmark" />
        </div>
      </div>
      {found ? (
        <div className="ss-deed" ref={deed} tabIndex={-1}>
          <p aria-live="polite"><i>{acts[act]}</i></p>
          <button type="button" className="ss-choice" onClick={() => onPledge(acts[act])}>{t.pledge}</button>
          <button type="button" className="ss-other" onClick={() => { const k = (act + 1) % acts.length; setAct(k); chime([76 + k, 1.43, 0.04]); }}>{t.other}</button>
        </div>
      ) : <p className="ss-help">{t.help}</p>}
    </>
  );
}

/* ── Le modèle ────────────────────────────────────────────────────────────── */

export function SeptCentSoixanteDixTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, '770'), [site]);
  const s = STR[d.lang] ?? STR.fr;
  const t = STR_770[d.lang] ?? FR;
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const event = eventLabel(site.eventType, d.lang);
  const kicker = s.my(event);
  const shownName = name || event;
  // Capitales de la maquette, sauf si la famille a choisi une autre écriture pour le prénom
  const ownScript = chosenFont(site.theme, 'scriptFontFamily');
  const capsName = ownScript ? shownName : shownName.toLocaleUpperCase(s.locale);
  const initial = [...shownName.replace(/^[^\p{L}]+/u, '')][0]?.toLocaleUpperCase(s.locale) ?? '';
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close } = useOpening(OPENING_MS);
  const [pledge, setPledge] = useState('');

  const date = d.date;
  const part = (o: Intl.DateTimeFormatOptions) => (date ? date.toLocaleDateString(s.locale, o) : '');
  const weekday = capitalize(part({ weekday: 'long' }));
  const month = part({ month: 'long' });
  const year = date ? String(date.getFullYear()) : '';

  const { thanks, commonVoice, surname, parents, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, s, t.myParents);
  // « et moi avons la joie… » n'a de sens qu'après les parents
  const sentence = thanks !== THANKS_770 ? thanks : parents.length || parentsIntro ? thanks.replace('inviter à', 'inviter\nà') : t.alone(event);

  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;
  const mark = (size: number) => logo ? (
    <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="ss-logo" style={{ width: `${(size * (0.86 + 0.26 * logoScale)).toFixed(1)}cqw`, aspectRatio: '1' }} />
  ) : (
    <><Img name="couronne" className="ss-crest" /><span className="ss-initial">{initial}</span></>
  );

  const list = useMemo(() => moments(d, site), [d, site]);
  const [venue] = d.venues;
  const area = venue?.google || (d.city ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.city)}` : '');
  const agenda = useMemo(() => calendarHref(site, d, event, [name, name.includes(surname) ? '' : surname].filter(Boolean).join(' ')), [site, d, event, name, surname]);
  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site]);
  const tsedakaText = (c.tsedakaText ?? t.text).trim();

  const vars = {
    ...modelVars(site, d.rtl),
    ...(ownScript && !d.rtl ? { '--hand': ownScript } : {}),
  } as CSSProperties;
  // Carte fermée : la date et la ville, dessinées sur la carte, sont dites au lecteur d'écran
  const coverFacts = [part({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), d.city].filter(Boolean).join(', ');
  const showCover = preview || phase !== 'open';

  return (
    <div ref={root} className={`hp-root ss-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background={CREAM} className="hp-song" /> : preview ? null : <Lullaby t={s} tune={TUNE_770} />}
      </div>

      {showCover ? (
        <div className="hp-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{[kicker, name].filter(Boolean).join(' · ')}</h1> : null}
          <button ref={opener} type="button" className="hp-open ss-open" dir="ltr" aria-label={[guest && `${guest}.`, t.open(name, event), coverFacts && `${coverFacts}.`].filter(Boolean).join(' ')} onClick={open}>
            <Img name="enveloppe" className="ss-flowers" />
            <span className="ss-unfold">
              <span className="ss-card" />
              <Img name="770" className="ss-house" />
              <span className="ss-mark">{mark(20.6)}</span>
              <span className="hp-caps ss-pre">{kicker}</span>
              <Lettering as="p" fixed className="ss-cover-name">{capsName}</Lettering>
              {d.namesHe ? <span className="hp-he ss-he" lang="he" dir="rtl" translate="no" style={oneLine(d.namesHe, 5.25, 58, 0.66)}>{d.namesHe}</span> : null}
              {date ? <span className="ss-date" dir={d.rtl ? 'rtl' : 'ltr'}><i>{weekday}</i><span>{date.getDate()}<small>{month}</small></span><i>{year}</i></span> : null}
              {d.city ? <span className="hp-caps ss-town" style={oneLine(d.city, 3.3, 60, 0.98)}>{d.city}</span> : null}
            </span>
            <span className="ss-medal">
              <span className="ss-shade"><Img name="medaillon" className="ss-seal" /></span>
              <Img name="medaillon" className="ss-seal" />
              <span className="ss-lit"><Img name="medaillon" className="ss-seal" /></span>
            </span>
            <span className="ss-hint"><bdi>{t.lure}</bdi></span>
            <Img name="grain" className="hp-art hp-film" />
            {guest ? <Lettering as="p" fixed className="hp-guest ss-guest">{guest}</Lettering> : null}
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main" hidden={!preview && phase === 'closed'}>
          <section className="ss-letter" id="fp-invitation" tabIndex={-1} aria-label={s.letter(name)}>
            <div className="ss-paper" aria-hidden="true" />
            <div className="ss-inside">
              <div className="ss-mono" aria-hidden="true">{mark(23.6)}</div>
              <p className="hp-he" lang="he" dir="rtl">ב״ה</p>
              <p className="hp-caps">{s.help}</p>
              {d.verse ? <Hebrew className="hp-he ss-verse">{d.verse}</Hebrew> : null}
              <Lettering as="h1" className="ss-name">{capsName}</Lettering>
              {d.namesHe ? <p className="hp-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
              {welcome ? <p className="hp-text">{welcome}</p> : null}
              {mainText ? <p className="hp-text">{mainText}</p> : null}
              {parentsIntro || parents.length || sentence ? (
                <p className="hp-text">
                  {parents.length < 2 ? (
                    parentsIntro || parents.length ? <span className="hp-line">{parentsIntro} {parents[0] ? <i>{parents[0]}{sentence && !commonVoice ? ',' : ''}</i> : null}</span> : null
                  ) : (
                    <>
                      {parentsIntro ? <span className="hp-line">{parentsIntro}</span> : null}
                      {parents.map((p, i) => <span className="hp-line" key={i}><i>{p}{i === parents.length - 1 && sentence && !commonVoice ? ',' : ''}</i></span>)}
                    </>
                  )}
                  {sentence ? <span className="hp-line">{withItalic(parents.length || parentsIntro ? sentence : capitalize(sentence), event)}</span> : null}
                </p>
              ) : null}
              {invitation ? <p className="hp-text">{invitation}</p> : null}
              {date ? <p className="ss-when"><i>{d.rtl ? part({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : `${weekday} ${part({ day: 'numeric', month: 'long', year: 'numeric' })}`}</i></p> : null}
              {d.heDate ? <Hebrew className="hp-he">{d.heDate}</Hebrew> : null}
              {d.city || d.time ? <p className="hp-caps">{[d.city, d.time].filter(Boolean).join(' · ')}</p> : null}
            </div>
            <Img name="770" className="ss-facade" />
            <p className="ss-caption" lang="en" dir="ltr" translate="no">770 Eastern Parkway · Brooklyn</p>
            <Img name="grain" className="hp-art hp-film" />
            <Anchor className="hp-down" to="ss-party" onClick={goTo('ss-party')}><span aria-hidden="true">⌄</span><span className="hp-sr">{t.down}</span></Anchor>
          </section>

          <nav className="hp-nav" aria-label={s.navLabel}>
            <Anchor to="ss-party" onClick={goTo('ss-party')}>{t.nav[0]}</Anchor>
            <Anchor to="ss-charity" onClick={goTo('ss-charity')}>{t.nav[1]}</Anchor>
            {showRsvp ? <Anchor to="ss-reply" onClick={goTo('ss-reply')}>{t.nav[2]}</Anchor> : null}
          </nav>

          <section className="ss-party" id="ss-party" tabIndex={-1} aria-label={t.nav[0]}>
            <Img name="bouquet" className="ss-bouquet" />
            <header>
              {d.city ? <p className="hp-caps">{d.city}</p> : null}
              {date ? (
                <h2>{date.getDate()} <i style={{ fontSize: `${Math.min(11, 70 / month.length).toFixed(1)}cqw` }}>{month}</i></h2>
              ) : <h2 className="is-words">{event}</h2>}
              {date ? <p className="hp-caps">{weekday} · {year}</p> : null}
            </header>
            {list.map((e) => (
              <article key={e.id}>
                {e.day || e.time || e.place ? <p className="hp-caps">{[e.day, fullHour(e.time), e.place ? e.title : ''].filter(Boolean).join(' · ')}</p> : null}
                <h3><bdi>{e.place || e.title}</bdi></h3>
                {e.address && e.address.toLowerCase() !== d.city.toLowerCase() ? <p className="ss-address" dir="auto">{e.address}</p> : null}
                {e.texts.map((x, i) => <p key={i} className="ss-text" dir="auto">{x}</p>)}
                {e.google || e.waze ? (
                  <p className="hp-links">
                    {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title}`}>Maps</a> : null}
                    {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title}`}>Waze</a> : null}
                  </p>
                ) : null}
              </article>
            ))}
            {d.venuePhoto ? <div className="ss-photo"><img src={d.venuePhoto} alt={venue?.name ?? ''} loading="lazy" /></div> : null}
            {area || agenda ? (
              <div className="hp-row">
                {area ? <a href={area} target="_blank" rel="noopener noreferrer">{s.area}</a> : null}
                {agenda ? <a href={agenda} download={`${event}${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')}>{s.agenda}</a> : null}
              </div>
            ) : null}
            {closing.length ? <div className="hp-closing">{closing.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
          </section>

          <section className="ss-charity" id="ss-charity" tabIndex={-1} aria-label={t.nav[1]}>
            <p className="hp-caps">{t.homage}</p>
            <Lettering className="ss-title">{t.tsedaka}</Lettering>
            {tsedakaText ? <p className="ss-story">{tsedakaText}</p> : null}
            <Tsedaka
              t={t}
              event={event}
              onPledge={(act) => {
                setPledge(t.pledged(act));
                if (showRsvp) goTo('ss-reply')();
              }}
            />
          </section>

          {/* Vide, ce bloc ne s'affiche pas (cf. :has dans harpe.css) */}
          <section className="hp-optional"><div className="hp-extras">{extras}</div></section>

          {showRsvp ? (
            <section className="hp-reply" id="ss-reply" tabIndex={-1} aria-label={t.nav[2]}>
              <div className="hp-rpaper" id="fp-rsvp">
                <Lettering className="hp-reply-title">{site.rsvpForm?.title?.trim() || t.reply}</Lettering>
                <p className="hp-by">{site.rsvpForm?.introText?.trim() || s.replyBy}</p>
                <Reply site={site} d={d} t={s} name={name} event={event} pledge={pledge} />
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
