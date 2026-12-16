/**
 * Dessins du faire-part « Le Sceau de Cire » (style `faire-part-sceau`) :
 * fleurs de dentelle perlées, brins de fleurs séchées, sceau de cire.
 * Tout est en SVG (aucune image à charger). Les couleurs viennent des classes
 * `.sc-…` posées par le modèle.
 */
import type { ReactNode } from 'react';
import { useId } from 'react';

const f = (n: number) => Number(n.toFixed(2));

/** Petit générateur pseudo-aléatoire stable : le dessin est le même à chaque affichage */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Bord de papier déchiré à la main (deckle) : polygone CSS pour `clip-path`,
 * avec de petites dents irrégulières sur les quatre côtés.
 */
export function deckleClip(seed = 7, steps = 34, depth = 1.4): string {
  const r = rng(seed);
  const pts: string[] = [];
  const j = () => f(r() * depth);
  for (let i = 0; i <= steps; i++) pts.push(`${f((i / steps) * 100)}% ${j()}%`);
  for (let i = 1; i <= steps; i++) pts.push(`${f(100 - j() * 0.7)}% ${f((i / steps) * 100)}%`);
  for (let i = steps - 1; i >= 0; i--) pts.push(`${f((i / steps) * 100)}% ${f(100 - j())}%`);
  for (let i = steps - 1; i > 0; i--) pts.push(`${j() * 0.7}% ${f((i / steps) * 100)}%`);
  return `polygon(${pts.join(', ')})`;
}

/** Pétale de dentelle pointé vers le haut, base en (0,0) */
function lacePetal(r: number, w: number): string {
  return [
    'M0 0',
    `C${f(w * 0.7)} ${f(-r * 0.2)} ${f(w * 0.62)} ${f(-r * 0.78)} ${f(w * 0.18)} ${f(-r * 0.98)}`,
    `Q0 ${f(-r * 1.06)} ${f(-w * 0.18)} ${f(-r * 0.98)}`,
    `C${f(-w * 0.62)} ${f(-r * 0.78)} ${f(-w * 0.7)} ${f(-r * 0.2)} 0 0Z`,
  ].join(' ');
}

/** Résille de la dentelle : traits croisés dans le pétale */
function laceMesh(r: number, w: number): string {
  const out: string[] = [];
  for (let k = 1; k <= 4; k++) {
    const y = -r * (0.16 + k * 0.17);
    const half = w * 0.42 * Math.sin(Math.PI * (0.18 + k * 0.17));
    out.push(`M${f(-half)} ${f(y)} Q0 ${f(y - r * 0.06)} ${f(half)} ${f(y)}`);
  }
  out.push(`M0 ${f(-r * 0.1)} L0 ${f(-r * 0.9)}`);
  out.push(`M0 ${f(-r * 0.2)} Q${f(w * 0.3)} ${f(-r * 0.5)} ${f(w * 0.16)} ${f(-r * 0.86)}`);
  out.push(`M0 ${f(-r * 0.2)} Q${f(-w * 0.3)} ${f(-r * 0.5)} ${f(-w * 0.16)} ${f(-r * 0.86)}`);
  return out.join(' ');
}

/** Une fleur de dentelle (huit pétales, cœur perlé) */
export function LaceFlower({ cx, cy, r, rot = 0, petals = 8 }: { cx: number; cy: number; r: number; rot?: number; petals?: number }) {
  const p = lacePetal(r, r * 0.62);
  const m = laceMesh(r, r * 0.62);
  const p2 = lacePetal(r * 0.62, r * 0.5);
  const step = 360 / petals;
  return (
    <g transform={`translate(${f(cx)} ${f(cy)}) rotate(${f(rot)})`}>
      {Array.from({ length: petals }, (_, i) => (
        <g key={`o${i}`} transform={`rotate(${f(i * step)})`}>
          <path d={p} className="sc-lace" />
          <path d={m} className="sc-lace-mesh" />
        </g>
      ))}
      {Array.from({ length: petals }, (_, i) => (
        <path key={`i${i}`} d={p2} className="sc-lace is-inner" transform={`rotate(${f(i * step + step / 2)})`} />
      ))}
      <circle r={f(r * 0.2)} className="sc-pearl-svg" />
      <circle cx={f(-r * 0.06)} cy={f(-r * 0.07)} r={f(r * 0.07)} className="sc-pearl-shine" />
    </g>
  );
}

/** Feuille de dentelle allongée, nervures en arêtes */
export function LaceLeaf({ x, y, len, rot = 0 }: { x: number; y: number; len: number; rot?: number }) {
  const w = len * 0.28;
  const leaf = `M0 0 C${f(w)} ${f(-len * 0.3)} ${f(w * 0.8)} ${f(-len * 0.75)} 0 ${f(-len)} C${f(-w * 0.8)} ${f(-len * 0.75)} ${f(-w)} ${f(-len * 0.3)} 0 0Z`;
  const veins: string[] = [`M0 0 L0 ${f(-len * 0.96)}`];
  for (let k = 1; k <= 6; k++) {
    const yy = -len * (k / 7.4);
    const s = w * 0.78 * Math.sin(Math.PI * (k / 7.4));
    veins.push(`M0 ${f(yy)} L${f(s)} ${f(yy - len * 0.08)} M0 ${f(yy)} L${f(-s)} ${f(yy - len * 0.08)}`);
  }
  return (
    <g transform={`translate(${f(x)} ${f(y)}) rotate(${f(rot)})`}>
      <path d={leaf} className="sc-lace" />
      <path d={veins.join(' ')} className="sc-lace-mesh" />
    </g>
  );
}

/** Perle seule (SVG) */
export function Pearl({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={f(cx)} cy={f(cy)} r={f(r)} className="sc-pearl-svg" />
      <circle cx={f(cx - r * 0.32)} cy={f(cy - r * 0.34)} r={f(r * 0.34)} className="sc-pearl-shine" />
    </g>
  );
}

/** Coin de dentelle : deux fleurs, des feuilles, des perles (pour les coins de la carte) */
export function LaceCorner({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 220" aria-hidden focusable="false">
      <LaceLeaf x={92} y={74} len={74} rot={58} />
      <LaceLeaf x={44} y={110} len={86} rot={-168} />
      <LaceLeaf x={60} y={96} len={58} rot={-140} />
      <LaceFlower cx={48} cy={56} r={40} rot={8} />
      <LaceFlower cx={122} cy={40} r={26} rot={20} petals={7} />
      <LaceFlower cx={36} cy={150} r={24} rot={-12} petals={7} />
      <Pearl cx={88} cy={92} r={5.5} />
      <Pearl cx={20} cy={112} r={4.5} />
      <Pearl cx={60} cy={196} r={6} />
      <Pearl cx={160} cy={30} r={4} />
    </svg>
  );
}

/** Une petite fleur séchée (gypsophile) : cinq pétales crème et un cœur brun */
function Floret({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${f(x)} ${f(y)})`}>
      {Array.from({ length: 5 }, (_, i) => (
        <ellipse key={i} cx={0} cy={f(-s * 0.55)} rx={f(s * 0.34)} ry={f(s * 0.55)} transform={`rotate(${i * 72})`} className="sc-floret" />
      ))}
      <circle r={f(s * 0.24)} className="sc-floret-heart" />
    </g>
  );
}

/**
 * Brin de fleurs séchées : tiges brunes qui se ramifient, bouquets de petites
 * fleurs crème. `variant` change la silhouette.
 */
export function DriedSprig({ className, variant = 'tall', seed = 3 }: { className?: string; variant?: 'tall' | 'wide' | 'small'; seed?: number }) {
  const r = rng(seed);
  const H = variant === 'wide' ? 150 : 240;
  const W = variant === 'wide' ? 240 : 150;
  const base: [number, number] = variant === 'wide' ? [12, 140] : [40, 236];
  const tips: [number, number][] = variant === 'wide'
    ? [[210, 34], [176, 18], [228, 70], [140, 40], [190, 96]]
    : variant === 'small'
      ? [[104, 30], [72, 46], [126, 70]]
      : [[110, 22], [70, 40], [132, 66], [96, 88], [58, 104], [126, 120]];
  const stems: string[] = [];
  const florets: JSX.Element[] = [];
  tips.forEach(([tx, ty], i) => {
    const mx = (base[0] + tx) / 2 + (r() - 0.5) * 30;
    const my = (base[1] + ty) / 2 + (r() - 0.5) * 30;
    stems.push(`M${base[0]} ${base[1]} Q${f(mx)} ${f(my)} ${tx} ${ty}`);
    const n = 5 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2;
      const d = 4 + r() * 16;
      const fx = tx + Math.cos(a) * d;
      const fy = ty + Math.sin(a) * d;
      stems.push(`M${tx} ${ty} L${f(fx)} ${f(fy)}`);
      florets.push(<Floret key={`${i}-${k}`} x={fx} y={fy} s={3.4 + r() * 2.4} />);
    }
  });
  return (
    <svg className={className} viewBox={`0 0 ${W} ${H}`} aria-hidden focusable="false">
      <path d={stems.join(' ')} className="sc-stem" />
      {florets}
    </svg>
  );
}

/** Contour irrégulier d'une goutte de cire, centré en (0,0) */
function waxBlob(r: number, seed: number): string {
  const rand = rng(seed);
  const n = 22;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.94 + rand() * 0.1 + (i % 5 === 0 ? 0.05 : 0));
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  let d = `M${f((pts[0][0] + pts[n - 1][0]) / 2)} ${f((pts[0][1] + pts[n - 1][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    d += ` Q${f(p[0])} ${f(p[1])} ${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`;
  }
  return `${d}Z`;
}

/** Brin gravé dans la cire (emblème du sceau fermé) */
function SealSprig() {
  return (
    <g className="sc-seal-emblem">
      <path d="M0 26 C-1 12 1 -4 6 -22" />
      {[-14, -6, 2, 10, 18].map((y, i) => (
        <g key={i}>
          <path d={`M${f(0.3 * -y / 8 + 1)} ${y} q-9 -3 -13 -11 q8 0 13 11z`} />
          <path d={`M${f(0.3 * -y / 8 + 2)} ${y - 3} q8 -4 11 -12 q-8 1 -11 12z`} />
        </g>
      ))}
    </g>
  );
}

export type SealColor = 'rose' | 'gold' | 'nacre';

/** Teintes de chaque cire : clair, milieu, sombre, encre */
export const SEAL_TONES: Record<SealColor, { light: string; mid: string; dark: string; ink: string }> = {
  rose: { light: '#e8b9a6', mid: '#c48a75', dark: '#8f5a4a', ink: '#6b3d31' },
  gold: { light: '#f6d38f', mid: '#dca354', dark: '#9c6a28', ink: '#5e3a16' },
  nacre: { light: '#fbf6ef', mid: '#e5dbcf', dark: '#b3a596', ink: '#6d5d50' },
};

/**
 * Sceau de cire : goutte irrégulière, anneau perlé, et au centre un brin
 * gravé (sceau fermé) ou des initiales.
 */
export function WaxSeal({ color = 'rose', className, children, seed = 11 }: { color?: SealColor; className?: string; children?: ReactNode; seed?: number }) {
  const id = useId().replace(/:/g, '');
  const t = SEAL_TONES[color];
  const blob = waxBlob(50, seed);
  return (
    <svg className={className} viewBox="-56 -56 112 112" aria-hidden focusable="false">
      <defs>
        <radialGradient id={`${id}w`} cx="36%" cy="30%" r="80%">
          <stop offset="0" stopColor={t.light} />
          <stop offset=".55" stopColor={t.mid} />
          <stop offset="1" stopColor={t.dark} />
        </radialGradient>
        <radialGradient id={`${id}d`} cx="60%" cy="66%" r="70%">
          <stop offset="0" stopColor={t.light} />
          <stop offset=".6" stopColor={t.mid} />
          <stop offset="1" stopColor={t.dark} />
        </radialGradient>
      </defs>
      <path d={blob} fill={`url(#${id}w)`} stroke={t.dark} strokeOpacity=".35" strokeWidth=".8" />
      <circle r="35" fill={`url(#${id}d)`} />
      <circle r="35" fill="none" stroke={t.light} strokeOpacity=".9" strokeWidth="1.6" />
      <circle r="31.5" fill="none" stroke={t.dark} strokeOpacity=".55" strokeWidth=".9" strokeDasharray="1.2 1.6" />
      <circle r="28.5" fill="none" stroke={t.light} strokeOpacity=".55" strokeWidth=".6" />
      <g style={{ color: t.ink, fill: 'currentColor' }}>{children ?? <SealSprig />}</g>
    </svg>
  );
}
