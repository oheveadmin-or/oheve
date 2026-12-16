/**
 * Dessins du faire-part « L'Orchidée » (style `faire-part-orchidee`) :
 * orchidées roses au cœur prune, cadre de carte aux coins découpés,
 * gâteau aux douze bougies. Tout est en SVG (aucune image à charger).
 */
import { useId } from 'react';

const f = (n: number) => Number(n.toFixed(2));
const uid = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

/* ── Une orchidée (centre en 0,0, environ 100 × 100) ──────────────────────── */

/** Sépale fin pointé vers le haut, base en (0,0) */
const SEPAL = 'M0 2 C-15 -6 -19 -32 -3 -43 Q0 -45 3 -43 C19 -32 15 -6 0 2Z';
/** Grand pétale arrondi vers la gauche, base en (0,0) */
const PETAL = 'M2 1 C-2 -24 -30 -40 -46 -27 C-58 -16 -54 10 -34 17 C-18 21 -4 12 2 1Z';
/** Labelle (le cœur prune) : deux lobes et une pointe fourchue */
const LIP = 'M0 -3 C-6 -3 -13 0 -14 6 C-15 11 -10 13 -6 10 C-7 15 -5 20 -2 22 C-3 25 -6 27 -4 29 C-1 29 0 26 0 24 C0 26 1 29 4 29 C6 27 3 25 2 22 C5 20 7 15 6 10 C10 13 15 11 14 6 C13 0 6 -3 0 -3Z';

function petalVeins(len: number, spread: number, n: number): string {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1) - 0.5) * 2;
    const ex = f(t * spread);
    const ey = f(-len * (1 - Math.abs(t) * 0.25));
    out.push(`M0 -3 Q${f(ex * 0.35)} ${f(ey * 0.55)} ${ex} ${ey}`);
  }
  return out.join(' ');
}

/** Définitions partagées d'une orchidée (dégradés + symbole) */
function OrchidDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-p`} cx="0.5" cy="0.9" r="1">
        <stop offset="0" stopColor="#fff8fa" />
        <stop offset=".45" stopColor="#f6d9e5" />
        <stop offset=".85" stopColor="#e3a5c0" />
        <stop offset="1" stopColor="#d48bab" />
      </radialGradient>
      <radialGradient id={`${id}-q`} cx="0.9" cy="0.6" r="1.1">
        <stop offset="0" stopColor="#fffafc" />
        <stop offset=".4" stopColor="#f4d4e1" />
        <stop offset=".85" stopColor="#df9cb9" />
        <stop offset="1" stopColor="#cf83a4" />
      </radialGradient>
      <linearGradient id={`${id}-l`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#a3294f" />
        <stop offset="1" stopColor="#6f1634" />
      </linearGradient>
      <g id={`${id}-f`}>
        {/* Sépales : un en haut, deux en bas */}
        {[0, 142, -142].map((a) => (
          <g key={a} transform={`rotate(${a}) scale(${a ? 0.9 : 1})`}>
            <path d={SEPAL} fill={`url(#${id}-p)`} stroke="#c97a9c" strokeWidth=".6" />
            <path d={petalVeins(38, 10, 7)} fill="none" stroke="#c4799a" strokeWidth=".35" opacity=".55" />
          </g>
        ))}
        {/* Les deux grands pétales */}
        {[1, -1].map((s) => (
          <g key={s} transform={`scale(${s} 1) rotate(-8)`}>
            <path d={PETAL} fill={`url(#${id}-q)`} stroke="#c97a9c" strokeWidth=".6" />
            <path d="M0 -2 Q-18 -16 -44 -20 M0 -2 Q-20 -10 -50 -10 M0 -1 Q-22 -2 -50 2 M0 0 Q-20 6 -42 12 M0 -3 Q-14 -22 -36 -32 M0 -3 Q-8 -24 -24 -36 M0 1 Q-14 10 -28 16" fill="none" stroke="#c4799a" strokeWidth=".35" opacity=".55" />
          </g>
        ))}
        {/* Labelle prune, gorge jaune, petits points */}
        <path d={LIP} fill={`url(#${id}-l)`} stroke="#5c1029" strokeWidth=".5" />
        <path d="M-5 2 C-3 -1 3 -1 5 2 C4 8 1 12 0 13 C-1 12 -4 8 -5 2Z" fill="#f3b54a" />
        <g fill="#8b1c3d">
          <circle cx="-2" cy="5" r=".8" /><circle cx="2" cy="6" r=".8" /><circle cx="0" cy="8.5" r=".7" />
          <circle cx="-3.4" cy="8" r=".6" /><circle cx="3.2" cy="3.2" r=".6" />
        </g>
        {/* Colonne blanche */}
        <path d="M-5 -2 C-6 -9 -3 -13 0 -13 C3 -13 6 -9 5 -2 C3 0 -3 0 -5 -2Z" fill="#fdf6f0" stroke="#d6b7a4" strokeWidth=".5" />
        <ellipse cx="0" cy="-6" rx="2.2" ry="2.6" fill="#6e1734" />
        <ellipse cx="-.6" cy="-6.8" rx=".7" ry=".8" fill="#fff" opacity=".7" />
      </g>
    </defs>
  );
}

/** Une orchidée seule */
export function Orchid({ className, rotate = 0 }: { className?: string; rotate?: number }) {
  const id = `or${uid(useId())}`;
  return (
    <svg className={className} viewBox="-52 -50 104 100" aria-hidden focusable="false">
      <OrchidDefs id={id} />
      <use href={`#${id}-f`} transform={`rotate(${rotate})`} />
    </svg>
  );
}

type Bloom = { x: number; y: number; s: number; r: number };

/** Une branche d'orchidées : tige, fleurs et bouton vert */
export function OrchidSpray({ className, variant = 'cascade' }: { className?: string; variant?: 'cascade' | 'corner' | 'pair' | 'cluster' }) {
  const id = `os${uid(useId())}`;
  const layouts: Record<string, { box: string; stem: string; bud: [number, number, number]; blooms: Bloom[] }> = {
    // Longue branche qui descend (page « La soirée »)
    cascade: {
      box: '0 0 200 330',
      stem: 'M150 4 C120 30 96 70 108 120 C120 170 168 200 150 260 C140 292 120 312 112 326',
      bud: [70, 70, -30],
      blooms: [
        { x: 150, y: 60, s: 0.95, r: -8 },
        { x: 168, y: 150, s: 1.05, r: 10 },
        { x: 115, y: 200, s: 1.25, r: -6 },
        { x: 175, y: 270, s: 0.95, r: 14 },
      ],
    },
    // Petit bouquet dans un coin (carte, réponse)
    corner: {
      box: '0 0 190 160',
      stem: 'M20 150 C40 120 70 96 110 86',
      bud: [32, 128, 40],
      blooms: [
        { x: 68, y: 86, s: 1.15, r: -10 },
        { x: 140, y: 58, s: 0.95, r: 12 },
      ],
    },
    // Grappe de trois fleurs (bas de l'enveloppe)
    cluster: {
      box: '0 0 200 230',
      stem: 'M14 40 C40 70 60 120 96 160 C120 186 150 200 176 214',
      bud: [10, 32, -20],
      blooms: [
        { x: 56, y: 56, s: 1.0, r: -14 },
        { x: 92, y: 150, s: 1.35, r: 4 },
        { x: 160, y: 190, s: 0.95, r: 18 },
      ],
    },
    // Deux fleurs (gâteau, pied de carte)
    pair: {
      box: '0 0 170 150',
      stem: 'M10 140 C40 120 70 110 100 100',
      bud: [18, 120, 30],
      blooms: [
        { x: 62, y: 88, s: 1.1, r: -6 },
        { x: 122, y: 72, s: 0.85, r: 14 },
      ],
    },
  };
  const L = layouts[variant];
  return (
    <svg className={className} viewBox={L.box} aria-hidden focusable="false" overflow="visible">
      <OrchidDefs id={id} />
      <defs>
        <linearGradient id={`${id}-bud`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e4e3b0" />
          <stop offset="1" stopColor="#8f9a4e" />
        </linearGradient>
      </defs>
      <path d={L.stem} fill="none" stroke="#7f8f4e" strokeWidth="3.2" strokeLinecap="round" />
      <path d={L.stem} fill="none" stroke="#b9c47e" strokeWidth="1" strokeLinecap="round" opacity=".7" />
      <ellipse cx={L.bud[0]} cy={L.bud[1]} rx="9" ry="14" transform={`rotate(${L.bud[2]} ${L.bud[0]} ${L.bud[1]})`} fill={`url(#${id}-bud)`} stroke="#7d8a45" strokeWidth=".6" />
      {L.blooms.map((b, i) => (
        <use key={i} href={`#${id}-f`} transform={`translate(${b.x} ${b.y}) rotate(${b.r}) scale(${b.s})`} style={{ filter: 'drop-shadow(0 3px 4px rgba(70, 10, 35, .28))' }} />
      ))}
    </svg>
  );
}

/* ── Cadre de la carte : haut en ogive, coins découpés ────────────────────── */

/**
 * Contour de la carte dans un repère 400 × 600, rentré de `d` unités.
 * Coins creusés en quart de cercle, haut en arc brisé, bas légèrement bombé.
 */
export function framePath(d: number, top = 70, bottom = 40): string {
  const L = d;
  const R = 400 - d;
  const T = d;
  const B = 600 - d;
  const ty = top + d * 0.5;
  const by = 600 - bottom - d * 0.5;
  const c = 30;
  return [
    `M${L} ${ty + c}`,
    `A${c} ${c} 0 0 0 ${L + c} ${ty}`,
    `L${L + c + 18} ${ty}`,
    `L${L + c + 18} ${ty - 12}`,
    `L118 ${ty - 12}`,
    `C150 ${ty - 12} 160 ${T} 200 ${T}`,
    `C240 ${T} 250 ${ty - 12} 282 ${ty - 12}`,
    `L${R - c - 18} ${ty - 12}`,
    `L${R - c - 18} ${ty}`,
    `L${R - c} ${ty}`,
    `A${c} ${c} 0 0 0 ${R} ${ty + c}`,
    `L${R} ${by - c}`,
    `A${c} ${c} 0 0 0 ${R - c} ${by}`,
    `L${R - c - 18} ${by}`,
    `L${R - c - 18} ${by + 10}`,
    `L282 ${by + 10}`,
    `C250 ${by + 10} 240 ${B} 200 ${B}`,
    `C160 ${B} 150 ${by + 10} 118 ${by + 10}`,
    `L${L + c + 18} ${by + 10}`,
    `L${L + c + 18} ${by}`,
    `L${L + c} ${by}`,
    `A${c} ${c} 0 0 0 ${L} ${by - c}`,
    'Z',
  ].join(' ');
}

/** La carte : trois contours emboîtés (prune, rose, filet blanc) sur papier satiné */
export function CardFrame({ className, tone = 'page' }: { className?: string; tone?: 'page' | 'cover' }) {
  const id = `cf${uid(useId())}`;
  return (
    <svg className={className} viewBox="0 0 400 600" preserveAspectRatio="none" aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}-o`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tone === 'cover' ? '#8e3d5f' : '#a2577a'} />
          <stop offset="1" stopColor={tone === 'cover' ? '#6e1f40' : '#86385b'} />
        </linearGradient>
        <radialGradient id={`${id}-p`} cx=".45" cy=".35" r=".9">
          <stop offset="0" stopColor="#fbeef3" />
          <stop offset=".55" stopColor="#f1d3df" />
          <stop offset="1" stopColor="#e2b2c6" />
        </radialGradient>
      </defs>
      <path d={framePath(0)} fill={`url(#${id}-o)`} />
      <path d={framePath(6)} fill="#e7bfd0" />
      <path d={framePath(12)} fill={`url(#${id}-p)`} />
      <path d={framePath(20)} fill="none" stroke="#fff6f9" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <path d={framePath(24)} fill="none" stroke="#c78aa5" strokeWidth=".8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* ── Gâteau : corps rayé, festons de crème, chiffre ────────────────────────── */

export function CakeBody({ className, count = 12, label }: { className?: string; count?: number; label: string }) {
  const id = `ck${uid(useId())}`;
  const w = 420;
  const step = w / count;
  const qs = Array.from({ length: count }, (_, i) => {
    const x = i * step;
    return `Q${f(x + step / 2)} ${f(8 + step * 0.95)} ${f(x + step)} 8`;
  }).join(' ');
  const scallops = `M0 8 ${qs}`;
  return (
    <svg className={className} viewBox="0 0 420 170" aria-hidden focusable="false">
      <defs>
        <pattern id={`${id}-s`} width="12" height="10" patternUnits="userSpaceOnUse">
          <rect width="12" height="10" fill="#f4d8d6" />
          <rect width="5" height="10" fill="#e8c0c0" />
          <rect x="5" width="1.2" height="10" fill="#fbe9e6" />
        </pattern>
        <linearGradient id={`${id}-sh`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7c3d48" stopOpacity=".22" />
          <stop offset=".18" stopColor="#ffffff" stopOpacity=".12" />
          <stop offset=".6" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#7c3d48" stopOpacity=".28" />
        </linearGradient>
        <linearGradient id={`${id}-c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6ea" />
          <stop offset="1" stopColor="#f4dcc8" />
        </linearGradient>
      </defs>
      <path d="M0 6 H420 V150 Q420 166 404 166 H16 Q0 166 0 150Z" fill={`url(#${id}-s)`} />
      <path d="M0 6 H420 V150 Q420 166 404 166 H16 Q0 166 0 150Z" fill={`url(#${id}-sh)`} />
      <rect x="0" y="0" width="420" height="10" fill={`url(#${id}-c)`} />
      <path d={`M0 0 V8 ${qs} V0Z`} fill={`url(#${id}-c)`} />
      <path d={scallops} fill="none" stroke="#d9b39c" strokeWidth="1.2" />
      <text x="210" y="118" textAnchor="middle" className="or-cake-num">{label}</text>
    </svg>
  );
}
