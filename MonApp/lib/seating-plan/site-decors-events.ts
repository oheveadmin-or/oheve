// ─────────────────────────────────────────────────────────────────────────────
// Décors A4 des faire-part réservés aux autres événements :
//   Bat Mitsva       La Tulipe, Le Sceau de Cire, L'Orchidée, La Libellule
//   Bar Mitsva       La Harpe de David, Le 770, La Flamme
//   Coupe de cheveux Le Soleil, Le Taxi Jaune, Le Billet de Match, Le Polo
//   Brit Mila        Le petit cirque, Petit matelot, Noisette, Sauge
// Dessins repris de guest-site/…/tulipeArt, sceauArt, orchideeArt et des
// fichiers public/faire-part-*. Fichier PUR : aucun import React Native.
// ─────────────────────────────────────────────────────────────────────────────

import { PAGE_H as H, PAGE_W as W } from './panel-templates';
import type { ArtSpec } from './site-decors';

export type EventArtSet = 'tulipe' | 'sceau' | 'orchidee' | 'libellule' | 'harpe' | 'septcent' | 'flamme' | 'soleil' | 'taxi' | 'basket' | 'cirque' | 'matelot' | 'polo' | 'noisette' | 'sauge';

const f = (n: number) => Number(n.toFixed(1));
const svgPage = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${inner}</svg>`;
/** Grand dessin écrit UNE fois dans la feuille de style, pas une fois par table. */
const once = (svg: string) => `.sd-art{top:0;height:${H}px;background:url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0/100% 100% no-repeat;}`;
const ART_DIV = '<div class="sd-abs sd-art"></div>';
const stops = (...s: [number, string][]) => s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
const times = (n: number, fn: (i: number) => string) => Array.from({ length: n }, (_, i) => fn(i)).join('');

/** Flamme de Breslev (La Flamme, Le Soleil), repère -83 -123 166 226 */
const FLAME = 'M-42 76C-29 47-73 58-72 23Q-72 12-60 3C-65 30-9 45-42 76M-24 99C-35 88-18 75-19 61C-21 39-56 37-42 12Q-35 4-30-13C-15 17-38 16-18 28C28 65-29 75-24 99M-6 87C-12 75 13 64-3 37C-17 16 1 11-3-5C20 7 4 35 17 26C36 4 2-1 9-26C23-4 46-1 28 26C18 45 58 26 41-4Q27-30 42-52C40-28 73-15 64 19C57 59-9 49-6 87M-48 24C-48 0-74 0-61-31C-54-41-65-51-47-70C-54-53-38-57-51-32C-55-23-40-18-42-33C-46-48-37-55-41-66Q-42-76-32-90C-34-73-20-60-37-37C-39-25-28-32-27-50Q-26-97-14-108C-26-83-5-77-26-37Q-26-19-34-13Q-35-1-48 24M-17 11C-11-7-28-11-21-34C-11-60-18-75-13-93C-10-69 1-66 0-77C-8-95-8-106 2-119C-10-86 21-94 5-61C0-48 12-43 4-12C-6-20 2-38-9-43C-21-43-13-25-10-21Q-2-3-17 11M9-50Q12-43 21-37C31-27 20-22 22-17C23-26 11-26 9-50M8-87C26-64 42-54 30-20C31-59 9-42 8-87';
export const flameSvg = (h: number) =>
  `<svg width="${f(h * 166 / 226)}" height="${h}" viewBox="-83 -123 166 226" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="fire" gradientUnits="userSpaceOnUse" x1="0" y1="-123" x2="0" y2="103">${stops([0, '#B93423'], [.5, '#F24213'], [1, '#FD8A23'])}</linearGradient></defs><path d="${FLAME}" fill="url(#fire)"/></svg>`;

// ── La Tulipe ────────────────────────────────────────────────────────────────

function tulipeSvg(): string {
  const petal = (r: number, w: number) => `M0 ${f(-r * .14)}C${f(w * .62)} ${f(-r * .26)} ${f(w * .64)} ${f(-r * .72)} ${f(w * .44)} ${f(-r * .92)}Q${f(w * .31)} ${f(-r * 1.03)} ${f(w * .15)} ${f(-r * .95)}Q0 ${f(-r * 1.05)} ${f(-w * .15)} ${f(-r * .95)}Q${f(-w * .31)} ${f(-r * 1.03)} ${f(-w * .44)} ${f(-r * .92)}C${f(-w * .64)} ${f(-r * .72)} ${f(-w * .62)} ${f(-r * .26)} 0 ${f(-r * .14)}Z`;
  const lines = (r: number, w: number) => [-.22, 0, .22].map((k) => `M${f(w * k * .5)} ${f(-r * .3)}Q${f(w * k * 1.05)} ${f(-r * .6)} ${f(w * k * .9)} ${f(-r * .86)}`).join('');
  // Fleur type de rayon 50, réutilisée à toutes les tailles
  const fleur = `<g id="fl"><g id="pe"><path d="${petal(50, 25)}" fill="#F0CFC6" stroke="#C3958B" stroke-width=".8"/><path d="${lines(50, 25)}" fill="none" stroke="#C99B91" stroke-width=".6"/></g>${times(13, (i) => `<use href="#pe" transform="rotate(${f((i + 1) * 360 / 14)})"/>`)}
    ${times(12, (i) => `<g transform="rotate(${f(i * 30 + 13)})"><path d="${petal(34, 23)}" fill="#F7DFD8" stroke="#C3958B" stroke-width=".7"/><path d="${lines(34, 23)}" fill="none" stroke="#C99B91" stroke-width=".5"/></g>`)}
    <circle r="9.5" fill="#E4BCB2" stroke="#C3958B" stroke-width=".7"/>${times(12, (i) => `<circle cx="${f(Math.cos(i * .524) * 6)}" cy="${f(Math.sin(i * .524) * 6)}" r="1.2" fill="#B9877C"/>`)}</g>`;
  const at = (x: number, y: number, r: number, rot = 0) => `<use href="#fl" transform="translate(${x} ${y}) rotate(${rot}) scale(${f(r / 5) / 10})"/>`;
  const leaf = (x: number, y: number, l: number, rot: number) => `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0C${f(l * .2)} ${f(-l * .25)} ${f(l * .19)} ${f(-l * .7)} ${f(l * .03)} ${-l}C${f(-l * .07)} ${f(-l * .7)} ${f(-l * .08)} ${f(-l * .3)} 0 0ZM0 0Q${f(l * .07)} ${f(-l * .55)} ${f(l * .03)} ${f(-l * .96)}" fill="#E9C6BD" stroke="#C3958B" stroke-width=".8"/>`;
  const stem = (d: string) => `<path d="${d}" fill="none" stroke="#C99C92" stroke-width="3.2" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#F6E2DC" stroke-width="1.1" stroke-linecap="round"/>`;
  const tall = stem('M196 618C150 560 130 500 140 430S170 330 150 250 110 140 128 40') + stem('M150 250C120 230 96 210 80 180') + stem('M141 420C110 400 86 390 64 392') + stem('M140 120C160 100 172 84 178 66')
    + leaf(140, 160, 62, -40) + leaf(150, 300, 70, 45) + leaf(136, 470, 64, -60) + leaf(168, 560, 58, 30)
    + at(128, 44, 34, 10) + at(180, 70, 26, -6) + at(84, 180, 52, 4) + at(176, 300, 44, -14) + at(66, 392, 36, 16) + at(150, 430, 30, 2) + at(120, 560, 42, -8) + at(190, 600, 24, 12);
  const tulip = `<path d="M176 36C206 150 252 330 300 600L254 600C224 380 192 200 176 36Z" fill="url(#tl)"/><path d="M178 60C206 200 240 380 276 600" fill="none" stroke="#D4DC9F" stroke-opacity=".7" stroke-width="1.6"/>
    <path d="M112 226C140 300 176 420 196 600" fill="none" stroke="url(#ts)" stroke-width="10" stroke-linecap="round"/>
    <g transform="translate(112 228) rotate(-46)"><path d="M-14-16C-48-70-40-150 4-176C40-150 58-78 28-12Z" fill="url(#ta)"/>
    <path d="M2 4C-60-6-70-112-34-166C-8-146 8-70 2 4Z" fill="url(#tc)" stroke="#DF7B94" stroke-width="1.4"/><path d="M2 4C58-4 70-104 44-166C18-140 2-68 2 4Z" fill="url(#tc)" stroke="#DF7B94" stroke-width="1.4"/>
    <path d="M0 8C-52 0-54-112-2-178C50-112 52 0 0 8Z" fill="url(#tb)" stroke="#E07D96" stroke-width="1.6"/><path d="M-26-20C-34-70-24-120-4-160" fill="none" stroke="#FFF" stroke-opacity=".8" stroke-width="2.4"/><path d="M-10 2C-4 4 4 4 10 2" fill="none" stroke="#7D913C" stroke-width="5" stroke-linecap="round"/></g>`;
  return svgPage(`<defs>${fleur}
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">${stops([0, '#F4DCD5'], [.55, '#EDCDC4'], [1, '#E4BBB0'])}</linearGradient>
      <linearGradient id="ts" x1="0" y1="0" x2="1" y2="1">${stops([0, '#8A9A46'], [1, '#3D4B1B'])}</linearGradient><linearGradient id="tl">${stops([0, '#4D5E22'], [.5, '#7D913C'], [1, '#3B4A18'])}</linearGradient>
      <linearGradient id="ta" x1="0" y1="0" x2="0" y2="1">${stops([0, '#E4728F'], [.55, '#F2B9C6'], [1, '#F9DBE2'])}</linearGradient><linearGradient id="tb">${stops([0, '#F7C9D3'], [.5, '#FFF3F5'], [1, '#F3B4C3'])}</linearGradient><linearGradient id="tc">${stops([0, '#EC96AA'], [.45, '#FBE1E7'], [1, '#E98AA1'])}</linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/><rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="none" stroke="#FFF6F2" stroke-width="1" opacity=".8"/><rect x="27" y="27" width="${W - 54}" height="${H - 54}" fill="none" stroke="#C3958B" stroke-width=".6" opacity=".6"/>
    <g transform="translate(${W - 138} -18) scale(.86)">${tall}</g>
    <g transform="translate(24 ${H - 256}) scale(.45)">${tulip}</g>`);
}

// ── Le Sceau de Cire ─────────────────────────────────────────────────────────

/** Petit générateur stable : le papier déchiré est le même à chaque export */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function sceauSvg(): string {
  const r = rng(5);
  const M = 26, n = 40;
  const edge: string[] = [];
  const j = () => r() * 7;
  for (let i = 0; i <= n; i++) edge.push(`${f(M + (i / n) * (W - 2 * M))} ${f(M + j())}`);
  for (let i = 1; i <= n; i++) edge.push(`${f(W - M - j())} ${f(M + (i / n) * (H - 2 * M))}`);
  for (let i = n - 1; i >= 0; i--) edge.push(`${f(M + (i / n) * (W - 2 * M))} ${f(H - M - j())}`);
  for (let i = n - 1; i > 0; i--) edge.push(`${f(M + j())} ${f(M + (i / n) * (H - 2 * M))}`);

  const lp = (a: number, w: number) => `M0 0C${f(w * .7)} ${f(-a * .2)} ${f(w * .62)} ${f(-a * .78)} ${f(w * .18)} ${f(-a * .98)}Q0 ${f(-a * 1.06)} ${f(-w * .18)} ${f(-a * .98)}C${f(-w * .62)} ${f(-a * .78)} ${f(-w * .7)} ${f(-a * .2)} 0 0Z`;
  const mesh = [1, 2, 3, 4].map((k) => { const y = -40 * (.16 + k * .17), h = 24.8 * .42 * Math.sin(Math.PI * (.18 + k * .17)); return `M${f(-h)} ${f(y)}Q0 ${f(y - 2.4)} ${f(h)} ${f(y)}`; }).join('') + 'M0-4L0-36M0-8Q7.4-20 4-34.4M0-8Q-7.4-20-4-34.4';
  const L = 'fill="#FFFAF3" stroke="#D9C8B4" stroke-width=".9"', K = 'fill="none" stroke="#CDB9A3" stroke-width=".6"';
  const pearl = (x: number, y: number, q: number) => `<circle cx="${x}" cy="${y}" r="${q}" fill="#EFE6DA" stroke="#CBB9A3" stroke-width=".5"/><circle cx="${f(x - q * .32)}" cy="${f(y - q * .34)}" r="${f(q * .34)}" fill="#FFF"/>`;
  const flower = (id: string, p: number) => `<g id="${id}">${times(p, (i) => `<g transform="rotate(${f(i * 360 / p)})"><path d="${lp(40, 24.8)}" ${L}/><path d="${mesh}" ${K}/></g>`)}${times(p, (i) => `<path d="${lp(24.8, 20)}" fill="#FBF3E8" stroke="#D9C8B4" stroke-width=".9" transform="rotate(${f((i + .5) * 360 / p)})"/>`)}${pearl(0, 0, 8)}</g>`;
  const at = (id: string, x: number, y: number, q: number, rot: number) => `<use href="#${id}" transform="translate(${x} ${y}) rotate(${rot}) scale(${f(q * 10 / 40) / 10})"/>`;
  const leaf = (x: number, y: number, l: number, rot: number) => { const w = l * .28; return `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0C${f(w)} ${f(-l * .3)} ${f(w * .8)} ${f(-l * .75)} 0 ${-l}C${f(-w * .8)} ${f(-l * .75)} ${f(-w)} ${f(-l * .3)} 0 0Z" ${L}/><path d="M0 0L0 ${f(-l * .96)}${[1, 2, 3, 4, 5, 6].map((k) => { const y2 = -l * k / 7.4, s = w * .78 * Math.sin(Math.PI * k / 7.4); return `M0 ${f(y2)}L${f(s)} ${f(y2 - l * .08)}M0 ${f(y2)}L${f(-s)} ${f(y2 - l * .08)}`; }).join('')}" ${K}/></g>`; };
  const corner = `<g id="co">${leaf(92, 74, 74, 58)}${leaf(44, 110, 86, -168)}${leaf(60, 96, 58, -140)}${at('l8', 48, 56, 40, 8)}${at('l7', 122, 40, 26, 20)}${at('l7', 36, 150, 24, -12)}${pearl(88, 92, 5.5)}${pearl(20, 112, 4.5)}${pearl(60, 196, 6)}${pearl(160, 30, 4)}</g>`;
  // Brin de fleurs séchées, 150 × 240
  const q = rng(4);
  let st = '', fl = '';
  for (const [tx, ty] of [[110, 22], [70, 40], [132, 66], [96, 88], [58, 104], [126, 120]]) {
    st += `M40 236Q${f((40 + tx) / 2 + (q() - .5) * 30)} ${f((236 + ty) / 2 + (q() - .5) * 30)} ${tx} ${ty}`;
    for (let k = 0, m = 5 + Math.floor(q() * 4); k < m; k++) {
      const a = q() * Math.PI * 2, d = 4 + q() * 16, x = f(tx + Math.cos(a) * d), y = f(ty + Math.sin(a) * d), s = 3.4 + q() * 2.4;
      st += `M${tx} ${ty}L${x} ${y}`;
      fl += `<g transform="translate(${x} ${y})">${times(5, (i) => `<ellipse cy="${f(-s * .55)}" rx="${f(s * .34)}" ry="${f(s * .55)}" transform="rotate(${i * 72})" fill="#FBF4E6" stroke="#CDB79C" stroke-width=".4"/>`)}<circle r="${f(s * .24)}" fill="#A07A46"/></g>`;
    }
  }
  const sprig = `<g id="sp"><path d="${st}" fill="none" stroke="#8A6A44" stroke-width="1.1" stroke-linecap="round"/>${fl}</g>`;
  const k = .8;
  return svgPage(`<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1">${stops([0, '#EEDBCC'], [.5, '#D8B9A4'], [1, '#ECD6C6'])}</linearGradient><radialGradient id="p" cx=".4" cy=".3" r=".9">${stops([0, '#FFFCF6'], [.8, '#F8F0E3'])}</radialGradient>${flower('l8', 8)}${flower('l7', 7)}${corner}${sprig}</defs>
    <rect width="${W}" height="${H}" fill="url(#b)"/><polygon points="${edge.join(' ')}" fill="#8F6A52" opacity=".22" transform="translate(2 4)"/><polygon points="${edge.join(' ')}" fill="url(#p)"/>
    <use href="#sp" transform="translate(${W - 34} 128) scale(-.62 .62) rotate(-14)"/><use href="#sp" transform="translate(16 ${H - 300}) scale(.62) rotate(10)"/>
    <use href="#co" transform="translate(12 12) scale(${k})"/><use href="#co" transform="translate(${W - 12} 12) scale(${-k} ${k})"/><use href="#co" transform="translate(12 ${H - 12}) scale(${k} ${-k})"/><use href="#co" transform="translate(${W - 12} ${H - 12}) scale(${-k})"/>`);
}

// ── L'Orchidée ───────────────────────────────────────────────────────────────

/** Contour de la carte (400 × 600) : coins creusés, haut et bas en arc */
function cardPath(d: number): string {
  const R = 400 - d, B = 600 - d, ty = 70 + d * .5, by = 560 - d * .5, c = 30;
  return `M${d} ${ty + c}A30 30 0 0 0 ${d + c} ${ty}L${d + 48} ${ty}L${d + 48} ${ty - 12}L118 ${ty - 12}C150 ${ty - 12} 160 ${d} 200 ${d}C240 ${d} 250 ${ty - 12} 282 ${ty - 12}L${R - 48} ${ty - 12}L${R - 48} ${ty}L${R - c} ${ty}A30 30 0 0 0 ${R} ${ty + c}L${R} ${by - c}A30 30 0 0 0 ${R - c} ${by}L${R - 48} ${by}L${R - 48} ${by + 10}L282 ${by + 10}C250 ${by + 10} 240 ${B} 200 ${B}C160 ${B} 150 ${by + 10} 118 ${by + 10}L${d + 48} ${by + 10}L${d + 48} ${by}L${d + c} ${by}A30 30 0 0 0 ${d} ${by - c}Z`;
}

function orchideeSvg(): string {
  const V = 'fill="none" stroke="#C4799A" stroke-width=".4" opacity=".55"', E = 'stroke="#C97A9C" stroke-width=".6"';
  const veins = times(7, (i) => { const t = (i / 6 - .5) * 2; const x = f(t * 10), y = f(-38 * (1 - Math.abs(t) * .25)); return `M0-3Q${f(x * .35)} ${f(y * .55)} ${x} ${y}`; });
  const bloom = `<g id="or">${[0, 142, -142].map((a) => `<g transform="rotate(${a}) scale(${a ? .9 : 1})"><path d="M0 2C-15-6-19-32-3-43Q0-45 3-43C19-32 15-6 0 2Z" fill="url(#op)" ${E}/><path d="${veins}" ${V}/></g>`).join('')}
    ${[1, -1].map((s) => `<g transform="scale(${s} 1) rotate(-8)"><path d="M2 1C-2-24-30-40-46-27C-58-16-54 10-34 17C-18 21-4 12 2 1Z" fill="url(#oq)" ${E}/><path d="M0-2Q-18-16-44-20M0-2Q-20-10-50-10M0-1Q-22-2-50 2M0 0Q-20 6-42 12M0-3Q-14-22-36-32M0 1Q-14 10-28 16" ${V}/></g>`).join('')}
    <path d="M0-3C-6-3-13 0-14 6C-15 11-10 13-6 10C-7 15-5 20-2 22C-3 25-6 27-4 29C-1 29 0 26 0 24C0 26 1 29 4 29C6 27 3 25 2 22C5 20 7 15 6 10C10 13 15 11 14 6C13 0 6-3 0-3Z" fill="url(#ol)" stroke="#5C1029" stroke-width=".5"/><path d="M-5 2C-3-1 3-1 5 2C4 8 1 12 0 13C-1 12-4 8-5 2Z" fill="#F3B54A"/>
    <path d="M-5-2C-6-9-3-13 0-13C3-13 6-9 5-2C3 0-3 0-5-2Z" fill="#FDF6F0" stroke="#D6B7A4" stroke-width=".5"/><ellipse cy="-6" rx="2.2" ry="2.6" fill="#6E1734"/></g>`;
  const at = (x: number, y: number, s: number, r: number) => `<use href="#or" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`;
  const stem = (d: string) => `<path d="${d}" fill="none" stroke="#7F8F4E" stroke-width="3.2" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#B9C47E" stroke-width="1" opacity=".7"/>`;
  const bud = (x: number, y: number, r: number) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="14" transform="rotate(${r} ${x} ${y})" fill="url(#ob)" stroke="#7D8A45" stroke-width=".6"/>`;
  const sx = (W - 44) / 400, sy = (H - 40) / 600;
  return svgPage(`<defs><radialGradient id="op" cx=".5" cy=".9" r="1">${stops([0, '#FFF8FA'], [.45, '#F6D9E5'], [.85, '#E3A5C0'], [1, '#D48BAB'])}</radialGradient><radialGradient id="oq" cx=".9" cy=".6" r="1.1">${stops([0, '#FFFAFC'], [.4, '#F4D4E1'], [.85, '#DF9CB9'], [1, '#CF83A4'])}</radialGradient>
      <linearGradient id="ol" x1="0" y1="0" x2="0" y2="1">${stops([0, '#A3294F'], [1, '#6F1634'])}</linearGradient><linearGradient id="ob" x1="0" y1="0" x2="1" y2="1">${stops([0, '#E4E3B0'], [1, '#8F9A4E'])}</linearGradient>
      <radialGradient id="ow" cx=".5" cy=".4" r=".9">${stops([0, '#75203F'], [1, '#4A1025'])}</radialGradient><linearGradient id="oo" x1="0" y1="0" x2="1" y2="1">${stops([0, '#A2577A'], [1, '#86385B'])}</linearGradient><radialGradient id="oc" cx=".45" cy=".35" r=".9">${stops([0, '#FDF4F7'], [.55, '#F6DFE8'], [1, '#EBC6D5'])}</radialGradient>${bloom}</defs>
    <rect width="${W}" height="${H}" fill="url(#ow)"/>
    <g transform="translate(22 20) scale(${sx.toFixed(4)} ${sy.toFixed(4)})"><path d="${cardPath(0)}" fill="url(#oo)"/><path d="${cardPath(6)}" fill="#E7BFD0"/><path d="${cardPath(12)}" fill="url(#oc)"/><path d="${cardPath(20)}" fill="none" stroke="#FFF6F9" stroke-width="1.4"/><path d="${cardPath(24)}" fill="none" stroke="#C78AA5" stroke-width=".7"/></g>
    <g transform="translate(${W - 204} -8) scale(1.12)">${stem('M172 168C160 130 130 100 90 84')}${bud(176, 164, -30)}${at(130, 86, 1.15, 10)}${at(62, 56, .9, -12)}</g>
    <g transform="translate(-12 ${H - 222}) scale(.98)">${stem('M14 40C40 70 60 120 96 160C120 186 150 200 176 214')}${bud(10, 32, -20)}${at(48, 66, .95, -14)}${at(78, 154, 1.3, 4)}${at(158, 192, .9, 18)}</g>`);
}

// ── La Harpe de David : rayures marine et ovale ivoire ───────────────────────

function harpeSvg(): string {
  const n = 15, w = W / (2 * n - 1);
  const e = (dx: number, style: string) => `<ellipse cx="${W / 2}" cy="${H / 2}" rx="${W / 2 - 20 - dx}" ry="${H / 2 - 14 - dx}" ${style}/>`;
  return svgPage(`<defs><linearGradient id="bo" x1=".1" y1="0" x2=".95" y2=".84">${stops([0, '#FDF7EC'], [.33, '#F6EEE1'], [.67, '#F9F3E8'], [1, '#F3EADD'])}</linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bo)"/>${times(n, (i) => `<rect x="${f(i * 2 * w)}" width="${f(w)}" height="${H}" fill="#0D1D39"/>`)}
    ${e(0, 'fill="url(#bo)" stroke="#0D1D39" stroke-width="8"')}${e(13, 'fill="none" stroke="#0D1D39" stroke-width="1"')}`);
}

// ── Fragments des visuels en pied ────────────────────────────────────────────

const bg = (u: string, pos = 'center', size = '100% 100%') => `background:${u} ${pos}/${size} no-repeat;`;

/** Carton de La Libellule : 734 × 1480 deux fois trop haut ; deux moitiés fondues en diagonale. */
const LI = { k: W / 754, y0: 88, skip: 222 };

/**
 * Noisette et Sauge : la carte à pois du faire-part (noisette.css, 100cqw = 595 px), nœud,
 * montgolfière et ballons en haut, cheval en bas. `dir` : dossier des dessins dans public/.
 */
const ribbonArt = (dir: string, colors: ArtSpec['colors']): ArtSpec => ({
  images: Object.fromEntries(['carte-haut', 'carte-milieu', 'carte-bas', 'noeud', 'montgolfiere', 'ballons', 'cheval', 'nuage'].map((n) => [n, `${dir}/${n}.webp`])),
  colors,
  fonts: { script: "'Snell Roundhand', 'Oheve Anglaise', 'Pinyon Script', cursive" },
  inset: [212, 78, 158, 78], heroBase: 100, rule: 'star', crest: 'none',
  css: (img) => {
    const top = f(34.26 * W / 100), bottom = f(23.15 * W / 100);
    const pic = (cls: string, k: string, x: number, y: number, size: number) =>
      `.sd-page .${cls}{left:${f(x - size / 2)}px;top:${f(y - size / 2)}px;width:${size}px;height:${size}px;${bg(img(k))}}`;
    return `.sd-page .sd-card{top:0;height:${H}px;background:${img('carte-haut')} 0 0/${W}px ${top}px no-repeat,${img('carte-bas')} 0 ${f(H - bottom)}px/${W}px ${bottom}px no-repeat;}
      .sd-page .sd-paper{top:${f(top - 1)}px;height:${f(H - top - bottom + 2)}px;background:${img('carte-milieu')} 0 0/${W}px ${f(35.65 * W / 100)}px repeat round;}
      ${pic('sd-c1', 'nuage', 92, 232, 118)}${pic('sd-c2', 'nuage', 400, 136, 92)}${pic('sd-c3', 'nuage', 498, 738, 128)}${pic('sd-c4', 'nuage', 98, 738, 116)}
      ${pic('sd-air', 'montgolfiere', 106, 148, 176)}${pic('sd-bunch', 'ballons', 492, 172, 164)}${pic('sd-bow', 'noeud', W / 2, 66, 226)}${pic('sd-horse', 'cheval', W / 2, H - 93, 106)}
      .sd-page .sd-logo{left:${(W - 80) / 2}px;top:auto;bottom:56px;width:80px;}`;
  },
  // Un logo choisi prend la place du cheval
  layer: (_c, _he, logo) => ['paper', 'card', 'c1', 'c2', 'c3', 'c4', 'air', 'bunch', 'bow'].map((k) => `<div class="sd-abs sd-${k}"></div>`).join('')
    + (logo ? `<div class="sd-abs sd-logo">${logo}</div>` : '<div class="sd-abs sd-horse"></div>'),
});

export const EVENT_ART: Record<EventArtSet, ArtSpec> = {
  tulipe: {
    colors: { paper: '#F6E3DC', ink: '#5F3A32', foil: '#6F3F37', soft: '#C79D93', muted: '#7D5B52' },
    inset: [84, 136, 88, 150], heroBase: 118, rule: 'dot', crest: 'logo',
    css: () => once(tulipeSvg()), layer: () => ART_DIV,
  },
  sceau: {
    inset: [84, 122, 88, 122], heroBase: 108, rule: 'lozenge', crest: 'wax',
    css: () => once(sceauSvg()), layer: () => ART_DIV,
  },
  orchidee: {
    colors: { paper: '#FBEEF2', ink: '#6B1D3C', foil: '#5A172E', soft: '#C98AA5', muted: '#8A4A64' },
    inset: [122, 112, 108, 112], heroBase: 112, rule: 'lozenge', crest: 'logo',
    css: () => once(orchideeSvg()), layer: () => ART_DIV,
  },
  libellule: {
    images: { bg: 'faire-part-libellule/carton.webp' },
    inset: [164, 126, 214, 178], heroBase: 92, rule: 'lozenge', crest: 'logo',
    css: (img) => {
      const size = `${W}px ${f(1480 * LI.k)}px`;
      // La couture va du bas-gauche au haut-droite, là où le carton est vide.
      const mask = 'linear-gradient(146deg,#000 47%,transparent 52%)';
      return `.sd-bot{top:0;height:${H}px;${bg(img('bg'), `0 ${f(-(LI.y0 + LI.skip) * LI.k)}px`, size)}}
        .sd-top{top:0;height:${H}px;${bg(img('bg'), `0 ${f(-LI.y0 * LI.k)}px`, size)}-webkit-mask-image:${mask};mask-image:${mask};}`;
    },
    layer: () => '<div class="sd-abs sd-bot"></div><div class="sd-abs sd-top"></div>',
  },
  harpe: {
    images: { lyre: 'faire-part-harpe/lyre.svg' },
    inset: [72, 128, 92, 128], heroBase: 112, rule: 'lozenge', crest: 'emblem',
    css: (img) => `${once(harpeSvg())}.sd-emblem{width:84px;height:84px;${bg(img('lyre'), '-88px -292px', '310px 595px')}}`,
    layer: () => ART_DIV,
  },
  septcent: {
    images: { maison: 'faire-part-770/770.svg', bouquet: 'faire-part-770/bouquet.svg', couronne: 'faire-part-770/couronne.svg' },
    inset: [52, 108, 174, 108], heroBase: 108, rule: 'lozenge', crest: 'emblem',
    css: (img) => `.sd-page .sd-f1,.sd-page .sd-f2{top:-14px;width:140px;height:190px;${bg(img('bouquet'))}}
      .sd-page .sd-f1{left:-26px;}.sd-page .sd-f2{left:auto;right:-26px;transform:scaleX(-1);}
      .sd-page .sd-house{left:${(W - 222) / 2}px;width:222px;bottom:36px;height:137px;${bg(img('maison'))}}
      .sd-emblem{width:78px;height:78px;${bg(img('couronne'))}}`,
    layer: (c) => `${svgPage(`<rect x="22" y="22" width="${W - 44}" height="${H - 44}" fill="none" stroke="${c.foil}" stroke-width="1.6"/><rect x="28" y="28" width="${W - 56}" height="${H - 56}" fill="none" stroke="${c.soft}" stroke-width=".7"/>`)}<div class="sd-abs sd-house"></div><div class="sd-abs sd-f1"></div><div class="sd-abs sd-f2"></div>`,
  },
  flamme: {
    images: { bg: 'faire-part-flamme/carte.svg' },
    inset: [116, 130, 120, 130], heroBase: 100, rule: 'lozenge', crest: 'flame',
    // La carte occupe 22…478 × 112…814 du dessin : agrandie pour toucher le haut et le bas.
    css: (img) => `.sd-art{top:0;height:${H}px;${bg(img('bg'), `${f((W - 598) / 2)}px -133px`, '598px 1148px')}}
      .sd-page .sd-plain{left:170px;width:255px;top:552px;height:22px;background:#FDF9EC;}`,
    layer: () => `${ART_DIV}<div class="sd-abs sd-plain"></div>`,
  },
  soleil: {
    images: { ciel: 'faire-part-soleil/ciel.svg', collines: 'faire-part-soleil/collines.svg', fleurs: 'faire-part-soleil/fleurs.svg' },
    inset: [64, 112, 176, 112], heroBase: 112, rule: 'dot', crest: 'flame',
    css: (img) => `.sd-page .sd-ciel{top:0;height:${H}px;background:#FFE3B0 ${img('ciel')} 0 0/${W}px ${f(W * 1.92)}px no-repeat;}
      .sd-page .sd-col{top:0;height:${H}px;${bg(img('collines'), '0 96px', `${W}px ${f(W * 1.92)}px`)}}
      .sd-page .sd-f1,.sd-page .sd-f2{top:auto;bottom:0;height:260px;width:200px;${bg(img('fleurs'), 'left bottom', '430px 826px')}}
      .sd-page .sd-f2{left:auto;right:0;background-position:right bottom;}`,
    layer: (c) => `<div class="sd-abs sd-ciel"></div><div class="sd-abs sd-col"></div>${svgPage(`<rect x="80" y="46" width="${W - 160}" height="${H - 46 - 158}" rx="22" fill="${c.paper}" opacity=".93"/><rect x="87" y="53" width="${W - 174}" height="${H - 53 - 165}" rx="17" fill="none" stroke="${c.soft}" stroke-width="1" opacity=".6"/>`)}<div class="sd-abs sd-f1"></div><div class="sd-abs sd-f2"></div>`,
  },
  // Le Taxi Jaune : la carte « par avion » du faire-part (taxi.css, dessin 500 px de large → × 1,19)
  taxi: {
    images: { haut: 'faire-part-taxi/bord-haut.svg', cote: 'faire-part-taxi/bord-cote.svg', timbre: 'faire-part-taxi/timbre.svg', immeuble: 'faire-part-taxi/immeuble.svg' },
    colors: { paper: '#FFF4D7', ink: '#132D50', foil: '#B83829', soft: '#73B5D4', muted: '#132D50' },
    fonts: { title: "'Arvo', Rockwell, Georgia, serif", script: "'Damion', 'Brush Script MT', cursive", body: "'Courier Prime', 'Frank Ruhl Libre', 'Courier New', monospace" },
    inset: [196, 84, 290, 84], heroBase: 100, rule: 'dot', crest: 'none',
    css: (img) => {
      const b = f(4.8 * 5.95), side = f(12.4 * 5.95);
      return `.sd-page .sd-bh{top:0;height:${b}px;${bg(img('haut'), '0 0', `${W}px ${b}px`)}}
      .sd-page .sd-bb{top:auto;bottom:0;height:${b}px;${bg(img('haut'), '0 0', `${W}px ${b}px`)}transform:rotate(180deg);}
      .sd-page .sd-sl,.sd-page .sd-sr{top:${b}px;height:${H - 2 * b}px;width:${b}px;background:${img('cote')} 0 0/${b}px ${side}px repeat-y;background-repeat:no-repeat round;}
      .sd-page .sd-sl{left:0;}.sd-page .sd-sr{left:auto;right:0;transform:rotate(180deg);}
      .sd-page .sd-line{top:${f(4.27 * 5.95)}px;bottom:${f(4.27 * 5.95)}px;left:${f(4.27 * 5.95)}px;right:${f(4.27 * 5.95)}px;width:auto;height:auto;border:1.5px solid #12294A;border-radius:1px;}
      .sd-page .sd-stamp{left:${f(70.4 * 5.95)}px;top:${f(13 * 5.95)}px;width:${f(17.6 * 5.95)}px;height:${f(17.6 * 5.95)}px;${bg(img('timbre'))}}
      .sd-page .sd-house{left:${f(10 * 5.95)}px;bottom:${f(9.2 * 5.95)}px;top:auto;width:${f(80 * 5.95)}px;height:${f(80 * 5.95 * 184 / 400)}px;${bg(img('immeuble'))}}`;
    },
    layer: () => '<div class="sd-abs sd-bh"></div><div class="sd-abs sd-bb"></div><div class="sd-abs sd-sl"></div><div class="sd-abs sd-sr"></div><div class="sd-abs sd-line"></div><div class="sd-abs sd-stamp"></div><div class="sd-abs sd-house"></div>',
  },
  // Le Billet de Match : la carte au damier du faire-part (basket.css, × 1,19)
  basket: {
    images: { haut: 'faire-part-basket/haut.svg', bas: 'faire-part-basket/bas.svg', confettis: 'faire-part-basket/confettis.svg' },
    colors: { paper: '#FFF4D7', ink: '#241749', foil: '#FE632E', soft: '#9788D5', muted: '#5C5078' },
    fonts: { title: "'Anton', Impact, 'Arial Narrow', sans-serif", script: "'Anton', Impact, 'Arial Narrow', sans-serif", body: "'Courier Prime', 'Frank Ruhl Libre', 'Courier New', monospace" },
    inset: [252, 70, 232, 70], heroBase: 100, rule: 'dot', crest: 'none',
    css: (img) => {
      const u = 5.95;
      return `.sd-page .sd-bg{top:0;height:${H}px;background:#C7B5F7 ${img('confettis')} 0 0/${W}px auto no-repeat;}
      .sd-page .sd-frame{top:${f(6.1 * u)}px;bottom:${f(6.1 * u)}px;left:${f(4.5 * u)}px;right:${f(4.5 * u)}px;width:auto;height:auto;border-radius:${f(6.3 * u)}px;background:#241749;}
      .sd-page .sd-card{top:${f((6.1 + 1.9) * u)}px;bottom:${f((6.1 + 2.5) * u)}px;left:${f((4.5 + 2.3) * u)}px;right:${f((4.5 + 2.3) * u)}px;width:auto;height:auto;border-radius:${f(5 * u)}px;background:#FFF4D7;}
      .sd-page .sd-top{top:0;height:${f(W * 200 / 500)}px;${bg(img('haut'))}}
      .sd-page .sd-bot{top:auto;bottom:${f(8 * u)}px;height:${f(W * 140 / 500)}px;${bg(img('bas'))}}`;
    },
    layer: () => '<div class="sd-abs sd-bg"></div><div class="sd-abs sd-frame"></div><div class="sd-abs sd-card"></div><div class="sd-abs sd-top"></div><div class="sd-abs sd-bot"></div>',
  },
  // Le petit cirque : la carte rayée du faire-part (cirque.css), fanions et éléphant en haut, tambour en bas
  cirque: {
    images: { haut: 'faire-part-cirque/carte-haut.webp', milieu: 'faire-part-cirque/carte-milieu.webp', bas: 'faire-part-cirque/carte-bas.webp', fanions: 'faire-part-cirque/fanions.webp', elephant: 'faire-part-cirque/elephant.webp', tambour: 'faire-part-cirque/tambour.webp' },
    colors: { paper: '#EFEBDF', ink: '#7E2F20', foil: '#853625', soft: '#96602C', muted: '#8A5526' },
    fonts: { title: "'Bodoni 72', 'Bodoni Moda', Baskerville, Georgia, serif", script: "'Oheve Savoye', 'Euphoria Script', 'Frank Ruhl Libre', cursive" },
    inset: [232, 92, 132, 92], heroBase: 100, rule: 'star', crest: 'none',
    css: (img) => {
      const u = W / 100;
      const haut = f(61.574 * u), bas = f(35.648 * u);
      // Savoye : écriture de la maquette, présente sur iPhone et Mac ; Euphoria Script ailleurs
      return `@font-face{font-family:'Oheve Savoye';src:local('SavoyeLetPlain'),local('Savoye LET Plain:1.0'),local('Savoye LET');size-adjust:116%;}
      .sd-page .sd-card{top:0;height:${H}px;background:${img('haut')} 0 0/${W}px ${haut}px no-repeat,${img('bas')} 0 ${f(H - bas)}px/${W}px ${bas}px no-repeat,${img('milieu')} 0 ${f(11.574 * u)}px/${W}px ${f(50 * u)}px repeat-y;}
      .sd-page .sd-flags{left:${(W - 280) / 2}px;top:26px;width:280px;height:136px;${bg(img('fanions'), '0 -83px', '280px 280px')}}
      .sd-page .sd-eleph{left:${(W - 124) / 2}px;top:100px;width:124px;height:124px;${bg(img('elephant'))}}
      .sd-page .sd-drum{left:${(W - 104) / 2}px;top:auto;bottom:36px;width:104px;height:104px;${bg(img('tambour'))}}
      .sd-page .sd-logo{left:${(W - 80) / 2}px;top:auto;bottom:46px;width:80px;}
      .sd-page .pn-couple.script{margin-top:3px;}`;
    },
    // Un logo choisi prend la place du tambour, comme sur le site
    layer: (_c, _he, logo) => `<div class="sd-abs sd-card"></div><div class="sd-abs sd-flags"></div><div class="sd-abs sd-eleph"></div>${logo ? `<div class="sd-abs sd-logo">${logo}</div>` : '<div class="sd-abs sd-drum"></div>'}`,
  },
  // Petit matelot : la carte postale « par avion » du faire-part (matelot.css, 100cqw = 595 px)
  matelot: {
    images: { bord: 'faire-part-matelot/bord.svg', cote: 'faire-part-matelot/cote.svg', vague: 'faire-part-matelot/vague.svg', mer: 'faire-part-matelot/mer.svg', papier: 'faire-part-matelot/papier.webp', phare: 'faire-part-matelot/phare.webp', voilier: 'faire-part-matelot/voilier.webp', crabe: 'faire-part-matelot/crabe.webp' },
    colors: { paper: '#F0E9DA', ink: '#1D4461', foil: '#1D4461', soft: '#7CA8B2', muted: '#99352A' },
    fonts: { script: "'Snell Roundhand', 'Oheve Anglaise', 'Pinyon Script', cursive" },
    inset: [204, 72, 140, 72], heroBase: 100, rule: 'star', crest: 'none',
    css: (img) => {
      const tile = f(W / 12); // 12 motifs entiers dans la largeur
      const pic = (cls: string, k: string, x: number, y: number, size: number) =>
        `.sd-page .${cls}{left:${x}px;top:${y}px;width:${size}px;height:${size}px;${bg(img(k))}}`;
      return `.sd-page .sd-post{top:0;height:${H}px;background:
          ${img('vague')} 0 40px/${tile}px 15px repeat-x,
          ${img('bord')} 0 7px/${tile}px 11px repeat-x,${img('bord')} 0 ${H - 18}px/${tile}px 11px repeat-x,
          ${img('cote')} 8px 0/11px 50px no-repeat round,${img('cote')} ${W - 19}px 0/11px 50px no-repeat round,
          ${img('papier')} 0 0/476px auto;}
        .sd-page .sd-sea{top:${H - 78}px;height:50px;${`background:${img('mer')} 0 0/${tile}px 50px repeat-x;`}}
        ${pic('sd-tower', 'phare', 152, 36, 172)}${pic('sd-boat', 'voilier', 274, 46, 158)}${pic('sd-crab', 'crabe', (W - 88) / 2, H - 142, 88)}`;
    },
    layer: () => ['post', 'sea', 'tower', 'boat', 'crab'].map((k) => `<div class="sd-abs sd-${k}"></div>`).join(''),
  },
  // Le Polo : la carte bordée de tartan (polo.css, 100cqw = 595 px), le blason en tête, le cheval au bas
  polo: {
    images: { haut: 'faire-part-polo/carte-haut.webp', milieu: 'faire-part-polo/carte-milieu.webp', bas: 'faire-part-polo/carte-bas.webp', blason: 'faire-part-polo/blason.webp', galop: 'faire-part-polo/galop.webp' },
    colors: { paper: '#F3ECDF', ink: '#512C1B', foil: '#512C1B', soft: '#9A6D3A', muted: '#7A4E2A' },
    fonts: { title: "'Bodoni 72', 'Bodoni Moda', Baskerville, Georgia, serif", script: "'Snell Roundhand', 'Oheve Anglaise', 'Pinyon Script', cursive" },
    inset: [44, 84, 158, 84], heroBase: 96, rule: 'star', crest: 'emblem',
    css: (img) => {
      // Le tartan se répète tous les quarts de largeur : 6 motifs entiers dans la hauteur, les bords tombent juste
      const tile = H / 6;
      const end = f(tile * 1.01852);
      return `.sd-page .sd-card{top:0;height:${H}px;background:${img('haut')} 0 0/${W}px ${end}px no-repeat,${img('bas')} 0 ${f(H - end)}px/${W}px ${end}px no-repeat,${img('milieu')} 0 ${f(tile)}px/${W}px ${f(tile * 3)}px repeat-y;}
        .sd-page .sd-horse{left:${(W - 150) / 2}px;top:auto;bottom:26px;width:150px;height:150px;${bg(img('galop'))}}
        .sd-emblem{width:132px;height:132px;${bg(img('blason'))}}`;
    },
    layer: () => '<div class="sd-abs sd-card"></div><div class="sd-abs sd-horse"></div>',
  },
  noisette: ribbonArt('faire-part-noisette', { paper: '#F3EBDF', ink: '#532E17', foil: '#7D4A29', soft: '#BD914C', muted: '#7D4A29' }),
  // Sauge : la même carte, en vert (sauge.css)
  sauge: ribbonArt('faire-part-sauge', { paper: '#EEECE0', ink: '#1D462E', foil: '#234A35', soft: '#6F966E', muted: '#3D6443' }),
};

export const EVENT_STYLE_ART: Record<string, EventArtSet> = {
  'faire-part-tulipe': 'tulipe',
  'faire-part-sceau': 'sceau',
  'faire-part-orchidee': 'orchidee',
  'faire-part-libellule': 'libellule',
  'faire-part-harpe': 'harpe',
  'faire-part-770': 'septcent',
  'faire-part-flamme': 'flamme',
  'faire-part-soleil': 'soleil',
  'faire-part-taxi': 'taxi',
  'faire-part-basket': 'basket',
  'faire-part-cirque': 'cirque',
  'faire-part-matelot': 'matelot',
  'faire-part-polo': 'polo',
  'faire-part-noisette': 'noisette',
  'faire-part-sauge': 'sauge',
};
