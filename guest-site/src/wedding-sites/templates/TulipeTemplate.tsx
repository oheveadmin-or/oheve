/**
 * TulipeTemplate — faire-part « La Tulipe » (style `faire-part-tulipe`),
 * proposé aux Bat Mitsva seulement.
 *
 * Ouverture : sur un fond de soie, l'enveloppe rose et la carte aux fleurs
 * gravées, avec une tulipe posée dessus. On touche la tulipe, la carte s'ouvre
 * sur l'invitation : la carte en grand, « Le jardin » (lieu + programme),
 * « La fleur » (douze pétales à effeuiller, douze idées de moments à partager),
 * la réponse, puis le pied de page qui referme l'invitation.
 *
 * Le texte est à la première personne (« je vous invite à célébrer ma Bat
 * Mitsva »). Les rubriques vides n'apparaissent pas.
 *
 * Tailles en `cqw` (container queries) : le même code sert dans l'aperçu
 * iPhone du builder, mis à l'échelle.
 */
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { JewishWeddingEvent, WeddingSite, WeddingTemplateProps } from '../types';
import { parseEventDate, parseEventTime, sortEventsChronologically, weddingYear } from '../utils/eventOrder';
import { directionsLinks } from '../utils/directions';
import { placeQuery, weddingPlaces } from '../utils/places';
import { hebrewDateFromIso } from '../utils/hebrewDate';
import { eventLabel } from '../utils/eventType';
import { WeddingRSVPForm } from '@guest/rsvp/WeddingRSVPForm';
import { createDefaultRSVPForm } from '@guest/rsvp/types';
import { getFamilyColumns, PublicMusicButton, renderOptionalSections, tintMonogram } from './templateParts';
import { chosenLogo, CoupleLogo } from '../components/CoupleLogo';
import { chosenFont } from '../utils/chosenFonts';
import { coupleNames, prefersReducedMotion } from './invitationParts';
import { BIG_PETAL, BIG_PETAL_LINES, EngravedFlower, FlowerSprig, Tulip } from './tulipeArt';

const STR = {
  fr: {
    locale: 'fr-FR',
    my: (label: string) => `Ma ${label}`,
    touch: 'Touchez la tulipe',
    openAria: (name: string) => `Touchez la tulipe pour ouvrir la Bat Mitsva${name ? ` de ${name}` : ''}.`,
    bsd: 'בס״ד',
    help: 'Avec l’aide d’Hachem',
    withParents: 'Avec mes parents,',
    invite: (label: string) => `je vous invite à célébrer ma ${label}.`,
    inviteAlone: (label: string) => `Je vous invite à célébrer ma ${label}.`,
    nav: { garden: 'Le jardin', flower: 'La fleur', reply: 'Répondre' },
    navLabel: 'Sommaire de l’invitation',
    seeProgramme: 'Voir le programme',
    seeArea: 'Voir le quartier',
    agenda: 'Ajouter à l’agenda',
    petalsKicker: 'Douze pétales · Douze ans',
    together: 'Ensemble',
    giftLines: ['Le cadeau qui me ferait plaisir ?', 'Un moment avec vous cette année.'],
    pluck: 'Effeuillez la fleur pour découvrir mes idées.',
    petalAria: (n: number) => `Cueillir le pétale ${n}`,
    flowerAria: 'Choisir un pétale',
    choose: 'Je choisis ce moment',
    chosen: (idea: string) => `J’ai choisi ce moment avec toi : ${idea}`,
    rebloom: 'Faire refleurir',
    ideas: [
      'Et si on prenait le temps de préparer les hallot de Chabbat ?',
      'Et si on allait voir une exposition ensemble ?',
      'Et si vous m’appreniez votre recette préférée ?',
      'Et si on faisait un pique-nique au parc ?',
      'Et si on lisait le même livre pour en parler ensuite ?',
      'Et si on partait marcher toute une journée ?',
      'Et si on allait au théâtre ou au concert ?',
      'Et si on faisait une grande partie de jeux de société ?',
      'Et si on étudiait un passage de la paracha ensemble ?',
      'Et si on préparait un gâteau pour quelqu’un qui en a besoin ?',
      'Et si on plantait des fleurs au printemps ?',
      'Et si on prenait un thé pour se raconter nos vies ?',
    ],
    reply: 'Votre réponse',
    joy: 'בשמחות',
    close: 'Refermer l’invitation',
  },
  he: {
    locale: 'he-IL',
    my: (label: string) => `${label.replace(/^בת /, 'בת ה')} שלי`,
    touch: 'געו בצבעוני',
    openAria: (name: string) => `געו בצבעוני כדי לפתוח את ההזמנה${name ? ` לבת המצווה של ${name}` : ''}.`,
    bsd: 'בס״ד',
    help: 'בעזרת השם',
    withParents: 'יחד עם הוריי,',
    invite: () => 'אני מזמינה אתכם לחגוג איתי את בת המצווה שלי.',
    inviteAlone: () => 'אני מזמינה אתכם לחגוג איתי את בת המצווה שלי.',
    nav: { garden: 'הגן', flower: 'הפרח', reply: 'אישור הגעה' },
    navLabel: 'תפריט ההזמנה',
    seeProgramme: 'לתוכנית',
    seeArea: 'לצפייה במפה',
    agenda: 'הוספה ליומן',
    petalsKicker: 'שנים־עשר עלי כותרת · שתים־עשרה שנים',
    together: 'ביחד',
    giftLines: ['המתנה שהכי תשמח אותי?', 'רגע משותף איתכם השנה.'],
    pluck: 'תלשו עלה כדי לגלות את הרעיונות שלי.',
    petalAria: (n: number) => `לתלוש את עלה ${n}`,
    flowerAria: 'בחירת עלה',
    choose: 'אני בוחר/ת ברגע הזה',
    chosen: (idea: string) => `בחרתי ברגע הזה איתך: ${idea}`,
    rebloom: 'להחזיר את הפרח',
    ideas: [
      'אולי נכין יחד חלות לשבת?',
      'אולי נלך יחד לתערוכה?',
      'אולי תלמדו אותי את המתכון האהוב עליכם?',
      'אולי נעשה פיקניק בפארק?',
      'אולי נקרא את אותו ספר ונדבר עליו?',
      'אולי נצא לטיול רגלי של יום שלם?',
      'אולי נלך יחד להצגה או להופעה?',
      'אולי נשחק יחד במשחקי קופסה?',
      'אולי נלמד יחד קטע מהפרשה?',
      'אולי נאפה עוגה למישהו שצריך?',
      'אולי נשתול פרחים באביב?',
      'אולי נשב לכוס תה ונספר זה לזה על החיים?',
    ],
    reply: 'אישור הגעה',
    joy: 'בשמחות',
    close: 'לסגירת ההזמנה',
  },
};
type Strings = (typeof STR)['fr'];

/* ── Utilitaires ──────────────────────────────────────────────────────────── */

function toDate(raw: string | undefined, fallbackYear?: number): Date | null {
  const key = parseEventDate(raw, fallbackYear);
  if (!key || key < 10000000) return null;
  return new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100, 12);
}

/** « 16:30 » → « 16 h 30 » (« 16:30 » en hébreu) ; texte libre laissé tel quel */
function prettyTime(raw: string | undefined, he: boolean): string {
  const min = parseEventTime(raw);
  if (min === null) return raw?.trim() ?? '';
  const h = Math.floor(min / 60);
  const m = String(min % 60).padStart(2, '0');
  if (he) return `${h}:${m}`;
  return m === '00' ? `${h} h` : `${h} h ${m}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const newTabClick = (e: ReactMouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;

function icsHref(title: string, date: Date, minutes: number, place: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = (d: Date) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const at = (min: number) => stamp(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, min));
  const clean = (s: string) => s.replace(/[\\,;\r\n]+/g, ' ').trim();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oheve//Faire-part//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:tulipe-${at(minutes)}-${encodeURIComponent(title).length}@oheve`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${at(minutes)}`, `DTEND:${at(minutes + 300)}`, `SUMMARY:${clean(title)}`,
    place ? `LOCATION:${clean(place)}` : '', 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.filter((l, i) => l || i === lines.length - 1).join('\r\n'))}`;
}

/** « Le Jardin des Tulipes » → ['Le Jardin', 'des Tulipes'] (deuxième ligne en italique) */
function splitVenue(name: string): [string, string] {
  const m = name.match(/^(.+?)\s+((?:des|du|de la|de l['’]|de|d['’]|aux|au|à la|à)\s*.+)$/i);
  if (m && m[1].split(/\s+/).length <= 3) return [m[1], m[2]];
  return [name, ''];
}

/** « Paris 16e » : le « e » / « er » des arrondissements passe en exposant */
function Ordinal({ text }: { text: string }) {
  const parts = text.split(/(\d+)(e|er|ème|eme)\b/i);
  if (parts.length === 1) return <>{text}</>;
  const out: (string | JSX.Element)[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    out.push(parts[i]);
    if (parts[i + 1] !== undefined) {
      out.push(parts[i + 1]);
      out.push(<sup key={i}>{parts[i + 2]}</sup>);
    }
  }
  return <>{out}</>;
}

/** Message du formulaire de réponse : on y glisse le moment choisi */
/** Un prénom composé ne se coupe qu'après son trait d'union (jamais au milieu d'un mot) */
const breakAtHyphen = (text: string) => text.replace(/-/g, '-\u200B');
/** Nombre de lettres du plus long morceau du prénom : règle la taille du titre */
const nameUnit = (text: string) => Math.max(3, ...text.trim().split(/[\s-]+/).map((u) => u.length));

function fillReplyMessage(root: HTMLElement | null, text: string) {
  const area = root?.querySelector<HTMLTextAreaElement>('.tl-form textarea');
  if (!area) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  const before = area.value.trim();
  const next = before && !before.includes(text) ? `${before}\n${text}` : text;
  setter?.call(area, next);
  area.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

/* ── Ouverture : enveloppe, carte et tulipe ──────────────────────────────── */

function Opening({ label, name, nameHe, dateParts, city, S, leaving, onOpen }: {
  label: string; name: string; nameHe: string; dateParts: { day: string; month: string; year: string } | null; city: string; S: Strings; leaving: boolean; onOpen: () => void;
}) {
  return (
    <div className={`tl-cover${leaving ? ' is-leaving' : ''}`}>
      <button type="button" className="tl-scene" aria-label={S.openAria(name)} onClick={onOpen}>
        <span className="tl-envelope" aria-hidden>
          <span className="tl-envelope-flap" />
          <FlowerSprig variant="small" className="tl-envelope-art tl-emboss" />
        </span>
        <span className="tl-card" aria-hidden>
          <FlowerSprig className="tl-card-art tl-emboss" />
          <span className="tl-card-copy">
            <span className="tl-card-kicker">{S.my(label)}</span>
            {name ? <span className="tl-card-name" translate="no" style={{ '--tl-unit': nameUnit(name) } as CSSProperties}>{breakAtHyphen(name)}</span> : null}
            {nameHe ? <span className="tl-card-he" lang="he" dir="rtl" translate="no">{nameHe}</span> : null}
            {dateParts || city ? <span className="tl-card-rule" /> : null}
            {dateParts ? (
              <span className="tl-card-date">
                {dateParts.day} <i>{dateParts.month}</i> {dateParts.year}
              </span>
            ) : null}
            {city ? <span className="tl-card-city"><Ordinal text={city} /></span> : null}
          </span>
        </span>
        <Tulip className="tl-tulip" />
        <span className="tl-touch">{S.touch}</span>
      </button>
    </div>
  );
}

/* ── La fleur aux douze pétales ──────────────────────────────────────────── */

function TwelvePetals({ S, onChoose }: { S: Strings; onChoose: (idea: string) => void }) {
  const [picked, setPicked] = useState<number[]>([]);
  const last = picked.length ? picked[picked.length - 1] : null;
  const idea = last === null ? '' : S.ideas[last];
  return (
    <>
      <div className="tl-bloom" role="group" aria-label={S.flowerAria}>
        {Array.from({ length: 12 }, (_, i) => {
          const gone = picked.includes(i);
          return (
            <button
              key={i}
              type="button"
              className={`tl-big-petal${gone ? ' is-gone' : ''}`}
              style={{ '--tl-a': `${i * 30}deg` } as CSSProperties}
              aria-label={S.petalAria(i + 1)}
              disabled={gone}
              onClick={() => setPicked((p) => (p.includes(i) ? p : [...p, i]))}
            >
              <svg viewBox="-50 -104 100 104" aria-hidden focusable="false">
                <path d={BIG_PETAL} className="tl-big-petal-fill" />
                <path d={BIG_PETAL} className="tl-big-petal-rim" />
                <path d={BIG_PETAL_LINES} className="tl-big-petal-lines" />
              </svg>
            </button>
          );
        })}
        <span className="tl-pearl" aria-hidden />
      </div>
      <p className="tl-idea" aria-live="polite">{idea || S.pluck}</p>
      {idea ? (
        <div className="tl-idea-actions">
          <button type="button" className="tl-link" onClick={() => onChoose(idea)}>{S.choose}</button>
          <button type="button" className="tl-link" onClick={() => setPicked([])}>{S.rebloom}</button>
        </div>
      ) : null}
    </>
  );
}

/* ── Modèle ───────────────────────────────────────────────────────────────── */

export function TulipeTemplate({ site }: WeddingTemplateProps) {
  const he = site.language === 'he';
  const S = STR[he ? 'he' : 'fr'];
  const c = site.content;
  const t = site.theme;

  const name = coupleNames(site)[0] ?? '';
  const nameHe = (c?.brideNameHe || c?.groomNameHe || '').trim();
  const shown = he && nameHe ? nameHe : name;
  const label = eventLabel(site.eventType, site.language);

  const date = toDate(site.date?.slice(0, 10));
  const dateParts = date
    ? (() => {
      const parts = new Intl.DateTimeFormat(S.locale, { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(date);
      const get = (k: string) => parts.find((p) => p.type === k)?.value ?? '';
      return { day: get('day'), month: get('month'), year: get('year') };
    })()
    : null;
  const weekday = date ? capital(date.toLocaleDateString(S.locale, { weekday: 'long' })) : '';
  const dayMonth = date ? date.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const hebrewDate = date ? hebrewDateFromIso(site.date)?.he ?? '' : '';
  const time = site.time && parseEventTime(site.time) !== null ? prettyTime(site.time, he) : '';

  const { ceremony, reception } = weddingPlaces(site);
  const venue = ceremony ?? reception;
  const city = site.city?.trim() || '';
  const placeLine = [city, time].filter(Boolean);

  const columns = getFamilyColumns(site);
  const parents = columns.flatMap((col) => col.lines);
  const familyText = c?.texts?.familyText?.trim();
  // Phrases de l'étape « Textes » : toutes affichées (le couple vide une case pour en retirer une)
  const phrase = (k: 'thanks' | 'invitation' | 'reception' | 'memorial' | 'dressCode') =>
    (he && c?.invitationTexts?.[k]?.he?.trim()) || c?.invitationTexts?.[k]?.fr?.trim() || '';
  const dressCode = phrase('dressCode') || c?.dressCode?.text?.trim() || '';
  const thanksText = phrase('thanks');
  const inviteText = phrase('invitation');
  const receptionText = phrase('reception');
  const memorialText = phrase('memorial') || c?.texts?.memorialText?.trim() || '';
  const verse = c?.hebrewQuote?.trim() ?? '';
  const logo = chosenLogo(site);

  const year = weddingYear(site.date);
  const events = sortEventsChronologically<JewishWeddingEvent>(
    (c?.jewishEvents ?? []).filter((e) => e.enabled), (e) => e.date, (e) => e.time, year,
  );
  const otherDay = (e: JewishWeddingEvent) => {
    const d = toDate(e.date, year);
    return d && (!date || d.toDateString() !== date.toDateString()) ? d : null;
  };

  const eventTitle = [S.my(label), shown].filter(Boolean).join(' · ');
  const href = useMemo(
    () => (date ? icsHref(eventTitle, date, parseEventTime(site.time) ?? 18 * 60, venue ? placeQuery(venue) : '') : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site.date, site.time, eventTitle, venue?.name, venue?.address],
  );
  const mapLink = venue ? (() => {
    const links = directionsLinks(placeQuery(venue), venue.googleMapsUrl, venue.wazeUrl);
    return links.google ?? links.waze;
  })() : undefined;
  const [venueA, venueB] = splitVenue(venue?.name || '');

  const baseForm = site.rsvpForm ?? createDefaultRSVPForm(site.id, label);
  // La fleur aux douze pétales glisse l'idée choisie dans le message de réponse :
  // on ajoute ce champ s'il manque, sauf si le message a été coupé dans les réglages.
  const form = useMemo(
    () => (baseForm.activeFields.includes('message') || baseForm.settings?.showMessage === false
      ? baseForm
      : { ...baseForm, activeFields: [...baseForm.activeFields, 'message' as const] }),
    [baseForm],
  );

  const optional: WeddingSite = useMemo(
    () => ({ ...site, sections: { ...site.sections, hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false } }),
    [site],
  );
  const surface = () => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: '0.2rem 0' });

  const rootRef = useRef<HTMLDivElement>(null);
  const isPublicPage = () => !rootRef.current?.closest('.iphone-scroll');
  const opening = t.invitation?.opening !== false;
  const [stage, setStage] = useState<'cover' | 'leaving' | 'open'>(opening ? 'cover' : 'open');
  const timer = useRef(0);
  // Aperçu du builder (non cliquable) : l'invitation s'affiche ouverte pour que le
  // couple voie ce qu'il écrit ; « ▶ Voir l'ouverture » rejoue l'enveloppe (.is-replay).
  useLayoutEffect(() => {
    const scroller = rootRef.current?.closest('.iphone-scroll');
    if (scroller && !scroller.classList.contains('is-replay')) setStage('open');
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const scrollTop = () => {
    const root = rootRef.current;
    const scroller = root?.closest('.iphone-scroll');
    if (scroller) scroller.scrollTop = 0;
    else window.scrollTo({ top: 0 });
  };
  const open = () => {
    if (stage !== 'cover') return;
    const quick = prefersReducedMotion();
    setStage('leaving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setStage('open');
      scrollTop();
      window.requestAnimationFrame(() => document.getElementById('tl-title')?.focus({ preventScroll: true }));
    }, quick ? 0 : 1250);
  };
  const close = () => {
    setStage('cover');
    scrollTop();
  };

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  const navClick = (id: string) => (e: ReactMouseEvent) => {
    if (newTabClick(e)) return;
    e.preventDefault();
    go(id);
  };
  const choose = (idea: string) => {
    go('tl-reply');
    window.setTimeout(() => fillReplyMessage(rootRef.current, S.chosen(idea)), prefersReducedMotion() ? 0 : 450);
  };

  // Barre du navigateur (iPhone, Android) de la couleur du papier
  const paper = t.backgroundColor || '#f6ede5';
  useEffect(() => {
    if (!isPublicPage()) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = stage === 'open' ? paper : '#ecd0c8';
    return () => { meta.content = before; };
  }, [paper, stage]);

  const hasGarden = !!venue || events.length > 0;
  const tabs = [
    hasGarden ? { id: 'tl-garden', label: S.nav.garden } : null,
    { id: 'tl-flower', label: S.nav.flower },
    site.sections.rsvp ? { id: 'tl-reply', label: S.nav.reply, pill: true } : null,
  ].filter((x): x is { id: string; label: string; pill?: boolean } => !!x);

  const vars = {
    '--tl-paper': paper,
    '--tl-ink': t.textColor || '#5f3a32',
    '--tl-btn': t.primaryColor || '#6f3f37',
    // Polices changées à l'étape « Style » (l'hébreu garde la sienne)
    ...(!he && chosenFont(t, 'fontFamily') ? { '--tl-serif': `${chosenFont(t, 'fontFamily')}, Georgia, serif` } : {}),
    ...(!he && chosenFont(t, 'scriptFontFamily') ? { '--tl-didone': `${chosenFont(t, 'scriptFontFamily')}, serif` } : {}),
  } as CSSProperties;

  return (
    <div className="tl-root" ref={rootRef} dir={he ? 'rtl' : 'ltr'} lang={he ? 'he' : 'fr'} style={vars}>
      <style>{TL_CSS}</style>
      {stage !== 'open' ? (
        <Opening label={label} name={shown} nameHe={he ? '' : nameHe} dateParts={dateParts} city={city} S={S} leaving={stage === 'leaving'} onOpen={open} />
      ) : (
        <main className="tl-page">
          <section className="tl-invite" aria-labelledby="tl-title">
            <FlowerSprig variant="tall" className="tl-invite-art tl-emboss" />
            <div className="tl-invite-copy">
              {t.invitation?.bsd !== false ? <p className="tl-bsd" lang="he" dir="rtl">{S.bsd}</p> : null}
              {verse ? <p className="tl-verse" lang="he" dir="rtl">{verse}</p> : null}
              {logo ? (
                <CoupleLogo
                  svg={tintMonogram(logo, '#5f3a32', '#f7eee6')}
                  className="tl-logo"
                  style={{ width: `${Math.round(16 + (12 * (Math.min(320, Math.max(96, c?.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }}
                />
              ) : null}
              <p className="tl-kicker">{S.help}</p>
              <h1 id="tl-title" tabIndex={-1} translate="no" style={{ '--tl-unit': nameUnit(shown || label) } as CSSProperties}>{breakAtHyphen(shown || label)}</h1>
              {parents.length || familyText ? (
                <p className="tl-text">
                  {familyText || !(thanksText || inviteText) ? familyText || S.withParents : null}
                  {parents.map((l, i) => (
                    <span key={i} className="tl-line"><em>{l}{i === parents.length - 1 && !(thanksText || inviteText) ? ',' : ''}</em></span>
                  ))}
                  {thanksText || inviteText ? null : <span className="tl-line">{S.invite(label)}</span>}
                </p>
              ) : thanksText || inviteText ? null : (
                <p className="tl-text">{S.inviteAlone(label)}</p>
              )}
              {thanksText ? <p className="tl-text">{thanksText}</p> : null}
              {inviteText ? <p className="tl-text">{inviteText}</p> : null}
              {site.mainText?.trim() ? <p className="tl-text tl-free">{site.mainText.trim()}</p> : null}
              {date ? (
                <p className="tl-when">
                  <em>{weekday}</em>
                  <span>{dateParts ? `${dateParts.day} ${dateParts.month} ${dateParts.year}` : ''}</span>
                </p>
              ) : null}
              {hebrewDate ? <p className="tl-hebdate" lang="he" dir="rtl">{hebrewDate}</p> : null}
              {placeLine.length ? (
                <p className="tl-kicker tl-where">
                  {placeLine.map((x, i) => (
                    <span key={i}>{i ? ' · ' : ''}<Ordinal text={x} /></span>
                  ))}
                </p>
              ) : null}
              {receptionText ? <p className="tl-text">{receptionText}</p> : null}
              {memorialText ? <p className="tl-text tl-memorial">{memorialText}</p> : null}
            </div>
            {hasGarden ? (
              <a className="tl-down" href="#tl-garden" aria-label={S.seeProgramme} onClick={navClick('tl-garden')}>
                <svg viewBox="0 0 24 24" aria-hidden><path d="M5 9l7 7 7-7" /></svg>
              </a>
            ) : null}
          </section>

          <nav className="tl-nav" aria-label={S.navLabel}>
            {tabs.map((tab) => (
              <a key={tab.id} href={`#${tab.id}`} className={tab.pill ? 'is-pill' : undefined} onClick={navClick(tab.id)}>{tab.label}</a>
            ))}
          </nav>

          {hasGarden ? (
            <section className="tl-garden" id="tl-garden" aria-labelledby="tl-garden-title">
              <FlowerSprig variant="card" className="tl-garden-art tl-emboss is-soft" />
              {dayMonth ? <p className="tl-kicker">{dayMonth}</p> : null}
              {venue?.name ? (
                <h2 id="tl-garden-title" className="tl-venue">
                  {venueA}
                  {venueB ? <em>{venueB}</em> : null}
                </h2>
              ) : (
                <h2 id="tl-garden-title" className="tl-venue">{S.nav.garden}</h2>
              )}
              {venue?.address ? <p className="tl-address"><Ordinal text={venue.address} /></p> : null}
              {mapLink || href ? (
                <div className="tl-links">
                  {mapLink ? <a className="tl-link" href={mapLink} target="_blank" rel="noopener noreferrer">{S.seeArea}</a> : null}
                  {href ? <a className="tl-link" href={href} download="invitation.ics">{S.agenda}</a> : null}
                </div>
              ) : null}
              {venue?.description?.trim() ? <p className="tl-note">{venue.description.trim()}</p> : null}
              {events.length ? (
                <ol className="tl-programme">
                  {events.map((ev) => {
                    const d = otherDay(ev);
                    const when = prettyTime(ev.time, he);
                    const place = ev.place?.trim() ?? '';
                    return (
                      <li key={ev.id}>
                        <time>{when}</time>
                        <div>
                          <h3>{ev.label}</h3>
                          {d ? <p className="tl-note">{capital(d.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long' }))}</p> : null}
                          {ev.description?.trim() ? <p>{ev.description.trim()}</p> : null}
                          {place ? <p className="tl-note">{place}</p> : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : null}
              {reception && ceremony ? (
                <p className="tl-note tl-reception">{reception.name}{reception.address ? ` · ${reception.address}` : ''}</p>
              ) : null}
              {dressCode ? <p className="tl-note">{dressCode}</p> : null}
            </section>
          ) : null}

          <section className="tl-flower" id="tl-flower" aria-labelledby="tl-flower-title">
            <p className="tl-kicker">{S.petalsKicker}</p>
            <h2 id="tl-flower-title" className="tl-script">{S.together}</h2>
            <p className="tl-gift">{S.giftLines.map((l, i) => <span key={i} className="tl-line">{l}</span>)}</p>
            <TwelvePetals S={S} onChoose={choose} />
          </section>

          <div className="tl-optional">{renderOptionalSections(optional, surface as never)}</div>

          {site.sections.rsvp ? (
            <section className="tl-reply" id="tl-reply" aria-labelledby="tl-reply-title">
              <div className="tl-reply-card">
                <svg className="tl-badge tl-emboss" viewBox="-30 -30 60 60" aria-hidden focusable="false"><EngravedFlower cx={0} cy={0} r={28} /></svg>
                <h2 id="tl-reply-title" className="tl-script">{form.title?.trim() || S.reply}</h2>
                <div className="tl-form">
                  <WeddingRSVPForm site={site} form={form} embedded />
                </div>
              </div>
            </section>
          ) : null}

          <footer className="tl-footer">
            <p lang="he" dir="rtl">{S.joy}</p>
            {shown ? <p className="tl-footer-name" translate="no">{breakAtHyphen(shown)}</p> : null}
            {opening ? <button type="button" className="tl-close" onClick={close}>{S.close}</button> : null}
            <p className="tl-brand">OHEVE</p>
          </footer>
        </main>
      )}

      <div className="tl-music">
        <PublicMusicButton site={site} color={t.primaryColor || '#6f3f37'} background="#fdf6ef" />
      </div>
    </div>
  );
}

export default TulipeTemplate;

/* ── Styles (préfixe .tl-) ────────────────────────────────────────────────── */

const TL_CSS = `
.tl-verse { font: 500 clamp(1rem, 5cqw, 1.35rem)/1.4 'Frank Ruhl Libre', 'Times New Roman', serif; text-wrap: balance; }
.tl-logo { display: block; margin: .4rem auto 0; aspect-ratio: 1; max-width: 100%; }
.tl-logo svg { width: 100%; height: 100%; }
.tl-memorial { font-style: italic; opacity: .85; }
.tl-root {
  --tl-pink: #e7c3ba; --tl-pink-2: #d9aca2; --tl-line: #c79d93; --tl-cream: #f7eee6;
  --tl-serif: 'EB Garamond', 'Cormorant Garamond', Garamond, Georgia, serif;
  --tl-didone: 'Bodoni Moda', 'GFS Didot', Didot, 'Times New Roman', serif;
  --tl-hebrew: 'Frank Ruhl Libre', 'Times New Roman', serif;
  background: var(--tl-paper); color: var(--tl-ink); font: 400 1.18rem/1.45 var(--tl-serif);
  min-height: var(--ia-vh, 100svh); -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.tl-root *, .tl-root *::before, .tl-root *::after { box-sizing: border-box; }
.tl-root p, .tl-root h1, .tl-root h2, .tl-root h3, .tl-root ol { margin: 0; padding: 0; }
.tl-root a { color: inherit; }
.tl-root a:focus-visible, .tl-root button:focus-visible { outline: 2px solid var(--tl-btn); outline-offset: 4px; }
.tl-root h1:focus, .tl-root h2:focus { outline: none; }
.tl-root sup { font-size: .6em; vertical-align: .55em; line-height: 0; }
.tl-root[dir='rtl'] :is(p, h1, h2, h3, span, em) { unicode-bidi: plaintext; }
.tl-root[dir='rtl'] { --tl-serif: 'Frank Ruhl Libre', 'Times New Roman', serif; --tl-didone: 'Frank Ruhl Libre', 'Times New Roman', serif; }
.tl-line { display: block; }

/* Gravure en relief : lumière en haut à gauche, ombre en bas à droite */
.tl-emboss { filter: drop-shadow(-.6px -.7px 0 #fff6f2c0) drop-shadow(.9px 1.2px .7px #8a524640); overflow: visible; }
.tl-emboss .tl-petal { fill: #ecc9c0; stroke: #c3958b; stroke-width: .7; }
.tl-emboss .tl-petal.is-inner { fill: #f2d6ce; }
.tl-emboss .tl-engrave { fill: none; stroke: #c99b91; stroke-width: .55; stroke-linecap: round; opacity: .85; }
.tl-emboss .tl-heart { fill: #e4bcb2; stroke: #c3958b; stroke-width: .6; }
.tl-emboss .tl-seed { fill: #b9877c; }
.tl-emboss .tl-leaf { fill: #e6c1b8; stroke: #c3958b; stroke-width: .7; }
.tl-emboss .tl-stem { fill: none; stroke: #c99c92; stroke-width: 3.2; stroke-linecap: round; }
.tl-emboss .tl-stem-light { fill: none; stroke: #f6e2dc; stroke-width: 1.1; stroke-linecap: round; }
.tl-emboss.is-soft { opacity: .8; }

/* ── Ouverture ── */
.tl-cover {
  position: relative; min-height: var(--ia-vh, 100svh); overflow: hidden; display: flex; justify-content: center;
  background:
    linear-gradient(118deg, transparent 0 22%, #ffffff8c 30%, transparent 40%),
    linear-gradient(62deg, transparent 0 48%, #ffffff66 58%, transparent 70%),
    linear-gradient(150deg, #d9d0c5 0%, #efe9e0 30%, #f7f3ed 52%, #e7dfd4 78%, #f4efe8 100%);
}
.tl-scene {
  all: unset; position: relative; display: block; cursor: pointer; container-type: inline-size;
  width: min(100%, calc(var(--ia-vh, 100svh) * .56)); aspect-ratio: 500 / 900; align-self: center;
}
.tl-scene:focus-visible { outline: 2px solid var(--tl-btn); outline-offset: -6px; }
.tl-envelope {
  position: absolute; left: -16cqw; top: 3cqw; width: 80cqw; height: 54cqw; transform: rotate(-21deg); border-radius: 1cqw;
  background: linear-gradient(160deg, #e9c5bd, #d3a59b); box-shadow: 0 2cqw 5cqw #7a4b4129, 0 .3cqw .6cqw #7a4b4122; overflow: hidden;
  transition: transform 1s cubic-bezier(.6, 0, .3, 1), opacity .9s;
}
.tl-envelope::before { content: ''; position: absolute; inset: 0; background: linear-gradient(35deg, #c99c92 0 49.6%, transparent 50%) left bottom / 52% 62% no-repeat, linear-gradient(-35deg, #cfa298 0 49.6%, transparent 50%) right bottom / 52% 62% no-repeat; opacity: .55; }
.tl-envelope-flap { position: absolute; inset: 0 0 auto; height: 64%; clip-path: polygon(0 0, 100% 0, 50% 100%); background: linear-gradient(180deg, #efd2cb, #dcb0a6); box-shadow: inset 0 -1px 0 #fff7; }
.tl-envelope-art { position: absolute; left: 12%; top: 4%; width: 58%; }
.tl-card {
  position: absolute; left: 15cqw; top: 35.6cqw; width: 80.6cqw; aspect-ratio: 403 / 552; transform: rotate(4deg); container-type: inline-size;
  background: radial-gradient(ellipse at 30% 20%, #edcfc8 0, transparent 60%), linear-gradient(170deg, #e7c4bc 0%, #ddb2a8 100%);
  box-shadow: 0 3cqw 6cqw #6e3f3530, 0 .4cqw .8cqw #6e3f3524, inset 0 0 0 1px #f6dfd955;
  transition: transform 1.15s cubic-bezier(.6, 0, .25, 1), opacity .5s .7s;
}
.tl-card::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(115deg, #ffffff05 0 1px, transparent 1px 4px); pointer-events: none; }
.tl-card-art { position: absolute; right: -2%; top: 8%; width: 52%; }
.tl-root[dir='rtl'] .tl-card-art { right: auto; left: -2%; transform: scaleX(-1); }
.tl-card-copy { position: absolute; left: 11%; top: 22%; width: 52%; display: flex; flex-direction: column; color: var(--tl-ink); }
.tl-root[dir='rtl'] .tl-card-copy { left: auto; right: 11%; }
.tl-card-kicker { font: 400 3.4cqi/1.3 var(--tl-serif); letter-spacing: .2em; text-transform: uppercase; }
.tl-card-name { font: 400 min(18cqi, calc(66cqi / var(--tl-unit, 4)))/1.02 var(--tl-didone); letter-spacing: -.01em; text-transform: uppercase; margin-top: 4cqi; overflow-wrap: normal; text-wrap: balance; }
.tl-card-he { font: 500 6.6cqi/1.2 var(--tl-hebrew); margin-top: 2.5cqi; align-self: flex-start; }
.tl-card-rule { width: 100%; height: 1px; background: #8f5f55a0; margin: 7cqi 0 4cqi; }
.tl-card-date { font: 400 7.6cqi/1.1 var(--tl-serif); }
.tl-card-date i { font-style: italic; }
.tl-card-city { font: 400 3.4cqi/1.2 var(--tl-serif); letter-spacing: .24em; text-transform: uppercase; margin-top: 5cqi; }
.tl-tulip { position: absolute; left: 6cqw; top: 108cqw; width: 64cqw; transform-origin: 30% 30%; animation: tl-sway 4.5s ease-in-out infinite; transition: transform 1s cubic-bezier(.6, 0, .3, 1), opacity .8s; filter: drop-shadow(0 2cqw 2.4cqw #4b3a2024); }
.tl-touch { position: absolute; right: 13cqw; top: 148cqw; font: italic 400 5cqw/1.2 var(--tl-serif); color: var(--tl-ink); border-bottom: 1px solid currentColor; padding-bottom: .4cqw; animation: tl-breathe 3s ease-in-out infinite; }
@keyframes tl-sway { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-2.2deg); } }
@keyframes tl-breathe { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
.tl-cover.is-leaving .tl-envelope { transform: translate(-70cqw, -60cqw) rotate(-34deg); opacity: 0; }
.tl-cover.is-leaving .tl-tulip { animation: none; transform: translate(-30cqw, 70cqw) rotate(-24deg); opacity: 0; }
.tl-cover.is-leaving .tl-touch { animation: none; opacity: 0; transition: opacity .3s; }
.tl-cover.is-leaving .tl-card { transform: translate(-6cqw, -30cqw) rotate(0deg) scale(1.35); opacity: 0; }
.tl-cover.is-leaving { pointer-events: none; }

/* ── Invitation ── */
.tl-page { container-type: inline-size; position: relative; animation: tl-in .8s ease both; }
/* Sur ordinateur, l'invitation garde sa forme de carte, au centre */
@media (min-width: 820px) { .tl-root:has(.tl-page) { background: #eadcd3; } .tl-page { max-width: 760px; margin-inline: auto; box-shadow: 0 0 70px #6b463a1f; } }
@keyframes tl-in { from { opacity: 0; } to { opacity: 1; } }
.tl-kicker { font: 400 clamp(.72rem, 3.2cqw, .92rem)/1.5 var(--tl-serif); letter-spacing: .24em; text-transform: uppercase; }
.tl-invite {
  position: relative; overflow: hidden; padding: clamp(2.2rem, 12cqw, 4.5rem) clamp(1.4rem, 7cqw, 3rem) clamp(4rem, 18cqw, 6rem);
  background: radial-gradient(ellipse at 20% 0%, #f0d6cf 0, transparent 55%), linear-gradient(180deg, #e8c7bf 0%, #e1b9b0 100%);
}
.tl-invite::before { content: ''; position: absolute; inset: clamp(.8rem, 4.6cqw, 1.6rem); border: 1px solid #f7e6e1b0; pointer-events: none; }
.tl-invite-art { position: absolute; right: -12cqw; top: 3%; width: min(46cqw, 300px); height: 96%; }
.tl-root[dir='rtl'] .tl-invite-art { right: auto; left: -12cqw; transform: scaleX(-1); }
.tl-invite-copy { position: relative; max-width: 34rem; display: flex; flex-direction: column; gap: clamp(.9rem, 5cqw, 1.6rem); padding-inline: clamp(.6rem, 3cqw, 1.4rem); padding-inline-end: min(20cqw, 9rem); }
.tl-bsd { font: 400 1.1rem/1 var(--tl-hebrew); align-self: flex-start; }
.tl-invite h1 { font: 400 min(25cqw, 7rem, calc(88cqw / var(--tl-unit, 4)))/1 var(--tl-didone); text-transform: uppercase; letter-spacing: -.01em; overflow-wrap: normal; text-wrap: balance; color: var(--tl-ink); }
.tl-text { font-size: clamp(1.15rem, 6cqw, 1.7rem); line-height: 1.4; }
.tl-free { white-space: pre-line; }
.tl-when { display: flex; flex-direction: column; line-height: 1.1; margin-top: .4rem; }
.tl-when em { font-size: clamp(1.4rem, 7.4cqw, 2.1rem); }
.tl-when span { font-size: clamp(2rem, 11cqw, 3.4rem); white-space: nowrap; }
.tl-hebdate { font: 400 clamp(1.05rem, 5cqw, 1.4rem)/1.3 var(--tl-hebrew); align-self: flex-start; }
.tl-where { margin-top: .2rem; }
.tl-down { position: absolute; left: 50%; bottom: clamp(1.8rem, 8cqw, 2.6rem); transform: translateX(-50%); width: 34px; height: 34px; display: grid; place-items: center; animation: tl-bob 2.4s ease-in-out infinite; }
.tl-down svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.6; }
@keyframes tl-bob { 0%, 100% { transform: translate(-50%, 0); } 50% { transform: translate(-50%, 5px); } }

.tl-nav { position: sticky; top: 0; z-index: 10; display: flex; justify-content: center; align-items: center; gap: clamp(.6rem, 6cqw, 2.4rem); padding: .7rem 1rem; padding-inline-end: 4.2rem; background: #fdf8f2f2; border-bottom: 1px solid #e3d3c9; backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.tl-nav a { text-decoration: none; font-size: clamp(1.02rem, 5cqw, 1.35rem); padding: .35rem .2rem; white-space: nowrap; }
.tl-nav a.is-pill { border: 1.5px solid var(--tl-ink); border-radius: 999px; padding: .35rem 1.1rem; transition: background-color .2s, color .2s; }

.tl-garden { position: relative; overflow: hidden; padding: clamp(2.6rem, 14cqw, 5rem) clamp(1.4rem, 9cqw, 3.5rem); background: #f5ece4; }
.tl-garden > * { position: relative; }
.tl-garden-art { position: absolute !important; right: clamp(-1rem, -2cqw, 0rem); top: clamp(1.8rem, 9cqw, 3.5rem); width: min(26cqw, 190px); }
.tl-root[dir='rtl'] .tl-garden-art { right: auto; left: clamp(-1rem, -2cqw, 0rem); transform: scaleX(-1); }
.tl-venue { font: 400 clamp(2.2rem, 11.5cqw, 4rem)/1.02 var(--tl-didone); margin: .9rem 0 1.2rem; max-width: 86%; display: flex; flex-direction: column; color: var(--tl-ink); letter-spacing: -.01em; }
.tl-venue em { font-style: italic; }
.tl-address { font-size: clamp(1.15rem, 6cqw, 1.6rem); }
.tl-links { display: flex; flex-wrap: wrap; gap: .6rem 2rem; margin-top: 1.7rem; }
.tl-link { all: unset; cursor: pointer; font: inherit; font-size: clamp(1.1rem, 5.6cqw, 1.5rem); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .2em; }
.tl-note { font-size: .98rem; opacity: .85; white-space: pre-line; margin-top: .9rem; }
.tl-programme { list-style: none; margin-top: 2.2rem !important; border-top: 1px solid #d8c4b9; }
.tl-programme li { display: grid; grid-template-columns: 5.4rem 1fr; gap: 1rem; padding: 1.7rem 0; border-bottom: 1px solid #d8c4b9; }
.tl-programme time { font-size: clamp(1.15rem, 5.8cqw, 1.5rem); padding-top: .1rem; }
.tl-programme h3 { font: italic 400 clamp(1.3rem, 6.6cqw, 2rem)/1.15 var(--tl-didone); margin-bottom: .5rem; }
.tl-programme p { font-size: clamp(1.1rem, 5.6cqw, 1.45rem); line-height: 1.45; }
.tl-programme .tl-note { font-size: .98rem; margin-top: .4rem; }

.tl-flower { text-align: center; padding: clamp(3rem, 16cqw, 5.5rem) 1.4rem clamp(3rem, 14cqw, 5rem); background: radial-gradient(ellipse at 50% 70%, #f6dcd5 0, transparent 60%), linear-gradient(180deg, #e8c3ba, #eac9c1); overflow: hidden; }
.tl-script { font: italic 400 clamp(2.8rem, 16cqw, 4.6rem)/1.1 var(--tl-didone); color: var(--tl-ink); margin: .5rem 0 1rem; }
.tl-gift { font-size: clamp(1.15rem, 6cqw, 1.65rem); line-height: 1.45; }
.tl-bloom { position: relative; width: min(74cqw, 380px); aspect-ratio: 1; margin: clamp(2rem, 10cqw, 3rem) auto 1.4rem; }
.tl-big-petal { all: unset; pointer-events: none; position: absolute; left: 34%; top: 0; width: 32%; height: 50%; transform-origin: 50% 100%; transform: rotate(var(--tl-a)); cursor: pointer; transition: transform .9s cubic-bezier(.3, .6, .3, 1), opacity .9s; }
.tl-big-petal svg { width: 100%; height: 100%; overflow: visible; pointer-events: none; filter: drop-shadow(0 1px 1.5px #7b4a3f40); }
.tl-big-petal-fill { fill: #e7c0b7; pointer-events: visiblePainted; cursor: pointer; }
.tl-big-petal-rim { fill: none; stroke: #fdf0eb; stroke-width: 4; opacity: .9; }
.tl-big-petal-lines { fill: none; stroke: #b98479; stroke-width: 1.3; stroke-linecap: round; opacity: .8; }
.tl-big-petal:hover .tl-big-petal-fill { fill: #ecc8bf; }
.tl-big-petal:focus-visible { outline: none; }
.tl-big-petal:focus-visible .tl-big-petal-rim { stroke: var(--tl-btn); }
.tl-big-petal.is-gone { transform: rotate(var(--tl-a)) translateY(-60%) rotate(18deg) scale(.9); opacity: 0; pointer-events: none; }
.tl-pearl { position: absolute; left: 50%; top: 50%; width: 20%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fbf1d6 0, #e2c27c 35%, #b8913f 75%, #8c6a2c 100%); box-shadow: 0 3px 8px #6c4b2a55; pointer-events: none; }
.tl-idea { font: italic 400 clamp(1.2rem, 6.2cqw, 1.6rem)/1.45 var(--tl-serif); max-width: 24em; margin: 0 auto !important; min-height: 2.9em; }
.tl-idea-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: .5rem 1.8rem; margin-top: 1rem; }
.tl-idea-actions .tl-link { font-size: clamp(1.05rem, 5cqw, 1.3rem); }

.tl-optional:empty { display: none; }
.tl-optional { background: #f5ece4; padding: 0 1.4rem; }

.tl-reply { background: #f5ece4; padding: clamp(3.2rem, 16cqw, 5rem) clamp(.9rem, 3.6cqw, 1.6rem) clamp(2.4rem, 12cqw, 4rem); }
.tl-reply-card { position: relative; max-width: 36rem; margin: 0 auto; border: 1px solid #d9c2b8; padding: clamp(3.2rem, 15cqw, 4.4rem) clamp(1.2rem, 7cqw, 2.6rem) clamp(1.6rem, 8cqw, 2.6rem); text-align: center; }
.tl-badge { position: absolute; left: 50%; top: 0; width: clamp(4.4rem, 22cqw, 6.2rem); transform: translate(-50%, -50%); }
.tl-reply .tl-script { margin-top: 0; }
.tl-form { text-align: start; }
.tl-form form > p:first-of-type { text-align: center !important; font-size: clamp(1.05rem, 5cqw, 1.3rem) !important; color: var(--tl-ink) !important; margin: .2rem auto 1.4rem !important; }
#tl-garden, #tl-flower, #tl-reply { scroll-margin-top: 4.2rem; }
.tl-form form { background: transparent !important; box-shadow: none !important; border: 0 !important; padding: 0 !important; }
.tl-form label, .tl-form legend { font-family: var(--tl-serif) !important; font-size: clamp(1.02rem, 5cqw, 1.3rem) !important; color: var(--tl-ink) !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 400 !important; }
.tl-form input:not([type='checkbox']):not([type='radio']), .tl-form textarea, .tl-form select {
  background: transparent !important; border: 0 !important; border-bottom: 1px solid #c9ada3 !important; border-radius: 0 !important;
  color: var(--tl-ink) !important; font-family: var(--tl-serif) !important; font-size: 1.2rem !important; box-shadow: none !important; padding-inline: 0 !important;
}
.tl-form input::placeholder, .tl-form textarea::placeholder { color: #a6867d; }
.tl-form button[type='submit'] { background: var(--tl-btn) !important; color: #fdf3ec !important; border: 0 !important; border-radius: 3px !important; font-family: var(--tl-serif) !important; font-size: 1.2rem !important; letter-spacing: 0 !important; text-transform: none !important; padding: 1rem !important; }

.tl-footer { background: var(--tl-btn); color: #fbefe8; text-align: center; padding: clamp(2.6rem, 13cqw, 4rem) 1.4rem clamp(3rem, 15cqw, 4.6rem); display: flex; flex-direction: column; align-items: center; gap: .8rem; }
.tl-footer p:first-child { font: 400 1.15rem/1 var(--tl-hebrew); }
.tl-footer-name { font: italic 400 clamp(2.8rem, 14cqw, 4rem)/1.1 var(--tl-didone); }
.tl-venue, .tl-script, .tl-footer-name, .tl-programme h3, .tl-idea { text-wrap: balance; }
@media (hover: hover) {
  .tl-link:hover, .tl-nav a:not(.is-pill):hover { text-decoration-thickness: 2px; text-underline-offset: .28em; }
  .tl-nav a:not(.is-pill):hover { text-decoration: underline; }
  .tl-nav a.is-pill:hover { background: var(--tl-ink); color: #fdf8f2; }
  .tl-close:hover { text-decoration: underline; }
  .tl-form button[type='submit']:hover { filter: brightness(1.12); }
}
.tl-close { all: unset; cursor: pointer; font: italic 400 1.15rem/1.4 var(--tl-serif); }
.tl-close:focus-visible { outline: 2px solid #fbefe8; outline-offset: 4px; }
.tl-brand { font: 400 .8rem/1 var(--tl-serif); letter-spacing: .4em; margin-top: 1rem !important; opacity: .85; }

.tl-music { position: fixed; z-index: 20; top: max(.8rem, env(safe-area-inset-top)); inset-inline-end: .8rem; }
.iphone-scroll .tl-music { position: sticky; float: right; margin-top: -100%; }
.tl-music button { border: 0 !important; box-shadow: 0 2px 10px #6b463a26; width: 46px !important; height: 46px !important; }

@media (prefers-reduced-motion: reduce) {
  .tl-tulip, .tl-touch, .tl-down, .tl-page { animation: none !important; }
  .tl-root * { transition-duration: 0s !important; }
}
`;
