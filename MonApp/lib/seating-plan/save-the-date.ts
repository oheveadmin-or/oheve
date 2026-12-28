// ─────────────────────────────────────────────────────────────────────────────
// « Save the Date » imprimable aux couleurs du site invités.
//
// UNE seule source pour l'app (expo-print) et pour le site (guest-site, page
// /wedding/:slug/save-the-date → impression du navigateur) : même décor A4 que
// le plan de table « Mon invitation » (site-style.ts / site-decors.ts), donc
// chaque thème du site a automatiquement son Save the Date. Nouveau thème sur
// le site → son décor dans site-decors.ts suffit.
//
// Fichier PUR : aucun import React Native ni DOM.
// ─────────────────────────────────────────────────────────────────────────────

import { PAGE_H, PAGE_W, PANEL_CSS, bar, esc } from './panel-templates';
import {
  artOf, crestFor, decorLayer, fontVars, insetFor, nameSize, numberFont, siteDecorCss, withAlpha,
  type SiteLike, type SiteStyle,
} from './site-style';

export type SaveTheDateInfo = {
  /** « 2027-06-14 » (ou ISO complet) */
  date?: string;
  city?: string;
  venue?: string;
  /** Langue du site : fr (défaut), he, en */
  language?: string;
  /** Type d'événement du compte (users.event_type) ; absent ou inconnu = mariage */
  eventType?: string | null;
  /** Hors mariage : le prénom de l'enfant est rempli (sinon on affiche « Famille X ») */
  hasChildName?: boolean;
};

type EventKey = 'bar_mitsva' | 'bat_mitsva' | 'brit_mila' | 'halake';

/**
 * En-tête au-dessus du nom, hors mariage. `of` précède le prénom de l'enfant
 * (« La Bar Mitsva de » Nathan) ; `alone` précède le nom de famille, quand le
 * prénom n'est pas rempli (« Brit Mila » / Famille Cohen).
 */
const EVENT_EYEBROW: Record<EventKey, Record<Lang, { of: string; alone: string }>> = {
  bar_mitsva: { fr: { of: 'La Bar Mitsva de', alone: 'Bar Mitsva' }, he: { of: 'בר המצווה של', alone: 'בר מצווה' }, en: { of: 'The Bar Mitzvah of', alone: 'Bar Mitzvah' } },
  bat_mitsva: { fr: { of: 'La Bat Mitsva de', alone: 'Bat Mitsva' }, he: { of: 'בת המצווה של', alone: 'בת מצווה' }, en: { of: 'The Bat Mitzvah of', alone: 'Bat Mitzvah' } },
  brit_mila: { fr: { of: 'La Brit Mila de', alone: 'Brit Mila' }, he: { of: 'ברית המילה של', alone: 'ברית מילה' }, en: { of: 'The Brit Milah of', alone: 'Brit Milah' } },
  halake: { fr: { of: 'La Halaké de', alone: 'Halaké' }, he: { of: 'החלאקה של', alone: 'חלאקה' }, en: { of: 'The Upsherin of', alone: 'Upsherin' } },
};

const eventKey = (v?: string | null): EventKey | null => (v && v in EVENT_EYEBROW ? (v as EventKey) : null);

/** Libellé d'en-tête (« Le mariage de », « La Bar Mitsva de »…) selon l'événement et la langue. */
export function saveTheDateEyebrow(info: Pick<SaveTheDateInfo, 'eventType' | 'hasChildName' | 'language'>): string {
  const lang = langOf(info.language);
  const ev = eventKey(info.eventType);
  if (!ev) return L[lang].eyebrow;
  const e = EVENT_EYEBROW[ev][lang];
  return info.hasChildName ? e.of : e.alone;
}

/** Infos du Save the Date tirées du site (même lecture pour l'app et le site web). */
export function saveTheDateInfoOf(site: SiteLike, eventType?: string | null): SaveTheDateInfo {
  const child = (site.brideName ?? '').trim();
  return {
    date: site.date, city: site.city, venue: site.venue, language: site.language,
    eventType: eventKey(eventType),
    hasChildName: Boolean(child && child !== '…'),
  };
}

type Lang = 'fr' | 'he' | 'en';

const L: Record<Lang, { title: string; eyebrow: string; follow: string; days: string[]; months: string[] }> = {
  fr: {
    title: 'Save the Date',
    eyebrow: 'Le mariage de',
    follow: 'Faire-part à suivre',
    days: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    months: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  },
  en: {
    title: 'Save the Date',
    eyebrow: 'The wedding of',
    follow: 'Invitation to follow',
    days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
  he: {
    title: 'שמרו את התאריך',
    eyebrow: 'החתונה של',
    follow: 'ההזמנה תישלח בהמשך',
    days: ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'],
    months: ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'],
  },
};

function langOf(l?: string): Lang { return l === 'he' || l === 'en' ? l : 'fr'; }

/** Date du site sans décalage de fuseau (« 2027-06-14 » lu comme un jour, pas un instant). */
export function saveTheDateParts(date: string | undefined, lang: Lang) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((date ?? '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (Number.isNaN(dt.getTime()) || dt.getUTCDate() !== d) return null;
  return { weekday: L[lang].days[dt.getUTCDay()], day: String(d), month: L[lang].months[mo - 1], year: String(y), numeric: `${m[3]} · ${m[2]} · ${m[1]}` };
}

/** Corps qui fait tenir `text` sur une ligne dans `width` (≈ em par caractère). */
function fit(text: string, width: number, max: number, em: number, min = 12): number {
  return Math.max(min, Math.min(max, Math.floor(width / Math.max(1, text.length * em))));
}

/** Page A4 du Save the Date (fragment `.page`, sans <html>). */
export function renderSaveTheDatePage(s: SiteStyle, info: SaveTheDateInfo): string {
  const lang = langOf(info.language);
  const t = L[lang];
  const rtl = lang === 'he';
  const [it, ir, ib, il] = insetFor(s);
  const w = PAGE_W - il - ir;
  const c = s.c;
  const couple = s.coupleName;
  const crest = crestFor(s, couple);
  const art = artOf(s.decor);
  const rule = art?.rule ?? (s.decor.kind === 'frame' && s.decor.set === 'eucalyptus' ? 'star' : 'lozenge');
  const parts = saveTheDateParts(info.date, lang);
  const place = [info.venue, info.city].map((v) => (v ?? '').trim()).filter(Boolean).join(' · ');

  // Titre en capitales espacées (letter-spacing ≈ .2em) : jamais en hébreu, Safari inverserait les lettres.
  const titleFs = rtl ? fit(t.title, w, 40, 0.62) : fit(t.title, w, 34, 0.92);
  const titleStyle = rtl
    ? `font-family:'Frank Ruhl Libre',${s.f.title};font-size:${titleFs}px;font-weight:500;`
    : `font-family:${numberFont(s.f.title)};font-size:${titleFs}px;letter-spacing:.2em;text-transform:uppercase;padding-left:.2em;`;
  // Noms jamais coupés : réduits, puis sur deux lignes (« Marie-Bérénice & » / « Jean-Christophe »).
  const halves = couple.split(/\s*&\s*/).filter(Boolean);
  const twoLines = halves.length === 2 && nameSize(s, couple, 54) < 30;
  const nameLines = twoLines ? [`${halves[0]} &`, halves[1]] : couple ? [couple] : [];
  const nameFs = Math.min(...nameLines.map((n) => nameSize(s, n, 54)), 54);
  // Les calligraphies latines n'ont pas de lettres hébraïques : police hébraïque du site d'abord.
  const nameFont = /[\u0590-\u05FF]/.test(couple) ? `'Frank Ruhl Libre',${s.f.script}` : s.f.script;

  const label = (txt: string, size = 8.5) => rtl
    ? `<div style="font-family:'Frank Ruhl Libre',${s.f.body};font-size:${size + 4}px;color:${c.muted};">${esc(txt)}</div>`
    : `<div style="font-family:${s.f.label};font-size:${size}px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:${c.muted};padding-left:4px;">${esc(txt)}</div>`;

  const dateBlock = parts ? `
    <div style="display:flex;align-items:center;justify-content:center;gap:16px;margin-top:22px;width:100%;">
      <div style="flex:1 1 0;text-align:${rtl ? 'left' : 'right'};border-top:.7px solid ${c.hairline};border-bottom:.7px solid ${c.hairline};padding:7px 0;">${label(parts.weekday, 8)}</div>
      <div style="font-family:${numberFont(s.f.title)};font-size:58px;line-height:1;color:${c.foil};font-variant-numeric:lining-nums;">${esc(parts.day)}</div>
      <div style="flex:1 1 0;text-align:${rtl ? 'right' : 'left'};border-top:.7px solid ${c.hairline};border-bottom:.7px solid ${c.hairline};padding:7px 0;">${label(`${parts.month} ${parts.year}`, 8)}</div>
    </div>` : '';

  return `<div class="page pn sd-page std" dir="${rtl ? 'rtl' : 'ltr'}" style="${fontVars(s)}">
    <div class="pn-decor">${decorLayer(s)}</div>
    <div class="pn-body" style="top:${it}px;right:${ir}px;bottom:${ib}px;left:${il}px;justify-content:center;">
      ${crest ? `<div class="pn-crest" style="height:${crest.h}px;margin-bottom:20px;">${crest.svg}</div>` : ''}
      <div style="${titleStyle}color:${c.foil};line-height:1.15;white-space:nowrap;">${esc(t.title)}</div>
      <div style="margin:14px 0 18px;">${bar(Math.min(190, w), c.foil, rule, .85)}</div>
      ${label(saveTheDateEyebrow(info))}
      ${nameLines.length ? `<div style="font-family:${nameFont};font-size:${nameFs}px;line-height:1.25;color:${c.ink};margin-top:8px;padding:.1em .2em;max-width:100%;">${nameLines.map((n) => `<div style="white-space:nowrap;">${esc(n)}</div>`).join('')}</div>` : ''}
      ${dateBlock}
      ${place ? `<div style="font-family:${s.f.body};font-style:italic;font-size:${fit(place, w, 17, /courier|mono/i.test(s.f.body) ? 0.62 : 0.5, 11)}px;color:${c.ink};margin-top:18px;max-width:100%;">${esc(place)}</div>` : ''}
      <div style="font-family:${s.f.body};font-style:italic;font-size:13.5px;color:${withAlpha(c.muted, 0.95)};margin-top:${parts || place ? 26 : 18}px;">${esc(t.follow)}</div>
    </div>
  </div>`;
}

/** Police hébraïque du titre et des libellés (sites en hébreu). */
export const SAVE_THE_DATE_FONT_IMPORT = "@import url('https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500;700&display=swap');";

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
body{font-family:-apple-system,sans-serif;}
@page{margin:0;size:A4;}
${PANEL_CSS}
.std{width:${PAGE_W}px;height:${PAGE_H}px;}
`;

const PREVIEW_CSS = `
body.preview{background:#DDD9CF;padding:14px 0 30px;}
body.preview .pn{margin:0 auto;box-shadow:0 10px 34px rgba(0,0,0,.22);}
`;

/** Document HTML complet (app : expo-print / WebView d'aperçu). */
export function generateSaveTheDateHtml(s: SiteStyle, info: SaveTheDateInfo, opts: { preview?: boolean } = {}): string {
  const lang = langOf(info.language);
  // Les @import du site doivent précéder toute autre règle : feuille à part, en premier.
  const head = `<style>${lang === 'he' || /[\u0590-\u05FF]/.test(s.coupleName) ? SAVE_THE_DATE_FONT_IMPORT : ''}</style><style>${siteDecorCss(s)}</style><style>${BASE_CSS}${opts.preview ? PREVIEW_CSS : ''}</style>`;
  const viewport = opts.preview ? `<meta name="viewport" content="width=${PAGE_W + 28}"/>` : '';
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"/>${viewport}${head}</head><body${opts.preview ? ' class="preview"' : ''}>${renderSaveTheDatePage(s, info)}</body></html>`;
}

/** Feuille de style seule (site web : injectée dans la page, impression du navigateur). */
export function saveTheDateCss(s: SiteStyle): { imports: string; base: string } {
  return { imports: siteDecorCss(s), base: BASE_CSS };
}
