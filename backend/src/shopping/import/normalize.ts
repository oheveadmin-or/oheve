import { parseLink } from './links';

/**
 * Transforme ce qui a été lu sur une page (données structurées schema.org,
 * balises de partage, et ce que l'app a vu à l'écran) en une fiche produit.
 * On n'invente rien : un champ introuvable reste vide.
 */
export interface Variant { name: string; price_label?: string; image?: string; available?: boolean }
export interface ProductData {
  title: string;
  description: string;
  price_label: string;
  old_price_label: string;
  currency: string;
  images: string[];
  colors: string[];
  sizes: string[];
  variants: Variant[];
}

/** Ce qu'envoie la lecture d'une page (serveur ou téléphone). */
export interface RawPage {
  url: string;
  title: string;
  h1: string;
  metas: Record<string, string>;
  jsonld: string[];
  dom: {
    price: string; oldPrice: string; description: string; images: string[];
    options: { name: string; values: string[] }[];
  };
}

const MAX_IMAGES = 12;
const str = (v: unknown, max = 300): string => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max * 4) : '');

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', euro: '€', rsquo: '’', hellip: '…' };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
  });
}

export function cleanText(v: unknown, max: number, multiline = false): string {
  let s = decodeEntities(str(v, Math.max(max, 300)));
  s = s.replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n').replace(/<[^>]*>/g, ' ');
  // Caractères invisibles et de contrôle (dont \0, refusé par la base).
  s = s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufeff]/g, '');
  s = multiline
    ? s.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l, i, a) => l && l !== a[i - 1]).join('\n')
    : s.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\ud800-\udbff]$/, '')}…`;
}

// ── Prix ──────────────────────────────────────────────────────────────────────
const SYMBOLS: [RegExp, string][] = [
  [/€|\bEUR\b/i, 'EUR'], [/₪|\bILS\b|\bNIS\b/i, 'ILS'], [/£|\bGBP\b/i, 'GBP'], [/\bCHF\b/i, 'CHF'],
  [/\bCAD\b|C\$|CA\$/i, 'CAD'], [/\$|\bUSD\b/i, 'USD'],
];

export function parseMoney(v: unknown, fallbackCurrency = ''): { amount: number; currency: string } | null {
  const s = str(v, 80).replace(/[\u00a0\u202f]/g, ' ');
  const m = s.match(/\d[\d .,'’]*/);
  if (!m) return null;
  let n = m[0].replace(/[ '’]/g, '').replace(/[.,]+$/, '');
  const dot = n.lastIndexOf('.'); const comma = n.lastIndexOf(',');
  const last = Math.max(dot, comma);
  if (last >= 0) {
    const decimals = n.length - last - 1;
    const both = dot >= 0 && comma >= 0;
    const repeated = (n.match(/[.,]/g) ?? []).length > 1 && !both;
    // « 1.299 » = mille deux cent…, « 12.9 » / « 12.99 » = décimales.
    const isDecimal = !repeated && (both || decimals !== 3);
    n = isDecimal ? `${n.slice(0, last).replace(/[.,]/g, '')}.${n.slice(last + 1)}` : n.replace(/[.,]/g, '');
  }
  const amount = Number(n);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return null;
  return { amount, currency: SYMBOLS.find(([re]) => re.test(s))?.[1] ?? fallbackCurrency };
}

export function formatMoney(m: { amount: number; currency: string } | null): string {
  if (!m) return '';
  const code = /^[A-Z]{3}$/.test(m.currency) ? m.currency : 'EUR';
  const digits = Number.isInteger(m.amount) ? 0 : 2;
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: code, minimumFractionDigits: digits, maximumFractionDigits: 2 })
      .format(m.amount).replace(/[\u00a0\u202f]/g, ' ');
  } catch { return `${m.amount} ${code}`; }
}

// ── Données structurées (JSON-LD) ─────────────────────────────────────────────
type Node = Record<string, unknown>;
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v]);
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && !Array.isArray(v);
const hasType = (n: Node, t: string) => asArray(n['@type']).some((x) => String(x).replace(/^.*\//, '') === t);

function findProducts(v: unknown, out: Node[], depth = 0): void {
  if (depth > 6) return;
  if (Array.isArray(v)) { for (const x of v) findProducts(x, out, depth + 1); return; }
  if (!isNode(v)) return;
  if (hasType(v, 'Product') || hasType(v, 'ProductGroup')) { out.push(v); return; }
  for (const k of ['@graph', 'mainEntity', 'item', 'mainEntityOfPage']) if (v[k]) findProducts(v[k], out, depth + 1);
}

function parseJsonLd(text: string): unknown {
  const t = text.replace(/^\s*(<!--|\/\/<!\[CDATA\[)/, '').replace(/(-->|\/\/\]\]>)\s*$/, '');
  try { return JSON.parse(t); } catch { /* retours à la ligne bruts dans les textes */ }
  try { return JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ')); } catch { return null; }
}

function imagesOf(v: unknown): string[] {
  return asArray(v).flatMap((x) => (typeof x === 'string' ? [x] : isNode(x) ? [str(x.contentUrl) || str(x.url)] : [])).filter(Boolean);
}

function offerPrices(offers: unknown): { price: ReturnType<typeof parseMoney>; old: ReturnType<typeof parseMoney>; available?: boolean } {
  let price: ReturnType<typeof parseMoney> = null;
  let old: ReturnType<typeof parseMoney> = null;
  let available: boolean | undefined;
  for (const o of asArray(offers)) {
    if (!isNode(o)) continue;
    const cur = str(o.priceCurrency);
    let p = parseMoney(o.price ?? o.lowPrice, cur);
    for (const s of asArray(o.priceSpecification)) {
      if (!isNode(s)) continue;
      const sp = parseMoney(s.price, str(s.priceCurrency) || cur);
      if (/ListPrice|StrikethroughPrice|MSRP|SRP/i.test(str(s.priceType))) old ??= sp;
      else p ??= sp;
    }
    if (p && (!price || p.amount < price.amount)) price = p;
    if (o.availability) available = available || /InStock|LimitedAvailability|PreOrder|BackOrder|OnlineOnly/i.test(str(o.availability));
    if (o.offers) { const inner = offerPrices(o.offers); price ??= inner.price; old ??= inner.old; available ??= inner.available; }
  }
  return { price, old, available };
}

// ── Couleurs / tailles ────────────────────────────────────────────────────────
const COLOR_NAME = /couleur|colou?r|coloris|צבע/i;
const SIZE_NAME = /taille|size|pointure|dimension|longueur|length|מידה/i;
const NOT_A_VALUE = /^(s[ée]lectionner|choisir|select|choose|quantit|--|\+?\d+ ?(autres|more)|guide des tailles|size guide|voir)/i;

function addValue(list: string[], v: unknown, max = 40): void {
  const t = cleanText(v, 60).replace(/\s*\d+ options? (à partir de|from)\b.*$/i, '');
  if (!t || NOT_A_VALUE.test(t) || list.length >= max) return;
  if (!list.some((x) => x.toLowerCase() === t.toLowerCase())) list.push(t);
}

const SEO_TEXT = /: amazon\.[a-z.]+|d[ée]couvrez notre (vaste|large) gamme|livraison gratuite d[èe]s|retours? gratuits?|free shipping|achetez .{0,200} (sur|chez) (amazon|shein|temu|aliexpress)|shop .{0,200} at (temu|shein|aliexpress)|smarter shopping, better living|make temu your/i;

/** « Robe … | Mode en ligne | SHEIN FRANCE » → « Robe … » */
function stripSite(title: string): string {
  return title
    .replace(/\s+[|–—-]\s+(?:[^|]*\b(?:SHEIN|AliExpress|Temu|Amazon|Etsy)\b.*)$/i, '')
    .replace(/\s*:\s*Amazon\.[a-z.]+.*$/i, '')
    .replace(/\s*\|.*$/, '')
    .trim();
}

/** Version la plus grande d'une photo chez les vendeurs connus (l'originale reste en secours). */
export function largestImage(url: string): string {
  let u = url;
  if (/(aliexpress-media|alicdn)\./.test(u)) u = u.replace(/(\.(?:jpe?g|png|webp))_[^/]*$/i, '$1');
  else if (/ltwebstatic\.com/.test(u)) u = u.replace(/_thumbnail_\d+x\d*(?=\.\w+$)/i, '');
  else if (/(media-amazon|ssl-images-amazon)\.com/.test(u)) u = u.replace(/\._[^/]*_(?=\.\w+$)/, '');
  else if (/kwcdn\.com/.test(u)) u = u.replace(/\?.*$/, '');
  return u;
}

function cleanImages(list: unknown[], base: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const s = decodeEntities(str(raw, 1000)).trim();
    if (!s || s.startsWith('data:')) continue;
    let u: URL;
    try { u = new URL(s, base); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || /\.(svg|gif)(\?|$)/i.test(u.pathname)) continue;
    u.protocol = 'https:';
    const url = u.toString();
    const id = largestImage(url).replace(/\.\w+$/, '');
    if (seen.has(id) || url.length > 1500) continue;
    seen.add(id);
    out.push(url);
    if (out.length >= MAX_IMAGES) break;
  }
  return out;
}

export function normalizePage(raw: RawPage): ProductData {
  const products: Node[] = [];
  for (const t of raw.jsonld) findProducts(parseJsonLd(t), products);
  // Un groupe (toutes les tailles) est plus complet qu'une variante seule.
  const main: Node = products.find((p) => hasType(p, 'ProductGroup')) ?? products.find((p) => p.offers) ?? products[0] ?? {};
  const variantsRaw = asArray(main.hasVariant).filter(isNode);
  const m = raw.metas;
  const meta = (...names: string[]) => names.map((n) => m[n]).find((v) => v && v.trim()) ?? '';

  const title = stripSite(cleanText(str(main.name, 1000) || raw.h1 || meta('og:title', 'twitter:title') || raw.title, 400)).slice(0, 160).trim();

  // Prix : données structurées, puis balises, puis ce qui est affiché.
  const own = offerPrices(main.offers);
  const fromVariants = variantsRaw.map((v) => offerPrices(v.offers));
  const cheapest = fromVariants.reduce<typeof own | null>((best, o) => (o.price && (!best?.price || o.price.amount < best.price.amount) ? o : best), null);
  const metaCurrency = meta('product:price:currency', 'og:price:currency', 'product:sale_price:currency');
  const shown = parseMoney(raw.dom.price, metaCurrency);
  const price = own.price ?? cheapest?.price
    ?? parseMoney(meta('product:sale_price:amount', 'product:price:amount', 'og:price:amount', 'twitter:data1'), metaCurrency)
    ?? shown;
  if (price && !price.currency) price.currency = metaCurrency || shown?.currency || '';
  let old = own.old ?? cheapest?.old
    ?? parseMoney(meta('product:original_price:amount', 'og:price:standard_amount', 'product:price:standard_amount'), metaCurrency)
    ?? parseMoney(raw.dom.oldPrice, price?.currency);
  if (old && !old.currency) old.currency = price?.currency ?? '';
  // Un « ancien prix » n'a de sens que plus élevé, et dans la même monnaie.
  if (!price || !old || old.amount <= price.amount || (old.currency || 'EUR') !== (price.currency || 'EUR')) old = null;

  // Description : la plus complète, sans le texte publicitaire des moteurs de recherche.
  const description = [raw.dom.description, str(main.description, 5000), meta('og:description', 'description')]
    .map((d) => cleanText(d, 5000, true))
    .filter((d) => d && !SEO_TEXT.test(d) && d.toLowerCase() !== title.toLowerCase())
    .sort((a, b) => b.length - a.length)[0] ?? '';

  const colors: string[] = [];
  const sizes: string[] = [];
  const variants: Variant[] = [];
  for (const c of asArray(main.color)) addValue(colors, c);
  for (const s of asArray(main.size)) addValue(sizes, isNode(s) ? s.name : s);
  const others: { name: string; values: string[] }[] = [];
  for (const [i, v] of variantsRaw.entries()) {
    const size = isNode(v.size) ? v.size.name : v.size;
    addValue(colors, v.color); addValue(sizes, size);
    const label = [cleanText(v.color, 60), cleanText(size, 60)].filter(Boolean).join(' · ') || cleanText(v.name, 90);
    const o = fromVariants[i];
    if (label && variants.length < 60 && !variants.some((x) => x.name === label)) {
      const image = cleanImages(imagesOf(v.image), raw.url)[0];
      variants.push({ name: label, ...(o.price ? { price_label: formatMoney(o.price) } : {}), ...(image ? { image } : {}), ...(o.available === undefined ? {} : { available: o.available }) });
    }
  }
  for (const o of raw.dom.options) {
    const target = COLOR_NAME.test(o.name) ? colors : SIZE_NAME.test(o.name) ? sizes : null;
    if (target) { for (const v of o.values) addValue(target, v); continue; }
    const values: string[] = [];
    for (const v of o.values) addValue(values, v);
    if (values.length) others.push({ name: cleanText(o.name, 40) || 'Modèle', values });
  }
  for (const o of others) for (const v of o.values) {
    const name = `${o.name} : ${v}`;
    if (variants.length < 60 && !variants.some((x) => x.name === name)) variants.push({ name });
  }

  const structured = imagesOf(main.image);
  // Les photos vues à l'écran complètent les données structurées (souvent une seule).
  const images = cleanImages([...structured, ...(structured.length > 1 ? [] : raw.dom.images), ...(structured.length || raw.dom.images.length ? [] : [meta('og:image:secure_url', 'og:image', 'twitter:image')])], raw.url);

  return { title, description, price_label: formatMoney(price), old_price_label: formatMoney(old), currency: price ? price.currency || 'EUR' : '', images, colors, sizes, variants };
}

/** La page décrit-elle vraiment un article (et pas un captcha, une page de connexion, l'accueil) ? */
export function isUsable(p: ProductData): boolean {
  return p.title.length >= 3 && p.images.length > 0 && !!p.price_label
    && !/^(access denied|just a moment|robot check|captcha|s[ée]curit[ée]|page (introuvable|not found)|404|connexion|login|sign in|attention required)/i.test(p.title);
}

// ── Lecture d'une page HTML côté serveur ──────────────────────────────────────
export function readHtml(html: string, url: string): RawPage {
  const metas: Record<string, string> = {};
  for (const tag of html.match(/<meta\s[^>]{1,6000}>/gi) ?? []) {
    const attr = (n: string) => tag.match(new RegExp(`\\s${n}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
    const k = attr('property') ?? attr('name') ?? attr('itemprop');
    const v = attr('content');
    const key = (k?.[2] ?? k?.[3] ?? '').toLowerCase();
    if (key && v && !metas[key]) metas[key] = decodeEntities(v[2] ?? v[3] ?? '');
  }
  const jsonld = [...html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((x) => x[1]);
  const h1 = html.match(/<h1[^>]*>([\s\S]{0,2000}?)<\/h1>/i)?.[1] ?? '';
  const title = html.match(/<title[^>]*>([\s\S]{0,1000}?)<\/title>/i)?.[1] ?? '';
  return { url, title: cleanText(title, 400), h1: cleanText(h1, 400), metas, jsonld, dom: { price: '', oldPrice: '', description: '', images: [], options: [] } };
}

/** Valide ce qu'envoie l'app après avoir lu une page (jamais de confiance aveugle). */
export function readRawBody(body: unknown): RawPage | null {
  if (!isNode(body)) return null;
  const link = parseLink(str(body.url, 1000));
  if (!link) return null;
  const strings = (v: unknown, n: number, max: number) => asArray(v).slice(0, n).map((x) => (typeof x === 'string' ? x.slice(0, max) : '')).filter(Boolean);
  const metas: Record<string, string> = {};
  if (isNode(body.metas)) for (const [k, v] of Object.entries(body.metas).slice(0, 80)) if (typeof v === 'string') metas[k.toLowerCase().slice(0, 80)] = v.slice(0, 3000);
  const dom = isNode(body.dom) ? body.dom : {};
  return {
    url: link.url,
    title: str(body.title, 100), h1: str(body.h1, 100), metas,
    jsonld: strings(body.jsonld, 20, 900_000),
    dom: {
      price: str(dom.price, 20), oldPrice: str(dom.oldPrice, 20), description: str(dom.description, 1500),
      images: strings(dom.images, 30, 2000),
      options: asArray(dom.options).filter(isNode).slice(0, 8).map((o) => ({ name: str(o.name, 20), values: strings(o.values, 60, 200) })),
    },
  };
}
