/**
 * Briques du modèle « Invitation animée », partagées entre l'ouverture
 * (carte → enveloppe → écran d'accueil) et la page de l'invitation.
 *
 * Tout est dessiné ici (SVG / CSS), sauf les décors papillons (Bat Mitsva) et
 * eucalyptus (Brit Mila), qui s'appuient sur des images de public/ (FrameArt).
 */
import { initialOfName } from '../utils/eventType';
import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';

import type { WeddingSite } from '../types';
import type { InvitationTokens } from '../themes/InvitationTheme';
import { shade, withAlpha } from '../themes/InvitationTheme';

/* ── Utilitaires ─────────────────────────────────────────────────────────── */

/** Prénom réel, ou '' pour un champ vide / le « … » provisoire de l'aperçu */
export function realName(s?: string): string {
  const v = s?.trim() ?? '';
  return /\p{L}/u.test(v) ? v : '';
}

export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Prénoms des mariés : [mariée, marié] s'ils sont deux, sinon un seul nom */
export function coupleNames(site: WeddingSite): string[] {
  const a = realName(site.brideName);
  const b = realName(site.groomName);
  if (a && b) return [a, b];
  const one = a || b || realName(site.coupleName);
  return one ? [one] : [];
}

/** Initiales du monogramme : 2 lettres, 1 lettre, ou aucune */
export function initialsOf(site: WeddingSite): string[] {
  return coupleNames(site).map((n) => initialOfName(n));
}

/* ── Compte à rebours ────────────────────────────────────────────────────── */

export function useCountdown(iso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const target = new Date(iso).getTime();
  const valid = !Number.isNaN(target);
  const diff = valid ? Math.max(0, target - now) : 0;
  return {
    valid,
    done: valid && diff === 0,
    /** Plus d'un jour après la date : le compte à rebours n'a plus de sens */
    past: valid && now - target > 86400000,
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff % 86400000) / 3600000),
    m: Math.floor((diff % 3600000) / 60000),
    s: Math.floor((diff % 60000) / 1000),
  };
}

export function Countdown({ iso, tk, units, doneText, className, style }: { iso: string; tk: InvitationTokens; units: string[]; doneText: string; className?: string; style?: CSSProperties }) {
  const c = useCountdown(iso);
  if (!c.valid || c.past) return null;
  if (c.done) {
    // width + containerType normal : sans ça, un parent en `container-type:
    // inline-size` réduit la ligne à 0 de large et chaque mot passe à la ligne.
    return (
      <p className={className} style={{ margin: 0, width: '100%', containerType: 'normal', textAlign: 'center', fontFamily: tk.fonts.script, fontSize: '2rem', lineHeight: 1.2, color: tk.colors.foil, ...style }}>
        {doneText}
      </p>
    );
  }
  const values = [c.d, c.h, c.m, c.s];
  return (
    // Lecteurs d'écran : une seule phrase, pas l'annonce de chaque seconde
    <div
      role="timer"
      aria-live="off"
      aria-label={`${c.d} ${units[0]}, ${c.h} ${units[1]}, ${c.m} ${units[2]}`}
      className={className}
      style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 'min(2.6cqw, 12px)', width: '100%', maxWidth: 300, ...style }}
    >
      {values.map((v, i) => (
        <div key={i} aria-hidden className="ia-count-cell">
          <span style={{ display: 'block', fontFamily: tk.fonts.body, fontSize: 'min(6.4cqw, 1.6rem)', lineHeight: 1.1, color: tk.colors.ink }}>{tk.dark ? String(v).padStart(2, '0') : v}</span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: tk.fonts.body, fontStyle: 'italic', fontSize: 'min(3cqw, 0.72rem)', color: tk.colors.muted }}>{units[i]}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Fleur ivoire (pivoine stylisée, dessinée en SVG) ────────────────────── */

/** Couronnes de pétales de l'extérieur vers le cœur : nombre, longueur, largeur, décalage */
const RINGS = [
  { n: 9, len: 94, w: 40, rot: 0 },
  { n: 8, len: 79, w: 36, rot: 21 },
  { n: 8, len: 64, w: 30, rot: 5 },
  { n: 7, len: 50, w: 25, rot: 30 },
  { n: 6, len: 37, w: 19, rot: 12 },
  { n: 5, len: 25, w: 14, rot: 40 },
  { n: 4, len: 14, w: 9, rot: 8 },
];

/** Pétale pointé vers le haut : base étroite, bord supérieur légèrement ondulé */
function petalPath(len: number, w: number): string {
  const b = len * 0.12;
  return [
    `M0 ${-b}`,
    `C ${-w * 0.9} ${-len * 0.3}, ${-w * 1.05} ${-len * 0.82}, ${-w * 0.42} ${-len * 0.97}`,
    `Q ${-w * 0.18} ${-len * 1.04}, 0 ${-len * 0.96}`,
    `Q ${w * 0.2} ${-len * 1.05}, ${w * 0.44} ${-len * 0.97}`,
    `C ${w * 1.05} ${-len * 0.8}, ${w * 0.9} ${-len * 0.3}, 0 ${-b}`,
    'Z',
  ].join(' ');
}

export function IvoryBloom({ tint, uid, className, style }: { tint: string; uid: string; className?: string; style?: CSSProperties }) {
  const g = `ia-petal-${uid}`;
  const f = `ia-shadow-${uid}`;
  return (
    <svg aria-hidden className={className} style={style} viewBox="-110 -110 220 220" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={g} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={tint} />
          <stop offset="0.55" stopColor="#FFFDF9" />
          <stop offset="1" stopColor="#FFFFFF" />
        </linearGradient>
        <filter id={f} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="2.2" floodColor="#7A5F44" floodOpacity="0.16" />
        </filter>
      </defs>
      {RINGS.map((ring, k) => (
        <g key={k} filter={`url(#${f})`}>
          {Array.from({ length: ring.n }, (_, i) => {
            const angle = ring.rot + (360 / ring.n) * i;
            // Légère irrégularité déterministe : la fleur ne paraît pas « tamponnée »
            const wobble = ((i * 37 + k * 11) % 9) - 4;
            return (
              <path
                key={i}
                d={petalPath(ring.len * (1 + wobble / 90), ring.w)}
                transform={`rotate(${angle + wobble})`}
                fill={`url(#${g})`}
                stroke="#9C8063"
                strokeOpacity="0.16"
                strokeWidth="0.6"
              />
            );
          })}
        </g>
      ))}
      <circle r="5" fill={tint} opacity="0.8" />
    </svg>
  );
}

/* ── Décor Bar Mitsva : tefillin et lanières de cuir (SVG) ─────────────── */

type Pt = [number, number];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const poly = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

/**
 * Boîtier cubique (bayit) posé sur sa base plate (titoura), vu de trois quarts.
 * `ang` : rotation autour de l'axe vertical, en degrés (0..90).
 */
function TefillinBox({ x, y, size, ang, uid }: { x: number; y: number; size: number; ang: number; uid: string }) {
  const a = (ang * Math.PI) / 180;
  const box = (c: Pt, s: number, h: number, faces: [string, string, string], key: string) => {
    const r: Pt = [s * Math.cos(a), s * 0.5 * Math.sin(a)];
    const l: Pt = [-s * Math.sin(a), s * 0.5 * Math.cos(a)];
    const down: Pt = [0, h];
    const C = c;
    const R = add(C, r);
    const L = add(C, l);
    const F = add(R, l);
    return (
      <g key={key}>
        {/* Face gauche (le long de r, depuis L) puis face droite (le long de l, depuis R) */}
        <polygon points={poly([L, F, add(F, down), add(L, down)])} fill={faces[1]} />
        <polygon points={poly([R, F, add(F, down), add(R, down)])} fill={faces[2]} />
        <polygon points={poly([C, R, F, L])} fill={faces[0]} />
        <polyline points={poly([L, F, R])} fill="none" stroke="#E7BDB2" strokeOpacity="0.55" strokeWidth="0.9" />
        <line x1={F[0]} y1={F[1]} x2={F[0]} y2={F[1] + h} stroke="#E7BDB2" strokeOpacity="0.35" strokeWidth="0.8" />
        <polyline points={poly([C, R])} fill="none" stroke="#E7BDB2" strokeOpacity="0.25" strokeWidth="0.7" />
        <polyline points={poly([C, L])} fill="none" stroke="#E7BDB2" strokeOpacity="0.25" strokeWidth="0.7" />
      </g>
    );
  };
  const top = `url(#tf-top-${uid})`;
  const left = `url(#tf-left-${uid})`;
  const right = `url(#tf-right-${uid})`;
  const base = size * 1.42;
  const slabH = size * 0.16;
  // La base est centrée sous le cube : on recule son coin arrière
  const shift = (size - base) / 2;
  const back: Pt = [x + shift * (Math.cos(a) - Math.sin(a)), y + shift * 0.5 * (Math.sin(a) + Math.cos(a))];
  // (x, y) = coin arrière du cube sur le dessus de la base ; son dessus est une hauteur plus haut
  const cubeH = size * 0.96;
  return (
    <g filter={`url(#tf-drop-${uid})`}>
      {box(back, base, slabH, [top, left, right], 'slab')}
      {box([x, y - cubeH], size, cubeH, [top, left, right], 'cube')}
    </g>
  );
}

/** Lanière : cuir sombre, reflet métallique au centre, filet de lumière */
function Strap({ d, w, uid }: { d: string; w: number; uid: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Ombre portée, tranches claires, puis la face du cuir : un ruban plat, pas un câble */}
      <path d={d} stroke="#0E0306" strokeWidth={w + 4} strokeOpacity="0.5" transform="translate(2,4)" />
      <path d={d} stroke="#E2B2A8" strokeOpacity="0.7" strokeWidth={w} />
      <path d={d} stroke={`url(#tf-strap-${uid})`} strokeWidth={w - 2.2} />
      <path d={d} stroke="#FFFFFF" strokeOpacity="0.07" strokeWidth={(w - 2.2) * 0.45} transform="translate(-1,-1)" />
    </g>
  );
}

/**
 * Fond du décor tefillin : deux boîtiers en haut, lanières qui ondulent sur
 * les côtés, halo bordeaux au centre et léger grain vertical. Dessiné ici,
 * aucune image externe. viewBox portrait 400×800, rogné (slice) pour remplir.
 */
export function TefillinArt({ uid, className, style, top = false }: { uid: string; className?: string; style?: CSSProperties; /** Cadre sur le haut (les boîtiers) : vignettes */ top?: boolean }) {
  return (
    <svg aria-hidden className={className} style={style} viewBox="0 0 400 800" preserveAspectRatio={top ? 'xMidYMin slice' : 'xMidYMid slice'}>
      <defs>
        <radialGradient id={`tf-glow-${uid}`} cx="0.5" cy="0.42" r="0.62">
          <stop offset="0" stopColor="#4C1621" />
          <stop offset="0.6" stopColor="#300C14" />
          <stop offset="1" stopColor="#1C060B" />
        </radialGradient>
        <pattern id={`tf-grain-${uid}`} width="7" height="800" patternUnits="userSpaceOnUse">
          <rect width="1" height="800" x="1" fill="#000" opacity="0.18" />
          <rect width="0.6" height="800" x="4.5" fill="#fff" opacity="0.025" />
        </pattern>
        <linearGradient id={`tf-strap-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="400" y2="800">
          <stop offset="0" stopColor="#5A1E29" />
          <stop offset="0.18" stopColor="#B57D7A" />
          <stop offset="0.32" stopColor="#4A1520" />
          <stop offset="0.5" stopColor="#9C5F62" />
          <stop offset="0.66" stopColor="#3F111A" />
          <stop offset="0.84" stopColor="#B88280" />
          <stop offset="1" stopColor="#4A1520" />
        </linearGradient>
        <linearGradient id={`tf-top-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9A5A60" />
          <stop offset="1" stopColor="#5A2230" />
        </linearGradient>
        <linearGradient id={`tf-left-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5E2430" />
          <stop offset="1" stopColor="#2A0A12" />
        </linearGradient>
        <linearGradient id={`tf-right-${uid}`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3E1019" />
          <stop offset="1" stopColor="#1A050A" />
        </linearGradient>
        <filter id={`tf-drop-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity="0.55" />
        </filter>
      </defs>

      <rect width="400" height="800" fill={`url(#tf-glow-${uid})`} />
      <rect width="400" height="800" fill={`url(#tf-grain-${uid})`} />

      <g className="tf-drift tf-drift-a">
        {/* Lanière qui traverse le haut, derrière les boîtiers */}
        <Strap uid={uid} w={13} d="M-30 70 C 60 20, 150 110, 225 72 S 350 0, 440 46" />
        {/* Côté gauche : lanière du boîtier de tête qui descend en boucles */}
        <Strap uid={uid} w={17} d="M118 214 C 60 260, -10 280, 22 360 S 150 430, 70 520 S -40 640, 30 720 S 120 800, 60 860" />
        <Strap uid={uid} w={10} d="M96 226 C 150 300, 120 340, 64 380 S -6 470, 40 560" />
        <TefillinBox uid={uid} x={86} y={196} size={62} ang={34} />
      </g>

      <g className="tf-drift tf-drift-b">
        {/* Côté droit : boîtier du bras et sa lanière enroulée */}
        <Strap uid={uid} w={16} d="M300 172 C 370 230, 430 300, 360 380 S 250 460, 330 560 S 440 690, 370 760 S 300 820, 350 880" />
        <Strap uid={uid} w={10} d="M318 178 C 260 250, 300 300, 352 330 S 420 420, 372 470" />
        <TefillinBox uid={uid} x={292} y={150} size={50} ang={58} />
      </g>

      {/* Boucle basse, très douce, pour habiller le bas de l'écran */}
      <g opacity="0.7" className="tf-drift tf-drift-a">
        <Strap uid={uid} w={12} d="M-30 760 C 80 700, 160 800, 240 744 S 360 680, 440 730" />
      </g>
    </svg>
  );
}

/* ── Décors à image : papillons (Bat Mitsva), eucalyptus (Brit Mila), pivoines ── */

export type FrameArtSet = 'papillons' | 'eucalyptus' | 'pivoines';

/**
 * Fond des décors à image. L'illustration (portrait ≈ 5:7) est découpée en
 * trois (public/invitation-<set>/) : le haut et le bas restent entiers (rien
 * n'est rogné ni déformé) ; entre les deux, une bande se répète pour
 * s'adapter aux écrans très hauts. Sur un écran large, le cadre garde ses
 * proportions et se centre.
 *  - papillons : bande de paillettes en miroir, raccords fondus (mask-image)
 *  - eucalyptus : filets de l'arche et tiges prolongés tout droits, raccord net
 *  - pivoines : filets prolongés tout droits ; le bouquet du bas à gauche, qui
 *    monte trop haut pour une coupe nette, est un calque transparent ancré en bas
 *    (bouquet.webp) posé par-dessus
 */
/**
 * Longueur (en caractères) du plus long morceau de prénom qui ne peut pas être
 * coupé : le navigateur ne passe à la ligne qu'aux espaces et après un trait
 * d'union. Sert à réduire la police des prénoms pour qu'aucun mot ne déborde
 * (cf. --io-len / --ia-len). `glue` : texte collé au début du premier morceau
 * (« & » insécable devant le 2e prénom).
 */
export function longestNameUnit(parts: { text: string; glue?: string }[]): number {
  let max = 1;
  for (const { text, glue } of parts) {
    const units = text.trim().replace(/-/g, '- ').split(/\s+/).filter(Boolean);
    units.forEach((u, i) => {
      max = Math.max(max, (i === 0 && glue ? glue.length : 0) + u.length);
    });
  }
  return max;
}

export function FrameArt({ set, className, style }: { set: FrameArtSet; className?: string; style?: CSSProperties }) {
  const dir = `/invitation-${set}`;
  return (
    <div aria-hidden className={`pp-art pp-${set} ${className ?? ''}`} style={style}>
      <div className="pp-frame">
        <img className="pp-top" src={`${dir}/top.jpg`} alt="" decoding="async" />
        <div className="pp-mid" style={{ backgroundImage: `url('${dir}/middle.jpg')` }} />
        <img className="pp-bottom" src={`${dir}/bottom.jpg`} alt="" decoding="async" />
        {set === 'pivoines' ? <img className="pp-over" src={`${dir}/bouquet.webp`} alt="" decoding="async" /> : null}
      </div>
      {set === 'eucalyptus' || set === 'pivoines' ? <GoldDust /> : null}
    </div>
  );
}

/** Paillettes d'or qui montent et scintillent doucement (décors eucalyptus et pivoines) */
const DUST: [number, number, number, number][] = [
  // [left %, taille px, durée s, délai s]
  [12, 3, 13, 0], [22, 2, 16, -6], [31, 4, 14, -3], [44, 2, 18, -9], [53, 3, 15, -1],
  [61, 2, 17, -12], [70, 4, 13, -7], [79, 2, 19, -4], [87, 3, 15, -10], [38, 2, 20, -15],
  [66, 3, 16, -2], [17, 2, 18, -13],
];
function GoldDust() {
  return (
    <div className="pp-dust">
      {DUST.map(([left, size, dur, delay], k) => (
        <span key={k} style={{ left: `${left}%`, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `${delay}s` }} />
      ))}
    </div>
  );
}


/* ── Décor jardin (mariage, Bat Mitsva) : bordure florale dessinée + logo hébreu ── */

/** Lettres du logo hébreu : celles choisies, sinon les initiales des prénoms
 *  hébreux (marié puis mariée, lus de droite à gauche), sinon « אש ». */
export function hebrewLogoText(site: WeddingSite): string {
  const chosen = site.content?.hebrewMonogram?.trim();
  if (chosen) return chosen.slice(0, 4);
  const initials = [site.content?.groomNameHe, site.content?.brideNameHe]
    .map((n) => (n ?? '').trim().replace(/^משפחת\s+/u, '').charAt(0))
    .filter((c) => /\p{L}/u.test(c))
    .join('');
  return initials || 'אש';
}

const svgUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

type GardenColors = { paper: string; line: string; flower: string; pink: string; leaf: string; gold: string };

/** Motif d'une case de 48 × 48 (frise horizontale) : fleur bleue au centre,
 *  feuilles de part et d'autre, demi-boutons roses aux bords (raccord parfait). */
function gardenEdge(c: GardenColors): string {
  const petals = [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="24" cy="17.2" rx="4" ry="6.6" fill="${c.flower}" transform="rotate(${a} 24 24)"/>`)
    .join('');
  const leaf = (x: number, y: number, a: number) => `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="2.1" fill="${c.leaf}" transform="rotate(${a} ${x} ${y})"/>`;
  return (
    `<line x1="0" y1="2.5" x2="48" y2="2.5" stroke="${c.line}" stroke-width="1.3"/>` +
    `<line x1="0" y1="45.5" x2="48" y2="45.5" stroke="${c.line}" stroke-width="1.3"/>` +
    `<line x1="0" y1="5.6" x2="48" y2="5.6" stroke="${c.line}" stroke-width="0.5"/>` +
    `<line x1="0" y1="42.4" x2="48" y2="42.4" stroke="${c.line}" stroke-width="0.5"/>` +
    leaf(11.5, 20.5, -28) + leaf(11.5, 27.5, 28) + leaf(36.5, 20.5, 28) + leaf(36.5, 27.5, -28) +
    `<line x1="5" y1="24" x2="43" y2="24" stroke="${c.leaf}" stroke-width="0.8"/>` +
    petals +
    `<circle cx="24" cy="24" r="2.9" fill="${c.gold}"/><circle cx="24" cy="24" r="1.1" fill="${c.paper}"/>` +
    `<circle cx="0" cy="24" r="4.6" fill="${c.pink}"/><circle cx="48" cy="24" r="4.6" fill="${c.pink}"/>` +
    `<circle cx="0" cy="24" r="1.4" fill="${c.gold}"/><circle cx="48" cy="24" r="1.4" fill="${c.gold}"/>` +
    `<circle cx="24" cy="10.5" r="1" fill="${c.gold}"/><circle cx="24" cy="37.5" r="1" fill="${c.gold}"/>`
  );
}

/** Rosace des coins : pétales roses, cœur bleu, filets qui rejoignent les frises */
function gardenCorner(c: GardenColors): string {
  const big = [0, 45, 90, 135, 180, 225, 270, 315]
    .map((a) => `<ellipse cx="24" cy="14.6" rx="4.2" ry="8" fill="${c.pink}" transform="rotate(${a} 24 24)"/>`)
    .join('');
  const small = [22, 94, 166, 238, 310]
    .map((a) => `<ellipse cx="24" cy="19" rx="2.6" ry="4.4" fill="${c.flower}" transform="rotate(${a} 24 24)"/>`)
    .join('');
  return (
    `<rect x="2.5" y="2.5" width="43" height="43" fill="none" stroke="${c.line}" stroke-width="1.3"/>` +
    `<rect x="5.6" y="5.6" width="36.8" height="36.8" fill="none" stroke="${c.line}" stroke-width="0.5"/>` +
    big + small + `<circle cx="24" cy="24" r="3" fill="${c.gold}"/>`
  );
}

/** Border-image 3 × 3 cases : coins, frises horizontales, frises verticales (tournées) */
function borderSvg(T: number, edge: string, corner: string, paper: string): string {
  const cell = (x: number, y: number, body: string, rot = 0) =>
    `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot} ${T / 2} ${T / 2})` : ''}"><rect width="${T}" height="${T}" fill="${paper}"/>${body}</g>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${3 * T}" height="${3 * T}" viewBox="0 0 ${3 * T} ${3 * T}">` +
    cell(0, 0, corner) + cell(2 * T, 0, corner) + cell(0, 2 * T, corner) + cell(2 * T, 2 * T, corner) +
    cell(T, 0, edge) + cell(T, 2 * T, edge) + cell(0, T, edge, 90) + cell(2 * T, T, edge, 90) +
    `</svg>`
  );
}

/** Frise fine de croisillons (12 × 12) */
function latticeEdge(c: GardenColors): string {
  return (
    `<line x1="0" y1="1" x2="12" y2="1" stroke="${c.line}" stroke-width="0.7"/>` +
    `<line x1="0" y1="11" x2="12" y2="11" stroke="${c.line}" stroke-width="0.7"/>` +
    `<path d="M0 1 L12 11 M0 11 L12 1" stroke="${c.line}" stroke-width="0.55" fill="none" opacity="0.75"/>` +
    `<circle cx="6" cy="6" r="1.5" fill="${c.pink}"/><circle cx="0" cy="6" r="0.9" fill="${c.gold}"/><circle cx="12" cy="6" r="0.9" fill="${c.gold}"/>`
  );
}
function latticeCorner(c: GardenColors): string {
  return (
    `<rect x="1" y="1" width="10" height="10" fill="none" stroke="${c.line}" stroke-width="0.7"/>` +
    `<circle cx="6" cy="6" r="2.2" fill="${c.flower}"/><circle cx="6" cy="6" r="0.9" fill="${c.gold}"/>`
  );
}

/** Rameau des coins intérieurs : tige, feuilles, une fleur bleue et un bouton rose */
function GardenSprig({ c, className }: { c: GardenColors; className: string }) {
  const leaf = (x: number, y: number, a: number) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="7" ry="2.6" fill={c.leaf} transform={`rotate(${a} ${x} ${y})`} />;
  return (
    <svg aria-hidden className={`gf-sprig ${className}`} viewBox="0 0 120 120" fill="none">
      <path d="M6 6 C 30 40, 52 62, 104 112" stroke={c.leaf} strokeWidth="1.3" />
      <path d="M6 6 C 40 22, 70 30, 112 34" stroke={c.leaf} strokeWidth="1" opacity="0.8" />
      {[leaf(24, 34, 55), leaf(40, 46, 30), leaf(56, 66, 60), leaf(74, 80, 35), leaf(36, 22, 10), leaf(62, 30, -8), leaf(86, 34, 12)]}
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="92" cy="92" rx="4.6" ry="8" fill={c.flower} transform={`rotate(${a} 92 100)`} />
      ))}
      <circle cx="92" cy="100" r="3.4" fill={c.gold} />
      <circle cx="104" cy="34" r="5.6" fill={c.pink} />
      <circle cx="104" cy="34" r="1.8" fill={c.gold} />
      <circle cx="18" cy="12" r="2.4" fill={c.pink} />
    </svg>
  );
}

export function gardenColors(tk: InvitationTokens): GardenColors {
  return {
    paper: tk.colors.paper,
    line: tk.colors.foil,
    flower: shade(tk.colors.foil, 0.28),
    pink: '#DDA0A4',
    leaf: '#7D9270',
    gold: '#C9A45C',
  };
}

/**
 * Fond du décor jardin : trois cadres (frise florale, croisillons, filet),
 * rameaux dans les coins intérieurs et le logo hébreu en filigrane au centre.
 * Tout est dessiné (SVG en border-image) : s'adapte à n'importe quelle taille.
 */
export function GardenFrame({ tk, logo, className, style }: { tk: InvitationTokens; logo: string; className?: string; style?: CSSProperties }) {
  const c = gardenColors(tk);
  const vars = {
    '--gf-b1': svgUri(borderSvg(48, gardenEdge(c), gardenCorner(c), c.paper)),
    '--gf-b2': svgUri(borderSvg(12, latticeEdge(c), latticeCorner(c), c.paper)),
    '--gf-line': withAlpha(c.line, 0.55),
    '--gf-mark': c.line,
    ...style,
  } as CSSProperties;
  return (
    <div aria-hidden className={`gf-art ${className ?? ''}`} style={{ background: c.paper, ...vars }}>
      <div className="gf-frame">
        <span className="gf-mark" dir="rtl" lang="he">{logo}</span>
        <span className="gf-b1" />
        <span className="gf-b2" />
        <span className="gf-b3" />
        <GardenSprig c={c} className="gf-sprig-tl" />
        <GardenSprig c={c} className="gf-sprig-br" />
      </div>
    </div>
  );
}

/** Logo hébreu en aquarelle terre cuite (lettres entrelacées) */
export function HebrewLogo({ site, tk, size, className, style }: { site: WeddingSite; tk: InvitationTokens; size: string; className?: string; style?: CSSProperties }) {
  const soft = tk.colors.soft;
  return (
    <div aria-hidden className={`gf-logo ${className ?? ''}`} dir="rtl" lang="he" style={{ fontSize: `calc(${size} * 1.15)`, ...style }}>
      <span
        style={{
          backgroundImage: `linear-gradient(165deg, ${shade(soft, 0.35)} 0%, ${soft} 38%, ${shade(soft, -0.28)} 62%, ${shade(soft, 0.1)} 82%, ${shade(soft, -0.4)} 100%)`,
        }}
      >
        {hebrewLogoText(site)}
      </span>
    </div>
  );
}

/* ── Monogramme doré ─────────────────────────────────────────────────────── */

/**
 * Monogramme : celui créé dans l'étape Mariés s'il existe, sinon les initiales
 * en capitales didones entrelacées, en dégradé feuille d'or avec un reflet.
 */
export function GoldMonogram({ site, tk, size, className, style }: { site: WeddingSite; tk: InvitationTokens; size: string; className?: string; style?: CSSProperties }) {
  // Décor jardin : le logo en lettres hébraïques remplace le monogramme
  if (tk.decor === 'jardin') return <HebrewLogo site={site} tk={tk} size={size} className={className} style={style} />;
  const svg = site.content?.monogramSvg;
  if (svg) {
    return (
      <div
        aria-hidden
        className={className}
        style={{ width: `calc(${size} * 1.6)`, aspectRatio: '1 / 1', margin: '0 auto', color: tk.colors.foil, ...style }}
        dangerouslySetInnerHTML={{ __html: svg.replace(/width="[^"]*"/, 'width="100%"').replace(/height="[^"]*"/, 'height="100%"') }}
      />
    );
  }
  const letters = initialsOf(site);
  if (!letters.length) return null;
  const gold: CSSProperties = {
    backgroundImage: `linear-gradient(110deg, ${tk.colors.goldLo} 0%, ${tk.colors.foil} 30%, ${tk.colors.goldHi} 45%, #FFF6E6 50%, ${tk.colors.goldHi} 55%, ${tk.colors.foil} 70%, ${tk.colors.goldLo} 100%)`,
  };
  return (
    <div aria-hidden className={`ia-mono ${className ?? ''}`} style={{ fontFamily: tk.fonts.monogram, fontSize: size, ...style }}>
      <span className="ia-mono-letter ia-gold" style={gold}>{letters[0]}</span>
      {letters[1] ? (
        <span className="ia-mono-letter ia-mono-second ia-gold" style={gold}>
          {letters[1]}
        </span>
      ) : null}
    </div>
  );
}

/** CSS partagé (préfixe .ia-) : monogramme, reflet doré, cases du décompte */
export const INVITATION_PARTS_CSS = `
.ia-mono { display: flex; justify-content: center; align-items: flex-start; line-height: 1; font-weight: 500; }
.ia-mono-letter { display: inline-block; letter-spacing: 0; }
.ia-mono-second { margin-inline-start: -0.18em; transform: translateY(0.16em); }
.ia-gold {
  /* Pas de halo : il se peindrait par-dessus le dégradé découpé dans les lettres */
  text-shadow: none;
  color: transparent; -webkit-background-clip: text; background-clip: text;
  background-size: 250% 100%; background-position: 100% center;
  animation: ia-shine 7s linear infinite;
}
@keyframes ia-shine { to { background-position: -150% center; } }
.ia-count-cell {
  text-align: center; padding: 0.55em 0.2em 0.45em;
  background: var(--ia-cell, rgba(255,255,255,0.82)); border: 1px solid var(--ia-hair);
  border-radius: 3px; box-shadow: 0 6px 16px -12px var(--ia-shadow);
}
/* Décor tefillin : le cuir ondule à peine, comme posé sur du velours */
.tf-drift { animation: tf-drift 9s ease-in-out infinite alternate; transform-box: view-box; }
.tf-drift-b { animation-duration: 11s; animation-delay: -4s; }
@keyframes tf-drift { from { transform: translateY(-4px); } to { transform: translateY(5px); } }
/* Décor jardin : cf. GardenFrame */
.gf-art { isolation: isolate; container-type: size; position: relative; overflow: hidden; pointer-events: none; }
.gf-frame { position: absolute; inset: 0; --gf-w1: 26px; --gf-w2: 9px; }
.gf-b1, .gf-b2, .gf-b3 { position: absolute; box-sizing: border-box; }
.gf-b1 { inset: 4px; border: var(--gf-w1) solid transparent; border-image: var(--gf-b1) 48 round; }
.gf-b2 { inset: calc(4px + var(--gf-w1) + 3px); border: var(--gf-w2) solid transparent; border-image: var(--gf-b2) 12 round; }
.gf-b3 { inset: calc(4px + var(--gf-w1) + 3px + var(--gf-w2) + 4px); border: 1px solid var(--gf-line); }
.gf-sprig { position: absolute; width: min(90px, 22cqw); height: auto; opacity: 0.9; }
.gf-sprig-tl { top: calc(4px + var(--gf-w1) + 3px + var(--gf-w2) + 8px); left: calc(4px + var(--gf-w1) + 3px + var(--gf-w2) + 8px); }
.gf-sprig-br { bottom: calc(4px + var(--gf-w1) + 3px + var(--gf-w2) + 8px); right: calc(4px + var(--gf-w1) + 3px + var(--gf-w2) + 8px); transform: rotate(180deg); }
.gf-mark {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -54%);
  font-family: 'Frank Ruhl Libre', 'David Libre', serif; font-weight: 700; line-height: 1; white-space: nowrap;
  font-size: min(62cqw, 44cqh); letter-spacing: -0.12em; color: var(--gf-mark); opacity: 0.055;
}
@container (min-width: 700px) { .gf-frame { --gf-w1: 36px; --gf-w2: 11px; } .gf-sprig { width: 130px; } }
.gf-logo { display: flex; justify-content: center; line-height: 1; }
.gf-logo > span {
  font-family: 'Frank Ruhl Libre', 'David Libre', serif; font-weight: 700; letter-spacing: -0.1em; padding: 0.08em 0.3em 0.12em 0.4em;
  color: transparent; -webkit-background-clip: text; background-clip: text; text-shadow: none;
  transform: rotate(-6deg) skewX(-6deg); display: inline-block;
  filter: drop-shadow(0 1px 0.5px rgba(120, 60, 30, 0.18));
}
/* Décors à image : cf. FrameArt */
/* isolation : le z-index des images reste dans le cadre (sinon elles couvrent le texte) */
.pp-art { isolation: isolate; container-type: size; display: flex; justify-content: center; overflow: hidden; pointer-events: none; background: #230E2F; }
.pp-art.pp-eucalyptus { background: #F3EEE2; }
.pp-art.pp-pivoines { background: #F4EBE4; }
.pp-frame { width: min(100cqw, 71.4cqh); height: 100%; display: flex; flex-direction: column;
  /* Bords fondus dans le fond uni : invisible sur un écran large où le cadre est centré */
  -webkit-mask-image: linear-gradient(to right, transparent, #000 3%, #000 97%, transparent); mask-image: linear-gradient(to right, transparent, #000 3%, #000 97%, transparent); }
.pp-top, .pp-bottom { display: block; width: 100%; height: auto; flex: none; position: relative; z-index: 1; user-select: none; -webkit-user-drag: none; }
.pp-papillons .pp-top { margin-bottom: -6%; -webkit-mask-image: linear-gradient(to bottom, #000 90%, transparent); mask-image: linear-gradient(to bottom, #000 90%, transparent); }
.pp-papillons .pp-bottom { margin-top: -6%; -webkit-mask-image: linear-gradient(to top, #000 90%, transparent); mask-image: linear-gradient(to top, #000 90%, transparent); }
.pp-mid { flex: 1 1 auto; min-height: 0; background-position: center top; background-size: 100% auto; background-repeat: no-repeat round; }
.pp-eucalyptus .pp-frame, .pp-pivoines .pp-frame { -webkit-mask-image: none; mask-image: none; }
.pp-pivoines .pp-frame { position: relative; }
/* Bouquet du bas : 700 px sur 1000 de large, ancré en bas à gauche */
.pp-over { position: absolute; left: 0; bottom: 0; width: 70%; height: auto; z-index: 2; user-select: none; -webkit-user-drag: none; }
.pp-dust { position: absolute; inset: 0; overflow: hidden; z-index: 2; }
.pp-dust > span {
  position: absolute; bottom: -8px; border-radius: 50%;
  background: radial-gradient(circle, #FFF3C8 0%, #D9B45E 55%, rgba(201,160,70,0) 75%);
  box-shadow: 0 0 6px rgba(217,180,94,0.65);
  animation-name: pp-rise; animation-timing-function: linear; animation-iteration-count: infinite;
}
@keyframes pp-rise {
  0% { transform: translate(0, 0); opacity: 0; }
  12% { opacity: 0.9; }
  50% { transform: translate(14px, -50cqh); opacity: 0.35; }
  70% { opacity: 0.85; }
  100% { transform: translate(-6px, -104cqh); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ia-gold { animation: none; background-position: 50% center; }
  .tf-drift { animation: none; }
  .pp-dust { display: none; }
}
`;
