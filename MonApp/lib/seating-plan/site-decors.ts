// ─────────────────────────────────────────────────────────────────────────────
// Décors des faire-part du site invités, recomposés en A4 pour le plan de table.
// Un décor = un thème du guest-site. Nouveau thème sur le site → l'ajouter ici.
//
// Deux familles :
//  - visuels du site (guest-site/public/faire-part-*), posés sans être déformés
//    (au pire 6 % d'étirement) ;
//  - décors dessinés en SVG sur le site (frises Aquarelle, bordure Jardin bleu,
//    tefillin, fleur ivoire), redessinés ici à l'identique.
//
// Fichier PUR : aucun import React Native.
// ─────────────────────────────────────────────────────────────────────────────

import { PAGE_H as H, PAGE_W as W } from './panel-templates';
import { EVENT_ART, EVENT_STYLE_ART, type EventArtSet } from './site-decors-events';

export type ArtSet =
  | 'bleu' | 'medaillon' | 'minuit' | 'olive' | 'nacre' | 'jerusalem' | 'escalier' | 'papillon'
  | 'aquarelle' | 'jardin' | 'tefillin' | 'fleur'
  | EventArtSet;

type Colors = { paper: string; ink: string; foil: string; soft: string; muted?: string };
export type Inset = [number, number, number, number];

export type ArtSpec = {
  /** Visuels, chemins relatifs au guest-site */
  images?: Record<string, string>;
  /** Couleurs imposées quand le visuel n'a pas la couleur de papier du thème */
  colors?: Colors;
  /** Marges du texte : il reste DANS le cadre (haut, droite, bas, gauche) */
  inset: Inset;
  heroBase: number;
  rule: 'lozenge' | 'star' | 'dot';
  /** Emblème en tête : initiales cerclées, cachet, logo hébreu, `logo` = seulement si le couple en a choisi un, ou rien (déjà dans le visuel) */
  crest: 'ring' | 'oval' | 'wax' | 'gold-seal' | 'hebrew' | 'flame' | 'emblem' | 'logo' | 'none';
  /** Feuille de style du décor ; `img(clé)` rend `url("…")` */
  css?: (img: (k: string) => string, paper: string) => string;
  /** Calque dessiné sous le texte ; `logo` : logo choisi par le client, à poser dans le décor quand `crest` vaut 'none' */
  layer?: (c: Colors, hebrew: string, logo: string) => string;
  /** Polices du faire-part quand le thème du site n'en garde qu'une générique (affiche, écriture) */
  fonts?: { title?: string; script?: string; body?: string };
};

const svgPage = (inner: string) =>
  `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

export function shadeHex(hex: string, k: number): string {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})/i.exec((hex || '').trim());
  if (!m) return hex;
  return `#${[m[1], m[2], m[3]].map((c) => {
    const v = parseInt(c, 16);
    const o = k >= 0 ? v + (255 - v) * k : v * (1 + k);
    return Math.round(Math.max(0, Math.min(255, o))).toString(16).padStart(2, '0');
  }).join('')}`;
}

const frame = (inset: number, color: string, w: number, op: number, rx = 0) =>
  `<rect x="${inset}" y="${inset}" width="${W - 2 * inset}" height="${H - 2 * inset}" rx="${rx}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${op}"/>`;

// ── Faire-part Aquarelle : frises de fleurs (AquarelleTemplate.tsx) ──────────

const FLORA = { red: '#C9483A', pink: '#E4A79C', orange: '#E08A3C', cream: '#F3DDB4', leaf: '#7E8A58', leafDark: '#5F6B40', gold: '#D2A55A' };

function flower(cx: number, cy: number, r: number, n: number, color: string, heart: string): string {
  return Array.from({ length: n }, (_, k) =>
    `<ellipse cx="${cx}" cy="${cy - r * 0.55}" rx="${r * 0.42}" ry="${r * 0.6}" fill="${color}" transform="rotate(${(360 / n) * k} ${cx} ${cy})"/>`).join('')
    + `<circle cx="${cx}" cy="${cy}" r="${r * 0.26}" fill="${heart}"/>`;
}
const aqLeaf = (x: number, y: number, a: number, l = 6, color = FLORA.leaf) =>
  `<ellipse cx="${x}" cy="${y}" rx="${l}" ry="${l * 0.38}" fill="${color}" transform="rotate(${a} ${x} ${y})"/>`;

// Motif 64 × 24
const AQ_TOP = aqLeaf(8, 9, -30) + aqLeaf(8, 15, 30) + aqLeaf(24, 9, 30) + aqLeaf(24, 15, -30)
  + flower(16, 12, 7.5, 4, FLORA.red, FLORA.gold)
  + aqLeaf(40, 8, -20, 5, FLORA.leafDark) + aqLeaf(40, 16, 20, 5, FLORA.leafDark)
  + `<circle cx="34" cy="12" r="4.2" fill="${FLORA.orange}"/><circle cx="33" cy="10.6" r="1.1" fill="#F4B377"/>`
  + flower(52, 12, 5.5, 5, FLORA.cream, FLORA.orange) + aqLeaf(60, 12, 0, 3.5);

// Motif 22 × 96
const AQ_SIDE = `<line x1="11" y1="0" x2="11" y2="96" stroke="${FLORA.leaf}" stroke-width="1.1"/>`
  + aqLeaf(6, 10, -55, 6) + aqLeaf(16, 10, 55, 6) + aqLeaf(6, 20, -55, 5.5) + aqLeaf(16, 20, 55, 5.5)
  + flower(11, 33, 6.5, 6, FLORA.pink, FLORA.gold)
  + aqLeaf(6, 46, -50, 6, FLORA.leafDark) + aqLeaf(16, 46, 50, 6, FLORA.leafDark)
  + `<path d="M11 64 C 6 60, 6 54, 11 50 C 16 54, 16 60, 11 64 Z" fill="${FLORA.red}"/>`
  + `<path d="M11 60 L 8 54 M11 60 L 14 54" stroke="${FLORA.leafDark}" stroke-width="0.8"/>`
  + aqLeaf(6, 72, -55, 5.5) + aqLeaf(16, 72, 55, 5.5)
  + `<path d="M11 90 C 5 86, 4 80, 8 78 C 9 82, 10 84, 11 85 C 12 84, 13 82, 14 78 C 18 80, 17 86, 11 90 Z" fill="${FLORA.cream}" stroke="${FLORA.gold}" stroke-width="0.5"/>`;

function aquarelleLayer(c: Colors): string {
  // Nombre entier de motifs : jamais de fleur coupée au bord de la feuille.
  const S = 1.3;
  const nx = 7, ny = 6;
  const bandH = 24 * S, tw = (W - 12) / nx, sideW = 22 * S;
  const top = 8 + bandH + 2, th = (H - 2 * top) / ny;
  const band = Array.from({ length: nx }, (_, i) =>
    `<g transform="translate(${(6 + i * tw).toFixed(2)} 8) scale(${(tw / 64).toFixed(4)} ${S})">${AQ_TOP}</g>`).join('');
  const strip = Array.from({ length: ny }, (_, i) =>
    `<g transform="translate(8 ${(top + i * th).toFixed(2)}) scale(${S} ${(th / 96).toFixed(4)})">${AQ_SIDE}</g>`).join('');
  // Croisillons du cadre intérieur
  const x0 = 8 + sideW + 8, y0 = 8 + bandH + 8, T = 8;
  const cols = Math.round((W - 2 * x0) / T), rows = Math.round((H - 2 * y0) / T);
  const cw = (W - 2 * x0) / cols, ch = (H - 2 * y0) / rows;
  let cross = '', dots = '';
  const cell = (x: number, y: number) => {
    const f = (n: number) => n.toFixed(1);
    cross += `M${f(x)} ${f(y)}L${f(x + cw)} ${f(y + ch)}M${f(x + cw)} ${f(y)}L${f(x)} ${f(y + ch)}`;
    dots += `<circle cx="${f(x + cw / 2)}" cy="${f(y + ch / 2)}" r="1.15"/>`;
  };
  for (let i = 0; i < cols; i++) { cell(x0 + i * cw, y0); cell(x0 + i * cw, y0 + (rows - 1) * ch); }
  for (let j = 1; j < rows - 1; j++) { cell(x0, y0 + j * ch); cell(x0 + (cols - 1) * cw, y0 + j * ch); }
  return svgPage(`${band}<g transform="translate(0 ${H}) scale(1 -1)">${band}</g>${strip}<g transform="translate(${W} 0) scale(-1 1)">${strip}</g>
    <path d="${cross}" stroke="${c.ink}" stroke-width=".5" fill="none" opacity=".3"/><g fill="${FLORA.pink}">${dots}</g>
    <rect x="${x0 + 13}" y="${y0 + 13}" width="${W - 2 * x0 - 26}" height="${H - 2 * y0 - 26}" fill="none" stroke="${c.ink}" stroke-width=".7" opacity=".28"/>`);
}

// ── Jardin bleu : bordure florale et logo hébreu (invitationParts.tsx) ───────

function jardinLayer(c: Colors, hebrew: string): string {
  const g = { line: c.foil, flower: shadeHex(c.foil, 0.28), pink: '#DDA0A4', leaf: '#7D9270', gold: '#C9A45C' };
  const pet = (n: number, cy: number, rx: number, ry: number, fill: string, off = 0) => Array.from({ length: n }, (_, k) =>
    `<ellipse cx="24" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" transform="rotate(${off + (360 / n) * k} 24 24)"/>`).join('');
  const lf = (x: number, y: number, a: number) => `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="2.1" fill="${g.leaf}" transform="rotate(${a} ${x} ${y})"/>`;
  const ln = (y: number, w: number) => `<line x1="0" y1="${y}" x2="48" y2="${y}" stroke="${g.line}" stroke-width="${w}"/>`;
  const edge = ln(2.5, 1.3) + ln(45.5, 1.3) + ln(5.6, .5) + ln(42.4, .5)
    + lf(11.5, 20.5, -28) + lf(11.5, 27.5, 28) + lf(36.5, 20.5, 28) + lf(36.5, 27.5, -28)
    + `<line x1="5" y1="24" x2="43" y2="24" stroke="${g.leaf}" stroke-width=".8"/>` + pet(5, 17.2, 4, 6.6, g.flower)
    + `<circle cx="24" cy="24" r="2.9" fill="${g.gold}"/><circle cx="24" cy="24" r="1.1" fill="${c.paper}"/>`
    + [0, 48].map((x) => `<circle cx="${x}" cy="24" r="4.6" fill="${g.pink}"/><circle cx="${x}" cy="24" r="1.4" fill="${g.gold}"/>`).join('')
    + `<circle cx="24" cy="10.5" r="1" fill="${g.gold}"/><circle cx="24" cy="37.5" r="1" fill="${g.gold}"/>`;
  const corner = `<rect width="48" height="48" fill="${c.paper}"/><rect x="2.5" y="2.5" width="43" height="43" fill="none" stroke="${g.line}" stroke-width="1.3"/><rect x="5.6" y="5.6" width="36.8" height="36.8" fill="none" stroke="${g.line}" stroke-width=".5"/>`
    + pet(8, 14.6, 4.2, 8, g.pink) + pet(5, 19, 2.6, 4.4, g.flower, 22) + `<circle cx="24" cy="24" r="3" fill="${g.gold}"/>`;

  const M = 10, T = 36, k = T / 48;
  const nx = Math.round((W - 2 * M - 2 * T) / T), ny = Math.round((H - 2 * M - 2 * T) / T);
  const sx = (W - 2 * M - 2 * T) / nx, sy = (H - 2 * M - 2 * T) / ny;
  let b = '';
  for (let i = 0; i < nx; i++) for (const y of [M, H - M - T]) {
    b += `<g transform="translate(${(M + T + i * sx).toFixed(2)} ${y}) scale(${(sx / 48).toFixed(4)} ${k})">${edge}</g>`;
  }
  for (let j = 0; j < ny; j++) for (const x of [M, W - M - T]) {
    b += `<g transform="translate(${x + T} ${(M + T + j * sy).toFixed(2)}) rotate(90) scale(${(sy / 48).toFixed(4)} ${k})">${edge}</g>`;
  }
  for (const x of [M, W - M - T]) for (const y of [M, H - M - T]) b += `<g transform="translate(${x} ${y}) scale(${k})">${corner}</g>`;

  const sleaf = (x: number, y: number, a: number) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="2.6" fill="${g.leaf}" transform="rotate(${a} ${x} ${y})"/>`;
  const sprig = `<path d="M6 6 C 30 40, 52 62, 104 112" stroke="${g.leaf}" stroke-width="1.3" fill="none"/><path d="M6 6 C 40 22, 70 30, 112 34" stroke="${g.leaf}" stroke-width="1" fill="none" opacity=".8"/>`
    + sleaf(24, 34, 55) + sleaf(40, 46, 30) + sleaf(56, 66, 60) + sleaf(74, 80, 35) + sleaf(36, 22, 10) + sleaf(62, 30, -8) + sleaf(86, 34, 12)
    + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="92" cy="92" rx="4.6" ry="8" fill="${g.flower}" transform="rotate(${a} 92 100)"/>`).join('')
    + `<circle cx="92" cy="100" r="3.4" fill="${g.gold}"/><circle cx="104" cy="34" r="5.6" fill="${g.pink}"/><circle cx="104" cy="34" r="1.8" fill="${g.gold}"/><circle cx="18" cy="12" r="2.4" fill="${g.pink}"/>`;
  const I = M + T + 5;
  return svgPage(`${hebrew ? `<text x="${W / 2}" y="${H / 2 + 110}" text-anchor="middle" direction="rtl" font-family="'Frank Ruhl Libre','David Libre',serif" font-weight="700" font-size="${hebrew.length > 2 ? 210 : 330}" fill="${g.line}" opacity=".05">${hebrew}</text>` : ''}
    ${b}${frame(I, g.line, 1, .55)}${frame(I + 5, g.line, .5, .45)}
    <g transform="translate(${I + 10} ${I + 10}) scale(.82)" opacity=".9">${sprig}</g>
    <g transform="translate(${W - I - 10} ${H - I - 10}) rotate(180) scale(.82)" opacity=".9">${sprig}</g>`);
}

// ── Tefillin : boîtiers et lanières de cuir, repoussés vers les bords ────────

function tefillinLayer(): string {
  type Pt = [number, number];
  const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
  const pts = (p: Pt[]) => p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
  const solid = (C: Pt, s: number, h: number, a: number) => {
    const r: Pt = [s * Math.cos(a), s * 0.5 * Math.sin(a)], l: Pt = [-s * Math.sin(a), s * 0.5 * Math.cos(a)], d: Pt = [0, h];
    const R = add(C, r), L = add(C, l), F = add(R, l);
    return `<polygon points="${pts([L, F, add(F, d), add(L, d)])}" fill="url(#tfl)"/><polygon points="${pts([R, F, add(F, d), add(R, d)])}" fill="url(#tfr)"/><polygon points="${pts([C, R, F, L])}" fill="url(#tft)"/>`
      + `<polyline points="${pts([L, F, R])}" fill="none" stroke="#E7BDB2" stroke-opacity=".55" stroke-width=".9"/><line x1="${F[0]}" y1="${F[1]}" x2="${F[0]}" y2="${F[1] + h}" stroke="#E7BDB2" stroke-opacity=".35" stroke-width=".8"/>`;
  };
  const box = (x: number, y: number, size: number, deg: number) => {
    const a = (deg * Math.PI) / 180, base = size * 1.42, sh = (size - base) / 2;
    return solid([x + sh * (Math.cos(a) - Math.sin(a)), y + sh * 0.5 * (Math.sin(a) + Math.cos(a))], base, size * 0.16, a)
      + solid([x, y - size * 0.96], size, size * 0.96, a);
  };
  const strap = (d: string, w: number) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke="#0E0306" stroke-width="${w + 4}" stroke-opacity=".5" transform="translate(2,4)"/><path d="${d}" stroke="#E2B2A8" stroke-opacity=".7" stroke-width="${w}"/>
    <path d="${d}" stroke="url(#tfs)" stroke-width="${w - 2.2}"/></g>`;
  const stop = (o: number, c: string) => `<stop offset="${o}" stop-color="${c}"/>`;
  return svgPage(`<defs>
      <radialGradient id="tfg" cx=".5" cy=".45" r=".7">${stop(0, '#4C1621')}${stop(.6, '#300C14')}${stop(1, '#1C060B')}</radialGradient>
      <linearGradient id="tfs" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}">${stop(0, '#5A1E29')}${stop(.18, '#B57D7A')}${stop(.32, '#4A1520')}${stop(.5, '#9C5F62')}${stop(.66, '#3F111A')}${stop(.84, '#B88280')}${stop(1, '#4A1520')}</linearGradient>
      <linearGradient id="tft" x1="0" y1="0" x2="1" y2="1">${stop(0, '#9A5A60')}${stop(1, '#5A2230')}</linearGradient>
      <linearGradient id="tfl" x1="0" y1="0" x2="1" y2="1">${stop(0, '#5E2430')}${stop(1, '#2A0A12')}</linearGradient>
      <linearGradient id="tfr" x1="1" y1="0" x2="0" y2="1">${stop(0, '#3E1019')}${stop(1, '#1A050A')}</linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#tfg)"/>
    ${strap('M-30 44 C 70 -14, 190 76, 300 30 S 500 -8, 640 40', 14)}
    ${strap('M104 168 C 40 230, 10 270, 44 350 S 84 440, 34 520 S -10 640, 40 720 S 70 800, 30 880', 17)}
    ${strap('M84 178 C 96 250, 78 300, 40 350 S -14 450, 24 560', 10)}
    ${strap('M492 152 C 560 214, 592 280, 556 360 S 512 450, 564 540 S 610 670, 556 740 S 530 810, 566 890', 17)}
    ${strap('M512 160 C 500 240, 520 300, 558 340 S 612 430, 570 500', 10)}
    ${strap('M-30 806 C 90 762, 200 846, 310 806 S 500 766, 640 802', 12)}
    ${box(92, 128, 62, 34)}${box(496, 112, 52, 58)}`);
}

// ── Invitation animée : fleur ivoire (IvoryBloom) ────────────────────────────

const RINGS = [
  { n: 9, len: 94, w: 40, rot: 0 }, { n: 8, len: 79, w: 36, rot: 21 }, { n: 8, len: 64, w: 30, rot: 5 },
  { n: 7, len: 50, w: 25, rot: 30 }, { n: 6, len: 37, w: 19, rot: 12 }, { n: 5, len: 25, w: 14, rot: 40 }, { n: 4, len: 14, w: 9, rot: 8 },
];

function fleurLayer(c: Colors): string {
  const f = (n: number) => n.toFixed(1);
  const petal = (len: number, w: number) => {
    const b = len * 0.12;
    return `M0 ${f(-b)}C${f(-w * .9)} ${f(-len * .3)},${f(-w * 1.05)} ${f(-len * .82)},${f(-w * .42)} ${f(-len * .97)}Q${f(-w * .18)} ${f(-len * 1.04)},0 ${f(-len * .96)}Q${f(w * .2)} ${f(-len * 1.05)},${f(w * .44)} ${f(-len * .97)}C${f(w * 1.05)} ${f(-len * .8)},${f(w * .9)} ${f(-len * .3)},0 ${f(-b)}Z`;
  };
  const bloom = RINGS.map((r, k) => Array.from({ length: r.n }, (_, i) => {
    const wob = ((i * 37 + k * 11) % 9) - 4;
    return `<path d="${petal(r.len * (1 + wob / 90), r.w)}" transform="rotate(${f(r.rot + (360 / r.n) * i + wob)})" fill="url(#flp)" stroke="${c.foil}" stroke-opacity=".34" stroke-width=".5"/>`;
  }).join('')).join('');
  return svgPage(`<defs><linearGradient id="flp" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${shadeHex(c.paper, -.24)}"/><stop offset=".62" stop-color="#FFFBF4"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient></defs>
    ${frame(28, c.foil, 1, .7)}${frame(34, c.foil, .5, .45)}
    <g transform="translate(${W - 30} 40) scale(1.4)">${bloom}</g>
    <g transform="translate(22 ${H - 26}) rotate(40) scale(1.2)">${bloom}</g>`);
}

// ── Olive et Cire : filets olive, bouquets posés en CSS ──────────────────────

const oliveLayer = () => svgPage(frame(24, '#62664a', 1.1, .75) + frame(30, '#62664a', .5, .5))
  + '<div class="sd-abs sd-fl1"></div><div class="sd-abs sd-fl2"></div>';

// ── Table des décors ─────────────────────────────────────────────────────────

const bg = (u: string, size = '100% 100%') => `background:${u} center/${size} no-repeat;`;
const R = (w: number, h: number) => Math.round((W * h) / w); // hauteur d'un visuel posé en pleine largeur

const JR = { top: R(941, 640), bottom: R(941, 582) };
// Cadre doré : marge autour, car les volutes dépassent du papier
const ES = { m: 16, w: W - 32, top: Math.round(((W - 32) * 382) / 1372), bottom: Math.round(((W - 32) * 362) / 1372) };
// La lettre du Papillon est deux fois plus haute que large : on retire 340 px au
// milieu (un nombre entier de festons) et on fond les deux moitiés, pour tomber
// juste en A4 sans rien déformer. Unités : pixels du visuel (734 × 1480).
const PA = { y0: 45, skip: 340, cut: 411, fade: 46, k: H / 990 };

export const ART: Record<ArtSet, ArtSpec> = {
  bleu: {
    images: { bg: 'faire-part-oheve/bleu-poudre.webp' },
    inset: [92, 112, 112, 112], heroBase: 112, rule: 'lozenge', crest: 'oval',
    css: (img, paper) => `.sd-art{top:0;height:${H}px;background:${paper} ${img('bg')} center/cover no-repeat;}`,
    layer: (c) => `<div class="sd-abs sd-art"></div>${svgPage(`<rect x="84" y="62" width="${W - 168}" height="${H - 124}" fill="${c.paper}" opacity=".86"/><rect x="84" y="62" width="${W - 168}" height="${H - 124}" fill="none" stroke="${c.soft}" stroke-width=".9" opacity=".7"/><rect x="90" y="68" width="${W - 180}" height="${H - 136}" fill="none" stroke="${c.soft}" stroke-width=".5" opacity=".55"/>`)}`,
  },
  medaillon: {
    images: { bg: 'faire-part-oheve/medaillon.webp' },
    inset: [186, 128, 120, 128], heroBase: 96, rule: 'lozenge', crest: 'none',
    css: (img) => `.sd-art{top:0;height:${H}px;${bg(img('bg'))}}`,
    layer: () => '<div class="sd-abs sd-art"></div>',
  },
  minuit: {
    images: { bg: 'faire-part-oheve/minuit.webp' },
    colors: { paper: '#3B030B', ink: '#F7EFDF', foil: '#D9B679', soft: '#85664F', muted: '#E6D3BC' },
    inset: [68, 112, 178, 112], heroBase: 104, rule: 'lozenge', crest: 'ring',
    css: (img) => `.sd-art{top:0;height:${H}px;${bg(img('bg'))}}`,
    layer: () => '<div class="sd-abs sd-art"></div>',
  },
  olive: {
    images: { bg: 'faire-part-oheve/fleurs.webp' },
    inset: [66, 104, 74, 104], heroBase: 116, rule: 'lozenge', crest: 'wax',
    css: (img) => `.sd-page .sd-fl1,.sd-page .sd-fl2{width:165px;height:220px;${bg(img('bg'), 'contain')}}
      .sd-page .sd-fl1{left:auto;right:-14px;top:-6px;transform:scaleX(-1) rotate(4deg);}
      .sd-page .sd-fl2{left:-14px;top:auto;bottom:-6px;transform:scaleY(-1) rotate(4deg);}`,
    layer: oliveLayer,
  },
  nacre: {
    images: { bg: 'faire-part-nacre/silk.webp' },
    inset: [92, 112, 96, 112], heroBase: 112, rule: 'lozenge', crest: 'wax',
    // Soie en paysage sur le site : tournée d'un quart de tour pour l'A4.
    css: (img) => `.sd-page .sd-art{width:${H}px;height:${W}px;left:${(W - H) / 2}px;top:${(H - W) / 2}px;transform:rotate(90deg);background:${img('bg')} center/cover no-repeat;}
      .sd-veil{top:0;height:${H}px;background:radial-gradient(ellipse 52% 56% at center,rgba(250,241,230,.94) 0%,rgba(250,241,230,.88) 55%,rgba(250,241,230,0) 100%);}`,
    layer: () => '<div class="sd-abs sd-art"></div><div class="sd-abs sd-veil"></div>',
  },
  jerusalem: {
    images: { top: 'faire-part-jerusalem/carton-haut.webp', middle: 'faire-part-jerusalem/papier.webp', bottom: 'faire-part-jerusalem/carton-bas.webp' },
    inset: [88, 96, 206, 96], heroBase: 112, rule: 'star', crest: 'logo',
    css: (img) => `.sd-top{top:0;height:${JR.top}px;${bg(img('top'))}}.sd-bot{bottom:0;height:${JR.bottom}px;${bg(img('bottom'))}}
      .sd-mid{top:0;height:${H}px;background:${img('middle')} center top/100% auto repeat-y;}`,
    layer: () => '<div class="sd-abs sd-mid"></div><div class="sd-abs sd-top"></div><div class="sd-abs sd-bot"></div>',
  },
  escalier: {
    images: { top: 'faire-part-escalier/cadre-haut.webp', middle: 'faire-part-escalier/cadre-papier.webp', bottom: 'faire-part-escalier/cadre-bas.webp', seal: 'faire-part-escalier/cachet.webp' },
    inset: [112, 84, 152, 84], heroBase: 104, rule: 'lozenge', crest: 'gold-seal',
    css: (img) => `.sd-page .sd-top,.sd-page .sd-mid,.sd-page .sd-bot{left:${ES.m}px;width:${ES.w}px;}
      .sd-page .sd-back{top:0;height:${H}px;background:#170B04;}
      .sd-top{top:${ES.m}px;height:${ES.top}px;${bg(img('top'))}}.sd-bot{bottom:${ES.m}px;height:${ES.bottom}px;${bg(img('bottom'))}}
      .sd-mid{top:${ES.m + ES.top - 1}px;bottom:${ES.m + ES.bottom - 1}px;background:${img('middle')} center top/100% auto repeat-y;}
      .sd-seal{width:80px;height:80px;display:flex;align-items:center;justify-content:center;${bg(img('seal'), 'contain')}}`,
    layer: () => '<div class="sd-abs sd-back"></div><div class="sd-abs sd-mid"></div><div class="sd-abs sd-top"></div><div class="sd-abs sd-bot"></div>',
  },
  papillon: {
    images: { bg: 'faire-part-papillon/lettre.webp' },
    inset: [184, 142, 122, 142], heroBase: 96, rule: 'dot', crest: 'none',
    css: (img) => {
      const px = (n: number) => `${(n * PA.k).toFixed(1)}px`;
      const layer = (dy: number) => `background:${img('bg')} ${((W - 734 * PA.k) / 2).toFixed(1)}px ${px(dy)}/${px(734)} ${px(1480)} no-repeat;`;
      const from = PA.cut - PA.fade - PA.y0, to = PA.cut + PA.fade - PA.y0;
      const mask = `linear-gradient(to bottom,#000 ${px(from)},transparent ${px(to)})`;
      return `.sd-bot{top:0;height:${H}px;${layer(-PA.y0 - PA.skip)}}
        .sd-top{top:0;height:${px(to)};${layer(-PA.y0)}-webkit-mask-image:${mask};mask-image:${mask};}`;
    },
    layer: () => '<div class="sd-abs sd-bot"></div><div class="sd-abs sd-top"></div>',
  },
  aquarelle: { inset: [84, 92, 80, 92], heroBase: 118, rule: 'dot', crest: 'hebrew', layer: aquarelleLayer },
  jardin: { inset: [84, 92, 92, 92], heroBase: 114, rule: 'dot', crest: 'hebrew', layer: jardinLayer },
  tefillin: { inset: [70, 130, 84, 130], heroBase: 118, rule: 'lozenge', crest: 'ring', layer: tefillinLayer },
  fleur: { inset: [72, 92, 80, 92], heroBase: 120, rule: 'lozenge', crest: 'ring', layer: fleurLayer },
  ...EVENT_ART,
};

/** Style du site → décor */
export const STYLE_ART: Record<string, ArtSet> = {
  'faire-part-bleu': 'bleu',
  'faire-part-medaillon': 'medaillon',
  'faire-part-minuit': 'minuit',
  'faire-part-olive': 'olive',
  'faire-part-nacre': 'nacre',
  'faire-part-jerusalem': 'jerusalem',
  'faire-part-escalier': 'escalier',
  'faire-part-papillon': 'papillon',
  'invitation-aquarelle': 'aquarelle',
  'invitation-jardin': 'jardin',
  'invitation-tefillin': 'tefillin',
  'invitation-animee': 'fleur',
  ...EVENT_STYLE_ART,
};

/** Polices hébergées sur le site (absentes de Google Fonts) */
export const SITE_FONT_FILES: Record<string, string> = {
  'Oheve Chancery': 'faire-part-oheve/chancery.woff2',
  'Oheve Anglaise': 'faire-part-jerusalem/anglaise.woff2',
};
