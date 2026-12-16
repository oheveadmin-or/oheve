/**
 * SceauTemplate — faire-part « Le Sceau de Cire » (style `faire-part-sceau`),
 * proposé aux Bat Mitsva seulement.
 *
 * Ouverture : sur un fond de soie champagne, la carte crème au bord déchiré,
 * fleurs de dentelle perlées et fleurs séchées, fermée par un ruban de soie
 * et un sceau de cire. On touche le sceau, le ruban s'ouvre sur l'invitation :
 * la carte en grand, « La fête » (lieu, douze perles, programme), « Votre
 * sceau » (l'invité choisit sa cire et ses initiales et repart avec un carton
 * souvenir), la réponse, puis le pied de page qui referme l'invitation.
 *
 * Les rubriques vides n'apparaissent pas. Tailles en `cqw` (container
 * queries) : le même code sert dans l'aperçu iPhone du builder.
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
import type { SealColor } from './sceauArt';
import { deckleClip, DriedSprig, LaceCorner, SEAL_TONES, WaxSeal } from './sceauArt';

const STR = {
  fr: {
    locale: 'fr-FR',
    touch: 'Touchez le sceau de cire',
    openAria: (name: string) => `Touchez le sceau de cire pour ouvrir la Bat Mitsva${name ? ` de ${name}` : ''}.`,
    inviteAria: (name: string) => (name ? `Le faire-part de ${name}` : 'Le faire-part'),
    bsd: 'בס״ד',
    help: 'Avec l’aide d’Hachem',
    withParents: 'et ses parents,',
    invite: ['ont la joie de vous inviter', 'à célébrer sa'],
    inviteAlone: ['a la joie de vous inviter', 'à célébrer sa'],
    nav: { party: 'La fête', seal: 'Le sceau', reply: 'Répondre' },
    navLabel: 'Sommaire de l’invitation',
    seeProgramme: 'Voir le programme',
    seeArea: 'Voir le quartier',
    agenda: 'Ajouter à l’agenda',
    timeline: 'Le temps d’une fête',
    keepKicker: 'Un souvenir pour vous',
    keepTitle: 'Votre sceau',
    keepIntro: (letter: string, name: string) => (name && letter ? `Un ${letter} pour ${name}. Et vous, quelles initiales choisirez-vous ?` : 'Et vous, quelles initiales choisirez-vous ?'),
    colorsLabel: 'Couleur de la cire',
    colors: { rose: 'Rose', gold: 'Or', nacre: 'Nacre' } as Record<SealColor, string>,
    initials: 'Vos initiales',
    stamp: 'Apposer mon sceau',
    stamping: 'Un instant…',
    save: 'Enregistrer mon souvenir',
    cardAlt: 'Votre carton souvenir personnalisé',
    cardSouvenir: 'Un souvenir pour vous',
    fileName: (name: string) => `mon-sceau${name ? `-${name}` : ''}.png`,
    reply: 'Je réponds',
    joy: 'בשמחות',
    close: 'Refermer l’invitation',
  },
  he: {
    locale: 'he-IL',
    touch: 'געו בחותם השעווה',
    openAria: (name: string) => `געו בחותם השעווה כדי לפתוח את ההזמנה${name ? ` לבת המצווה של ${name}` : ''}.`,
    inviteAria: (name: string) => (name ? `ההזמנה של ${name}` : 'ההזמנה'),
    bsd: 'בס״ד',
    help: 'בעזרת השם',
    withParents: 'והוריה,',
    invite: ['שמחים להזמינכם', 'לחגוג את'],
    inviteAlone: ['שמחה להזמינכם', 'לחגוג את'],
    nav: { party: 'החגיגה', seal: 'החותם', reply: 'אישור הגעה' },
    navLabel: 'תפריט ההזמנה',
    seeProgramme: 'לתוכנית',
    seeArea: 'לצפייה במפה',
    agenda: 'הוספה ליומן',
    timeline: 'זמן של חגיגה',
    keepKicker: 'מזכרת בשבילכם',
    keepTitle: 'החותם שלכם',
    keepIntro: (letter: string, name: string) => (name && letter ? `${letter}׳ של ${name}. ואתם, אילו אותיות תבחרו?` : 'ואתם, אילו אותיות תבחרו?'),
    colorsLabel: 'צבע השעווה',
    colors: { rose: 'ורוד', gold: 'זהב', nacre: 'פנינה' } as Record<SealColor, string>,
    initials: 'ראשי התיבות שלכם',
    stamp: 'להטביע את החותם',
    stamping: 'רגע…',
    save: 'לשמור את המזכרת',
    cardAlt: 'כרטיס המזכרת האישי שלכם',
    cardSouvenir: 'מזכרת בשבילכם',
    fileName: (name: string) => `hotam${name ? `-${name}` : ''}.png`,
    reply: 'אישור הגעה',
    joy: 'בשמחות',
    close: 'לסגירת ההזמנה',
  },
};
type Strings = (typeof STR)['fr'];

const SEAL_COLORS: SealColor[] = ['rose', 'gold', 'nacre'];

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
    `UID:sceau-${at(minutes)}-${encodeURIComponent(title).length}@oheve`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${at(minutes)}`, `DTEND:${at(minutes + 300)}`, `SUMMARY:${clean(title)}`,
    place ? `LOCATION:${clean(place)}` : '', 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.filter((l, i) => l || i === lines.length - 1).join('\r\n'))}`;
}

/** « La Maison de la Soie » → ['La Maison', 'de la Soie'] (deuxième ligne en italique) */
function splitVenue(name: string): [string, string] {
  const m = name.match(/^(.+?)\s+((?:des|du|de la|de l['’]|de|d['’]|aux|au|à la|à)\s*.+)$/i);
  if (m && m[1].split(/\s+/).length <= 3) return [m[1], m[2]];
  return [name, ''];
}

/** « Lyon 6e » : le « e » / « er » des arrondissements passe en exposant */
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

/** Un prénom composé ne se coupe qu'après son trait d'union (jamais au milieu d'un mot) */
const breakAtHyphen = (text: string) => text.replace(/-/g, '-​');
/** Nombre de lettres du plus long morceau du prénom : règle la taille du titre */
const nameUnit = (text: string) => Math.max(3, ...text.trim().split(/[\s-]+/).map((u) => u.length));
/** Initiales : lettres seulement (latines ou hébraïques), 3 au plus */
const cleanInitials = (raw: string) => Array.from(raw.normalize('NFC').replace(/[^\p{L}]/gu, '').toLocaleUpperCase()).slice(0, 3).join('');
/** Nom de fichier sûr partout : lettres latines sans accents, chiffres et traits d'union */
const asciiName = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const firstLetter = (name: string) => cleanInitials(name).slice(0, 1);

/** Rangée de perles (purement décorative) */
function PearlRow({ count, className }: { count: number; className?: string }) {
  return (
    <span className={className} aria-hidden>
      {Array.from({ length: count }, (_, i) => <span key={i} className="sc-pearl" />)}
    </span>
  );
}

/* ── Carton souvenir dessiné dans un canvas (téléchargeable) ─────────────── */

const LACE_SVG_CSS = `
.sc-lace { fill: #fffaf3; stroke: #d9c8b4; stroke-width: .9; }
.sc-lace.is-inner { fill: #fbf3e8; }
.sc-lace-mesh { fill: none; stroke: #cdb9a3; stroke-width: .5; stroke-linecap: round; opacity: .9; }
.sc-pearl-svg { fill: #efe6da; stroke: #cbb9a3; stroke-width: .5; }
.sc-pearl-shine { fill: #ffffff; opacity: .9; }
.sc-stem { fill: none; stroke: #8a6a44; stroke-width: 1.1; stroke-linecap: round; }
.sc-floret { fill: #fbf4e6; stroke: #cdb79c; stroke-width: .35; }
.sc-floret-heart { fill: #a07a46; }
`;

function svgImage(svg: SVGSVGElement | null): Promise<HTMLImageElement | null> {
  if (!svg) return Promise.resolve(null);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = LACE_SVG_CSS;
  clone.insertBefore(style, clone.firstChild);
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

type Keepsake = { label: string; name: string; line: string; venue: string; initials: string; color: SealColor; he: boolean; souvenir: string };

async function drawKeepsake(k: Keepsake, lace: SVGSVGElement | null): Promise<string> {
  const W = 1080;
  const H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const script = k.he ? "'Frank Ruhl Libre', serif" : "'Pinyon Script', 'Great Vibes', cursive";
  const serif = k.he ? "'Frank Ruhl Libre', serif" : "'EB Garamond', Georgia, serif";
  const didone = k.he ? "'Frank Ruhl Libre', serif" : "'Bodoni Moda', Didot, serif";
  try {
    await Promise.all([
      document.fonts.load(`120px ${script}`),
      document.fonts.load(`40px ${serif}`),
      document.fonts.load(`italic 40px ${serif}`),
      document.fonts.load(`italic 120px ${didone}`),
    ]);
  } catch { /* polices de secours */ }

  // Passe-partout rosé, papier crème, double filet doré
  const mat = ctx.createLinearGradient(0, 0, W, H);
  mat.addColorStop(0, '#e9d2c1');
  mat.addColorStop(0.5, '#f5e8dc');
  mat.addColorStop(1, '#d9bba6');
  ctx.fillStyle = mat;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fdf8ef';
  ctx.fillRect(60, 60, W - 120, H - 120);
  ctx.strokeStyle = '#c4a173';
  ctx.lineWidth = 2;
  ctx.strokeRect(92, 92, W - 184, H - 184);
  ctx.lineWidth = 1;
  ctx.strokeRect(104, 104, W - 208, H - 208);

  const img = await svgImage(lace);
  if (img) {
    ctx.drawImage(img, 70, 70, 300, 330);
    ctx.save();
    ctx.translate(W - 70, H - 70);
    ctx.rotate(Math.PI);
    ctx.drawImage(img, 0, 0, 300, 330);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.direction = k.he ? 'rtl' : 'ltr';
  ctx.fillStyle = '#5c3b2b';
  const cx = W / 2;
  const fit = (text: string, font: (px: number) => string, px: number, max: number) => {
    let size = px;
    ctx.font = font(size);
    while (size > 20 && ctx.measureText(text).width > max) {
      size -= 4;
      ctx.font = font(size);
    }
  };
  const spaced = (s: string) => (k.he ? s : Array.from(s.toLocaleUpperCase()).join(' '));

  fit(spaced(k.label), (s) => `400 ${s}px ${serif}`, 34, W - 360);
  ctx.fillText(spaced(k.label), cx, 250);
  if (k.name) {
    fit(k.name, (s) => `400 ${s}px ${script}`, 170, W - 300);
    ctx.fillText(k.name, cx, 420);
  }
  if (k.line) {
    fit(k.line, (s) => `400 ${s}px ${serif}`, 40, W - 320);
    ctx.fillText(k.line, cx, 500);
  }

  // Le sceau
  const t = SEAL_TONES[k.color];
  const sy = 800;
  ctx.save();
  ctx.translate(cx, sy);
  ctx.shadowColor = 'rgba(80, 50, 30, .28)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 14;
  // Bord de cire irrégulier, lissé (courbes entre les milieux des points)
  const n = 14;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = 220 * (0.94 + 0.05 * Math.sin(i * 2.7) + 0.03 * Math.cos(i * 5.1));
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const mid = (i: number) => {
    const [x1, y1] = pts[i % n];
    const [x2, y2] = pts[(i + 1) % n];
    return [(x1 + x2) / 2, (y1 + y2) / 2];
  };
  ctx.beginPath();
  ctx.moveTo(mid(0)[0], mid(0)[1]);
  for (let i = 1; i <= n; i++) {
    const [cx1, cy1] = pts[i % n];
    const [mx, my] = mid(i);
    ctx.quadraticCurveTo(cx1, cy1, mx, my);
  }
  ctx.closePath();
  const g1 = ctx.createRadialGradient(-70, -80, 20, 0, 0, 240);
  g1.addColorStop(0, t.light);
  g1.addColorStop(0.55, t.mid);
  g1.addColorStop(1, t.dark);
  ctx.fillStyle = g1;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const g2 = ctx.createRadialGradient(40, 50, 10, 0, 0, 170);
  g2.addColorStop(0, t.light);
  g2.addColorStop(0.6, t.mid);
  g2.addColorStop(1, t.dark);
  ctx.beginPath();
  ctx.arc(0, 0, 155, 0, Math.PI * 2);
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = t.light;
  ctx.stroke();
  ctx.setLineDash([5, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.dark;
  ctx.beginPath();
  ctx.arc(0, 0, 138, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = t.ink;
  fit(k.initials, (s) => `italic 400 ${s}px ${didone}`, k.initials.length > 2 ? 120 : 150, 230);
  ctx.textBaseline = 'middle';
  ctx.fillText(k.initials, 0, 8);
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#5c3b2b';
  fit(k.souvenir, (s) => `italic 400 ${s}px ${serif}`, 52, W - 320);
  ctx.fillText(k.souvenir, cx, 1150);
  if (k.venue) {
    fit(k.venue, (s) => `400 ${s}px ${serif}`, 34, W - 340);
    ctx.fillText(k.venue, cx, 1210);
  }
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/* ── Ouverture : carte, ruban et sceau ───────────────────────────────────── */

const CARD_CLIP = deckleClip(5, 30, 1.3);
const PAGE_CLIP = deckleClip(9, 40, 0.9);

function Opening({ label, name, nameHe, weekday, dateText, city, S, leaving, onOpen }: {
  label: string; name: string; nameHe: string; weekday: string; dateText: string; city: string; S: Strings; leaving: boolean; onOpen: () => void;
}) {
  const strand = Array.from({ length: 11 }, (_, i) => {
    const x = i * 3.7;
    const y = 0.06 * (i - 5) * (i - 5) + i * 0.5;
    return <span key={i} className="sc-pearl" style={{ left: `${x}cqw`, top: `${y}cqw` }} />;
  });
  return (
    <div className={`sc-cover${leaving ? ' is-leaving' : ''}`}>
      <button type="button" className="sc-scene" aria-label={S.openAria(name)} onClick={onOpen}>
        <span className="sc-plate" aria-hidden><DriedSprig variant="small" seed={21} className="sc-plate-sprig" /></span>
        <span className="sc-strand" aria-hidden>{strand}</span>
        <span className="sc-card" aria-hidden>
          <span className="sc-card-paper" style={{ clipPath: CARD_CLIP }}>
            <LaceCorner className="sc-corner is-tl" />
            <LaceCorner className="sc-corner is-tr" />
            <LaceCorner className="sc-corner is-bl" />
            <LaceCorner className="sc-corner is-br" />
            <DriedSprig seed={4} className="sc-card-sprig is-tr" />
            <DriedSprig seed={8} className="sc-card-sprig is-bl" />
            <span className="sc-card-top">
              <span className="sc-card-kicker">{label}</span>
              {name ? <span className="sc-card-name" translate="no" style={{ '--sc-unit': nameUnit(name), '--sc-len': Math.max(4, Array.from(name).length) } as CSSProperties}>{breakAtHyphen(name)}</span> : null}
              {nameHe ? <span className="sc-card-he" lang="he" dir="rtl" translate="no">{nameHe}</span> : null}
            </span>
            <span className="sc-card-bottom">
              {weekday ? <em className="sc-card-day">{weekday}</em> : null}
              {dateText ? <span className="sc-card-date">{dateText}</span> : null}
              {city ? <span className="sc-card-city"><Ordinal text={city} /></span> : null}
            </span>
          </span>
        </span>
        <span className="sc-ribbon is-left" aria-hidden />
        <span className="sc-ribbon is-right" aria-hidden />
        <DriedSprig variant="wide" seed={13} className="sc-seal-sprig" />
        <DriedSprig variant="small" seed={19} className="sc-seal-sprig is-low" />
        <WaxSeal className="sc-cover-seal" />
        <DriedSprig seed={17} className="sc-cover-sprig" />
        <span className="sc-touch">{S.touch}</span>
      </button>
    </div>
  );
}

/* ── Votre sceau : cire, initiales, carton souvenir ──────────────────────── */

function SealMaker({ S, he, name, label, line, venue, rootRef }: {
  S: Strings; he: boolean; name: string; label: string; line: string; venue: string; rootRef: React.RefObject<HTMLDivElement>;
}) {
  const letter = firstLetter(name);
  const [color, setColor] = useState<SealColor>('rose');
  const [raw, setRaw] = useState('');
  const [card, setCard] = useState('');
  const [busy, setBusy] = useState(false);
  const initials = cleanInitials(raw) || letter;
  const stale = useRef(0);

  // Le carton ne correspond plus au choix : on le retire
  useEffect(() => { setCard(''); stale.current += 1; }, [color, initials]);

  const stamp = async () => {
    if (busy) return;
    setBusy(true);
    const ticket = stale.current;
    const lace = rootRef.current?.querySelector<SVGSVGElement>('.sc-invite .sc-corner') ?? null;
    const url = await drawKeepsake({ label, name, line, venue, initials: initials || '✦', color, he, souvenir: S.cardSouvenir }, lace);
    setBusy(false);
    if (ticket !== stale.current) return;
    setCard(url);
    window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>('.sc-keep-card')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }));
  };

  const size = initials.length > 2 ? 22 : initials.length > 1 ? 26 : 30;
  return (
    <>
      <div className="sc-keep-seal">
        <WaxSeal color={color} seed={29}>
          <text x="0" y="1" textAnchor="middle" dominantBaseline="central" className="sc-seal-initials" style={{ fontSize: size }}>{initials}</text>
        </WaxSeal>
      </div>
      <div className="sc-colors" role="group" aria-label={S.colorsLabel}>
        {SEAL_COLORS.map((c) => (
          <button key={c} type="button" className="sc-chip" aria-pressed={color === c} onClick={() => setColor(c)}>
            <span className={`sc-chip-dot is-${c}`} aria-hidden />
            {S.colors[c]}
          </button>
        ))}
      </div>
      <label className="sc-initials">
        <span>{S.initials}</span>
        <input
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={letter || '…'}
          maxLength={6}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          name="initiales"
          dir="auto"
        />
      </label>
      <button type="button" className="sc-btn" onClick={stamp} aria-busy={busy}>{busy ? S.stamping : S.stamp}</button>
      <div className="sc-keep-live" aria-live="polite">
      {card ? (
        <figure className="sc-keep-card">
          <img src={card} alt={S.cardAlt} width={1080} height={1440} />
          <figcaption>
            <a className="sc-link" href={card} download={S.fileName(asciiName(name))}>{S.save}</a>
          </figcaption>
        </figure>
      ) : null}
      </div>
    </>
  );
}

/* ── Modèle ───────────────────────────────────────────────────────────────── */

export function SceauTemplate({ site }: WeddingTemplateProps) {
  const he = site.language === 'he';
  const S = STR[he ? 'he' : 'fr'];
  const c = site.content;
  const t = site.theme;

  const label = eventLabel(site.eventType, site.language);
  // Site encore sans prénom (le builder met « Bat Mitsva ») : on n'écrit pas deux fois le mot
  const rawName = coupleNames(site)[0] ?? '';
  const name = rawName.trim().toLocaleLowerCase() === eventLabel(site.eventType, 'fr').toLocaleLowerCase() ? '' : rawName;
  const nameHe = (c?.brideNameHe || c?.groomNameHe || '').trim();
  const shown = he && nameHe ? nameHe : name;

  const date = toDate(site.date?.slice(0, 10));
  const dateText = date ? date.toLocaleDateString(S.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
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

  const eventTitle = [label, shown].filter(Boolean).join(' · ');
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

  const form = site.rsvpForm ?? createDefaultRSVPForm(site.id, label);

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
      window.requestAnimationFrame(() => document.getElementById('sc-title')?.focus({ preventScroll: true }));
    }, quick ? 0 : 1450);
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

  // Barre du navigateur (iPhone, Android) de la couleur de la page
  useEffect(() => {
    if (!isPublicPage()) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = stage === 'open' ? '#e8d9c8' : '#e9dccd';
    return () => { meta.content = before; };
  }, [stage]);

  const hasParty = !!venue || events.length > 0;
  const tabs = [
    hasParty ? { id: 'sc-party', label: S.nav.party } : null,
    { id: 'sc-keepsake', label: S.nav.seal },
    site.sections.rsvp ? { id: 'sc-reply', label: S.nav.reply, pill: true } : null,
  ].filter((x): x is { id: string; label: string; pill?: boolean } => !!x);

  const inviteLines = parents.length || familyText ? S.invite : S.inviteAlone;
  // Isolats bidi : en hébreu, la date et une ville en lettres latines restent chacune dans leur sens
  const keepLine = (he ? [dateText, city] : [city, dateText]).filter(Boolean).map((x) => `\u2068${x}\u2069`).join('  ·  ');

  const vars = {
    '--sc-ink': t.textColor || '#5c3b2b',
    '--sc-btn': t.primaryColor || '#77523b',
    // Polices changées à l'étape « Style » (l'hébreu garde la sienne)
    ...(!he && chosenFont(t, 'fontFamily') ? { '--sc-serif': `${chosenFont(t, 'fontFamily')}, Georgia, serif` } : {}),
    ...(!he && chosenFont(t, 'scriptFontFamily') ? { '--sc-script': `${chosenFont(t, 'scriptFontFamily')}, cursive` } : {}),
  } as CSSProperties;

  return (
    <div className="sc-root" ref={rootRef} dir={he ? 'rtl' : 'ltr'} lang={he ? 'he' : 'fr'} style={vars}>
      <style>{SC_CSS}</style>
      {stage !== 'open' ? (
        <Opening label={label} name={shown} nameHe={he ? '' : nameHe} weekday={weekday} dateText={dateText} city={city} S={S} leaving={stage === 'leaving'} onOpen={open} />
      ) : (
        <main className="sc-page">
          <section className="sc-invite" aria-label={S.inviteAria(shown)}>
            <div className="sc-sheet" style={{ clipPath: PAGE_CLIP }}>
              <LaceCorner className="sc-corner is-tl" />
              <LaceCorner className="sc-corner is-br" />
              <DriedSprig seed={4} className="sc-sheet-sprig is-tr" />
              <DriedSprig seed={8} className="sc-sheet-sprig is-bl" />
              <div className="sc-invite-copy">
                {t.invitation?.bsd !== false ? <p className="sc-bsd" lang="he" dir="rtl">{S.bsd}</p> : null}
                {verse ? <p className="sc-verse" lang="he" dir="rtl">{verse}</p> : null}
                {logo ? (
                  <CoupleLogo
                    svg={tintMonogram(logo, '#5c3b2b', '#fbf5ec')}
                    className="sc-logo"
                    style={{ width: `${Math.round(16 + (12 * (Math.min(320, Math.max(96, c?.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }}
                  />
                ) : null}
                <p className="sc-kicker">{S.help}</p>
                <h1 id="sc-title" tabIndex={-1} translate="no" style={{ '--sc-unit': nameUnit(shown || label) } as CSSProperties}>{breakAtHyphen(shown || label)}</h1>
                <p className="sc-text">
                  {parents.length || familyText ? (
                    <>
                      {familyText || !(thanksText || inviteText) ? <span className="sc-line">{familyText || S.withParents}</span> : null}
                      {parents.map((l, i) => (
                        <span key={i} className="sc-line"><em>{l}{i === parents.length - 1 && !(thanksText || inviteText) ? ',' : ''}</em></span>
                      ))}
                    </>
                  ) : null}
                  {thanksText || inviteText ? null : inviteLines.map((l, i) => <span key={i} className="sc-line">{l}</span>)}
                </p>
                {thanksText ? <p className="sc-text">{thanksText}</p> : null}
                {inviteText ? <p className="sc-text">{inviteText}</p> : null}
                <p className="sc-event">{label}</p>
                {site.mainText?.trim() ? <p className="sc-text sc-free">{site.mainText.trim()}</p> : null}
                {date ? (
                  <p className="sc-when">
                    <em>{weekday}</em>
                    <span>{dateText}</span>
                  </p>
                ) : null}
                {hebrewDate ? <p className="sc-hebdate" lang="he" dir="rtl">{hebrewDate}</p> : null}
                {placeLine.length ? (
                  <p className="sc-kicker sc-where">
                    {placeLine.map((x, i) => (
                      <span key={i}>{i ? ' · ' : ''}<span className="sc-nowrap"><Ordinal text={x} /></span></span>
                    ))}
                  </p>
                ) : null}
                {receptionText ? <p className="sc-text">{receptionText}</p> : null}
                {memorialText ? <p className="sc-text sc-memorial">{memorialText}</p> : null}
              </div>
              {hasParty ? (
                <a className="sc-down" href="#sc-party" aria-label={S.seeProgramme} onClick={navClick('sc-party')}>
                  <svg viewBox="0 0 24 24" aria-hidden><path d="M5 9l7 7 7-7" /></svg>
                </a>
              ) : null}
            </div>
            <WaxSeal className="sc-invite-seal" />
          </section>

          <nav className="sc-nav" aria-label={S.navLabel}>
            {tabs.map((tab) => (
              <a key={tab.id} href={`#${tab.id}`} className={tab.pill ? 'is-pill' : undefined} onClick={navClick(tab.id)}>{tab.label}</a>
            ))}
          </nav>

          {hasParty ? (
            <section className="sc-party" id="sc-party" aria-labelledby="sc-party-title">
              <DriedSprig variant="wide" seed={31} className="sc-party-sprig" />
              {dayMonth ? <p className="sc-kicker">{dayMonth}</p> : null}
              <h2 id="sc-party-title" className="sc-venue">
                {venue?.name ? <>{venueA}{venueB ? <em>{venueB}</em> : null}</> : S.nav.party}
              </h2>
              {venue?.address ? <p className="sc-address"><Ordinal text={venue.address} /></p> : null}
              {mapLink || href ? (
                <div className="sc-links">
                  {mapLink ? <a className="sc-link" href={mapLink} target="_blank" rel="noopener noreferrer">{S.seeArea}</a> : null}
                  {href ? <a className="sc-link" href={href} download="invitation.ics">{S.agenda}</a> : null}
                </div>
              ) : null}
              {venue?.description?.trim() ? <p className="sc-note">{venue.description.trim()}</p> : null}
              {events.length ? (
                <>
                  <PearlRow count={12} className="sc-pearl-row" />
                  <h3 className="sc-script sc-timeline-title">{S.timeline}</h3>
                  <ol className="sc-timeline">
                    {events.map((ev) => {
                      const d = otherDay(ev);
                      const when = prettyTime(ev.time, he);
                      const place = ev.place?.trim() ?? '';
                      return (
                        <li key={ev.id}>
                          <time>{when}</time>
                          <span className="sc-pearl sc-marker" aria-hidden />
                          <div>
                            <h4>{ev.label}</h4>
                            {d ? <p className="sc-note">{capital(d.toLocaleDateString(S.locale, { weekday: 'long', day: 'numeric', month: 'long' }))}</p> : null}
                            {ev.description?.trim() ? <p>{ev.description.trim()}</p> : null}
                            {place ? <p className="sc-note">{place}</p> : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </>
              ) : null}
              {reception && ceremony ? (
                <p className="sc-note sc-reception">{reception.name}{reception.address ? ` · ${reception.address}` : ''}</p>
              ) : null}
              {dressCode ? <p className="sc-note">{dressCode}</p> : null}
            </section>
          ) : null}

          <section className="sc-keep" id="sc-keepsake" aria-labelledby="sc-keep-title">
            <div className="sc-arch">
              <p className="sc-kicker">{S.keepKicker}</p>
              <h2 id="sc-keep-title" className="sc-keep-title">{S.keepTitle}</h2>
              <p className="sc-keep-intro">{S.keepIntro(firstLetter(shown), shown)}</p>
              <SealMaker S={S} he={he} name={shown} label={label} line={keepLine} venue={venue?.name?.trim() || ''} rootRef={rootRef} />
            </div>
          </section>

          <div className="sc-optional">{renderOptionalSections(optional, surface as never)}</div>

          {site.sections.rsvp ? (
            <section className="sc-reply" id="sc-reply" aria-labelledby="sc-reply-title">
              <div className="sc-reply-card">
                <h2 id="sc-reply-title" className="sc-script">{form.title?.trim() || S.reply}</h2>
                <div className="sc-form">
                  <WeddingRSVPForm site={site} form={form} embedded />
                </div>
              </div>
            </section>
          ) : null}

          <footer className="sc-footer">
            <p lang="he" dir="rtl">{S.joy}</p>
            {shown ? <p className="sc-footer-name" translate="no" style={{ '--sc-unit': nameUnit(shown) } as CSSProperties}>{breakAtHyphen(shown)}</p> : null}
            {opening ? <button type="button" className="sc-close" onClick={close}>{S.close}</button> : null}
            <p className="sc-brand">OHEVE</p>
          </footer>
        </main>
      )}

      <div className="sc-music">
        <PublicMusicButton site={site} color="#5c3b2b" background="#fbf5ec" />
      </div>
    </div>
  );
}

export default SceauTemplate;

/* ── Styles (préfixe .sc-) ────────────────────────────────────────────────── */

const SC_CSS = `
.sc-verse { font: 500 clamp(1rem, 5cqw, 1.35rem)/1.4 'Frank Ruhl Libre', 'Times New Roman', serif; text-wrap: balance; }
.sc-logo { display: block; margin: .4rem auto 0; aspect-ratio: 1; max-width: 100%; }
.sc-logo svg { width: 100%; height: 100%; }
.sc-memorial { font-style: italic; opacity: .85; }
.sc-root {
  --sc-serif: 'EB Garamond', 'Cormorant Garamond', Garamond, Georgia, serif;
  --sc-didone: 'Bodoni Moda', 'GFS Didot', Didot, 'Times New Roman', serif;
  --sc-script: 'Pinyon Script', 'Great Vibes', 'Bodoni Moda', cursive;
  --sc-hebrew: 'Frank Ruhl Libre', 'Times New Roman', serif;
  --sc-cream: #fcf7ee; --sc-gold: #c4a173; --sc-brown: #61412e; --sc-taupe: #d6c2b0;
  background: #efe5d9; color: var(--sc-ink); font: 400 1.18rem/1.45 var(--sc-serif);
  min-height: var(--ia-vh, 100svh); -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.sc-root *, .sc-root *::before, .sc-root *::after { box-sizing: border-box; }
.sc-root p, .sc-root h1, .sc-root h2, .sc-root h3, .sc-root h4, .sc-root ol, .sc-root figure { margin: 0; padding: 0; }
.sc-root a { color: inherit; }
.sc-root a:focus-visible, .sc-root button:focus-visible, .sc-root input:focus-visible { outline: 2px solid var(--sc-btn); outline-offset: 4px; }
.sc-root h1:focus { outline: none; }
.sc-root sup { font-size: .6em; vertical-align: .55em; line-height: 0; }
.sc-root[dir='rtl'] :is(p, h1, h2, h3, h4, span, em) { unicode-bidi: plaintext; }
.sc-root[dir='rtl'] { --sc-serif: 'Frank Ruhl Libre', 'Times New Roman', serif; --sc-didone: 'Frank Ruhl Libre', 'Times New Roman', serif; --sc-script: 'Frank Ruhl Libre', 'Times New Roman', serif; }
.sc-line { display: block; }
.sc-nowrap { white-space: nowrap; }
${LACE_SVG_CSS}
.sc-lace, .sc-lace-mesh { vector-effect: non-scaling-stroke; }
.sc-corner, .sc-card-sprig, .sc-sheet-sprig, .sc-cover-sprig, .sc-seal-sprig, .sc-party-sprig, .sc-plate-sprig { overflow: visible; filter: drop-shadow(0 1px 1.2px #7a5a3a33); }
.sc-pearl { display: block; width: 3.2cqw; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle at 34% 30%, #fff 0 12%, #f3ebe1 30%, #dcd0c2 70%, #b9aa98 100%); box-shadow: 0 .3cqw .6cqw #6b4e3240; }

/* ── Ouverture ── */
.sc-cover {
  position: relative; min-height: var(--ia-vh, 100svh); overflow: hidden; display: flex; justify-content: center;
  background:
    linear-gradient(120deg, transparent 0 18%, #ffffff7a 26%, transparent 36%),
    linear-gradient(64deg, transparent 0 46%, #ffffff5c 56%, transparent 66%),
    linear-gradient(150deg, #dccbb8 0%, #efe4d6 28%, #f6efe5 50%, #e8dccd 76%, #f2e9de 100%);
}
.sc-scene {
  all: unset; position: relative; display: block; cursor: pointer; container-type: inline-size;
  width: min(100%, calc(var(--ia-vh, 100svh) * .58)); aspect-ratio: 500 / 860; align-self: center;
}
.sc-scene:focus-visible { outline: 2px solid var(--sc-btn); outline-offset: -6px; }
.sc-plate { position: absolute; left: -15cqw; top: -24cqw; width: 46cqw; aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle at 60% 60%, #fdf8ef 0 55%, #f4ead9 100%); box-shadow: inset 0 0 0 1.1cqw #d6ae6b, inset 0 0 0 1.5cqw #f3dcae, 0 2cqw 4cqw #6b4e3230; transition: transform 1s, opacity .8s; }
.sc-plate-sprig { position: absolute; left: 38%; top: 50%; width: 44%; transform: rotate(-24deg); }
.sc-strand { position: absolute; right: -3cqw; top: 2cqw; width: 40cqw; height: 12cqw; transition: transform 1s, opacity .8s; }
.sc-strand .sc-pearl { position: absolute; }
.sc-card { position: absolute; left: 7cqw; top: 14cqw; width: 86cqw; aspect-ratio: 430 / 660; transform: rotate(-2deg); background: linear-gradient(160deg, #eedbcc, #d8b9a4 50%, #ecd6c6); box-shadow: 0 3cqw 6cqw #5a3c2633, 0 .4cqw .8cqw #5a3c2626; container-type: inline-size; transition: transform 1.2s cubic-bezier(.6, 0, .25, 1) .35s, opacity .6s .85s; }
.sc-card-paper { position: absolute; inset: 4%; background: radial-gradient(ellipse at 40% 30%, #fffcf6 0, #f8f0e3 70%), #f8f0e3; box-shadow: inset 0 0 3cqi #d8c3a933; }
.sc-corner { position: absolute; width: 50%; }
.sc-corner.is-tl { left: -5%; top: -4%; }
.sc-corner.is-tr { right: -5%; top: -4%; transform: scaleX(-1); }
.sc-corner.is-bl { left: -5%; bottom: -4%; transform: scaleY(-1); }
.sc-corner.is-br { right: -5%; bottom: -4%; transform: rotate(180deg); }
.sc-card-sprig { position: absolute; width: 22%; }
.sc-card-sprig.is-tr { right: 3%; top: 14%; transform: scaleX(-1) rotate(-18deg); }
.sc-card-sprig.is-bl { left: 2%; bottom: 3%; width: 18%; transform: rotate(16deg); }
.sc-card-top, .sc-card-bottom { position: absolute; left: 14%; right: 14%; display: flex; flex-direction: column; align-items: center; text-align: center; color: var(--sc-ink); }
.sc-card-top { top: 15%; }
.sc-card-bottom { bottom: 12%; gap: 1.2cqi; }
.sc-card-kicker { font: 400 4.2cqi/1.2 var(--sc-serif); letter-spacing: .24em; text-transform: uppercase; }
.sc-card-name { font: 400 min(22cqi, calc(100cqi / var(--sc-unit, 4)))/1.1 var(--sc-script); margin-top: 3cqi; overflow-wrap: normal; text-wrap: balance; max-width: 100%; }
.sc-root[dir='rtl'] .sc-card-name { font-size: min(20cqi, calc(118cqi / var(--sc-len, 4))); font-weight: 500; white-space: nowrap; }
.sc-card-he { font: 400 6.4cqi/1.2 var(--sc-hebrew); margin-top: .6cqi; }
.sc-card-day { font: italic 400 7cqi/1.1 var(--sc-serif); }
.sc-card-date { font: 400 10cqi/1.1 var(--sc-serif); white-space: nowrap; }
.sc-card-city { font: 400 4.2cqi/1.2 var(--sc-serif); letter-spacing: .26em; text-transform: uppercase; margin-top: 2.4cqi; }
.sc-ribbon { position: absolute; top: 76cqw; height: 18cqw; width: 54cqw; background:
  repeating-linear-gradient(93deg, #ffffff00 0 .7cqw, #ffffff1f .7cqw .9cqw, #ffffff00 .9cqw 1.6cqw),
  linear-gradient(180deg, #d3a28e 0%, #ebc6b4 14%, #f7dfd2 28%, #deb19e 46%, #efcdbd 60%, #f8e2d7 74%, #e2b6a3 88%, #c9937f 100%);
  box-shadow: 0 1.2cqw 2.4cqw #5a3c2638; transition: transform 1s cubic-bezier(.6, 0, .3, 1) .15s, opacity .8s .3s; }
.sc-ribbon::after { content: ''; position: absolute; top: 0; bottom: 0; width: 2.4cqw; background: repeating-linear-gradient(0deg, #e9c3b2 0 .35cqw, transparent .35cqw .8cqw); }
.sc-ribbon.is-left { left: -4cqw; transform: rotate(-4deg); transform-origin: 100% 50%; }
.sc-ribbon.is-left::after { left: -2.2cqw; }
.sc-ribbon.is-right { left: 50cqw; transform: rotate(-4deg); transform-origin: 0% 50%; }
.sc-ribbon.is-right::after { right: -2.2cqw; }
.sc-cover-seal { position: absolute; left: 38cqw; top: 73.5cqw; width: 24cqw; filter: drop-shadow(0 1.4cqw 1.8cqw #4a2c1e55); transition: transform .8s cubic-bezier(.5, 0, .3, 1), opacity .6s .2s; animation: sc-pulse 3.2s ease-in-out infinite; }
.sc-seal-emblem path { fill: currentColor; opacity: .55; }
.sc-seal-emblem path:first-child { fill: none; stroke: currentColor; stroke-width: 1.4; }
.sc-seal-sprig { position: absolute; left: 59cqw; top: 61cqw; width: 24cqw; transform: rotate(-42deg); transition: opacity .5s; }
.sc-seal-sprig.is-low { left: 9cqw; top: 97cqw; width: 15cqw; transform: rotate(164deg); }
.sc-cover-sprig { position: absolute; right: -6cqw; top: 141cqw; width: 26cqw; transform: rotate(16deg); transition: opacity .6s; }
.sc-touch { position: absolute; left: 0; right: 0; top: 151cqw; margin-inline: auto; width: max-content; font: italic 400 5.4cqw/1.2 var(--sc-serif); color: var(--sc-ink); border-bottom: 1px solid currentColor; padding-bottom: .4cqw; animation: sc-breathe 3s ease-in-out infinite; }
@keyframes sc-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
@keyframes sc-breathe { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
.sc-cover.is-leaving { pointer-events: none; }
.sc-cover.is-leaving .sc-cover-seal { animation: none; transform: translateY(-14cqw) scale(.7) rotate(-28deg); opacity: 0; }
.sc-cover.is-leaving .sc-seal-sprig, .sc-cover.is-leaving .sc-touch { animation: none; opacity: 0; }
.sc-cover.is-leaving .sc-ribbon.is-left { transform: translateX(-70cqw) rotate(-10deg); opacity: 0; }
.sc-cover.is-leaving .sc-ribbon.is-right { transform: translateX(70cqw) rotate(2deg); opacity: 0; }
.sc-cover.is-leaving .sc-plate { transform: translate(-20cqw, -20cqw); opacity: 0; }
.sc-cover.is-leaving .sc-strand { transform: translate(20cqw, -10cqw); opacity: 0; }
.sc-cover.is-leaving .sc-cover-sprig { opacity: 0; }
.sc-cover.is-leaving .sc-card { transform: translateY(-4cqw) rotate(0deg) scale(1.12); opacity: 0; }

/* ── Invitation ── */
.sc-page { container-type: inline-size; position: relative; animation: sc-in .8s ease both; background: #fbf6ec; }
@media (min-width: 820px) { .sc-root:has(.sc-page) { background: linear-gradient(150deg, #d8c5b1, #efe4d6 45%, #dccab6); } .sc-page { max-width: 760px; margin-inline: auto; box-shadow: 0 0 70px #5a3c2626; } }
@keyframes sc-in { from { opacity: 0; } to { opacity: 1; } }
.sc-kicker { font: 400 clamp(.72rem, 3.2cqw, .92rem)/1.5 var(--sc-serif); letter-spacing: .24em; text-transform: uppercase; }
.sc-invite { position: relative; padding: clamp(1.6rem, 9cqw, 3.4rem) clamp(.8rem, 5cqw, 2.4rem) clamp(2.6rem, 12cqw, 4rem); background:
  linear-gradient(120deg, transparent 0 20%, #ffffff66 30%, transparent 42%),
  linear-gradient(160deg, #d6c1aa 0%, #ecdfcf 40%, #e2d0bc 100%); }
.sc-sheet { position: relative; background: radial-gradient(ellipse at 50% 20%, #fffcf6 0, #f8f0e3 75%); padding: clamp(3.2rem, 18cqw, 6rem) clamp(1.2rem, 9cqw, 3.4rem) clamp(4.4rem, 22cqw, 7rem); box-shadow: 0 1rem 2.4rem #5a3c2622; overflow: hidden; }
.sc-sheet .sc-corner { width: min(40cqw, 270px); }
.sc-sheet .sc-corner.is-tl { left: -4cqw; top: -3cqw; }
.sc-sheet .sc-corner.is-br { right: -4cqw; bottom: -3cqw; }
.sc-sheet-sprig { position: absolute; width: min(17cqw, 130px); }
.sc-sheet-sprig.is-tr { right: 1cqw; top: 2cqw; transform: scaleX(-1); }
.sc-sheet-sprig.is-bl { left: 0; bottom: 0; }
.sc-root[dir='rtl'] .sc-corner.is-tl { left: auto; right: -4cqw; transform: scaleX(-1); }
.sc-root[dir='rtl'] .sc-corner.is-br { right: auto; left: -4cqw; transform: rotate(180deg) scaleX(-1); }
.sc-invite-copy { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(.7rem, 4cqw, 1.3rem); }
.sc-bsd { font: 400 1.1rem/1 var(--sc-hebrew); }
.sc-invite h1 { font: 400 min(26cqw, 8rem, calc(100cqw / var(--sc-unit, 4)))/1.1 var(--sc-script); overflow-wrap: normal; text-wrap: balance; color: var(--sc-ink); margin: .2rem 0 -.2rem; padding-inline: .2em; }
.sc-root[dir='rtl'] .sc-invite h1 { font-weight: 500; }
.sc-root[dir='rtl'] :is(.sc-kicker, .sc-card-kicker, .sc-card-city) { letter-spacing: .06em; }
.sc-text { font-size: clamp(1.15rem, 6cqw, 1.7rem); line-height: 1.38; }
.sc-free { white-space: pre-line; }
.sc-event { font: 400 clamp(2.2rem, 12cqw, 3.6rem)/1.1 var(--sc-didone); letter-spacing: .01em; }
.sc-when { display: flex; flex-direction: column; line-height: 1.1; margin-top: .4rem; }
.sc-when em { font-size: clamp(1.5rem, 8cqw, 2.3rem); }
.sc-when span { font-size: clamp(2rem, 11cqw, 3.4rem); text-wrap: balance; }
.sc-hebdate { font: 400 clamp(1.05rem, 5cqw, 1.4rem)/1.3 var(--sc-hebrew); }
.sc-where { margin-top: .2rem; }
.sc-down { position: absolute; left: 50%; bottom: clamp(1.4rem, 7cqw, 2.4rem); width: 44px; height: 44px; margin-left: -22px; display: grid; place-items: center; animation: sc-bob 2.4s ease-in-out infinite; }
.sc-down svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.6; }
@keyframes sc-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(5px); } }
.sc-invite-seal { position: absolute; left: 50%; bottom: clamp(.3rem, 2cqw, 1rem); width: clamp(4.4rem, 20cqw, 6.6rem); transform: translateX(-50%); filter: drop-shadow(0 .5rem .7rem #4a2c1e44); }

.sc-nav { position: sticky; top: 0; z-index: 10; display: flex; justify-content: center; align-items: center; gap: clamp(.4rem, 6cqw, 2.6rem); padding: .75rem 1rem; padding-inline-end: 4.4rem; background: var(--sc-brown); color: #fbf3e6; }
.sc-nav a { text-decoration: none; font: italic 400 clamp(1.08rem, 5.4cqw, 1.4rem)/1.2 var(--sc-serif); padding: .45rem .3rem; white-space: nowrap; }
.sc-nav a.is-pill { border: 1px solid #fbf3e699; border-radius: 999px; padding: .45rem 1.1rem; transition: background-color .2s, color .2s; }

.sc-party { position: relative; overflow: hidden; text-align: center; padding: clamp(2.8rem, 15cqw, 5rem) clamp(1rem, 6cqw, 3.4rem) clamp(3rem, 14cqw, 5rem); background: #fbf6ec; }
.sc-party > * { position: relative; }
.sc-party-sprig { position: absolute !important; left: -4cqw; top: -2cqw; width: min(26cqw, 200px); transform: rotate(18deg); opacity: .9; }
.sc-root[dir='rtl'] .sc-party-sprig { left: auto; right: -3cqw; transform: scaleX(-1) rotate(18deg); }
.sc-venue { font: 400 clamp(2.2rem, 11.5cqw, 4.2rem)/1.04 var(--sc-didone); margin: 1rem auto 1.2rem; display: flex; flex-direction: column; color: var(--sc-ink); text-wrap: balance; }
.sc-venue em { font-style: italic; }
.sc-address { font-size: clamp(1.15rem, 6cqw, 1.6rem); }
.sc-links { display: flex; justify-content: center; flex-wrap: wrap; gap: .6rem 2.2rem; margin-top: 1.7rem; }
.sc-link { all: unset; cursor: pointer; font: inherit; font-size: clamp(1.1rem, 5.6cqw, 1.5rem); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .22em; padding-block: .3rem; }
.sc-note { font-size: 1rem; opacity: .85; white-space: pre-line; margin-top: .9rem !important; }
.sc-pearl-row { display: flex; justify-content: center; gap: .15rem; margin: clamp(2.6rem, 14cqw, 4rem) auto 0; }
.sc-pearl-row .sc-pearl { width: clamp(14px, 4.2cqw, 24px); }
.sc-script { font: 400 clamp(2.4rem, 12.5cqw, 4.4rem)/1.25 var(--sc-script); color: var(--sc-ink); text-wrap: balance; }
.sc-root[dir='rtl'] .sc-script { font-style: italic; font-weight: 500; }
.sc-timeline-title { margin: clamp(1.6rem, 9cqw, 2.6rem) 0 clamp(1.2rem, 7cqw, 2.2rem); }
.sc-timeline { --sc-tcol: clamp(3.9rem, 17cqw, 5.6rem); list-style: none; text-align: start; position: relative; max-width: 34rem; margin: 0 auto !important; }
.sc-timeline li { position: relative; display: grid; grid-template-columns: var(--sc-tcol) 1.5rem 1fr; column-gap: .75rem; padding-bottom: clamp(1.6rem, 8cqw, 2.4rem); }
.sc-timeline li::before { content: ''; position: absolute; inset-inline-start: calc(var(--sc-tcol) + .75rem + .75rem - .5px); top: 1.2rem; bottom: 0; width: 1px; background: #cdb69a; }
.sc-timeline li:last-child::before { display: none; }
.sc-keep-live { width: 100%; display: flex; justify-content: center; }
.sc-timeline time { font-variant-numeric: tabular-nums; font-size: clamp(1.12rem, 5.6cqw, 1.6rem); line-height: 1.2; white-space: nowrap; }
.sc-marker { width: 1.5rem !important; margin-top: .1rem; position: relative; z-index: 1; }
.sc-timeline h4 { font: italic 400 clamp(1.5rem, 7.6cqw, 2.2rem)/1.15 var(--sc-serif); margin-bottom: .4rem; text-wrap: balance; }
.sc-timeline p { font-size: clamp(1.1rem, 5.6cqw, 1.4rem); line-height: 1.5; }
.sc-timeline .sc-note { font-size: .98rem; margin-top: .3rem !important; }

.sc-keep { background: var(--sc-taupe); padding: clamp(3rem, 15cqw, 5rem) clamp(.9rem, 5cqw, 2.4rem); }
.sc-arch { max-width: 34rem; margin: 0 auto; background: var(--sc-cream); border-radius: 999px 999px 0 0 / clamp(9rem, 44cqw, 15rem) clamp(9rem, 44cqw, 15rem) 0 0; box-shadow: inset 0 0 0 .5rem var(--sc-cream), inset 0 0 0 calc(.5rem + 1px) var(--sc-gold), inset 0 0 0 calc(.5rem + 4px) var(--sc-cream), inset 0 0 0 calc(.5rem + 5px) #c4a17399, 0 1rem 2rem #5a3c2622; padding: clamp(5rem, 26cqw, 8rem) clamp(1.4rem, 8cqw, 3rem) clamp(2.2rem, 10cqw, 3rem); text-align: center; display: flex; flex-direction: column; align-items: center; }
.sc-keep-title { font: italic 400 clamp(2.6rem, 14cqw, 4.2rem)/1.1 var(--sc-didone); margin: 1rem 0 1rem !important; }
.sc-keep-intro { font-size: clamp(1.1rem, 5.6cqw, 1.45rem); line-height: 1.45; max-width: 22em; text-wrap: balance; }
.sc-keep-seal { width: clamp(9rem, 48cqw, 15rem); margin: clamp(1.6rem, 8cqw, 2.6rem) auto; filter: drop-shadow(0 .8rem 1rem #4a2c1e40); }
.sc-keep-seal svg { display: block; width: 100%; overflow: visible; }
.sc-seal-initials { font-family: var(--sc-didone); font-style: italic; fill: currentColor; letter-spacing: -.02em; }
.sc-root[dir='rtl'] .sc-seal-initials { font-style: normal; font-weight: 500; }
.sc-colors { display: flex; justify-content: center; flex-wrap: wrap; gap: .7rem; }
.sc-chip { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: .5rem; min-height: 44px; padding: 0 1.15rem; border: 1px solid #b59c86; border-radius: 999px; font: 400 clamp(1.05rem, 5cqw, 1.25rem)/1 var(--sc-serif); transition: background-color .2s; }
.sc-chip[aria-pressed='true'] { background: #ead2c2; border-color: var(--sc-ink); }
.sc-chip-dot { width: .8rem; height: .8rem; border-radius: 50%; box-shadow: inset 0 0 0 1px #0000001f; }
.sc-chip-dot.is-rose { background: radial-gradient(circle at 35% 30%, #e8b9a6, #a86b58); }
.sc-chip-dot.is-gold { background: radial-gradient(circle at 35% 30%, #f6d38f, #b37d32); }
.sc-chip-dot.is-nacre { background: radial-gradient(circle at 35% 30%, #fff, #cfc2b3); }
.sc-initials { display: flex; flex-direction: column; align-items: center; gap: .3rem; margin-top: 1.6rem; font-size: clamp(1.02rem, 5cqw, 1.2rem); }
.sc-initials input { all: unset; width: min(12rem, 60cqw); text-align: center; font: 400 1.6rem/1.4 var(--sc-serif); letter-spacing: .3em; border-bottom: 1px solid #b59c86; padding: .3rem 0 .3rem .3em; }
.sc-root[dir='rtl'] .sc-initials input { padding: .3rem .3em .3rem 0; }
.sc-initials input::placeholder { color: #a8917e; }
.sc-btn { all: unset; cursor: pointer; box-sizing: border-box; width: 100%; max-width: 22rem; margin-top: 1.6rem; min-height: 3.4rem; display: grid; place-items: center; border-radius: 999px; background: var(--sc-btn); color: #fcf4e8; font: 400 clamp(1.1rem, 5.4cqw, 1.3rem)/1.2 var(--sc-serif); padding: .8rem 1.4rem; transition: filter .2s; }
.sc-btn[aria-busy='true'] { cursor: progress; opacity: .8; }
.sc-keep-card { margin-top: 2rem !important; width: 100%; max-width: 22rem; animation: sc-in .6s ease both; }
.sc-keep-card img { display: block; width: 100%; height: auto; box-shadow: 0 .8rem 1.6rem #5a3c2633; }
.sc-keep-card figcaption { margin-top: 1rem; }
.sc-keep-card .sc-link { font-style: italic; }

.sc-optional:empty { display: none; }
.sc-optional { background: #fbf6ec; padding: 0 1.4rem; }

.sc-reply { background: #efe3d4; padding: clamp(3rem, 15cqw, 5rem) clamp(.8rem, 4cqw, 1.6rem); }
.sc-reply-card { max-width: 36rem; margin: 0 auto; background: var(--sc-cream); box-shadow: inset 0 0 0 .55rem var(--sc-cream), inset 0 0 0 calc(.55rem + 1px) #c4a173aa, inset 0 0 0 calc(.55rem + 4px) var(--sc-cream), inset 0 0 0 calc(.55rem + 5px) #c4a17366, 0 1rem 2rem #5a3c261c; padding: clamp(2.4rem, 12cqw, 3.6rem) clamp(1.4rem, 8cqw, 3rem) clamp(2rem, 10cqw, 3rem); text-align: center; }
.sc-form { text-align: start; margin-top: .6rem; }
.sc-form form > p:first-of-type { text-align: center !important; font-size: clamp(1.1rem, 5.4cqw, 1.35rem) !important; color: var(--sc-ink) !important; margin: .2rem auto 1.6rem !important; }
#sc-party, #sc-keepsake, #sc-reply { scroll-margin-top: 4rem; }
.sc-form form { background: transparent !important; box-shadow: none !important; border: 0 !important; padding: 0 !important; }
.sc-form label, .sc-form legend { font-family: var(--sc-serif) !important; font-size: clamp(1.05rem, 5.2cqw, 1.3rem) !important; color: var(--sc-ink) !important; letter-spacing: 0 !important; text-transform: none !important; font-weight: 400 !important; }
.sc-form input:not([type='checkbox']):not([type='radio']), .sc-form textarea, .sc-form select {
  background: transparent !important; border: 0 !important; border-bottom: 1px solid #b9a28d !important; border-radius: 0 !important;
  color: var(--sc-ink) !important; font-family: var(--sc-serif) !important; font-size: 1.2rem !important; box-shadow: none !important; padding-inline: 0 !important;
}
.sc-form input::placeholder, .sc-form textarea::placeholder { color: #a8917e; }
.sc-form [role='radiogroup'] { gap: .6rem !important; flex-wrap: wrap; }
.sc-form [role='radiogroup'] label { position: relative; flex: 1 1 9rem; justify-content: center; text-align: center; min-height: 3rem; border: 1px solid #b59c86; border-radius: 999px; padding: .6rem 1rem !important; cursor: pointer; transition: background-color .2s; margin: 0 !important; }
.sc-form [role='radiogroup'] label:has(input:checked) { background: #ecd6c4; border-color: var(--sc-ink); }
.sc-form [role='radiogroup'] label:has(input:focus-visible) { outline: 2px solid var(--sc-btn); outline-offset: 3px; }
.sc-form [role='radiogroup'] input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.sc-form button[type='submit'] { background: var(--sc-btn) !important; color: #fcf4e8 !important; border: 0 !important; border-radius: 999px !important; font-family: var(--sc-serif) !important; font-size: 1.25rem !important; letter-spacing: 0 !important; text-transform: none !important; padding: 1rem !important; }

.sc-footer { background: var(--sc-brown); color: #fbf1e3; text-align: center; padding: clamp(2.6rem, 13cqw, 4rem) 1.4rem clamp(3rem, 15cqw, 4.6rem); display: flex; flex-direction: column; align-items: center; gap: .7rem; }
.sc-footer p:first-child { font: 400 1.15rem/1 var(--sc-hebrew); }
.sc-footer-name { font: 400 min(16cqw, 4.4rem, calc(84cqw / var(--sc-unit, 4)))/1.2 var(--sc-script); text-wrap: balance; }
.sc-close { all: unset; cursor: pointer; font: italic 400 1.15rem/1.4 var(--sc-serif); padding: .5rem; }
.sc-close:focus-visible { outline: 2px solid #fbf1e3 !important; outline-offset: 2px; }
.sc-brand { font: 400 .8rem/1 var(--sc-serif); letter-spacing: .4em; margin-top: 1rem !important; opacity: .85; }
@media (hover: hover) {
  .sc-link:hover { text-decoration-thickness: 2px; }
  .sc-nav a:not(.is-pill):hover { text-decoration: underline; text-underline-offset: .25em; }
  .sc-nav a.is-pill:hover { background: #fbf3e6; color: var(--sc-brown); }
  .sc-chip:hover { background: #f3e4d8; }
  .sc-btn:hover, .sc-form button[type='submit']:hover { filter: brightness(1.12); }
  .sc-close:hover { text-decoration: underline; }
}

.sc-music { position: fixed; z-index: 20; top: max(.6rem, env(safe-area-inset-top)); inset-inline-end: .8rem; }
.iphone-scroll .sc-music { position: sticky; float: right; margin-top: -100%; }
.sc-music button { border: 0 !important; box-shadow: 0 2px 10px #4a2c1e33; width: 46px !important; height: 46px !important; }

@media (prefers-reduced-motion: reduce) {
  .sc-cover-seal, .sc-touch, .sc-down, .sc-page, .sc-keep-card { animation: none !important; }
  .sc-root * { transition-duration: 0s !important; transition-delay: 0s !important; }
}
`;
