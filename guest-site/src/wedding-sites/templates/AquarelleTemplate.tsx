/**
 * AquarelleTemplate — modèle « Faire-part Aquarelle » (mariage, Bat Mitsva).
 *
 * Déroulé :
 *  1. Écran d'accueil plein écran : cadre de frises fleuries, logo hébreu en
 *     aquarelle, prénoms, date et bouton ovale « Ouvrir l'invitation ».
 *  2. L'invitation : une colonne de papier encadrée de tiges fleuries, une
 *     barre en haut (logo · un onglet par événement · Répondre · עברית/Français),
 *     le compte à rebours dessous, puis le faire-part (ב״ה, titre orné, verset
 *     en arc, familles, prénoms + prénoms hébreux, illustration, date, lieu,
 *     Waze / agenda), une page par autre événement, la réponse et la signature.
 *  3. Une liane pousse le long de la marge gauche au fil du défilement.
 *
 * Tout est dessiné ici (SVG / CSS) : aucune image d'un autre site.
 * Couleurs : celles du thème (fond, texte, couleur principale = bouton et
 * musique, couleur secondaire = logo).
 */
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { JewishWeddingEvent, WeddingSite, WeddingTemplateProps } from '../types';
import { parseEventDate, parseEventTime, sortEventsChronologically, weddingYear } from '../utils/eventOrder';
import { directionsLinks } from '../utils/directions';
import { weddingPlaces } from '../utils/places';
import { shade, withAlpha } from '../themes/InvitationTheme';
import { HebrewVerseArc } from '../components/HebrewVerseArc';
import { isWeddingEvent, mainEventLabel } from '../utils/eventType';
import { WeddingRSVPForm } from '@guest/rsvp/WeddingRSVPForm';
import { createDefaultRSVPForm } from '@guest/rsvp/types';
import { getFamilyColumns, PublicMusicButton, renderOptionalSections } from './templateParts';
import { coupleNames, hebrewLogoText, prefersReducedMotion, useCountdown } from './invitationParts';

/* ── Textes de l'interface (le bouton עברית / Français bascule) ───────────── */

const STR = {
  fr: {
    open: "Ouvrir l'invitation",
    answer: 'Répondre',
    answerTitle: 'Votre réponse',
    blessing: 'Avec la bénédiction de leurs parents et grands-parents',
    blessingOne: 'Avec la bénédiction de ses parents et grands-parents',
    place: 'Lieu',
    at: 'À',
    the: 'Le',
    waze: 'Voir sur Waze',
    agenda: "Ajouter à l'agenda",
    browser: 'Ou ouvrir la carte dans le navigateur',
    affection: 'Avec toute notre affection',
    units: ['J', 'H', 'M', 'S'],
    toggle: 'עברית',
    bsd: 'ב״ה',
    countdown: 'Compte à rebours',
    top: 'Haut de page',
    nav: 'Invitation',
  },
  he: {
    open: 'לפתיחת ההזמנה',
    answer: 'אישור הגעה',
    answerTitle: 'אישור הגעה',
    blessing: 'בברכת ההורים והסבים',
    blessingOne: 'בברכת ההורים והסבים',
    place: 'מקום',
    at: 'בשעה',
    the: '',
    waze: 'ניווט בווייז',
    agenda: 'הוספה ליומן',
    browser: 'או לפתוח את המפה בדפדפן',
    affection: 'באהבה רבה',
    units: ['ימים', 'שעות', 'דקות', 'שניות'],
    toggle: 'Français',
    bsd: 'ב״ה',
    countdown: 'ספירה לאחור',
    top: 'לראש העמוד',
    nav: 'הזמנה',
  },
};
type Strings = (typeof STR)['fr'];

/**
 * Version hébraïque des libellés d'événements laissés tels que proposés par
 * le builder (« Le Henné », « Mairie »…). Un libellé personnalisé par le
 * couple reste tel quel : on ne traduit jamais un texte libre.
 */
const HE_EVENT_LABELS: [RegExp, string][] = [
  [/^henn[ée]$/, 'חינה'],
  [/^mairie$/, 'טקס אזרחי'],
  [/^chabbat hatan$/, 'שבת חתן'],
  [/^houppa( (&|et) c[ée]r[ée]monie)?$/, 'חופה'],
  [/^brunch$/, 'בראנץ׳'],
  [/^sheva berakhot$/, 'שבע ברכות'],
  [/^pool party$/, 'פול פארטי'],
  [/^au revoir des invit[ée]s$/, 'פרידה מהאורחים'],
];

function eventLabelIn(label: string, lang: 'fr' | 'he', site: WeddingSite): string {
  if (lang !== 'he' || site.language === 'he') return label;
  const key = label.trim().toLowerCase().replace(/^(la|le|les|l['’])\s*/, '');
  if (!key) return label;
  if (key === mainEventLabel(site.eventType, 'fr').toLowerCase()) return mainEventLabel(site.eventType, 'he');
  return HE_EVENT_LABELS.find(([re]) => re.test(key))?.[1] ?? label;
}

/** Date + heure de la cérémonie en heure locale, pour le compte à rebours */
function countdownTarget(site: WeddingSite): string {
  const day = site.date?.slice(0, 10) ?? '';
  const m = /^(\d{1,2}):(\d{2})/.exec(site.time ?? '');
  return m ? `${day}T${m[1].padStart(2, '0')}:${m[2]}` : `${day}T00:00`;
}

/** Remonte en haut de l'invitation (fenêtre, ou écran du téléphone dans l'aperçu du builder) */
function scrollToStart(el: HTMLElement | null) {
  let p = el?.parentElement ?? null;
  while (p && p !== document.body) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) {
      p.scrollTop = 0;
      return;
    }
    p = p.parentElement;
  }
  window.scrollTo(0, 0);
}

/** Largeur de l'invitation (pétales sur les côtés seulement en écran large) */
function useWidth(ref: { current: HTMLElement | null }): number {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** Verset proposé par défaut pour un mariage quand aucun n'a été choisi */
const DEFAULT_VERSE = 'קול ששון וקול שמחה קול חתן וקול כלה';

/* ── Couleurs ─────────────────────────────────────────────────────────────── */

const DEFAULTS = { paper: '#F6EFDF', ink: '#5C1F19', button: '#7A2B22', logo: '#C8733A' };
/** Palette des fleurs (fixe : elle fait le décor) */
const FLORA = { red: '#C9483A', pink: '#E4A79C', orange: '#E08A3C', cream: '#F3DDB4', leaf: '#7E8A58', leafDark: '#5F6B40', gold: '#D2A55A' };

function tokens(site: WeddingSite) {
  const t = site.theme;
  const paper = t.backgroundColor || DEFAULTS.paper;
  const ink = t.textColor || DEFAULTS.ink;
  return {
    paper,
    ink,
    button: t.primaryColor || DEFAULTS.button,
    logo: t.secondaryColor || DEFAULTS.logo,
    band: shade(paper, -0.06),
    field: shade(paper, 0.45),
    hair: withAlpha(ink, 0.22),
  };
}
type Tk = ReturnType<typeof tokens>;

/* ── Utilitaires ──────────────────────────────────────────────────────────── */

function prettyTime(raw?: string): string {
  const min = parseEventTime(raw);
  if (min === null) return raw?.trim() ?? '';
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

/** Date reconnue → Date (midi local), sinon null */
function eventDate(raw: string | undefined, fallbackYear?: number): Date | null {
  const key = parseEventDate(raw, fallbackYear);
  if (!key || key < 10000000) return null;
  return new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100, 12);
}

function longDate(d: Date | null, lang: 'fr' | 'he'): string {
  if (!d) return '';
  return d.toLocaleDateString(lang === 'he' ? 'he-IL' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function splitPlace(place: string): { name: string; address: string } {
  const i = place.indexOf(',');
  if (i < 0) return { name: place.trim(), address: '' };
  return { name: place.slice(0, i).trim(), address: place.slice(i + 1).trim() };
}

const svgUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** « YYYYMMDDTHHMMSS » (heure locale flottante) pour l'agenda */
function icsStamp(d: Date, minutes: number): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`;
}

/* ── Décor dessiné ────────────────────────────────────────────────────────── */

/** Petite fleur à n pétales (SVG brut, pour les frises en data URI) */
function flowerSvg(cx: number, cy: number, r: number, n: number, color: string, heart: string): string {
  let s = '';
  for (let k = 0; k < n; k++) {
    const a = (360 / n) * k;
    s += `<ellipse cx="${cx}" cy="${cy - r * 0.55}" rx="${r * 0.42}" ry="${r * 0.6}" fill="${color}" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.26}" fill="${heart}"/>`;
}
const leafSvg = (x: number, y: number, a: number, l = 6, color: string = FLORA.leaf) =>
  `<ellipse cx="${x}" cy="${y}" rx="${l}" ry="${l * 0.38}" fill="${color}" transform="rotate(${a} ${x} ${y})"/>`;

/** Frise horizontale (haut et bas) : fleur rouge, feuillage, orange, fleurette crème */
function topTile(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="24" viewBox="0 0 64 24">` +
    leafSvg(8, 9, -30) + leafSvg(8, 15, 30) + leafSvg(24, 9, 30) + leafSvg(24, 15, -30) +
    flowerSvg(16, 12, 7.5, 4, FLORA.red, FLORA.gold) +
    leafSvg(40, 8, -20, 5, FLORA.leafDark) + leafSvg(40, 16, 20, 5, FLORA.leafDark) +
    `<circle cx="34" cy="12" r="4.2" fill="${FLORA.orange}"/><circle cx="33" cy="10.6" r="1.1" fill="#F4B377"/>` +
    flowerSvg(52, 12, 5.5, 5, FLORA.cream, FLORA.orange) +
    leafSvg(60, 12, 0, 3.5) +
    `</svg>`
  );
}

/** Frise verticale (côtés) : tige, feuilles, étoile rose, bouton rouge, lys crème */
function sideTile(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="96" viewBox="0 0 22 96">` +
    `<line x1="11" y1="0" x2="11" y2="96" stroke="${FLORA.leaf}" stroke-width="1.1"/>` +
    leafSvg(6, 10, -55, 6) + leafSvg(16, 10, 55, 6) + leafSvg(6, 20, -55, 5.5) + leafSvg(16, 20, 55, 5.5) +
    flowerSvg(11, 33, 6.5, 6, FLORA.pink, FLORA.gold) +
    leafSvg(6, 46, -50, 6, FLORA.leafDark) + leafSvg(16, 46, 50, 6, FLORA.leafDark) +
    `<path d="M11 64 C 6 60, 6 54, 11 50 C 16 54, 16 60, 11 64 Z" fill="${FLORA.red}"/>` +
    `<path d="M11 60 L 8 54 M11 60 L 14 54" stroke="${FLORA.leafDark}" stroke-width="0.8"/>` +
    leafSvg(6, 72, -55, 5.5) + leafSvg(16, 72, 55, 5.5) +
    `<path d="M11 90 C 5 86, 4 80, 8 78 C 9 82, 10 84, 11 85 C 12 84, 13 82, 14 78 C 18 80, 17 86, 11 90 Z" fill="${FLORA.cream}" stroke="${FLORA.gold}" stroke-width="0.5"/>` +
    `</svg>`
  );
}

/** Croisillons fins du cadre intérieur */
function latticeTile(ink: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 15 15">` +
    [0, 5, 10].flatMap((x) => [0, 5, 10].map((y) =>
      `<path d="M${x} ${y} l5 5 M${x + 5} ${y} l-5 5" stroke="${withAlpha(ink, 0.28)}" stroke-width="0.45"/><circle cx="${x + 2.5}" cy="${y + 2.5}" r="0.8" fill="${FLORA.pink}"/>`)).join('') +
    `</svg>`
  );
}

/** Fleur (composant) pour les ornements des titres et la liane */
function Bloom({ size, petals = 5, color, heart = FLORA.gold, style }: { size: number; petals?: number; color: string; heart?: string; style?: CSSProperties }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="-10 -10 20 20" style={{ display: 'block', flex: 'none', ...style }}>
      {Array.from({ length: petals }, (_, k) => (
        <ellipse key={k} cx="0" cy="-5" rx="3.6" ry="5" fill={color} transform={`rotate(${(360 / petals) * k})`} />
      ))}
      <circle r="2.3" fill={heart} />
    </svg>
  );
}

function Sprig({ flip }: { flip?: boolean }) {
  return (
    <svg aria-hidden width="18" height="13" viewBox="0 0 26 18" style={{ display: 'block', flex: 'none', transform: flip ? 'scaleX(-1)' : undefined }}>
      <path d="M2 9 H 24" stroke={FLORA.leaf} strokeWidth="0.9" />
      <ellipse cx="9" cy="5" rx="5" ry="2" fill={FLORA.leaf} transform="rotate(-35 9 5)" />
      <ellipse cx="9" cy="13" rx="5" ry="2" fill={FLORA.leaf} transform="rotate(35 9 13)" />
      <ellipse cx="17" cy="6" rx="4" ry="1.7" fill={FLORA.leafDark} transform="rotate(-30 17 6)" />
    </svg>
  );
}

/** Titre orné : « 🌿 ✿ — ❀ La Houppa ❀ — ✿ 🌿 » */
function OrnateTitle({ children, id }: { children: ReactNode; id?: string }) {
  const side = (flip: boolean) => (
    <span className="aq-orn" aria-hidden style={{ flexDirection: flip ? 'row-reverse' : 'row' }}>
      <Sprig flip={flip} />
      <Bloom size={10} color={FLORA.cream} heart={FLORA.orange} />
      <span className="aq-orn-line" />
      <Bloom size={17} color={FLORA.red} petals={5} />
    </span>
  );
  return (
    <h2 className="aq-title" id={id}>
      {side(false)}
      <span className="aq-title-text">{children}</span>
      {side(true)}
    </h2>
  );
}

/** Logo hébreu en aquarelle : lettres entrelacées, dégradé terre cuite */
function WatercolorLogo({ site, tk, size, className }: { site: WeddingSite; tk: Tk; size: string; className?: string }) {
  const c = tk.logo;
  return (
    <div aria-hidden className={`aq-logo ${className ?? ''}`} dir="rtl" lang="he" style={{ fontSize: size }}>
      <span
        style={{
          backgroundImage: `linear-gradient(160deg, ${shade(c, 0.45)} 0%, ${c} 30%, ${shade(c, -0.25)} 52%, ${shade(c, 0.2)} 70%, ${shade(c, -0.35)} 100%)`,
        }}
      >
        {hebrewLogoText(site)}
      </span>
    </div>
  );
}

/** Étoile de David (signature) */
function StarOfDavid({ color }: { color: string }) {
  return (
    <svg aria-hidden width="34" height="34" viewBox="-12 -12 24 24" style={{ display: 'block', margin: '0 auto' }}>
      <path d="M0 -10 L8.66 5 L-8.66 5 Z" fill={withAlpha(color, 0.75)} />
      <path d="M0 10 L8.66 -5 L-8.66 -5 Z" fill={withAlpha(shade(color, 0.25), 0.75)} />
    </svg>
  );
}

/** Houppa dessinée (quand aucune photo du lieu n'a été ajoutée) */
function HouppaArt() {
  const leaves = (x: number, y: number, n: number, spread: number) =>
    Array.from({ length: n }, (_, k) => (
      <ellipse key={`${x}-${y}-${k}`} cx={x + (k % 2 ? spread : -spread) * ((k % 3) + 1) * 0.4} cy={y + k * 9} rx="7" ry="3" fill={k % 3 ? FLORA.leaf : FLORA.leafDark} transform={`rotate(${k % 2 ? 30 : -30} ${x} ${y + k * 9})`} opacity="0.85" />
    ));
  return (
    <svg aria-hidden viewBox="0 0 320 210" className="aq-houppa-art">
      <defs>
        <linearGradient id="aq-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F8F1E2" />
          <stop offset="1" stopColor="#EADFC4" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="196" rx="150" ry="12" fill="#E3D3B2" opacity="0.7" />
      <path d="M20 170 C 80 150, 120 160, 160 152 C 210 144, 250 160, 300 150 L300 190 L20 190 Z" fill="url(#aq-sky)" />
      <path d="M30 168 C 70 150, 100 158, 130 150" stroke={FLORA.leaf} strokeWidth="1" fill="none" opacity="0.5" />
      {/* Poteaux */}
      {[88, 232].map((x) => (
        <rect key={x} x={x - 2.5} y="58" width="5" height="128" rx="2" fill="#B98C5A" />
      ))}
      {/* Voile */}
      <path d="M70 58 C 120 76, 200 76, 250 58 L 250 66 C 200 88, 120 88, 70 66 Z" fill="#FBF6EC" stroke="#E8DCC6" />
      <path d="M86 64 C 78 110, 96 150, 82 186" stroke="#F4ECDD" strokeWidth="9" fill="none" opacity="0.95" />
      <path d="M234 64 C 242 110, 224 150, 238 186" stroke="#F4ECDD" strokeWidth="9" fill="none" opacity="0.95" />
      {/* Guirlande */}
      {leaves(78, 50, 6, 6)}
      {leaves(242, 50, 6, 6)}
      {[104, 130, 160, 190, 216].map((x, k) => (
        <g key={x} transform={`translate(${x} ${55 + (k % 2) * 4})`}>
          <ellipse cx="-6" cy="0" rx="7" ry="3" fill={FLORA.leaf} transform="rotate(-20)" />
          <ellipse cx="6" cy="1" rx="7" ry="3" fill={FLORA.leafDark} transform="rotate(20)" />
          <g transform="scale(0.55)">
            {Array.from({ length: 5 }, (_, j) => (
              <ellipse key={j} cx="0" cy="-5" rx="3.6" ry="5" fill={k % 2 ? FLORA.cream : '#FFFFFF'} transform={`rotate(${72 * j})`} />
            ))}
            <circle r="2.2" fill={FLORA.gold} />
          </g>
        </g>
      ))}
      {/* Bouquets au pied */}
      {[84, 236].map((x) => (
        <g key={`b${x}`} transform={`translate(${x} 180)`}>
          <ellipse cx="-10" cy="2" rx="10" ry="4" fill={FLORA.leaf} />
          <ellipse cx="10" cy="2" rx="10" ry="4" fill={FLORA.leafDark} />
          {[-9, 0, 9].map((dx) => (
            <g key={dx} transform={`translate(${dx} ${-4 + Math.abs(dx) * 0.3}) scale(0.7)`}>
              {Array.from({ length: 5 }, (_, j) => (
                <ellipse key={j} cx="0" cy="-5" rx="3.6" ry="5" fill="#FFFFFF" transform={`rotate(${72 * j})`} />
              ))}
              <circle r="2" fill={FLORA.gold} />
            </g>
          ))}
        </g>
      ))}
      {/* Cyprès et olivier */}
      <path d="M276 150 C 268 120, 272 80, 280 60 C 288 80, 292 120, 284 150 Z" fill={FLORA.leafDark} opacity="0.75" />
      <circle cx="42" cy="118" r="20" fill={FLORA.leaf} opacity="0.55" />
      <circle cx="58" cy="108" r="16" fill={FLORA.leaf} opacity="0.45" />
      <rect x="47" y="124" width="4" height="40" fill="#9A7A55" opacity="0.7" />
    </svg>
  );
}

/* ── Liane qui pousse au défilement ───────────────────────────────────────── */

function useScrollProgress(): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setP(1);
      return;
    }
    let raf = 0;
    const read = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      setP(Math.min(1, Math.max(0, window.scrollY / max)));
    };
    const on = () => {
      if (!raf) raf = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);
  return p;
}

/** Liane : une tige qui ondule, des feuilles et des fleurettes, une orange au bout */
function Vine({ progress }: { progress: number }) {
  // Une « vague » toutes les 260 px, sur une hauteur relative (viewBox étirée)
  const d = 'M10 0 C 16 40, 4 80, 10 120 S 16 200, 10 240 S 4 320, 10 360 S 16 440, 10 480 S 4 560, 10 600 S 16 680, 10 720 S 4 800, 10 840 S 16 920, 10 960 S 4 1000, 10 1000';
  const shown = 0.08 + progress * 0.92;
  const deco = [0.06, 0.13, 0.21, 0.3, 0.38, 0.47, 0.55, 0.63, 0.72, 0.8, 0.88];
  return (
    <div className="aq-vine" aria-hidden>
      <svg viewBox="0 0 20 1000" preserveAspectRatio="none" className="aq-vine-svg">
        <path d={d} pathLength={1} stroke={FLORA.leafDark} strokeWidth="1" fill="none" vectorEffect="non-scaling-stroke" strokeDasharray="1" strokeDashoffset={1 - shown} />
      </svg>
      {deco.map((y, k) =>
        y < shown ? (
          <span key={y} className="aq-vine-dot" style={{ top: `${y * 100}%`, left: k % 2 ? 1 : 9 }}>
            {k % 3 === 0 ? (
              <Bloom size={9} color={k % 2 ? FLORA.pink : FLORA.cream} heart={FLORA.gold} />
            ) : (
              <svg width="12" height="7" viewBox="0 0 12 7">
                <ellipse cx="6" cy="3.5" rx="5.5" ry="2.4" fill={FLORA.leaf} transform={`rotate(${k % 2 ? -25 : 25} 6 3.5)`} />
              </svg>
            )}
          </span>
        ) : null,
      )}
      <span className="aq-vine-tip" style={{ top: `${shown * 100}%` }}>
        <svg width="18" height="18" viewBox="0 0 18 18">
          <ellipse cx="12" cy="4" rx="4.5" ry="1.8" fill={FLORA.leaf} transform="rotate(-30 12 4)" />
          <circle cx="8" cy="10" r="5.2" fill={FLORA.orange} />
          <circle cx="6.4" cy="8.4" r="1.3" fill="#F6BC84" />
        </svg>
      </span>
    </div>
  );
}

/* ── Pétales qui tombent sur les côtés (grand écran) ──────────────────────── */

const PETALS: [number, number, number, number, string][] = [
  // [côté %, taille, durée s, délai s, couleur]
  [4, 14, 19, 0, FLORA.cream], [9, 10, 23, -8, FLORA.red], [3, 12, 21, -14, FLORA.orange],
  [94, 14, 20, -3, FLORA.cream], [90, 11, 24, -11, FLORA.red], [96, 12, 22, -17, FLORA.pink],
];
function Petals() {
  return (
    <div className="aq-petals" aria-hidden>
      {PETALS.map(([x, s, dur, delay, color], k) => (
        <span key={k} style={{ left: `${x}%`, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
          <Bloom size={s} color={color} heart={FLORA.gold} />
        </span>
      ))}
    </div>
  );
}

/* ── Compte à rebours (bandeau) ───────────────────────────────────────────── */

function CountBand({ iso, S }: { iso: string; S: Strings }) {
  const c = useCountdown(iso);
  if (!c.valid || c.past || c.done) return null;
  const v = [c.d, c.h, c.m, c.s];
  return (
    <div className="aq-count" role="timer" aria-live="off" aria-label={S.countdown}>
      {v.map((n, i) => (
        <span key={i} className="aq-count-cell">
          {i ? <span className="aq-count-dot">·</span> : null}
          <b>{i ? String(n).padStart(2, '0') : n}</b>
          <i>{S.units[i]}</i>
        </span>
      ))}
    </div>
  );
}

/* ── Agenda ───────────────────────────────────────────────────────────────── */

function AgendaButton({ title, date, minutes, place, S }: { title: string; date: Date | null; minutes: number | null; place: string; S: Strings }) {
  const [open, setOpen] = useState(false);
  if (!date) return null;
  const start = icsStamp(date, minutes ?? 18 * 60);
  const end = icsStamp(date, (minutes ?? 18 * 60) + 300);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Oheve//Invitation//FR', 'BEGIN:VEVENT',
    `UID:${start}-${Math.abs(title.length * 7919)}@oheve`, `DTSTART:${start}`, `DTEND:${end}`,
    `SUMMARY:${title.replace(/[,;]/g, ' ')}`, place ? `LOCATION:${place.replace(/[,;]/g, ' ')}` : '', 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}${place ? `&location=${encodeURIComponent(place)}` : ''}`;
  return (
    <div className="aq-agenda">
      <button type="button" className="aq-pill" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {S.agenda}
      </button>
      {open ? (
        <div className="aq-agenda-menu">
          <a href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`} download="invitation.ics" onClick={() => setOpen(false)}>
            Apple / Outlook (.ics)
          </a>
          <a href={google} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            Google Agenda
          </a>
        </div>
      ) : null}
    </div>
  );
}

function PlaceBlock({ name, address, wazeUrl, googleMapsUrl, title, date, minutes, S }: { name: string; address: string; wazeUrl?: string; googleMapsUrl?: string; title: string; date: Date | null; minutes: number | null; S: Strings }) {
  const q = [name, address].filter(Boolean).join(', ');
  const links = directionsLinks(q, googleMapsUrl, wazeUrl);
  if (!q) return null;
  return (
    <>
      <hr className="aq-rule" />
      <p className="aq-label">{S.place}</p>
      {name ? <p className="aq-venue">{name}</p> : null}
      {address ? <p className="aq-address">{address}</p> : null}
      <hr className="aq-rule" />
      <div className="aq-actions">
        {links.google ? (
          <a className="aq-pill" href={links.google} target="_blank" rel="noopener noreferrer">
            Google Maps
          </a>
        ) : null}
        {links.waze ? (
          <a className="aq-pill" href={links.waze} target="_blank" rel="noopener noreferrer">
            Waze
          </a>
        ) : null}
        <AgendaButton title={title} date={date} minutes={minutes} place={q} S={S} />
      </div>
    </>
  );
}

/* ── Prénoms hébreux avec initiale enluminée ──────────────────────────────── */

/**
 * « שרה רוחלה » avec la 1re lettre en grand. Tout reste dans UN seul bloc
 * dir="rtl" : l'initiale est ainsi toujours à droite du mot (le bug de la
 * référence : l'initiale posée en dehors du texte hébreu atterrissait à gauche
 * de « רה », ce qui se lisait « רה־ש »).
 */
function HebrewName({ name, tk }: { name: string; tk: Tk }) {
  const v = name.trim();
  if (!v) return <span className="aq-he-name" />;
  const first = Array.from(v)[0];
  const rest = v.slice(first.length);
  return (
    <span className="aq-he-name" dir="rtl" lang="he">
      <span className="aq-he-ini" style={{ color: tk.logo }}>{first}</span>
      {rest}
    </span>
  );
}

/* ── Pages ────────────────────────────────────────────────────────────────── */

type Section = { id: string; tab: string; ev?: JewishWeddingEvent };

function MainSection({ site, tk, S, lang, title }: { site: WeddingSite; tk: Tk; S: Strings; lang: 'fr' | 'he'; title: string }) {
  const names = coupleNames(site);
  const wedding = isWeddingEvent(site.eventType);
  const columns = getFamilyColumns(site);
  const texts = site.content?.invitationTexts ?? {};
  const pick = (t?: { fr: string; he?: string }) => (lang === 'he' && t?.he?.trim() ? t.he.trim() : t?.fr?.trim() ?? '');
  const verse = site.content?.hebrewQuote?.trim() || (wedding ? DEFAULT_VERSE : '');
  const heNames = names.length > 1
    ? [site.content?.brideNameHe ?? '', site.content?.groomNameHe ?? '']
    : [site.content?.brideNameHe || site.content?.groomNameHe || ''];
  const date = eventDate(site.date?.slice(0, 10));
  const time = /^\d{1,2}:\d{2}/.test(site.time ?? '') ? site.time.slice(0, 5).replace(':', 'h') : '';
  const minutes = parseEventTime(site.time);
  const { ceremony, reception } = weddingPlaces(site);
  // Pas de photo du lieu sur ce modèle : l'illustration de la houppa
  const venuePhoto = '';
  const familyText = site.content?.texts?.familyText?.trim();
  const dateLine = longDate(date, lang);

  return (
    <section id="aq-main" className="aq-section">
      {site.theme.invitation?.bsd !== false ? (
        <p className="aq-bsd" lang="he" dir="rtl">
          {S.bsd}
        </p>
      ) : null}
      <OrnateTitle>{title}</OrnateTitle>
      {verse ? (
        <div className="aq-verse">
          <HebrewVerseArc text={verse} color={tk.ink} font="'Frank Ruhl Libre', 'Noto Serif Hebrew', serif" width={340} rx={150} ry={92} maxFontSize={19} minFontSize={12} maxSpread={1.6} />
        </div>
      ) : null}
      {columns.length ? (
        <>
          <p className="aq-blessing">{familyText || (names.length > 1 ? S.blessing : S.blessingOne)}</p>
          <div className={`aq-families${columns.length === 1 ? ' is-one' : ''}`}>
            {columns.slice(0, 2).map((col, i) => (
              <div key={i} className="aq-family-col">
                {col.lines.map((l, j) => (
                  <p key={j}>{l}</p>
                ))}
              </div>
            ))}
          </div>
        </>
      ) : null}
      {pick(texts.thanks) ? <p className="aq-joy">{pick(texts.thanks)}</p> : null}

      {names.length ? (
        <div className="aq-couple">
          <h1 className="aq-names">
            <span className="aq-name-col">
              <b>{names[0]}</b>
            </span>
            {names[1] ? (
              <>
                <span className="aq-amp">&amp;</span>
                <span className="aq-name-col">
                  <b>{names[1]}</b>
                </span>
              </>
            ) : null}
          </h1>
          {heNames.some((n) => n.trim()) ? (
            <div className={`aq-he-row${names[1] ? '' : ' is-one'}`}>
              {heNames.map((n, i) => (
                <HebrewName key={i} name={n} tk={tk} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {pick(texts.invitation) ? <p className="aq-italic">{pick(texts.invitation)}</p> : null}

      <div className="aq-illus">
        {venuePhoto ? <img src={venuePhoto} alt="" loading="lazy" decoding="async" /> : <HouppaArt />}
      </div>

      {dateLine ? <p className="aq-date">{S.the ? `${S.the} ${dateLine}` : dateLine}</p> : null}
      {time ? <p className="aq-time">{lang === 'he' ? `${S.at} ${time.replace('h', ':')}` : `${S.at} ${time}`}</p> : null}

      {ceremony ? (
        <PlaceBlock
          name={ceremony.name}
          address={ceremony.address}
          wazeUrl={ceremony.wazeUrl}
          googleMapsUrl={ceremony.googleMapsUrl}
          title={`${title} · ${names.join(' & ')}`}
          date={date}
          minutes={minutes}
          S={S}
        />
      ) : null}
      {pick(texts.reception) ? <p className="aq-italic aq-big">{pick(texts.reception)}</p> : null}
      {reception ? (
        <PlaceBlock name={reception.name} address={reception.address} wazeUrl={reception.wazeUrl} googleMapsUrl={reception.googleMapsUrl} title={names.join(' & ')} date={date} minutes={minutes} S={S} />
      ) : null}
      {site.mainText?.trim() ? <p className="aq-italic">{site.mainText.trim()}</p> : null}
      {pick(texts.memorial) ? <p className="aq-memorial">{pick(texts.memorial)}</p> : null}
      {pick(texts.dressCode) ? <p className="aq-memorial">{pick(texts.dressCode)}</p> : null}
    </section>
  );
}

function EventSection({ ev, site, S, lang }: { ev: JewishWeddingEvent; site: WeddingSite; S: Strings; lang: 'fr' | 'he' }) {
  const date = eventDate(ev.date, weddingYear(site.date));
  const time = prettyTime(ev.time);
  const place = splitPlace(ev.place ?? '');
  const dateLine = longDate(date, lang) || ev.date?.trim() || '';
  return (
    <section id={`aq-${ev.id}`} className="aq-section">
      <OrnateTitle>{eventLabelIn(ev.label, lang, site)}</OrnateTitle>
      {ev.description?.trim() ? <p className="aq-body">{ev.description.trim()}</p> : null}
      {dateLine ? <p className="aq-date">{S.the && date ? `${S.the} ${dateLine}` : dateLine}</p> : null}
      {time ? <p className="aq-time">{/^\d/.test(time) ? `${S.at} ${lang === 'he' ? time.replace('h', ':') : time}` : time}</p> : null}
      <PlaceBlock name={place.name} address={place.address} wazeUrl={ev.wazeUrl} googleMapsUrl={ev.googleMapsUrl} title={`${eventLabelIn(ev.label, lang, site)} · ${coupleNames(site).join(' & ')}`} date={date} minutes={parseEventTime(ev.time)} S={S} />
    </section>
  );
}

/* ── Template ─────────────────────────────────────────────────────────────── */

export function AquarelleTemplate({ site }: WeddingTemplateProps) {
  const tk = tokens(site);
  const [lang, setLang] = useState<'fr' | 'he'>(site.language === 'he' ? 'he' : 'fr');
  const S = STR[lang];
  const opening = site.theme.invitation?.opening !== false;
  const [stage, setStage] = useState<'cover' | 'leaving' | 'open'>(opening ? 'cover' : 'open');
  const progress = useScrollProgress();
  const rootRef = useRef<HTMLDivElement>(null);

  const names = coupleNames(site);
  const wedding = isWeddingEvent(site.eventType);
  const events = (site.content?.jewishEvents ?? []).filter((e) => e.enabled);
  const houppa = events.find((e) => e.type === 'houppa');
  const mainTitle = houppa?.label?.trim() ? eventLabelIn(houppa.label.trim(), lang, site) : mainEventLabel(site.eventType, lang);
  const others = sortEventsChronologically<JewishWeddingEvent>(events.filter((e) => e !== houppa), (e) => e.date, (e) => e.time, weddingYear(site.date));
  const sections: Section[] = [
    { id: 'aq-main', tab: mainTitle.replace(/^(la|le|les|l['’])\s*/i, '') },
    ...others.map((ev) => ({ id: `aq-${ev.id}`, tab: eventLabelIn(ev.label, lang, site).replace(/^(la|le|les|l['’])\s*/i, ''), ev })),
  ];
  const tabs = [...sections.map((s) => ({ id: s.id, label: s.tab })), ...(site.sections.rsvp ? [{ id: 'aq-rsvp', label: S.answer }] : [])];
  const [active, setActive] = useState(tabs[0]?.id ?? '');
  const tabKey = tabs.map((t) => t.id).join('|');
  useEffect(() => {
    if (stage !== 'open' || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: '-40% 0px -55% 0px' },
    );
    tabs.forEach((t) => {
      const el = document.getElementById(t.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabKey, stage]);

  const delegated: WeddingSite = useMemo(
    () => ({ ...site, sections: { ...site.sections, program: false, rsvp: false, location: false, jewishSection: false, hero: false, qrCode: false, gallery: false } }),
    [site],
  );
  const surface = () => ({ background: tk.field, border: `1px solid ${tk.hair}`, borderRadius: 14, boxShadow: 'none', padding: '1.4rem 1.1rem' });
  const baseForm = useMemo(
    () => site.rsvpForm ?? createDefaultRSVPForm(site.id, wedding ? undefined : mainEventLabel(site.eventType)),
    [site.rsvpForm, site.id, wedding, site.eventType],
  );
  // Bouton עברית / Français : le formulaire de réponse suit la langue choisie
  const rsvpSite = useMemo(() => (lang === site.language ? site : { ...site, language: lang }), [site, lang]);
  const form = useMemo(
    () => (lang === site.language ? baseForm : { ...baseForm, events: baseForm.events.map((e) => ({ ...e, label: eventLabelIn(e.label, lang, site) })) }),
    [baseForm, lang, site],
  );
  const wide = useWidth(rootRef) >= 760;

  const openInvitation = () => {
    if (stage !== 'cover') return;
    // L'invité a pu faire défiler l'accueil : l'invitation s'ouvre toujours en haut
    scrollToStart(rootRef.current);
    if (prefersReducedMotion()) {
      setStage('open');
      return;
    }
    setStage('leaving');
    window.setTimeout(() => setStage('open'), 1100);
  };

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });

  const vars = {
    '--aq-paper': tk.paper,
    '--aq-ink': tk.ink,
    '--aq-band': tk.band,
    '--aq-field': tk.field,
    '--aq-hair': tk.hair,
    '--aq-btn': tk.button,
    '--aq-top': svgUri(topTile()),
    '--aq-side': svgUri(sideTile()),
    '--aq-lattice': svgUri(latticeTile(tk.ink)),
  } as CSSProperties;

  return (
    <div ref={rootRef} className={`aq-root aq-stage-${stage}`} dir={lang === 'he' ? 'rtl' : 'ltr'} lang={lang} style={vars}>
      <style>{AQ_CSS}</style>
      {wide ? <Petals /> : null}

      {/* 1. Accueil */}
      {stage !== 'open' ? (
        <div className="aq-cover" role="dialog" aria-label={S.open}>
          <div className="aq-cover-frame" aria-hidden>
            <span className="aq-band aq-band-top" />
            <span className="aq-band aq-band-bottom" />
            <span className="aq-strip aq-strip-l" />
            <span className="aq-strip aq-strip-r" />
            <span className="aq-lattice" />
          </div>
          <div className="aq-cover-body">
            <WatercolorLogo site={site} tk={tk} size="clamp(4.6rem, 22cqw, 8rem)" className="aq-cover-logo" />
            {names.length ? (
              <p className="aq-cover-names">
                {names[0]}
                {names[1] ? (
                  <>
                    {' '}
                    <span className="aq-amp">&amp;</span> {names[1]}
                  </>
                ) : null}
              </p>
            ) : null}
            {site.date ? (
              <p className="aq-cover-date">{new Date(`${site.date.slice(0, 10)}T12:00:00`).toLocaleDateString(lang === 'he' ? 'he-IL' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            ) : null}
            <button type="button" className="aq-open" onClick={openInvitation}>
              <span aria-hidden>◆</span>
              <span>{S.open}</span>
              <span aria-hidden>◆</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* 2. Invitation */}
      <div className="aq-column" {...(stage === 'cover' ? { inert: '' } : {})}>
        <span className="aq-band aq-band-top aq-col-top" aria-hidden />
        <span className="aq-strip aq-strip-l" aria-hidden />
        <span className="aq-strip aq-strip-r" aria-hidden />

        <header className="aq-head">
          <nav className="aq-nav" aria-label={S.nav}>
            <button type="button" className="aq-nav-logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label={S.top}>
              <WatercolorLogo site={site} tk={tk} size="1.9rem" />
            </button>
            <div className="aq-nav-links">
              {tabs.map((t) => (
                <a
                  key={t.id}
                  href={`#${t.id}`}
                  className={active === t.id ? 'is-active' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    go(t.id);
                  }}
                >
                  {t.label}
                </a>
              ))}
            </div>
            <button type="button" className="aq-lang" onClick={() => setLang((l) => (l === 'fr' ? 'he' : 'fr'))} lang={lang === 'fr' ? 'he' : 'fr'}>
              {S.toggle}
            </button>
          </nav>
          {site.theme.invitation?.countdown !== false && site.date ? <CountBand iso={countdownTarget(site)} S={S} /> : null}
        </header>

        <main className="aq-main">
          <Vine progress={progress} />
          <MainSection site={site} tk={tk} S={S} lang={lang} title={mainTitle} />
          {others.map((ev) => (
            <EventSection key={ev.id} ev={ev} site={site} S={S} lang={lang} />
          ))}

          <div className="aq-delegated">{renderOptionalSections(delegated, surface as never)}</div>

          {site.sections.rsvp ? (
            <section id="aq-rsvp" className="aq-section aq-rsvp">
              <OrnateTitle>{S.answerTitle}</OrnateTitle>
              <div className="aq-form">
                <WeddingRSVPForm site={rsvpSite} form={form} embedded />
              </div>
            </section>
          ) : null}

          <footer className="aq-sign">
            <StarOfDavid color={tk.logo} />
            {names.length ? <p className="aq-sign-names">{names.join(' & ')}</p> : null}
            <p className="aq-label">{S.affection}</p>
          </footer>
        </main>
        <span className="aq-band aq-band-bottom aq-col-bottom" aria-hidden />
      </div>

      <div className="aq-music">
        <PublicMusicButton site={site} color={tk.paper} background={tk.button} />
      </div>
    </div>
  );
}

export default AquarelleTemplate;

/* ── Styles (préfixe .aq-) ────────────────────────────────────────────────── */

const AQ_CSS = `
.aq-root {
  position: relative; min-height: var(--ia-vh, 100svh); background: var(--aq-paper); color: var(--aq-ink);
  font-family: 'Cormorant Garamond', 'Times New Roman', serif; font-variant-numeric: lining-nums; overflow-x: clip;
}
/* Pas de container-type sur .aq-root : Safari en fait le repère des éléments
   position: fixed (accueil, musique), qui partaient alors avec la page. Le
   repère des unités cqw est la colonne, de la même largeur sur téléphone. */
.aq-root *, .aq-root *::before, .aq-root *::after { box-sizing: border-box; }
.aq-root p { margin: 0; }

/* Frises */
.aq-band { position: absolute; left: 0; right: 0; height: 24px; background: var(--aq-top) repeat-x center / auto 100%; }
.aq-strip { position: absolute; top: 0; bottom: 0; width: 22px; background: var(--aq-side) repeat-y center top / 100% auto; }
.aq-strip-l { left: 2px; }
.aq-strip-r { right: 2px; transform: scaleX(-1); }

/* ── Accueil ── */
.aq-cover {
  position: fixed; inset: 0; z-index: 50; background: var(--aq-paper); height: var(--ia-vh, 100svh);
  container-type: size; display: grid; place-items: center; transition: opacity 1s ease, transform 1.1s ease;
  padding-bottom: var(--cookie-banner-h, 0px); overflow-y: auto; overscroll-behavior: contain;
  /* « safe » : si l'accueil dépasse l'espace libre, il se lit depuis le haut au lieu d'être coupé */
  place-items: safe center;
}
.aq-stage-leaving .aq-cover { opacity: 0; transform: scale(1.04); pointer-events: none; }
.aq-cover-frame { position: absolute; inset: 0; pointer-events: none; }
.aq-cover-frame .aq-band-top { top: 4px; }
.aq-cover-frame .aq-band-bottom { bottom: 4px; transform: scaleY(-1); }
.aq-cover-frame .aq-strip { top: 28px; bottom: 28px; }
.aq-lattice {
  position: absolute; inset: 32px 28px; border: 6px solid transparent;
  border-image: var(--aq-lattice) 5 round; outline: 1px solid var(--aq-hair); outline-offset: 3px;
}
.aq-cover-body { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 0 48px; }
.aq-cover-logo { margin-bottom: 1.6rem; animation: aq-rise 1.4s ease both; }
.aq-cover-names {
  font-family: 'Italiana', 'Cormorant Garamond', serif; font-size: clamp(2.6rem, 11.6cqw, 4.6rem); line-height: 1.1;
  animation: aq-rise 1.4s 0.2s ease both; overflow-wrap: anywhere;
}
.aq-amp { font-family: 'Playfair Display', 'Cormorant Garamond', serif; font-style: italic; font-size: 0.68em; padding: 0 0.12em; }
.aq-cover-date { margin-top: 1.4rem !important; font-family: 'Jost', system-ui, sans-serif; font-size: 12px; letter-spacing: 0.3em; text-transform: uppercase; animation: aq-rise 1.4s 0.4s ease both; }
.aq-open {
  margin-top: 2.6rem; display: inline-flex; align-items: center; gap: 1.1rem; cursor: pointer;
  padding: 1rem 1.5rem; border-radius: 999px; background: transparent; color: var(--aq-ink);
  border: 1px solid var(--aq-ink); outline: 1px solid var(--aq-ink); outline-offset: -6px;
  font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 12.5px; letter-spacing: 0.2em; text-transform: uppercase;
  animation: aq-rise 1.4s 0.6s ease both; transition: background 0.3s ease;
}
.aq-open span[aria-hidden] { font-size: 6px; }
.aq-open:hover { background: rgba(255,255,255,0.4); }
@keyframes aq-rise { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

/* ── Colonne de l'invitation ── */
.aq-column {
  position: relative; width: min(100%, 636px); margin: 0 auto; min-height: var(--ia-vh, 100svh); container-type: inline-size;
  padding: 24px 24px 24px; background: var(--aq-paper);
  box-shadow: 0 0 0 1px var(--aq-hair);
}
.aq-col-top { top: 0; }
.aq-col-bottom { bottom: 0; transform: scaleY(-1); }
.aq-stage-cover .aq-column { visibility: hidden; }
.aq-stage-leaving .aq-column > * { animation: aq-fade 1.1s ease both; }
@keyframes aq-fade { from { opacity: 0; } to { opacity: 1; } }

.aq-head { position: sticky; top: 0; z-index: 20; margin: 0 -1px; background: var(--aq-paper); }
.aq-nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 48px; padding: 4px 6px; border-bottom: 1px solid var(--aq-hair); }
.aq-nav-logo { background: none; border: 0; padding: 0; cursor: pointer; color: inherit; flex: none; }
.aq-nav-links { flex: 1; display: flex; justify-content: space-around; gap: 10px; overflow-x: auto; scrollbar-width: none; }
.aq-nav-links::-webkit-scrollbar { display: none; }
.aq-nav-links a {
  color: var(--aq-ink); text-decoration: none; white-space: nowrap; padding: 6px 0;
  font-family: 'Jost', system-ui, sans-serif; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase;
  border-bottom: 1px solid transparent;
}
.aq-nav-links a.is-active { border-bottom-color: var(--aq-ink); }
.aq-lang {
  flex: none; cursor: pointer; border: 1px solid var(--aq-hair); background: transparent; color: var(--aq-ink);
  border-radius: 999px; padding: 4px 11px; font-family: 'Frank Ruhl Libre', 'Jost', serif; font-size: 14px;
}
.aq-lang:lang(fr) { font-family: 'Jost', system-ui, sans-serif; font-size: 11px; letter-spacing: 0.06em; }
.aq-count {
  display: flex; justify-content: center; align-items: baseline; gap: 0; padding: 7px 8px; background: var(--aq-band);
  font-family: 'Jost', system-ui, sans-serif; border-bottom: 1px solid var(--aq-hair);
}
.aq-count b { font-weight: 400; font-size: 13px; letter-spacing: 0.04em; font-variant-numeric: tabular-nums; }
.aq-count i { font-style: normal; font-size: 11.5px; letter-spacing: 0.1em; margin-inline-start: 4px; }
.aq-count-dot { margin: 0 9px; font-size: 11.5px; }

.aq-main { position: relative; padding: 0 22px 1rem; }
.aq-section { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.7rem; padding: 1.4rem 0 2.6rem; scroll-margin-top: 92px; }
.aq-bsd { align-self: flex-end; font-family: 'Frank Ruhl Libre', serif; font-size: 19px; margin-bottom: -0.6rem !important; }
[dir="rtl"] .aq-bsd { align-self: flex-start; }

.aq-title {
  display: flex; align-items: center; justify-content: center; gap: 0.35rem; margin: 0.4rem 0 0; max-width: 100%;
  font-family: 'Cormorant Garamond', serif; font-style: italic; font-weight: 500; font-size: clamp(1.7rem, 7.4cqw, 2.1rem); line-height: 1.15;
}
.aq-title-text { min-width: 0; overflow-wrap: anywhere; }
.aq-orn { display: inline-flex; align-items: center; gap: 3px; flex: none; }
.aq-orn-line { width: 9px; height: 1px; background: var(--aq-ink); opacity: 0.45; }
@container (max-width: 380px) { .aq-orn svg:first-child { display: none; } }

.aq-verse { width: min(100%, 360px); margin-top: -0.2rem; }
.aq-blessing { font-style: italic; font-size: 16.5px; line-height: 1.7; max-width: 30ch; margin-top: 0.4rem !important; }
.aq-families { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem 1.4rem; width: 100%; align-items: center; }
.aq-families.is-one { grid-template-columns: 1fr; }
.aq-family-col { display: flex; flex-direction: column; gap: 0.3rem; font-size: 13.5px; line-height: 1.45; text-align: start; }
.aq-family-col + .aq-family-col { text-align: end; }
.aq-families.is-one .aq-family-col { text-align: center; }
.aq-joy {
  margin-top: 1.4rem !important; font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 15.5px; letter-spacing: 0.11em;
  line-height: 2.2; max-width: 30ch; white-space: pre-wrap;
}
.aq-couple { margin-top: 1.2rem; width: 100%; }
.aq-names {
  margin: 0; display: flex; align-items: baseline; justify-content: center; flex-wrap: wrap; column-gap: 0.25em;
  font-family: 'Italiana', 'Cormorant Garamond', serif; font-weight: 400; font-size: clamp(2.3rem, 10.3cqw, 3.1rem); line-height: 1.15;
}
.aq-names b { font-weight: 400; overflow-wrap: anywhere; }
.aq-he-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 0.25rem; }
.aq-he-row.is-one { grid-template-columns: 1fr; }
.aq-he-name { font-family: 'Frank Ruhl Libre', serif; font-size: 14.5px; text-align: center; }
.aq-he-ini { font-size: 1.9em; font-weight: 700; line-height: 0.8; vertical-align: -0.12em; margin-inline-end: 0.02em; }
.aq-italic { font-style: italic; font-size: 19px; line-height: 1.7; max-width: 32ch; white-space: pre-wrap; }
.aq-big { margin-top: 0.4rem !important; }
.aq-body { font-size: 19px; line-height: 1.6; max-width: 32ch; white-space: pre-wrap; }
.aq-illus { width: calc(100% + 24px); margin: 1.4rem -12px 0.4rem; }
.aq-illus img, .aq-houppa-art { display: block; width: 100%; height: auto; max-height: 360px; object-fit: cover;
  -webkit-mask-image: radial-gradient(ellipse 72% 70% at 50% 50%, #000 60%, transparent 100%); mask-image: radial-gradient(ellipse 72% 70% at 50% 50%, #000 60%, transparent 100%); }
.aq-date { font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 21px; letter-spacing: 0.09em; line-height: 1.35; }
.aq-time { font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 17px; letter-spacing: 0.08em; margin-top: -0.4rem !important; }
.aq-rule { width: min(340px, 90%); border: 0; border-top: 1px solid var(--aq-hair); margin: 0.9rem 0; }
.aq-label { font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 13px; letter-spacing: 0.3em; text-transform: uppercase; }
.aq-venue { font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 24px; letter-spacing: 0.08em; line-height: 1.25; overflow-wrap: anywhere; }
.aq-address { font-size: 19px; line-height: 1.4; margin-top: -0.3rem !important; }
.aq-memorial { font-style: italic; font-size: 14.5px; line-height: 1.75; max-width: 34ch; white-space: pre-wrap; margin-top: 0.6rem !important; }
.aq-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; max-width: 380px; }
.aq-actions > :only-child { grid-column: 1 / -1; justify-self: center; min-width: 60%; }
/* Google Maps et Waze côte à côte, l'agenda sur toute la largeur en dessous */
.aq-actions > :nth-child(3) { grid-column: 1 / -1; }
.aq-pill {
  display: block; width: 100%; text-align: center; cursor: pointer; text-decoration: none; color: var(--aq-ink);
  padding: 0.9rem 0.6rem; border-radius: 999px; background: transparent;
  border: 1px solid var(--aq-ink); outline: 1px solid var(--aq-ink); outline-offset: -5px;
  font-family: 'Cormorant SC', 'Cormorant Garamond', serif; font-size: 11.5px; letter-spacing: 0.06em; text-transform: uppercase;
}
.aq-agenda { position: relative; }
.aq-agenda-menu {
  position: absolute; z-index: 5; top: calc(100% + 6px); inset-inline: 0; display: flex; flex-direction: column;
  background: var(--aq-field); border: 1px solid var(--aq-hair); border-radius: 12px; overflow: hidden; box-shadow: 0 12px 28px -18px rgba(0,0,0,0.4);
}
.aq-agenda-menu a { padding: 0.7rem; font-family: 'Jost', system-ui, sans-serif; font-size: 14px; color: var(--aq-ink); text-decoration: none; }
.aq-agenda-menu a + a { border-top: 1px solid var(--aq-hair); }
.aq-browser { font-size: 12.5px; color: var(--aq-ink); margin-top: 0.2rem; }

.aq-delegated:empty { display: none; }
.aq-delegated { padding-bottom: 1.5rem; }

/* Réponse : champs crème arrondis, libellés Jost, bouton plein */
.aq-form form { background: transparent !important; box-shadow: none !important; border: 0 !important; padding: 0.4rem 0 0 !important; }
.aq-form { width: 100%; text-align: start; }
.aq-form label, .aq-form legend { font-family: 'Jost', system-ui, sans-serif !important; font-size: 10.5px !important; letter-spacing: 0.18em !important; font-weight: 400 !important; text-transform: uppercase; color: var(--aq-ink) !important; }
.aq-form input:not([type="checkbox"]):not([type="radio"]), .aq-form textarea, .aq-form select {
  background: var(--aq-field) !important; border: 1px solid var(--aq-hair) !important; border-radius: 12px !important;
  color: var(--aq-ink) !important; font-family: 'Cormorant Garamond', serif !important; font-size: 17px !important;
}
.aq-form button[type="submit"] {
  background: var(--aq-btn) !important; color: var(--aq-paper) !important; border: 0 !important; border-radius: 999px !important;
  font-family: 'Jost', system-ui, sans-serif !important; font-size: 12.5px !important; letter-spacing: 0.14em !important; text-transform: uppercase;
  padding: 1rem !important;
}

.aq-sign { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; padding: 2.4rem 0 3.4rem; text-align: center; }
.aq-sign-names { font-family: 'Italiana', 'Cormorant Garamond', serif; font-size: 34px; }

/* Liane : marge gauche du texte */
.aq-vine { position: absolute; top: 140px; bottom: 260px; inset-inline-start: -6px; width: 20px; pointer-events: none; }
.aq-vine-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.aq-vine-svg path { transition: stroke-dashoffset 0.25s linear; }
.aq-vine-dot { position: absolute; transform: translateY(-50%); }
.aq-vine-tip { position: absolute; left: 1px; transform: translateY(-30%); transition: top 0.25s linear; }

/* Musique */
.aq-music { position: fixed; right: 16px; bottom: calc(16px + var(--cookie-banner-h, 0px)); z-index: 60; }
.aq-music > button { width: 46px !important; height: 46px !important; box-shadow: 0 8px 20px -10px rgba(0,0,0,0.5); }

/* Pétales sur les côtés (écran large) */
.aq-petals { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
.aq-petals > span { position: absolute; top: -30px; opacity: 0.7; animation: aq-fall linear infinite; }
@keyframes aq-fall {
  0% { transform: translate(0, 0) rotate(0); opacity: 0; }
  10% { opacity: 0.75; }
  100% { transform: translate(30px, 110vh) rotate(260deg); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .aq-cover, .aq-cover-logo, .aq-cover-names, .aq-cover-date, .aq-open, .aq-column > * { animation: none !important; transition: none !important; }
  .aq-petals { display: none !important; }
}

/* Logo aquarelle */
.aq-logo { display: flex; justify-content: center; line-height: 1; }
.aq-logo > span {
  font-family: 'Frank Ruhl Libre', 'David Libre', serif; font-weight: 700; letter-spacing: -0.1em; padding: 0.08em 0.3em 0.12em 0.4em;
  color: transparent; -webkit-background-clip: text; background-clip: text;
  transform: rotate(-8deg) skewX(-8deg); display: inline-block; opacity: 0.95;
  filter: drop-shadow(0 1px 0.6px rgba(140, 70, 30, 0.2));
}
.aq-nav-logo .aq-logo > span { padding: 0.05em 0.2em; }
`;
