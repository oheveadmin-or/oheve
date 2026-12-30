/**
 * Dessins du faire-part « La Lettre Grenat » (style `faire-part-grenat`) :
 * papillon grenat aux points dorés, sceau de cire grenat frappé d'un papillon,
 * marguerites, guirlandes de feuilles et timbre. Tout est en SVG (aucune image
 * à charger), couleurs fixes du modèle.
 */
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

export const GRENAT = {
  wine: '#742637',
  deep: '#4e1424',
  bright: '#9a3449',
  cream: '#fbefe0',
  gold: '#e9c98f',
  leaf: '#7a2236',
};

/* ── Papillon ─────────────────────────────────────────────────────────────── */

const UPPER = 'M2 -2 C9 -27 33 -38 45 -30 C53 -24 45 -9 30 -1 C20 4 8 3 2 -2Z';
const LOWER = 'M2 2 C12 3 29 6 32 17 C34 27 21 31 13 24 C7 19 3 10 2 2Z';
const UPPER_DOTS: [number, number][] = [[12, -22], [20, -30], [29, -34], [38, -33], [45, -27], [46, -19], [41, -11], [34, -5]];
const LOWER_DOTS: [number, number][] = [[20, 7], [27, 10], [31, 16], [30, 23], [23, 27], [16, 23]];

function Wing({ id }: { id: string }) {
  return (
    <>
      <path d={UPPER} fill={`url(#${id}u)`} stroke={GRENAT.deep} strokeWidth="1.6" strokeLinejoin="round" />
      <path d={LOWER} fill={`url(#${id}l)`} stroke={GRENAT.deep} strokeWidth="1.6" strokeLinejoin="round" />
      <g fill="none" stroke={GRENAT.deep} strokeOpacity=".55" strokeWidth=".7" strokeLinecap="round">
        <path d="M3 -2 C12 -12 24 -22 40 -28" />
        <path d="M3 -2 C14 -8 28 -12 44 -20" />
        <path d="M3 -1 C14 -3 26 -4 38 -9" />
        <path d="M3 2 C12 6 22 10 30 17" />
        <path d="M3 3 C10 10 15 17 18 25" />
      </g>
      <path d="M8 -6 C16 -18 30 -28 42 -27" fill="none" stroke="#ffd6c9" strokeOpacity=".35" strokeWidth="1.2" strokeLinecap="round" />
      <g fill={GRENAT.gold}>
        {UPPER_DOTS.map(([x, y], i) => <circle key={`u${i}`} cx={x} cy={y} r={i % 2 ? 1 : 1.3} />)}
        {LOWER_DOTS.map(([x, y], i) => <circle key={`l${i}`} cx={x} cy={y} r={i % 2 ? .9 : 1.2} />)}
      </g>
    </>
  );
}

/** Papillon grenat ; `flutter` : les ailes battent doucement */
export function Butterfly({ className, flutter = false }: { className?: string; flutter?: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`${className ?? ''}${flutter ? ' gr-flutter' : ''}`} viewBox="-52 -44 104 80" aria-hidden focusable="false">
      <defs>
        <radialGradient id={`${id}u`} cx="15%" cy="70%" r="95%">
          <stop offset="0" stopColor="#c24a62" />
          <stop offset=".5" stopColor={GRENAT.bright} />
          <stop offset="1" stopColor={GRENAT.deep} />
        </radialGradient>
        <radialGradient id={`${id}l`} cx="10%" cy="20%" r="95%">
          <stop offset="0" stopColor="#b8435a" />
          <stop offset="1" stopColor={GRENAT.deep} />
        </radialGradient>
      </defs>
      <g className="gr-wing is-right"><Wing id={id} /></g>
      <g className="gr-wing is-left" transform="scale(-1 1)"><Wing id={id} /></g>
      <ellipse cx="0" cy="3" rx="2.3" ry="15" fill="#2c0a13" />
      <circle cx="0" cy="-13" r="3" fill="#2c0a13" />
      <path d="M-1 -15 C-4 -24 -8 -29 -12 -31 M1 -15 C4 -24 8 -29 12 -31" fill="none" stroke="#2c0a13" strokeWidth=".9" strokeLinecap="round" />
      <circle cx="-12" cy="-31" r="1.4" fill={GRENAT.gold} />
      <circle cx="12" cy="-31" r="1.4" fill={GRENAT.gold} />
    </svg>
  );
}

/* ── Sceau de cire grenat ─────────────────────────────────────────────────── */

/** Bord de cire irrégulier, lissé */
function waxBlob(r: number, seed: number): string {
  const rand = rng(seed);
  const n = 16;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.9 + rand() * 0.12);
    return [Math.cos(a) * rr, Math.sin(a) * rr];
  });
  const mid = (i: number) => {
    const [x1, y1] = pts[i % n];
    const [x2, y2] = pts[(i + 1) % n];
    return [(x1 + x2) / 2, (y1 + y2) / 2];
  };
  let d = `M${f(mid(0)[0])} ${f(mid(0)[1])}`;
  for (let i = 1; i <= n; i++) {
    const [cx, cy] = pts[i % n];
    const [mx, my] = mid(i);
    d += ` Q${f(cx)} ${f(cy)} ${f(mx)} ${f(my)}`;
  }
  return `${d}Z`;
}

/** Papillon frappé dans la cire (relief : ombre en bas, lumière en haut) */
function SealButterfly() {
  const wing = 'M1 -1 C5 -15 18 -21 24 -16 C28 -12 23 -4 15 0 C10 2 4 1 1 -1Z M1 1 C7 2 15 4 16 10 C17 15 10 17 6 13 C3 10 2 5 1 1Z';
  return (
    <g>
      <g transform="translate(.7 1)" fill="#3a0c18" fillOpacity=".55">
        <path d={wing} />
        <path d={wing} transform="scale(-1 1)" />
        <ellipse rx="1.4" ry="9" cy="1" />
      </g>
      <g fill="#c25a6e" fillOpacity=".9">
        <path d={wing} />
        <path d={wing} transform="scale(-1 1)" />
        <ellipse rx="1.4" ry="9" cy="1" />
      </g>
      <path d="M-.6 -8 C-2 -13 -4 -16 -7 -17 M.6 -8 C2 -13 4 -16 7 -17" fill="none" stroke="#c25a6e" strokeWidth=".8" strokeLinecap="round" />
    </g>
  );
}

export function GrenatSeal({ className, seed = 5 }: { className?: string; seed?: number }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} viewBox="-56 -56 112 112" aria-hidden focusable="false">
      <defs>
        <radialGradient id={`${id}w`} cx="34%" cy="28%" r="85%">
          <stop offset="0" stopColor="#b8445c" />
          <stop offset=".5" stopColor="#7c2338" />
          <stop offset="1" stopColor="#3f0d1b" />
        </radialGradient>
        <radialGradient id={`${id}d`} cx="62%" cy="68%" r="75%">
          <stop offset="0" stopColor="#a63a52" />
          <stop offset=".6" stopColor="#6d1d31" />
          <stop offset="1" stopColor="#40101d" />
        </radialGradient>
      </defs>
      <path d={waxBlob(50, seed)} fill={`url(#${id}w)`} stroke="#2e0812" strokeOpacity=".4" strokeWidth=".8" />
      <circle r="35" fill={`url(#${id}d)`} />
      <circle r="35" fill="none" stroke="#d07a8a" strokeOpacity=".75" strokeWidth="1.5" />
      <circle r="31.5" fill="none" stroke={GRENAT.gold} strokeOpacity=".55" strokeWidth=".8" strokeDasharray="1.2 1.7" />
      <circle r="28.5" fill="none" stroke="#d07a8a" strokeOpacity=".4" strokeWidth=".6" />
      <g transform="translate(0 1) scale(1.05)"><SealButterfly /></g>
      <ellipse cx="-17" cy="-24" rx="9" ry="4" fill="#fff" fillOpacity=".16" transform="rotate(-28 -17 -24)" />
    </svg>
  );
}

/* ── Marguerite ───────────────────────────────────────────────────────────── */

export function Daisy({ className, petals = 18, seed = 3 }: { className?: string; petals?: number; seed?: number }) {
  const id = useId().replace(/:/g, '');
  const rand = rng(seed);
  return (
    <svg className={className} viewBox="-50 -50 100 100" aria-hidden focusable="false">
      <defs>
        <radialGradient id={`${id}p`} cx="50%" cy="85%" r="90%">
          <stop offset="0" stopColor="#ece3d4" />
          <stop offset=".45" stopColor="#fffdf8" />
          <stop offset="1" stopColor="#ffffff" />
        </radialGradient>
        <radialGradient id={`${id}c`} cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#f2c64f" />
          <stop offset=".7" stopColor="#c8901e" />
          <stop offset="1" stopColor="#8d5f12" />
        </radialGradient>
      </defs>
      {Array.from({ length: petals }, (_, i) => {
        const a = (i / petals) * 360 + rand() * 6;
        const len = 38 + rand() * 8;
        return (
          <path
            key={i}
            d={`M0 -6 C${f(7)} -14 ${f(7)} ${f(-len + 6)} 0 ${f(-len)} C${f(-7)} ${f(-len + 6)} -7 -14 0 -6Z`}
            fill={`url(#${id}p)`}
            stroke="#cfc3b1"
            strokeWidth=".6"
            transform={`rotate(${f(a)})`}
          />
        );
      })}
      <circle r="11" fill={`url(#${id}c)`} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = i * 2.4;
        const r = 2 + (i % 5) * 1.6;
        return <circle key={`d${i}`} cx={f(Math.cos(a) * r)} cy={f(Math.sin(a) * r)} r=".9" fill="#7a4f0c" fillOpacity=".55" />;
      })}
    </svg>
  );
}

/* ── Feuilles et guirlandes ───────────────────────────────────────────────── */

/** Feuille en amande, base en (0,0), pointe vers le haut */
const leafPath = (len: number, w: number) =>
  `M0 0 C${f(w)} ${f(-len * 0.25)} ${f(w * 0.8)} ${f(-len * 0.75)} 0 ${f(-len)} C${f(-w * 0.8)} ${f(-len * 0.75)} ${f(-w)} ${f(-len * 0.25)} 0 0Z`;

/**
 * Guirlande en arc : une tige qui suit la courbe, des feuilles grenat de
 * chaque côté et quelques petites marguerites.
 */
export function Garland({ className, flip = false }: { className?: string; flip?: boolean }) {
  const pts = 26;
  const P0 = [6, 96];
  const P1 = [150, -40];
  const P2 = [294, 96];
  const at = (t: number) => [
    (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0],
    (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1],
  ];
  const tan = (t: number) => [2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])];
  const leaves = Array.from({ length: pts }, (_, i) => {
    const t = 0.03 + (i / (pts - 1)) * 0.94;
    const [x, y] = at(t);
    const [dx, dy] = tan(t);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    // Une feuille sur deux de chaque côté de la tige, penchée dans son sens
    const side = i % 2 ? 1 : -1;
    return { x, y, rot: ang + 90 + side * 52, i };
  });
  return (
    <svg className={className} viewBox="0 -10 300 112" aria-hidden focusable="false" style={flip ? { transform: 'scaleY(-1)' } : undefined}>
      <path d={`M${P0[0]} ${P0[1]} Q${P1[0]} ${P1[1]} ${P2[0]} ${P2[1]}`} fill="none" stroke={GRENAT.leaf} strokeWidth="1.6" strokeLinecap="round" />
      {leaves.map((l) => (
        <path key={l.i} d={leafPath(l.i % 3 ? 15 : 18, 5.4)} fill={l.i % 4 === 1 ? GRENAT.bright : GRENAT.leaf} transform={`translate(${f(l.x)} ${f(l.y)}) rotate(${f(l.rot)})`} />
      ))}
      {[0.22, 0.5, 0.78].map((t, i) => {
        const [x, y] = at(t);
        return <use key={i} href="#gr-mini-daisy" transform={`translate(${f(x)} ${f(y)}) scale(${i === 1 ? 1.25 : 1})`} />;
      })}
    </svg>
  );
}

/** Petite marguerite à réutiliser par <use href="#gr-mini-daisy"> (définie une fois dans la page) */
export function MiniDaisyDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden focusable="false">
      <defs>
        <g id="gr-mini-daisy">
          {Array.from({ length: 12 }, (_, i) => (
            <ellipse key={i} cx="0" cy="-5.2" rx="2.1" ry="4.6" fill="#fffaf1" stroke="#d7cbb8" strokeWidth=".4" transform={`rotate(${i * 30})`} />
          ))}
          <circle r="2.6" fill="#d6a335" />
        </g>
      </defs>
    </svg>
  );
}

/** Tuile verticale de feuilles (fond `repeat-y` des côtés de la lettre) */
export function vineTile(): string {
  const leaf = (x: number, y: number, rot: number, fill: string) =>
    `<path d="${leafPath(17, 5.6)}" fill="${fill}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 72" width="40" height="72">`
    + `<path d="M20 0 C25 18 15 36 20 54 C22 61 21 67 20 72" fill="none" stroke="${GRENAT.leaf}" stroke-width="1.5"/>`
    + leaf(21, 10, -58, GRENAT.leaf)
    + leaf(18, 22, 54, GRENAT.bright)
    + leaf(19, 36, -50, GRENAT.leaf)
    + leaf(19, 50, 58, GRENAT.leaf)
    + leaf(21, 63, -54, GRENAT.bright)
    + `</svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}

/** Bord festonné de la lettre : image de bordure (9 parts) crème */
export function scallopBorder(fill = '#fbf1e4', edge = '#e4cdb6'): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="60" height="60">`
    + `<g fill="${fill}" stroke="${edge}" stroke-width="1">`
    + `<circle cx="30" cy="15" r="15"/><circle cx="30" cy="45" r="15"/><circle cx="15" cy="30" r="15"/><circle cx="45" cy="30" r="15"/>`
    + `<circle cx="15" cy="15" r="15"/><circle cx="45" cy="15" r="15"/><circle cx="15" cy="45" r="15"/><circle cx="45" cy="45" r="15"/>`
    + `</g><rect x="15" y="15" width="30" height="30" fill="${fill}"/></svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}

/** Brin de feuilles (décor de la lettre qui dépasse, du timbre…) */
export function LeafSprig({ className, count = 7 }: { className?: string; count?: number }) {
  return (
    <svg className={className} viewBox="0 0 120 40" aria-hidden focusable="false">
      <path d="M4 30 C40 22 80 18 116 8" fill="none" stroke={GRENAT.leaf} strokeWidth="1.4" strokeLinecap="round" />
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.6) / count;
        const x = 4 + t * 112;
        const y = 30 - t * 22 + Math.sin(t * Math.PI) * -2;
        const up = i % 2 === 0;
        return <path key={i} d={leafPath(12, 4.2)} fill={i % 3 === 1 ? GRENAT.bright : GRENAT.leaf} transform={`translate(${f(x)} ${f(y)}) rotate(${up ? 40 : 150})`} />;
      })}
    </svg>
  );
}

/** Rosette rose et ses éclats dorés (coins du rabat de l'enveloppe) */
export function Rosette({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-30 -30 60 60" aria-hidden focusable="false">
      <g fill="none" stroke="#e7b5a9" strokeOpacity=".7" strokeWidth=".9" strokeLinecap="round">
        <path d="M10 6 L18 16 M12 0 L26 4 M6 12 L8 26 M14 10 L22 22" />
      </g>
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse key={i} cx="0" cy="-5" rx="3.6" ry="5.6" fill="#e9b7b4" fillOpacity=".85" transform={`rotate(${i * 45})`} />
      ))}
      <circle r="3.2" fill="#f4d3c8" />
    </svg>
  );
}

/** Timbre dentelé, une pivoine rose au centre */
export function Stamp({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 80 96" aria-hidden focusable="false">
      <rect x="2" y="2" width="76" height="92" fill="#e6cdb7" />
      <rect x="2" y="2" width="76" height="92" fill="none" stroke="#fbf3e8" strokeWidth="4" strokeDasharray="1 5" strokeLinecap="round" />
      <rect x="10" y="10" width="60" height="76" fill="#fbf4ea" stroke="#7a2236" strokeOpacity=".6" strokeWidth=".8" />
      <g transform="translate(40 44)">
        {Array.from({ length: 10 }, (_, i) => (
          <ellipse key={i} cx="0" cy="-8" rx="7" ry="9" fill="#d7a1b3" fillOpacity=".75" transform={`rotate(${i * 36})`} />
        ))}
        <circle r="6" fill="#c98aa0" />
        <path d="M0 14 C-2 22 2 26 0 32" stroke="#7a2236" strokeWidth="1.2" fill="none" />
        <path d={leafPath(9, 3)} fill="#7a2236" transform="translate(0 22) rotate(-50)" />
      </g>
    </svg>
  );
}
