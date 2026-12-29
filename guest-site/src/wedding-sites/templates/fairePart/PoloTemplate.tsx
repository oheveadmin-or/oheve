/**
 * « Le Polo » (style `faire-part-polo`), réservé à la Coupe de cheveux (Halaké).
 * Reprend la maquette fournie : une enveloppe de cuir doublée de tartan, fermée par un
 * médaillon à l'initiale de l'enfant ; on le touche, il s'efface, le rabat se lève et la
 * poche descend, ce qui découvre l'invitation (blason, cheval au galop), le programme, le
 * compte à rebours et la réponse. La page défile ensuite seule, jusqu'au premier geste.
 *
 * Les dessins (public/faire-part-polo) ne contiennent aucun texte : l'initiale, l'année et
 * tout ce qui est écrit viennent du site. Cartes, compte à rebours et défilement : ceux de
 * SavaneTemplate.tsx. Styles : harpe.css, savane.css, puis polo.css, en cqw (432 = 100cqw).
 */
import type { CSSProperties, MouseEvent, RefObject } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { STYLE_POLO, barMitsvaModel } from '../../data/barMitsvaTexts';
import { chosenFont } from '../../utils/chosenFonts';
import { parseEventTime } from '../../utils/eventOrder';
import { eventHeroName } from '../../utils/eventType';
import { atEventTime, eventZone } from '../../utils/eventZone';
import { prefersReducedMotion } from '../invitationParts';
import { PublicMusicButton, tintMonogram } from '../templateParts';
import { calendarHref, deFr, familyWords, Lettering, modelVars, moments, oneLine, optionalExtras, pad, Reply, STR, useOpening } from './barMitsvaParts';
import type { HarpeStrings } from './barMitsvaParts';
import { fairePartData } from './data';
import { Hebrew } from './parts';
import { Card, Clock, Img, Star, usePreload, useTour } from './SavaneTemplate';
import './harpe.css';
import './savane.css';
import './polo.css';

const ART = '/faire-part-polo';
const INK = '#512c1b';
const PAPER = '#f3ecdf';
const CREAM = '#fff8ee';
const GOLD = '#f6dc9c';
/** Durée de l'ouverture (cf. polo.css) */
const OPENING_MS = 4150;
const PRELOAD = ['carte-haut', 'carte-milieu', 'carte-bas', 'blason', 'galop'].map((n) => `${ART}/${n}.webp`);

const FR = {
  cover: 'Une invitation pour vous',
  age: 'Trois ans',
  lure: 'Touchez le médaillon',
  open: 'Touchez le médaillon pour ouvrir le faire-part.',
  kicker: 'À l’occasion de ses trois ans',
  title: 'Ma première coupe',
  at: 'à',
  thanks: '',
  family: (n: string) => (/^(la )?famille /i.test(n) ? n : `La famille ${n}`),
  event: (n: string) => `Première coupe de cheveux${n ? ` ${deFr(n)}` : ''}`,
  program: 'Au programme',
  agenda: 'Ajouter à mon agenda',
  before: (n: string) => `Avant la première coupe${n ? ` ${deFr(n)}` : ''}`,
  units: ['jours', 'heures', 'minutes', 'secondes'],
  map: 'Voir le lieu sur la carte',
  waze: 'Y aller avec Waze',
  words: 'Quelques mots',
  reply: 'Votre réponse',
  coming: 'Serez-vous des nôtres\u00a0?',
  by: 'Merci de nous répondre\ndès que possible.',
  answer: 'Je réponds',
  soon: 'À très vite,',
  again: 'Revoir l’ouverture',
  leave: 'Fermer',
  pause: 'Arrêter les animations',
  newTab: '(nouvel onglet)',
  thanksFor: (n: string, day: string) => `Merci pour votre invitation à la première coupe de cheveux${n ? ` ${deFr(n)}` : ''}${day ? `, le ${day}` : ''}\u00a0!`,
  form: {
    yes: 'Oui, avec joie\u00a0!',
    no: 'Je ne pourrai pas venir',
    coming: 'Serez-vous des nôtres\u00a0?',
    message: 'Un petit mot',
    dear: (n: string) => (!n ? 'Bonjour' : /^la famille /i.test(n) ? `Chère ${n.slice(3)}` : /^famille /i.test(n) ? `Chère ${n}` : `Chers ${n}`),
    absent: 'Je ne pourrai malheureusement pas être des vôtres.',
  } as Partial<HarpeStrings>,
};

type Words = typeof FR;
const WORDS: Record<SiteLanguage, Words> = {
  fr: FR,
  he: {
    cover: 'הזמנה בשבילכם',
    age: 'בן שלוש',
    lure: 'געו במדליון',
    open: 'געו במדליון כדי לפתוח את ההזמנה.',
    kicker: 'לכבוד הגיעו לגיל שלוש',
    title: 'התספורת הראשונה שלי',
    at: 'בשעה',
    thanks: '',
    family: (n) => (/^משפחת /.test(n) ? n : `משפחת ${n}`),
    event: (n) => `החלאקה${n ? ` של ${n}` : ''}`,
    program: 'סדר האירוע',
    agenda: 'הוספה ליומן',
    before: (n) => `עד החלאקה${n ? ` של ${n}` : ''}`,
    units: ['ימים', 'שעות', 'דקות', 'שניות'],
    map: 'לצפייה במיקום על המפה',
    waze: 'ניווט ב־Waze',
    words: 'כמה מילים',
    reply: 'אישור הגעה',
    coming: 'תגיעו לשמוח איתנו?',
    by: 'נשמח לתשובתכם\nבהקדם האפשרי.',
    answer: 'לאישור הגעה',
    soon: 'נתראה בקרוב,',
    again: 'לצפות שוב בפתיחה',
    leave: 'סגירה',
    pause: 'עצירת האנימציות',
    newTab: '(נפתח בלשונית חדשה)',
    thanksFor: (n, day) => `תודה על ההזמנה לחלאקה${n ? ` של ${n}` : ''}${day ? ` ב־${day}` : ''}!`,
    form: { yes: 'כן, בשמחה!', no: 'לא אוכל להגיע', coming: 'תגיעו לשמוח איתנו?', dear: (n) => (n ? `${n} היקרים` : 'שלום') },
  },
  en: {
    cover: 'An invitation for you',
    age: 'Three years',
    lure: 'Tap the medallion',
    open: 'Tap the medallion to open the invitation.',
    kicker: 'For his third birthday',
    title: 'My first haircut',
    at: 'at',
    thanks: 'Mum and Dad invite you\nto share this special day with us.',
    family: (n) => `The ${n} family`,
    event: (n) => `${n ? `${n}’s f` : 'F'}irst haircut`,
    program: 'The programme',
    agenda: 'Add to calendar',
    before: (n) => `Until ${n ? `${n}’s` : 'the'} first haircut`,
    units: ['days', 'hours', 'minutes', 'seconds'],
    map: 'See the venue on the map',
    waze: 'Go with Waze',
    words: 'A few words',
    reply: 'Your reply',
    coming: 'Will you join us?',
    by: 'Please reply\nas soon as you can.',
    answer: 'Reply',
    soon: 'See you soon,',
    again: 'See the opening again',
    leave: 'Close',
    pause: 'Stop animations',
    newTab: '(opens in a new tab)',
    thanksFor: (n, day) => `Thank you for the invitation to ${n ? `${n}’s` : 'the'} first haircut${day ? ` on ${day}` : ''}!`,
    form: { yes: 'Yes, with joy!', no: 'I can’t make it', coming: 'Will you join us?', message: 'A few words' },
  },
};

/** Le dessin qui va avec le moment (ciseaux pour la coupe, gâteau pour le goûter…), sans se répéter tant qu'il en reste */
const ROW_ART: [string, RegExp][] = [
  ['kippa', /bienvenue|accueil|arriv|kippa|tsitsit|office|pri[èe]re|torah|welcome|ברוכ|קבלת|תפיל|ציצית/i],
  ['ciseaux', /coupe\b|m[èe]che|cheveu|ciseau|halak|upsher|hair|תספורת|חלאק/i],
  ['gateau', /go[ûu]ter|g[âa]teau|dessert|buffet|brunch|petit.d[ée]jeuner|cake|עוגה|כיבוד/i],
  ['coupe', /kiddouch|s[ée]ouda|repas|d[îi]ner|d[ée]jeuner|r[ée]ception|cocktail|chabbat|dinner|lunch|kiddush|סעוד|קידוש|קבלת פנים/i],
];
function rowArt(titles: string[]): string[] {
  const names = ROW_ART.map(([n]) => n);
  let left = [...names];
  // D'abord ceux qui se reconnaissent, puis les autres avec les dessins restants
  const found = titles.map((x) => {
    const n = ROW_ART.find(([k, re]) => left.includes(k) && re.test(x))?.[0];
    if (n) left = left.filter((k) => k !== n);
    return n;
  });
  return found.map((n) => {
    if (n) return n;
    if (!left.length) left = [...names];
    return left.shift() as string;
  });
}

/** La musique de la maquette, quand la famille n'a pas choisi la sienne */
function Melody({ label, audio }: { label: string; audio: RefObject<HTMLAudioElement> }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const hide = () => { if (document.hidden) audio.current?.pause(); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [audio]);
  return (
    <>
      <audio ref={audio} src={`${ART}/melodie.mp3`} preload="none" loop onPlay={() => setOn(true)} onPause={() => setOn(false)} />
      <button type="button" data-music-toggle aria-pressed={on} aria-label={label} onClick={() => { const a = audio.current; if (a?.paused) void a.play().catch(() => undefined); else a?.pause(); }}>
        <span aria-hidden="true">♫</span>
      </button>
    </>
  );
}

export function PoloTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'polo'), [site]);
  const s = STR[d.lang] ?? STR.fr;
  const t = WORDS[d.lang] ?? FR;
  const c = site.content ?? {};
  const guest = guestName?.trim() ? s.forGuest(guestName.trim()) : '';

  const { root, opener, phase, seen, preview, open, close, finish } = useOpening(OPENING_MS);
  const openedAt = useRef(0);
  const whenReady = usePreload(PRELOAD);
  const waiting = useRef(false);
  const [busy, setBusy] = useState(false);
  const melody = useRef<HTMLAudioElement>(null);
  const [, stopTour] = useTour(phase === 'open' && !preview);
  // Le bouton reste après le défilement : il arrête aussi les dessins qui bougent sans fin
  const [still, setStill] = useState(false);
  const [calm] = useState(prefersReducedMotion);

  // ── Les noms et les phrases ────────────────────────────────────────────────
  const { thanks: written, commonVoice, surname, parentsIntro, welcome, mainText, invitation, closing } = familyWords(site, d, s, '');
  const hero = d.names[0] ?? '';
  // Sans prénom saisi, `hero` est le nom de la famille
  const child = hero && hero !== eventHeroName({ brideName: '', groomName: surname, coupleName: '', language: d.lang }) ? hero : '';
  const bigName = child || (surname ? t.family(surname) : hero);
  const initial = Array.from(child || surname || hero)[0]?.toLocaleUpperCase(s.locale) ?? '';
  const lines = d.families.flat();
  const signatures = lines.length ? lines : surname ? [t.family(surname)] : [];
  const model = barMitsvaModel(STYLE_POLO);
  // Phrase du modèle jamais réécrite (ou site plus ancien) : elle suit la langue du site
  const standard = t.thanks || ((d.rtl ? model?.thanksHe : model?.thanks) ?? '');
  const thanks = c.invitationTexts && written !== model?.thanks ? written : standard;

  // ── La date, le programme et le lieu ───────────────────────────────────────
  const venue = d.venues[0];
  const venueName = venue?.name || venue?.address || '';
  const list = useMemo(() => {
    const own = [venue?.name, venue?.address].filter(Boolean);
    // « Dans le jardin » : sans adresse ni lien saisi, un itinéraire mènerait n'importe où
    const mapped = new Set((site.content?.jewishEvents ?? []).filter((e) => e.googleMapsUrl?.trim() || e.wazeUrl?.trim()).map((e) => e.id));
    // Le lieu principal est écrit en bas de la carte : il ne se répète pas dans les horaires
    return moments(d, site)
      .filter((e) => !(e.id.startsWith('lieu-') && own.includes(e.place)))
      .map((e) => (own.includes(e.place) ? { ...e, place: '', address: '', google: undefined, waze: undefined, texts: e.texts.filter((x) => x !== venue?.description?.trim()) } : e))
      .map((e) => ({ ...e, linked: !!e.address || mapped.has(e.id) || (e.id.startsWith('lieu-') && !!e.place) }));
  }, [d, site, venue]);
  const art = useMemo(() => rowArt(list.map((e) => e.title)), [list]);
  const minutes = parseEventTime(site.time);
  const local = d.date ? `${site.date.slice(0, 10)}T${minutes === null ? '00:00' : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`}:00` : '';
  // À l'heure du lieu : le compte à rebours ne dépend pas du pays de l'invité
  const iso = local ? atEventTime(local, eventZone(d.city, venue?.address)) : '';
  const agenda = useMemo(() => calendarHref(site, d, t.event(child), ''), [site, d, t, child]);
  const wazeLink = c.venue?.wazeUrl?.trim() ? venue?.waze : undefined;
  const digits = d.date ? [pad(d.date.getDate()), pad(d.date.getMonth() + 1), String(d.date.getFullYear())] : [];

  const showRsvp = site.sections?.rsvp !== false;
  const extras = useMemo(() => optionalExtras(site, INK, PAPER, CREAM), [site]);
  const logo = chosenLogo(site);
  // Taille choisie dans le builder (96 à 320 px), sans sortir de l'ovale du blason
  const logoSize = 11.5 + (4 * (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96)) / 224;
  const words = useMemo<HarpeStrings>(() => ({ ...s, ...t.form, thanks: (_event, day) => t.thanksFor(child, day) }), [s, t, child]);
  const plain = d.rtl ? undefined : chosenFont(site.theme, 'fontFamily');
  const vars = { ...modelVars(site, d.rtl), ...(plain ? { '--slant': plain, '--text': plain } : {}) } as CSSProperties;

  // Barre du navigateur de la couleur du cuir, comme la maquette
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta || root.current?.closest('.iphone-scroll')) return;
    const before = meta.content;
    meta.content = INK;
    return () => { meta.content = before; };
  }, [root]);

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
  const reply = (
    <>
      <h2 id="sv-title" dir="auto" translate={signatures[0] ? 'no' : undefined}>{signatures[0] || t.reply}</h2>
      <Reply site={site} d={d} t={words} name={signatures[0] ?? ''} event={t.event(child)} askComing />
    </>
  );

  return (
    <div ref={root} className={`hp-root sv-root pl-root is-${preview ? 'preview' : phase}${still ? ' is-still' : ''}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound" hidden={!preview && phase === 'closed'}>
        {c.musicUrl?.trim() ? (preview || phase !== 'closed' ? <PublicMusicButton site={site} color={CREAM} background={INK} className="hp-song" /> : null) : preview ? null : <Melody label={s.listenMusic} audio={melody} />}
        {phase === 'open' && !preview && !calm ? <button type="button" className="sv-pause" aria-pressed={still} aria-label={t.pause} title={t.pause} onClick={() => { stopTour(); setStill((v) => !v); }}><span aria-hidden="true">{still ? '▶\uFE0E' : 'Ⅱ'}</span></button> : null}
      </div>

      {preview || phase !== 'open' ? (
        <div className="sv-outer" id="fp-accueil">
          {phase === 'closed' && !preview ? <h1 className="hp-sr">{t.event(child)}</h1> : null}
          <button
            ref={opener}
            type="button"
            className={busy ? 'sv-open is-waiting' : 'sv-open'}
            aria-busy={busy || undefined}
            aria-label={[guest && `${guest}.`, t.open].filter(Boolean).join(' ')}
            onClick={() => {
              // Un second toucher passe l'ouverture ; un double toucher involontaire, non
              if (phase === 'opening') { if (performance.now() - openedAt.current > 700) finish(); return; }
              if (waiting.current) return;
              if (phase === 'closed' && !preview && melody.current) { melody.current.volume = 0.6; void melody.current.play().catch(() => undefined); }
              // Réseau lent : on laisse arriver le papier de la carte, sans faire attendre plus de 3 s
              waiting.current = true;
              setBusy(true);
              whenReady(() => { waiting.current = false; setBusy(false); openedAt.current = performance.now(); open(); }, 3000);
            }}
          >
            <span className="pl-pocket" aria-hidden="true">
              <Img src={`${ART}/poche`} w={864} h={1728} className="hp-art" first />
              {bigName ? <Lettering as="span" fixed className="pl-name">{bigName}</Lettering> : null}
              {guest ? <Lettering as="span" fixed className="pl-guest">{guest}</Lettering> : null}
              <span className="sv-caps sv-lure pl-lure">{t.lure}</span>
            </span>
            <span className="pl-flap" aria-hidden="true">
              <Img src={`${ART}/rabat`} w={864} h={1728} className="hp-art" first />
              <span className="sv-caps pl-pre">{t.cover}</span>
              <Img src={`${ART}/fers`} w={416} className="sv-art pl-shoes" first />
              <Lettering as="span" className="pl-age">{t.age}</Lettering>
              {digits.length ? <span className="pl-digits" dir="ltr">{digits.map((x, i) => <span key={i}>{x}</span>)}</span> : null}
            </span>
            <span className="pl-seal" aria-hidden="true">
              <Img src={`${ART}/sceau`} w={400} className="pl-wax" first />
              {logo ? <CoupleLogo svg={tintMonogram(logo, GOLD, INK)} className="pl-seal-logo" /> : <Lettering as="span" className="pl-letter">{initial || '✡\uFE0E'}</Lettering>}
              <span className="pl-shine" />
            </span>
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="sv-main" hidden={!preview && phase === 'closed'}>
          <Card id="fp-invitation" className="sv-letter" label={s.letter(child)}>
            <p className="hp-he pl-bsd" lang="he" dir="rtl">בס״ד</p>
            <div className="pl-crest" aria-hidden="true">
              <Img src={`${ART}/blason`} w={416} className="pl-crest-art" />
              {logo ? <CoupleLogo svg={tintMonogram(logo, INK, '#ffd9ac')} className="pl-logo" style={{ width: `${logoSize.toFixed(1)}cqw`, aspectRatio: '1' }} /> : <Lettering as="p" className="pl-initial">{initial || '✡\uFE0E'}</Lettering>}
              {digits[2] ? <p className="pl-year">{digits[2]}</p> : null}
            </div>
            {d.verse ? <Hebrew className="hp-he sv-verse">{d.verse}</Hebrew> : null}
            <p className="sv-caps sv-kicker">{t.kicker}</p>
            {bigName ? <Lettering as="h1" className="pl-hero">{bigName}</Lettering> : null}
            {d.namesHe ? <p className="hp-he sv-he" lang="he" dir="rtl" translate="no">{d.namesHe}</p> : null}
            <Lettering as={bigName ? 'p' : 'h1'} translatable className="sv-heading pl-title">{t.title}</Lettering>
            <Star />
            {welcome ? <p className="sv-note">{welcome}</p> : null}
            {/* « Remercient Hachem… » (phrase commune) se lit après les noms */}
            {commonVoice ? lines.map((p, i) => <p className="sv-hosts" key={i} dir="auto" translate="no">{p}</p>) : null}
            {thanks ? <p className="sv-invite">{thanks}</p> : null}
            {mainText ? <p className="sv-note">{mainText}</p> : null}
            {invitation ? <p className="sv-note">{invitation}</p> : null}
            {d.longDate ? <p className="sv-caps pl-date" style={oneLine(d.longDate, 3.35, 76, 0.92)}>{d.longDate}</p> : null}
            {d.time || d.city ? (
              <p className="pl-when">
                {d.time ? <span>{t.at} <bdi>{d.time}</bdi></span> : null}
                {d.time && d.city ? <span aria-hidden="true">·</span> : null}
                {d.city ? <bdi translate="no">{d.city}</bdi> : null}
              </p>
            ) : null}
            <Img src={`${ART}/galop`} w={416} className="sv-art pl-horse" />
          </Card>

          {list.length || venueName ? (
            <Card id="fp-programme" className="sv-program" label={t.program}>
              <Img src={`${ART}/bottes`} w={416} className="sv-art pl-boots" lazy />
              <Lettering as="h2" translatable className="sv-heading">{t.program}</Lettering>
              {d.longDate && !d.multiDay ? <p className="sv-caps sv-day" style={oneLine(d.longDate, 3.34, 76, 0.92)}>{d.longDate}</p> : null}
              <div className="sv-rows">
                {list.map((e, i) => (
                  <article className={i % 2 ? 'sv-row is-odd' : 'sv-row'} key={e.id}>
                    <Img src={`${ART}/${art[i]}`} w={416} className={`sv-row-art is-${art[i]}`} lazy />
                    <div>
                      {e.day ? <p className="sv-caps sv-copper">{e.day}</p> : null}
                      {e.time ? <p className="sv-caps sv-copper sv-time"><bdi>{e.time}</bdi></p> : null}
                      <h3 dir="auto">{e.title}</h3>
                      {e.place ? <p dir="auto" translate="no">{e.place}</p> : null}
                      {e.address ? <p dir="auto" translate="no"><i>{e.address}</i></p> : null}
                      {e.texts.map((x, k) => <p key={k} dir="auto">{x}</p>)}
                      {e.linked && (e.google || e.waze) ? (
                        <p className="hp-links">
                          {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title} ${t.newTab}`}>Maps</a> : null}
                          {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title} ${t.newTab}`}>Waze</a> : null}
                        </p>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
              {venueName ? (
                <>
                  <Star />
                  <p className="sv-venue" dir="auto" translate="no">{venueName}</p>
                  {venue?.name && venue.address ? <p className="sv-address" dir="auto" translate="no">{venue.address}</p> : null}
                  {venue?.description?.trim() ? <p className="sv-address" dir="auto">{venue.description.trim()}</p> : null}
                  {d.city && !`${venue?.name} ${venue?.address}`.toLowerCase().includes(d.city.toLowerCase()) ? <p className="sv-address" translate="no">{d.city}</p> : null}
                </>
              ) : null}
              {agenda ? <a className="sv-cta" href={agenda} download={`Premiere-coupe${child ? `-${child}` : ''}.ics`.replace(/\s+/g, '-')}>{t.agenda}</a> : null}
            </Card>
          ) : null}

          {/* Masqué s'il est vide (cf. :has dans savane.css) : date passée et aucun lieu */}
          <section className="sv-band" id="fp-compte" aria-label={iso ? t.before(child) : t.map}>
            {iso ? <Clock iso={iso} caption={t.before(child)} units={t.units} names={signatures[0] ?? ''} /> : null}
            {venue?.google ? <a className="sv-map" href={venue.google} target="_blank" rel="noopener noreferrer">{t.map} <span aria-hidden="true">↗</span><span className="hp-sr">{t.newTab}</span></a> : null}
            {wazeLink ? <a className="sv-map" href={wazeLink} target="_blank" rel="noopener noreferrer">{t.waze} <span aria-hidden="true">↗</span><span className="hp-sr">{t.newTab}</span></a> : null}
          </section>

          {/* Petits mots et rubriques remplies (hôtels, photos, questions…) : rien = pas de carte */}
          <Card id="fp-suite" className="sv-more" label={t.words}>
            <Img src={`${ART}/fers`} w={416} className="sv-art pl-m-shoes" lazy />
            {closing.length ? <div className="sv-closing">{closing.map((x, i) => <p key={i} dir="auto">{x}</p>)}</div> : null}
            {d.venuePhoto ? <img className="sv-photo" src={d.venuePhoto} alt={venue?.name ?? ''} width={1200} height={900} loading="lazy" /> : null}
            <div className="hp-extras">{extras}</div>
          </Card>

          <Card id="fp-reponse" className="sv-reply" label={t.reply}>
            <Img src={`${ART}/cheval`} w={416} className="sv-art pl-head" lazy />
            {showRsvp ? (
              <>
                <Lettering as="h2" translatable className="sv-heading">{site.rsvpForm?.title?.trim() || t.reply}</Lettering>
                <p className="sv-ask">{t.coming}</p>
                <p className="sv-by">{site.rsvpForm?.introText?.trim() || t.by}</p>
                {/* Aperçu du builder, sans clic : le formulaire se voit sans ouvrir la fenêtre */}
                {preview ? <div className="sv-sheet">{reply}</div> : <button type="button" className="sv-cta" aria-haspopup="dialog" onClick={ask}>{t.answer}</button>}
                {signatures.length || parentsIntro ? <Star /> : null}
              </>
            ) : null}
            {signatures.length || parentsIntro ? <p className="sv-love">{parentsIntro || t.soon}</p> : null}
            {signatures.map((x, i) => <Lettering as="p" className={i ? 'sv-sign is-next' : 'sv-sign'} key={i}>{x}</Lettering>)}
            {site.hideSignature ? null : <p className="sv-caps sv-copper sv-oheve" translate="no">OHEVE</p>}
          </Card>
          {preview ? null : <div className="sv-foot"><button type="button" onClick={() => { melody.current?.pause(); close(); }}>{t.again}</button></div>}
        </main>
      ) : null}

      {showRsvp && !preview ? (
        <dialog ref={dialog} className="sv-sheet" aria-labelledby="sv-title" onClick={outside}>
          <button type="button" className="sv-leave" aria-label={t.leave} onClick={() => dialog.current?.close()}>×</button>
          {asked ? reply : null}
        </dialog>
      ) : null}
    </div>
  );
}
