/**
 * Dessins du faire-part « La Tulipe » (style `faire-part-tulipe`) : fleurs
 * gravées en relief sur papier rose, tulipe, fleur aux douze pétales.
 * Tout est en SVG (aucune image à charger) ; le relief vient d'ombres portées
 * CSS posées par le modèle (classe `.tl-emboss`).
 */
import type { CSSProperties } from 'react';
import { useId } from 'react';

type Pt = [number, number];

const f = (n: number) => Number(n.toFixed(2));

/** Pétale pointé vers le haut, base au centre (0,0), longueur r, largeur w, bout festonné */
function petalPath(r: number, w: number): string {
  const b = r * 0.14;
  return [
    `M0 ${f(-b)}`,
    `C${f(w * 0.62)} ${f(-r * 0.26)} ${f(w * 0.64)} ${f(-r * 0.72)} ${f(w * 0.44)} ${f(-r * 0.92)}`,
    `Q${f(w * 0.31)} ${f(-r * 1.03)} ${f(w * 0.15)} ${f(-r * 0.95)}`,
    `Q0 ${f(-r * 1.05)} ${f(-w * 0.15)} ${f(-r * 0.95)}`,
    `Q${f(-w * 0.31)} ${f(-r * 1.03)} ${f(-w * 0.44)} ${f(-r * 0.92)}`,
    `C${f(-w * 0.64)} ${f(-r * 0.72)} ${f(-w * 0.62)} ${f(-r * 0.26)} 0 ${f(-b)}Z`,
  ].join(' ');
}

/** Traits gravés dans la longueur du pétale */
function petalLines(r: number, w: number): string {
  return [-0.22, 0, 0.22]
    .map((k) => `M${f(w * k * 0.5)} ${f(-r * 0.3)} Q${f(w * k * 1.05)} ${f(-r * 0.6)} ${f(w * k * 0.9)} ${f(-r * 0.86)}`)
    .join(' ');
}

/** Une fleur gravée (zinnia / dahlia) : deux couronnes de pétales et un cœur grené */
export function EngravedFlower({ cx, cy, r, rot = 0, petals = 14 }: { cx: number; cy: number; r: number; rot?: number; petals?: number }) {
  const outer = petalPath(r, r * 0.5);
  const outerLines = petalLines(r, r * 0.5);
  const inner = petalPath(r * 0.68, r * 0.46);
  const innerLines = petalLines(r * 0.68, r * 0.46);
  const step = 360 / petals;
  const dots: Pt[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    dots.push([Math.cos(a) * r * 0.13, Math.sin(a) * r * 0.13]);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    dots.push([Math.cos(a) * r * 0.065, Math.sin(a) * r * 0.065]);
  }
  return (
    <g transform={`translate(${f(cx)} ${f(cy)}) rotate(${f(rot)})`}>
      {Array.from({ length: petals }, (_, i) => (
        <g key={`o${i}`} transform={`rotate(${f(i * step)})`}>
          <path d={outer} className="tl-petal" />
          <path d={outerLines} className="tl-engrave" />
        </g>
      ))}
      {Array.from({ length: petals - 2 }, (_, i) => (
        <g key={`i${i}`} transform={`rotate(${f(i * (360 / (petals - 2)) + step / 2)})`}>
          <path d={inner} className="tl-petal is-inner" />
          <path d={innerLines} className="tl-engrave" />
        </g>
      ))}
      <circle r={r * 0.19} className="tl-heart" />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={f(x)} cy={f(y)} r={f(r * 0.026)} className="tl-seed" />
      ))}
    </g>
  );
}

/** Feuille lancéolée, du point (x,y), orientée selon l'angle (degrés, 0 = vers le haut) */
function Leaf({ x, y, len, rot, flip = false }: { x: number; y: number; len: number; rot: number; flip?: boolean }) {
  const w = len * 0.2;
  const s = flip ? -1 : 1;
  const d = `M0 0 C${f(s * w)} ${f(-len * 0.25)} ${f(s * w * 0.95)} ${f(-len * 0.7)} ${f(s * w * 0.15)} ${f(-len)} C${f(-s * w * 0.35)} ${f(-len * 0.7)} ${f(-s * w * 0.4)} ${f(-len * 0.3)} 0 0Z`;
  const veins = Array.from({ length: 4 }, (_, i) => {
    const t = 0.22 + i * 0.17;
    const yy = -len * t;
    const xx = s * w * 0.18 * (1 - t);
    return `M${f(xx)} ${f(yy)} q${f(s * w * 0.32)} ${f(-len * 0.06)} ${f(s * w * 0.5)} ${f(-len * 0.13)}`;
  }).join(' ');
  return (
    <g transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)})`}>
      <path d={d} className="tl-leaf" />
      <path d={`M0 0 Q${f(s * w * 0.35)} ${f(-len * 0.55)} ${f(s * w * 0.15)} ${f(-len * 0.98)}`} className="tl-engrave" />
      <path d={veins} className="tl-engrave" />
    </g>
  );
}

function Stem({ d }: { d: string }) {
  return (
    <>
      <path d={d} className="tl-stem" />
      <path d={d} className="tl-stem-light" />
    </>
  );
}

/**
 * Branche fleurie (fleurs + tiges + feuilles), viewBox 0 0 200 380.
 * `variant` change un peu la composition (carte, page, enveloppe).
 */
export function FlowerSprig({ className, style, variant = 'card' }: { className?: string; style?: CSSProperties; variant?: 'card' | 'tall' | 'small' }) {
  if (variant === 'small') {
    return (
      <svg className={className} style={style} viewBox="0 0 220 120" aria-hidden focusable="false">
        <Stem d="M8 112 C50 92 92 72 132 62 S190 40 214 22" />
        <Stem d="M96 76 C104 60 110 44 112 28" />
        <Stem d="M150 56 C160 70 172 82 186 90" />
        <Leaf x={58} y={92} len={34} rot={58} />
        <Leaf x={128} y={64} len={30} rot={-30} flip />
        <Leaf x={176} y={42} len={26} rot={120} />
        <EngravedFlower cx={112} cy={30} r={19} rot={8} />
        <EngravedFlower cx={190} cy={92} r={15} rot={-12} />
        <EngravedFlower cx={44} cy={80} r={13} rot={20} petals={12} />
        <EngravedFlower cx={210} cy={22} r={10} petals={11} />
      </svg>
    );
  }
  if (variant === 'tall') {
    return (
      <svg className={className} style={style} viewBox="0 0 200 620" aria-hidden focusable="false">
        <Stem d="M196 618 C150 560 130 500 140 430 S170 330 150 250 S110 140 128 40" />
        <Stem d="M150 250 C120 230 96 210 80 180" />
        <Stem d="M141 420 C110 400 86 390 64 392" />
        <Stem d="M140 120 C160 100 172 84 178 66" />
        <Leaf x={140} y={160} len={62} rot={-40} />
        <Leaf x={150} y={300} len={70} rot={45} flip />
        <Leaf x={136} y={470} len={64} rot={-60} />
        <Leaf x={168} y={560} len={58} rot={30} flip />
        <EngravedFlower cx={128} cy={44} r={34} rot={10} />
        <EngravedFlower cx={180} cy={70} r={26} rot={-6} />
        <EngravedFlower cx={84} cy={180} r={52} rot={4} />
        <EngravedFlower cx={176} cy={300} r={44} rot={-14} />
        <EngravedFlower cx={66} cy={392} r={36} rot={16} />
        <EngravedFlower cx={150} cy={430} r={30} rot={2} />
        <EngravedFlower cx={120} cy={560} r={42} rot={-8} />
        <EngravedFlower cx={190} cy={600} r={24} rot={12} />
      </svg>
    );
  }
  return (
    <svg className={className} style={style} viewBox="0 0 200 380" aria-hidden focusable="false">
      <Stem d="M14 380 C50 350 92 330 108 292 S84 200 90 152 S124 70 122 30" />
      <Stem d="M100 112 C130 108 154 100 170 92" />
      <Stem d="M108 292 C138 284 160 274 178 262" />
      <Stem d="M100 300 C80 296 60 288 42 278" />
      <Leaf x={112} y={62} len={52} rot={40} />
      <Leaf x={96} y={210} len={54} rot={-48} />
      <Leaf x={98} y={232} len={50} rot={34} flip />
      <Leaf x={150} y={98} len={42} rot={80} flip />
      <Leaf x={60} y={340} len={48} rot={-62} />
      <Leaf x={150} y={276} len={40} rot={110} />
      <EngravedFlower cx={122} cy={30} r={25} rot={6} />
      <EngravedFlower cx={174} cy={92} r={27} rot={-10} />
      <EngravedFlower cx={90} cy={152} r={48} rot={4} />
      <EngravedFlower cx={42} cy={276} r={30} rot={14} />
      <EngravedFlower cx={180} cy={262} r={24} rot={8} />
      <EngravedFlower cx={112} cy={296} r={50} rot={-4} />
    </svg>
  );
}

/** Tulipe rose couchée, sur sa tige, avec sa longue feuille (viewBox 0 0 300 600) */
export function Tulip({ className, style }: { className?: string; style?: CSSProperties }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} style={style} viewBox="0 0 300 600" aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a9a46" />
          <stop offset="1" stopColor="#3d4b1b" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4d5e22" />
          <stop offset=".5" stopColor="#7d913c" />
          <stop offset="1" stopColor="#3b4a18" />
        </linearGradient>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4728f" />
          <stop offset=".55" stopColor="#f2b9c6" />
          <stop offset="1" stopColor="#f9dbe2" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f7c9d3" />
          <stop offset=".5" stopColor="#fff3f5" />
          <stop offset="1" stopColor="#f3b4c3" />
        </linearGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ec96aa" />
          <stop offset=".45" stopColor="#fbe1e7" />
          <stop offset="1" stopColor="#e98aa1" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx=".5" cy=".35" r=".6">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* longue feuille qui traverse la carte */}
      <path d="M176 36 C206 150 252 330 300 600 L254 600 C224 380 192 200 176 36Z" fill={`url(#${id}l)`} />
      <path d="M178 60 C206 200 240 380 276 600" fill="none" stroke="#d4dc9f" strokeOpacity=".7" strokeWidth="1.6" />
      {/* tige */}
      <path d="M112 226 C140 300 176 420 196 600" fill="none" stroke={`url(#${id}s)`} strokeWidth="10" strokeLinecap="round" />
      <path d="M110 230 C138 304 172 420 190 600" fill="none" stroke="#c4cf8a" strokeOpacity=".45" strokeWidth="2" />
      {/* bouton couché : dessiné debout, base en (0,0), puis incliné */}
      <g transform="translate(112 228) rotate(-46)">
        <path d="M-14 -16 C-48 -70 -40 -150 4 -176 C40 -150 58 -78 28 -12 Z" fill={`url(#${id}a)`} />
        <path d="M2 4 C-60 -6 -70 -112 -34 -166 C-8 -146 8 -70 2 4 Z" fill={`url(#${id}c)`} stroke="#df7b94" strokeWidth="1.4" />
        <path d="M2 4 C58 -4 70 -104 44 -166 C18 -140 2 -68 2 4 Z" fill={`url(#${id}c)`} stroke="#df7b94" strokeWidth="1.4" />
        <path d="M0 8 C-52 0 -54 -112 -2 -178 C50 -112 52 0 0 8 Z" fill={`url(#${id}b)`} stroke="#e07d96" strokeWidth="1.6" />
        <ellipse cx="-4" cy="-84" rx="22" ry="54" fill={`url(#${id}g)`} />
        <path d="M-26 -20 C-34 -70 -24 -120 -4 -160" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M18 -6 C30 -50 30 -110 14 -150" fill="none" stroke="#d76b86" strokeOpacity=".35" strokeWidth="1.2" />
        <path d="M-10 2 C-4 4 4 4 10 2" fill="none" stroke="#7d913c" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Un pétale de la grande fleur (pointé vers le haut, base en 0,0), viewBox centré */
export const BIG_PETAL = petalPath(100, 62);
export const BIG_PETAL_LINES = [-0.3, -0.15, 0, 0.15, 0.3]
  .map((k) => `M${f(62 * k * 0.35)} -26 Q${f(62 * k * 1.05)} -58 ${f(62 * k * 0.9)} -84`)
  .join(' ');
