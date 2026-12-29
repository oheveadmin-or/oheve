// ─────────────────────────────────────────────────────────────────────────────
// « Style de mon invitation » : le plan de table reprend l'identité visuelle du
// site invités du couple (couleurs, polices, monogramme et visuels du
// faire-part : arche eucalyptus, cadre papillons, rideau ivoire, motif floral
// Vintage Bleu, rayures…).
//
// Fichier PUR (aucun import React Native) : le chargement réseau du site et la
// conversion des images en data URI sont dans hooks/use-site-style.ts.
// ─────────────────────────────────────────────────────────────────────────────

import { PAGE_H, PAGE_W, bar, esc, initialsOf, renderPanel, type RenderArgs } from './panel-templates';
import { flameSvg } from './site-decors-events';
import { ART, SITE_FONT_FILES, STYLE_ART, type ArtSet, type ArtSpec } from './site-decors';

export const artOf = (d: SiteDecor): ArtSpec | null => (d.kind === 'art' ? ART[d.set] : null);

/** Les visuels du site sont servis par le guest-site (Cloudflare Pages). */
export const SITE_ASSET_BASE = 'https://oheve.pages.dev';

// ── Types ─────────────────────────────────────────────────────────────────────

/** Sous-ensemble du WeddingTheme du guest-site utile à l'impression. */
export type SiteThemeLike = {
  style?: string;
  primaryColor?: string;
  secondaryColor?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  mutedTextColor?: string;
  cardBackgroundColor?: string;
  fontFamily?: string;
  titleFontFamily?: string;
  scriptFontFamily?: string;
  floralPattern?: string;
};

export type SiteLike = {
  coupleName?: string;
  brideName?: string;
  groomName?: string;
  theme?: SiteThemeLike | null;
  /** Langue du site : « Famille Cohen » / « משפחת כהן » */
  language?: string;
  /** Save the Date : « 2027-06-13 », ville et lieu du site */
  date?: string;
  city?: string;
  venue?: string;
  content?: {
    monogramSvg?: string; monogramChosen?: boolean; monogramStyle?: string;
    hebrewMonogram?: string; groomNameHe?: string; brideNameHe?: string;
  } | null;
};

export type SiteDecor =
  | { kind: 'frame'; set: 'eucalyptus' | 'papillons' | 'pivoines' }
  | { kind: 'art'; set: ArtSet }
  | { kind: 'curtain' }
  | { kind: 'pattern'; image: string }
  | { kind: 'stripes' }
  | { kind: 'lines' };

export type SiteStyle = {
  /** Nom du modèle du site, affiché dans l'app (« Arche eucalyptus »…) */
  label: string;
  coupleName: string;
  /** « Mariage de », « Bar Mitsva de »… */
  eyebrow: string;
  dark: boolean;
  c: {
    paper: string; ink: string; muted: string; foil: string; soft: string;
    hairline: string; surface: string;
  };
  f: { title: string; script: string; body: string; label: string };
  /** @import Google Fonts des polices du site */
  fontCss: string;
  decor: SiteDecor;
  monogramSvg?: string;
  /** URL distantes des images du décor (remplacées par des data URI au chargement) */
  logoChosen: boolean;
  /** Lettres du logo hébreu (Jardin bleu, Aquarelle) */
  hebrewLogo: string;
  /** Aperçu du faire-part pour la vignette du sélecteur */
  thumb?: string;
  images: Record<string, string>;
};

// ── Couleurs ──────────────────────────────────────────────────────────────────

const HEX = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i;

function rgb(hex: string): [number, number, number] | null {
  const m = HEX.exec((hex || '').trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

export function withAlpha(hex: string, a: number): string {
  const c = rgb(hex);
  return c ? `rgba(${c[0]},${c[1]},${c[2]},${a})` : hex;
}

/** Éclaircit (k > 0) ou assombrit (k < 0), k ∈ [-1, 1]. */
export function shade(hex: string, k: number): string {
  const c = rgb(hex);
  if (!c) return hex;
  const mix = (v: number) => Math.round(Math.max(0, Math.min(255, k >= 0 ? v + (255 - v) * k : v * (1 + k))))
    .toString(16).padStart(2, '0');
  return `#${mix(c[0])}${mix(c[1])}${mix(c[2])}`;
}

function luminance(hex: string): number {
  const c = rgb(hex);
  if (!c) return 1;
  return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
}

const isHex = (v?: string) => !!v && HEX.test(v.trim());
const pick = (v: string | undefined, fallback: string) => (isHex(v) ? v!.trim() : fallback);

// ── Polices ───────────────────────────────────────────────────────────────────

// Polices du système (iPhone, Windows) ou hébergées par nous : pas chez Google.
const NOT_GOOGLE = /^(serif|sans-serif|cursive|monospace|system-ui|-apple-system|Georgia|Times New Roman|Baskerville|Palatino Linotype|Apple Chancery|Snell Roundhand|Didot|Bodoni 72|Garamond|Oheve .*)$/i;

const families = (stack?: string) =>
  (stack ?? '').split(',').map((f) => f.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);

/**
 * Une règle @import par famille : si Google ne connaît pas une graisse pour
 * une police (scripts en 400 seulement), seule cette ligne échoue. La seconde
 * ligne sans graisse sert de filet.
 */
function fontImports(stacks: string[]): string {
  const fams = Array.from(new Set(stacks.map((st) => families(st).find((f) => !NOT_GOOGLE.test(f))).filter((f): f is string => !!f)));
  return fams.map((f) => {
    const q = encodeURIComponent(f).replace(/%20/g, '+');
    return `@import url('https://fonts.googleapis.com/css2?family=${q}:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap');`
      + `@import url('https://fonts.googleapis.com/css2?family=${q}&display=swap');`;
  }).join('');
}

/** Polices hébergées sur le site utilisées par ces piles → fichier woff2. */
function siteFonts(stacks: string[]): Record<string, string> {
  const used = stacks.flatMap(families);
  return Object.fromEntries(Object.entries(SITE_FONT_FILES)
    .filter(([f]) => used.includes(f)).map(([f, path]) => [`font:${f}`, `${SITE_ASSET_BASE}/${path}`]));
}

const isCalligraphy = (stack: string) => /chancery|roundhand|anglaise|pinyon|vibes/i.test(stack);

// Cormorant Garamond rend le « 1 » comme un « I » : jamais pour le numéro.
export function numberFont(stack: string): string {
  // Anglaise et chancellerie : un numéro lu de loin doit rester droit et net.
  return /cormorant/i.test(stack) || isCalligraphy(stack) ? "'Playfair Display','Bodoni Moda',Georgia,serif" : stack;
}

// ── Construction du style depuis le site ─────────────────────────────────────

const SANS = "'Montserrat','DM Sans',-apple-system,sans-serif";

type DecorDefaults = { paper: string; ink: string; foil: string; soft: string; script: string; title: string; body: string };

const INVITATION_DEFAULTS: Record<string, DecorDefaults> = {
  'invitation-animee': { paper: '#FFF9F2', ink: '#6F5B46', foil: '#A88D70', soft: '#C9B79F', script: "'Great Vibes', cursive", title: "'Bodoni Moda', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" },
  'invitation-eucalyptus': { paper: '#F6F1E6', ink: '#6A5536', foil: '#B38B3E', soft: '#93A88C', script: "'Pinyon Script', cursive", title: "'Playfair Display', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" },
  'invitation-pivoines': { paper: '#F4EBE4', ink: '#4E1820', foil: '#7B2232', soft: '#B8955A', script: "'Pinyon Script', cursive", title: "'Playfair Display', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" },
  'invitation-jardin': { paper: '#F6F2E9', ink: '#22324A', foil: '#2F4A73', soft: '#C98A6B', script: "'Pinyon Script', cursive", title: "'Playfair Display', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" },
  'invitation-papillons': { paper: '#2A1236', ink: '#F7EEF6', foil: '#E0B66A', soft: '#B78FD0', script: "'Pinyon Script', cursive", title: "'Playfair Display', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" },
  'invitation-tefillin': { paper: '#2A0B12', ink: '#EED9D2', foil: '#C79C92', soft: '#6E2E38', script: "'Bodoni Moda', Georgia, serif", title: "'Bodoni Moda', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" },
};

const GENERIC: DecorDefaults = { paper: '#FBF7EE', ink: '#3A3020', foil: '#B8975A', soft: '#D9C9A8', script: "'Great Vibes', cursive", title: "'Playfair Display', Georgia, serif", body: "'Cormorant Garamond', Georgia, serif" };

const STYLE_LABELS: Record<string, string> = {
  'invitation-animee': 'Invitation animée',
  'invitation-eucalyptus': 'Arche eucalyptus',
  'invitation-papillons': 'Papillons dorés',
  'invitation-pivoines': 'Pivoines bordeaux',
  'invitation-jardin': 'Jardin bleu',
  'invitation-tefillin': 'Tefillin',
  'voile-ivoire': 'Voile Ivoire',
  'vintage-blue': 'Vintage Bleu',
  'stripes-editorial': 'Éditorial Rayures',
  'editorial-cards': 'Cartes éditoriales',
  'classic': 'Classique',
  'faire-part-bleu': 'Bleu poudré',
  'faire-part-medaillon': 'Le Médaillon',
  'faire-part-minuit': 'Les Jardins de Minuit',
  'faire-part-olive': 'Olive et Cire',
  'faire-part-nacre': 'Un Fil de Nacre',
  'faire-part-jerusalem': 'Les portes de Jérusalem',
  'faire-part-escalier': 'Le Grand Escalier',
  'faire-part-papillon': 'Le Papillon',
  'invitation-aquarelle': 'Faire-part Aquarelle',
  'faire-part-tulipe': 'La Tulipe',
  'faire-part-sceau': 'Le Sceau de Cire',
  'faire-part-orchidee': 'L’Orchidée',
  'faire-part-libellule': 'La Libellule',
  'faire-part-harpe': 'La Harpe de David',
  'faire-part-770': 'Le 770',
  'faire-part-flamme': 'La Flamme',
  'faire-part-soleil': 'Le Soleil',
  'faire-part-taxi': 'Le Taxi Jaune',
  'faire-part-basket': 'Le Billet de Match',
  'faire-part-cirque': 'Le petit cirque',
  'faire-part-matelot': 'Petit matelot',
  'faire-part-polo': 'Le Polo',
  'faire-part-noisette': 'Noisette',
  'faire-part-sauge': 'Sauge',
};

function decorFor(style: string, theme: SiteThemeLike): SiteDecor {
  if (STYLE_ART[style]) return { kind: 'art', set: STYLE_ART[style] };
  if (style === 'invitation-eucalyptus') return { kind: 'frame', set: 'eucalyptus' };
  if (style === 'invitation-papillons') return { kind: 'frame', set: 'papillons' };
  if (style === 'invitation-pivoines') return { kind: 'frame', set: 'pivoines' };
  if (style === 'voile-ivoire') return { kind: 'curtain' };
  if (style === 'vintage-blue') {
    const img = theme.floralPattern ? `${SITE_ASSET_BASE}${theme.floralPattern.startsWith('/') ? '' : '/'}${theme.floralPattern}` : `${SITE_ASSET_BASE}/vintage-floral-bg.png`;
    return { kind: 'pattern', image: img };
  }
  if (style === 'stripes-editorial') return { kind: 'stripes' };
  return { kind: 'lines' };
}

function imagesFor(decor: SiteDecor): Record<string, string> {
  if (decor.kind === 'art') {
    return Object.fromEntries(Object.entries(ART[decor.set].images ?? {}).map(([k, p]) => [k, `${SITE_ASSET_BASE}/${p}`]));
  }
  if (decor.kind === 'frame') {
    const d = `${SITE_ASSET_BASE}/invitation-${decor.set}`;
    // Pivoines : le bouquet du bas est un calque à part sur le site ; ici
    // (page A4, même proportion que le faire-part) une seule image complète.
    if (decor.set === 'pivoines') return { full: `${d}/full.jpg` };
    return { top: `${d}/top.jpg`, middle: `${d}/middle.jpg`, bottom: `${d}/bottom.jpg` };
  }
  if (decor.kind === 'curtain') return { bg: `${SITE_ASSET_BASE}/ivory-curtain-bg.png` };
  if (decor.kind === 'pattern') return { bg: decor.image };
  return {};
}

/** Prénom de l'enfant, sinon la famille (cf. eventHeroName du guest-site). */
function eventName(site: SiteLike, eventLabel: string): string {
  const child = (site.brideName ?? '').trim();
  if (child && child !== '…') return child;
  const family = (site.groomName ?? '').trim();
  if (family && family !== '…') {
    if (site.language === 'he') return `משפחת ${family}`;
    if (site.language === 'en') return `The ${family} Family`;
    return `Famille ${family}`;
  }
  const full = (site.coupleName ?? '').trim();
  return full.toLowerCase().startsWith(eventLabel.toLowerCase()) ? full.slice(eventLabel.length).trim() : full;
}

/** Logo en lettres hébraïques (cf. hebrewLogoText du guest-site). */
function hebrewLogoText(site: SiteLike): string {
  const chosen = site.content?.hebrewMonogram?.trim();
  if (chosen) return esc(chosen.slice(0, 4));
  const ini = [site.content?.groomNameHe, site.content?.brideNameHe]
    .map((n) => (n ?? '').trim().replace(/^משפחת\s+/, '').charAt(0)).filter((ch) => /[א-ת]/.test(ch)).join('');
  return ini || 'אש';
}

export function buildSiteStyle(site: SiteLike, eventLabel: string | null): SiteStyle {
  const theme = site.theme ?? {};
  const style = theme.style ?? '';
  const D = INVITATION_DEFAULTS[style] ?? GENERIC;

  const decor = decorFor(style, theme);
  // Le visuel impose parfois ses couleurs (velours bordeaux des Jardins de Minuit).
  const forced = artOf(decor)?.colors;
  const paper = forced?.paper ?? pick(theme.backgroundColor, D.paper);
  const dark = luminance(paper) < 0.42;
  const ink = forced?.ink ?? pick(theme.textColor, D.ink);
  const foil = forced?.foil ?? pick(theme.primaryColor, D.foil);
  const soft = forced?.soft ?? pick(theme.accentColor ?? theme.secondaryColor, D.soft);

  // Police du modèle, sauf si le client en a choisi une autre à l'étape « Style »
  // (la Baskerville est celle que chaque faire-part enregistre d'office).
  const af = Object.fromEntries(Object.entries(artOf(decor)?.fonts ?? {}).filter(([k]) => {
    const own = theme[({ title: 'titleFontFamily', script: 'scriptFontFamily', body: 'fontFamily' } as const)[k as 'title' | 'script' | 'body']];
    return !own || /^['"]?Baskerville\b/i.test(own.trim());
  })) as NonNullable<ArtSpec['fonts']>;
  const title = af.title || theme.titleFontFamily || (INVITATION_DEFAULTS[style] ? D.title : theme.fontFamily) || D.title;
  const script = af.script || theme.scriptFontFamily || D.script;
  const body = af.body || theme.fontFamily || D.body;

  const names = [site.brideName, site.groomName].map((n) => (n ?? '').trim()).filter(Boolean);
  // Hors mariage, le site s'appelle « Bar Mitsva Nathan » : l'affiche écrit déjà
  // « Bar Mitsva » au-dessus, on ne garde que le prénom (ou la famille).
  const coupleName = eventLabel ? eventName(site, eventLabel) : (site.coupleName ?? '').trim() || names.join(' & ');
  const c = site.content;

  return {
    label: STYLE_LABELS[style] ?? 'Mon site',
    coupleName,
    eyebrow: eventLabel ?? 'Mariage de',
    dark,
    c: {
      paper, ink, foil, soft,
      muted: forced?.muted ?? pick(theme.mutedTextColor, withAlpha(ink, 0.72)),
      hairline: withAlpha(foil, dark ? 0.5 : 0.42),
      surface: dark ? shade(paper, 0.08) : pick(theme.cardBackgroundColor, '#FFFFFF'),
    },
    f: { title, script, body, label: SANS },
    fontCss: fontImports([title, script, body, "'Montserrat'", "'Playfair Display'"]),
    decor,
    monogramSvg: c?.monogramSvg || undefined,
    // Emblème propre au modèle : remplacé seulement par un logo vraiment choisi
    // (le builder enregistre « m01 » d'office), comme sur le site.
    logoChosen: Boolean(c?.monogramSvg && (c.monogramChosen || (c.monogramStyle && c.monogramStyle !== 'm01'))),
    hebrewLogo: hebrewLogoText(site),
    images: { ...imagesFor(decor), ...siteFonts([title, script, body]) },
    thumb: style.startsWith('faire-part-') && decor.kind === 'art' ? `${SITE_ASSET_BASE}/faire-part-oheve/apercu-${style}.webp` : undefined,
  };
}

// ── Décor partagé (CSS une seule fois dans le document) ──────────────────────
// Les images (data URI de plusieurs centaines de Ko) ne sont écrites qu'une
// fois, dans la feuille de style, et réutilisées par chaque page via classes.

// Dimensions natives des visuels du faire-part (1000 px de large).
const FRAME_H: Record<'eucalyptus' | 'papillons', { top: number; middle: number; bottom: number; bg: string }> = {
  eucalyptus: { top: 580, middle: 48, bottom: 820, bg: '#F3EEE2' },
  papillons: { top: 690, middle: 220, bottom: 710, bg: '#230E2F' },
};

const cssUrl = (u?: string) => (u ? `url("${u.replace(/"/g, '%22')}")` : 'none');

export function siteDecorCss(s: SiteStyle): string {
  const k = PAGE_W / 1000;
  let css = s.fontCss;
  for (const [key, url] of Object.entries(s.images)) {
    if (key.startsWith('font:')) css += `@font-face{font-family:'${key.slice(5)}';src:${cssUrl(url)} format('woff2');}`;
  }
  // Sélecteur doublé : l'aperçu force .page en blanc (body.preview .page).
  const PG = '.sd-page,body.preview .page.sd-page';
  css += `.sd-abs{position:absolute;left:0;width:${PAGE_W}px;}`;
  // Calligraphie trop petite = lettres confondues (« David » lu « Davia ») : corps plus grand.
  css += `.sd-page .pn-couple.script{font-size:var(--couple-fs,38px);line-height:1.1;padding:.14em .22em .1em;margin-top:-.06em;}`;
  const art = artOf(s.decor);
  if (art) {
    css += `${PG}{background:${s.c.paper};}`;
    if (art.css) css += art.css((key) => cssUrl(s.images[key]), s.c.paper);
  } else if (s.decor.kind === 'frame' && s.decor.set === 'pivoines') {
    css += `${PG}{background:#F4EBE4 ${cssUrl(s.images.full)} center/100% 100% no-repeat;}`;
  } else if (s.decor.kind === 'frame') {
    const h = FRAME_H[s.decor.set as 'eucalyptus' | 'papillons'];
    const top = Math.round(h.top * k), bottom = Math.round(h.bottom * k);
    css += `${PG}{background:${h.bg};}`;
    css += `.sd-top{top:0;height:${top}px;background:${cssUrl(s.images.top)} center top/100% 100% no-repeat;z-index:1;}`;
    css += `.sd-bot{bottom:0;height:${bottom}px;background:${cssUrl(s.images.bottom)} center bottom/100% 100% no-repeat;z-index:1;}`;
    css += `.sd-mid{top:${top - 20}px;bottom:${bottom - 20}px;background:${cssUrl(s.images.middle)} center top/100% auto repeat-y;}`;
    if (s.decor.set === 'papillons') {
      css += `.sd-top{-webkit-mask-image:linear-gradient(to bottom,#000 92%,transparent);mask-image:linear-gradient(to bottom,#000 92%,transparent);}`;
      css += `.sd-bot{-webkit-mask-image:linear-gradient(to top,#000 92%,transparent);mask-image:linear-gradient(to top,#000 92%,transparent);}`;
    }
  } else if (s.decor.kind === 'curtain') {
    css += `${PG}{background:${s.c.paper} ${cssUrl(s.images.bg)} center top/cover no-repeat;}`;
  } else if (s.decor.kind === 'pattern') {
    css += `${PG}{background:${s.c.paper} ${cssUrl(s.images.bg)} center/300px auto repeat;}`;
  } else {
    css += `${PG}{background:${s.c.paper};}`;
  }
  return css;
}

/** Calque décor d'une page A4 (sous le contenu). */
export function decorLayer(s: SiteStyle): string {
  const d = s.decor;
  const art = artOf(d);
  if (art) return art.layer?.(s.c, s.hebrewLogo, s.logoChosen && s.monogramSvg ? logoHtml(s.monogramSvg, 80, s.c.foil) : '') ?? '';
  if (d.kind === 'frame' && d.set === 'pivoines') return '';
  if (d.kind === 'frame') {
    return `<div class="sd-abs sd-mid"></div><div class="sd-abs sd-top"></div><div class="sd-abs sd-bot"></div>`;
  }
  const svg = (inner: string) => `<svg width="${PAGE_W}" height="${PAGE_H}" viewBox="0 0 ${PAGE_W} ${PAGE_H}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  if (d.kind === 'pattern') {
    // Carte papier posée sur le motif floral, comme l'en-tête du site Vintage.
    return svg(`
      <rect x="40" y="40" width="${PAGE_W - 80}" height="${PAGE_H - 80}" rx="16" fill="${s.c.paper}" opacity=".97"/>
      <rect x="52" y="52" width="${PAGE_W - 104}" height="${PAGE_H - 104}" rx="10" fill="none" stroke="${s.c.foil}" stroke-width=".9" opacity=".6"/>`);
  }
  if (d.kind === 'curtain') {
    return svg(`<rect x="90" y="96" width="${PAGE_W - 180}" height="${PAGE_H - 170}" rx="${(PAGE_W - 180) / 2}" fill="#FFFFFF" opacity=".35"/>`);
  }
  if (d.kind === 'stripes') {
    const w = 10;
    const n = Math.ceil(PAGE_W / (w * 2));
    const stripes = (y: number, h: number) => Array.from({ length: n }, (_, i) =>
      `<rect x="${i * w * 2}" y="${y}" width="${w}" height="${h}" fill="${s.c.foil}"/>`).join('');
    return svg(`${stripes(0, 104)}${stripes(PAGE_H - 34, 34)}
      <rect x="0" y="104" width="${PAGE_W}" height="1.5" fill="${s.c.foil}"/>
      <rect x="0" y="${PAGE_H - 35.5}" width="${PAGE_W}" height="1.5" fill="${s.c.foil}"/>`);
  }
  // Filets fins doublés + losanges, dans la couleur principale du site.
  const dia = (x: number, y: number) => `<path d="M${x} ${y - 5} L${x + 5} ${y} L${x} ${y + 5} L${x - 5} ${y}Z" fill="${s.c.foil}"/>`;
  return svg(`
    <rect x="28" y="28" width="${PAGE_W - 56}" height="${PAGE_H - 56}" fill="none" stroke="${s.c.foil}" stroke-width="1.2" opacity=".85"/>
    <rect x="36" y="36" width="${PAGE_W - 72}" height="${PAGE_H - 72}" fill="none" stroke="${s.c.foil}" stroke-width=".5" opacity=".55"/>
    ${dia(PAGE_W / 2, 28)}${dia(PAGE_W / 2, PAGE_H - 28)}${dia(28, PAGE_H / 2)}${dia(PAGE_W - 28, PAGE_H / 2)}`);
}

/** Marges du bloc de contenu selon le décor : le texte reste DANS le cadre. */
export function insetFor(s: SiteStyle): [number, number, number, number] {
  const d = s.decor;
  const art = artOf(d);
  if (art) return art.inset;
  // L'étoile de David de l'arche occupe y ≈ 125–225 : le texte commence dessous.
  if (d.kind === 'frame' && d.set === 'eucalyptus') return [234, 112, 84, 112];
  // Pivoine du haut à droite jusqu'à y ≈ 220, bouquet du bas à gauche (x < 140).
  if (d.kind === 'frame' && d.set === 'pivoines') return [196, 128, 118, 160];
  if (d.kind === 'frame') return [120, 108, 116, 108];
  if (d.kind === 'curtain') return [118, 120, 92, 120];
  if (d.kind === 'pattern') return [84, 80, 76, 80];
  if (d.kind === 'stripes') return [140, 78, 70, 78];
  return [80, 82, 76, 82];
}

/** Logo du couple : SVG du builder, ou image importée (data:…). */
function logoHtml(logo: string, size: number, color: string): string {
  const inner = logo.startsWith('data:')
    ? `<img src="${esc(logo)}" style="display:block;max-width:${size}px;max-height:${size}px;" alt=""/>`
    : logo.replace(/width="[^"]*"/, `width="${size}"`).replace(/height="[^"]*"/, `height="${size}"`);
  return `<div style="width:${size}px;height:${size}px;color:${color};display:flex;align-items:center;justify-content:center;">${inner}</div>`;
}

/** Emblème en tête : logo du couple, ou celui du modèle (cachet, logo hébreu, initiales). */
export function crestFor(s: SiteStyle, coupleName: string): { svg: string; h: number } | null {
  // L'arche eucalyptus porte déjà son étoile de David, les papillons leur cadre.
  if (s.decor.kind === 'frame') return null;
  const art = artOf(s.decor);
  if (art?.crest === 'none' || (art?.crest === 'logo' && !s.logoChosen)) return null;
  const ini = esc(initialsOf(coupleName.replace(/^(famille|the)\s+/i, '')));
  const logo = art && art.crest !== 'ring' ? (s.logoChosen ? s.monogramSvg : undefined) : s.monogramSvg;
  const text = (x: number, y: number, size: number, fill: string) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="${esc(s.f.script)}" font-size="${size}" fill="${fill}">${ini}</text>`;

  if (art?.crest === 'gold-seal') {
    const inner = logo ? logoHtml(logo, 38, '#6E4517')
      : `<svg width="80" height="80" viewBox="0 0 92 92" xmlns="http://www.w3.org/2000/svg">${text(46.6, 52.8, 27, '#FFEBC6')}${text(46, 52, 27, '#6E4517')}</svg>`;
    return { svg: `<div class="sd-seal">${inner}</div>`, h: 80 };
  }
  if (art?.crest === 'flame' && !logo) return { svg: flameSvg(66), h: 66 };
  if (art?.crest === 'emblem' && s.decor.kind === 'art' && s.decor.set === 'polo') {
    // Blason du Polo : l'initiale (ou le logo choisi) au centre de l'ovale, comme sur le site
    const first = esc(Array.from(coupleName.replace(/^(famille|the|משפחת)\s+/i, '').trim())[0]?.toUpperCase() ?? '');
    const he = /[\u0590-\u05FF]/.test(first);
    const inner = logo ? `<div style="position:absolute;left:44px;top:41px;">${logoHtml(logo, 44, s.c.ink)}</div>`
      : first ? `<svg width="132" height="132" viewBox="0 0 132 132" xmlns="http://www.w3.org/2000/svg"><text x="${he ? 66 : 64}" y="${he ? 76 : 77}" text-anchor="middle" font-family="${esc(he ? "'Frank Ruhl Libre',serif" : s.f.script)}" font-size="${he ? 36 : 40}" fill="${s.c.ink}">${first}</text></svg>`
        : `<svg width="132" height="132" viewBox="0 0 132 132" xmlns="http://www.w3.org/2000/svg"><path d="M66 49 78 70H54ZM66 77 54 56H78Z" fill="none" stroke="${s.c.ink}" stroke-width="1.6"/></svg>`;
    return { svg: `<div class="sd-emblem" style="position:relative;">${inner}</div>`, h: 132 };
  }
  if (art?.crest === 'emblem') {
    // Couronne du 770 : initiales au centre. Lyre : emblème seul, un logo choisi la remplace.
    const wreath = s.decor.kind === 'art' && s.decor.set === 'septcent';
    if (logo && !wreath) return { svg: logoHtml(logo, 80, s.c.foil), h: 84 };
    const inner = !wreath ? '' : logo ? logoHtml(logo, 38, s.c.foil)
      : `<svg width="78" height="78" viewBox="0 0 88 88" xmlns="http://www.w3.org/2000/svg">${text(44, 50, 24, s.c.foil)}</svg>`;
    return { svg: `<div class="sd-emblem" style="display:flex;align-items:center;justify-content:center;">${inner}</div>`, h: wreath ? 78 : 84 };
  }
  if (art?.crest === 'wax') {
    const olive = s.decor.kind === 'art' && s.decor.set === 'olive';
    const rose = s.decor.kind === 'art' && s.decor.set === 'sceau';
    const [hi, mid, lo, ink] = olive ? ['#91986A', '#636A45', '#3B4228', '#EDE7CE'] : rose ? ['#E8B9A6', '#C48A75', '#8F5A4A', '#6B3D31'] : ['#E0AC8B', '#B9785A', '#7F4630', '#4E2717'];
    const seal = `<svg width="78" height="78" viewBox="0 0 78 78" style="position:absolute;top:0;left:0;" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="wx" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient></defs>
      <path d="M39 3 C50 1 57 8 64 13 C73 19 73 29 75 39 C77 50 70 57 64 65 C57 73 48 74 38 75 C27 76 19 71 13 63 C6 55 3 48 4 38 C5 27 8 20 16 13 C23 7 29 5 39 3Z" fill="url(#wx)"/>
      <circle cx="39" cy="39" r="27" fill="none" stroke="${lo}" stroke-width="1.4" opacity=".55"/><circle cx="39.6" cy="39.8" r="27" fill="none" stroke="${hi}" stroke-width=".8" opacity=".8"/>
      ${logo ? '' : text(39, 47, 24, ink)}</svg>`;
    return { svg: `<div style="position:relative;width:78px;height:78px;display:flex;align-items:center;justify-content:center;">${seal}${logo ? `<div style="position:relative;">${logoHtml(logo, 44, ink)}</div>` : ''}</div>`, h: 78 };
  }
  if (logo) return { svg: logoHtml(logo, 74, s.c.foil), h: 74 };
  if (art?.crest === 'hebrew') {
    const c = s.c.soft;
    // Pas de letter-spacing : Safari (donc l'iPhone) inverse alors les lettres hébraïques.
    return {
      svg: `<svg width="170" height="72" viewBox="0 0 170 72" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="heb" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${shade(c, 0.35)}"/><stop offset=".38" stop-color="${c}"/><stop offset=".62" stop-color="${shade(c, -0.28)}"/><stop offset="1" stop-color="${shade(c, -0.35)}"/></linearGradient></defs>
        <text x="85" y="55" text-anchor="middle" direction="rtl" transform="rotate(-5 85 40)" font-family="'Frank Ruhl Libre','David Libre',serif" font-weight="700" font-size="64" fill="url(#heb)">${s.hebrewLogo}</text></svg>`,
      h: 72,
    };
  }
  if (art?.crest === 'oval') {
    return {
      svg: `<svg width="64" height="78" viewBox="0 0 64 78" xmlns="http://www.w3.org/2000/svg"><ellipse cx="32" cy="39" rx="30" ry="37" fill="none" stroke="${s.c.soft}" stroke-width="1.1"/><ellipse cx="32" cy="39" rx="26.5" ry="33.5" fill="none" stroke="${s.c.soft}" stroke-width=".6" opacity=".7"/>${text(32, 47, 24, s.c.foil)}</svg>`,
      h: 78,
    };
  }
  return {
    svg: `<svg width="72" height="72" viewBox="0 0 72 72" xmlns="http://www.w3.org/2000/svg">
      <circle cx="36" cy="36" r="34" fill="none" stroke="${s.c.foil}" stroke-width="1"/>
      <circle cx="36" cy="36" r="28.5" fill="none" stroke="${s.c.foil}" stroke-width=".5" opacity=".6"/>
      <text x="36" y="45" text-anchor="middle" font-family="${esc(numberFont(s.f.title))}" font-style="italic" font-size="25" fill="${s.c.foil}">${ini}</text>
    </svg>`,
    h: 72,
  };
}

/** Corps des prénoms : réduit pour que les noms longs tiennent sans « … ». */
export function nameSize(s: SiteStyle, name: string, max: number): number {
  const [, ir, , il] = insetFor(s);
  const em = /chancery/i.test(s.f.script) ? 0.56 : /bodoni|didot|playfair|italiana|baskerv/i.test(s.f.script) ? 0.58 : 0.5;
  return Math.max(11, Math.min(max, Math.floor((PAGE_W - il - ir) / (name.length * em + 0.6))));
}

export function fontVars(s: SiteStyle): string {
  return `--f-serif:${s.f.body};--f-script:${s.f.script};--f-display:${numberFont(s.f.title)};`;
}

// ── Carte panneau « Mon invitation » ─────────────────────────────────────────

export function renderSitePanel(a: RenderArgs, s: SiteStyle): string {
  const coupleName = s.coupleName || a.coupleName;
  const crest = crestFor(s, coupleName);
  const art = artOf(s.decor);
  const c = s.c;
  return renderPanel({
    a: { ...a, coupleName, eyebrow: s.eyebrow },
    bg: '', // fond porté par la classe .sd-page (images en data URI)
    pageClass: 'sd-page',
    vars: `${fontVars(s)}--couple-fs:${nameSize(s, coupleName, 38)}px;`,
    inset: insetFor(s),
    charW: /garamond/i.test(s.f.body.split(',')[0]) ? 0.48 : 0.56,
    decor: decorLayer(s),
    crest: crest?.svg, crestH: crest?.h,
    couple: 'script',
    p: {
      eyebrow: c.muted, label: withAlpha(c.foil, 0.9), num: c.foil, name: c.ink,
      text: c.ink, divider: c.hairline, foot: c.muted, accent: c.foil,
    },
    hero: (size) => `<div class="pn-hero" style="font-size:${size}px;">${a.tableNum}</div>`,
    heroBase: art ? art.heroBase : s.decor.kind === 'frame' ? (s.decor.set === 'eucalyptus' ? 96 : 112) : 124,
    rule: art ? bar(170, c.foil, art.rule, .9) : s.decor.kind === 'frame' && s.decor.set === 'eucalyptus'
      ? bar(170, c.foil, 'star', .9)
      : bar(180, c.foil, 'lozenge', .85),
  });
}

// ── Couverture « Plan de table » aux couleurs du site ────────────────────────

export function renderSiteCover(
  s: SiteStyle,
  w: { coupleName: string; date: string; location: string },
  stats: { v: number; l: string }[],
): string {
  const [it, ir, ib, il] = insetFor(s);
  const c = s.c;
  const coupleName = s.coupleName || w.coupleName;
  const crest = crestFor(s, coupleName);
  const boxes = stats.map(({ v, l }) => `<div style="background:${withAlpha(c.surface, s.dark ? 0.75 : 0.85)};border:.6px solid ${c.hairline};border-radius:10px;padding:12px 4px;">
      <div style="font-family:${numberFont(s.f.title)};font-size:26px;font-weight:600;color:${c.foil};line-height:1;">${v}</div>
      <div style="font-family:${s.f.label};font-size:7px;font-weight:600;letter-spacing:1.4px;text-transform:uppercase;color:${c.muted};margin-top:5px;">${l}</div>
    </div>`).join('');
  return `<div class="page pn sd-page" style="${fontVars(s)}">
    <div class="pn-decor">${decorLayer(s).replace(/ id="([\w-]+)"/g, ' id="$1-cv"').replace(/url\(#([\w-]+)\)/g, 'url(#$1-cv)')}</div>
    <div class="pn-body" style="top:${it}px;right:${ir}px;bottom:${ib}px;left:${il}px;justify-content:center;">
      ${crest ? `<div class="pn-crest" style="height:${crest.h}px;margin-bottom:18px;">${crest.svg}</div>` : ''}
      <div style="font-family:${s.f.label};font-size:9px;font-weight:600;letter-spacing:6px;text-transform:uppercase;color:${c.muted};padding-left:6px;">Plan de table</div>
      <div style="margin:16px 0 6px;">${bar(170, c.foil, artOf(s.decor)?.rule ?? (s.decor.kind === 'frame' && s.decor.set === 'eucalyptus' ? 'star' : 'lozenge'), .85)}</div>
      <div style="font-family:${s.f.label};font-size:8px;letter-spacing:3px;text-transform:uppercase;color:${c.muted};margin-top:14px;">${esc(s.eyebrow)}</div>
      <div style="font-family:${s.f.script};font-size:${nameSize(s, coupleName || 'Plan de table', 46)}px;line-height:1.25;color:${c.ink};margin-top:6px;max-width:100%;">${esc(coupleName || 'Plan de table')}</div>
      ${w.date ? `<div style="font-family:${s.f.body};font-style:italic;font-size:16px;color:${c.ink};margin-top:8px;">${esc(w.date)}</div>` : ''}
      ${w.location ? `<div style="font-family:${s.f.body};font-size:13px;color:${c.muted};margin-top:3px;">${esc(w.location)}</div>` : ''}
      <div style="display:grid;grid-template-columns:repeat(${stats.length},1fr);gap:8px;margin-top:30px;width:100%;max-width:330px;">${boxes}</div>
    </div>
  </div>`;
}

/**
 * Palette des pages de liste (Liste par table, Livre des tables) : polices et
 * couleurs du site, mais TOUJOURS sur papier clair — ce sont des documents de
 * travail (traiteur, accueil), on n'imprime pas des pages entières en violet.
 */
export function siteListPalette(s: SiteStyle) {
  const accent = s.c.foil;
  const ink = s.dark ? s.c.paper : s.c.ink;
  const paper = s.dark ? shade(s.c.soft, 0.9) : s.c.paper;
  return {
    sauge: accent,
    saugeDark: shade(accent, -0.25),
    saugePale: withAlpha(accent, 0.28),
    beige: s.c.soft,
    ivoire: paper,
    taupe: withAlpha(accent, 0.5),
    moka: ink,
    textDark: ink,
    textMid: withAlpha(ink, 0.85),
    textLight: withAlpha(ink, 0.6),
    card: '#FFFFFF',
    error: '#B5615F',
    errorPale: '#F6E9E8',
    // Anglaise illisible en petit corps gras : les listes prennent la police du texte.
    titleFont: isCalligraphy(s.f.title) ? s.f.body : s.f.title,
    accents: [accent, s.c.soft, shade(accent, -0.25), shade(s.c.soft, -0.25)],
  };
}

