/**
 * Importateur de produits : reconnaître le site d'un lien et en tirer une clé
 * unique (« amazon:B07PZR3PVB ») pour ne jamais importer deux fois le même
 * article, même collé avec des paramètres de suivi différents.
 */
export type ShopSource = 'aliexpress' | 'shein' | 'amazon' | 'temu' | 'autre';

export interface ParsedLink {
  url: string;
  source: ShopSource;
  key: string;
  /** Numéro de l'article chez le vendeur, si le lien le contient. */
  productId: string | null;
}

function sourceOf(host: string): ShopSource {
  if (/(^|\.)aliexpress\.(com|us|ru)$/.test(host)) return 'aliexpress';
  if (/(^|\.)shein\.(com|co\.uk|com\.mx|com\.hk|tw|se)$/.test(host)) return 'shein';
  if (/(^|\.)amazon\.[a-z.]{2,6}$/.test(host) || /^(amzn\.(eu|to|asia|com)|a\.co)$/.test(host)) return 'amazon';
  if (/(^|\.)temu\.(com|to)$/.test(host)) return 'temu';
  return 'autre';
}

const TRACKING = /^(utm_.*|fbclid|gclid|gbraid|wbraid|msclkid|ttclid|igshid|mc_[a-z]+|_ga|_gl|ref|ref_|referrer|srsltid|spm|scm|aff_.*|affiliate.*|sk|yclid)$/i;

function productIdOf(source: ShopSource, u: URL): string | null {
  const path = u.pathname;
  switch (source) {
    case 'aliexpress':
      return path.match(/\/(?:item|i)\/(?:[^/]*\/)?(\d{6,})(?:\.html)?/)?.[1] ?? u.searchParams.get('productId') ?? null;
    case 'shein':
      return path.match(/-p-(\d+)/)?.[1] ?? u.searchParams.get('goods_id') ?? null;
    case 'amazon':
      return path.match(/\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/ASIN)\/([A-Z0-9]{10})(?=[/?]|$)/i)?.[1]?.toUpperCase() ?? null;
    case 'temu':
      return path.match(/-g-(\d+)/)?.[1] ?? u.searchParams.get('goods_id') ?? null;
    default:
      return null;
  }
}

export function parseLink(raw: string): ParsedLink | null {
  const text = raw.trim();
  if (!text || text.length > 4000) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.username || u.password || !/\.[a-z]{2,}$/i.test(u.hostname)) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const source = sourceOf(host);
  const productId = productIdOf(source, u);
  u.hash = '';
  if (productId) {
    if (source === 'amazon') { u.pathname = `/dp/${productId}`; u.search = ''; }
    else if (source === 'aliexpress') { u.pathname = `/item/${productId}.html`; u.search = ''; }
    // SHEIN / Temu : l'article est dans le chemin ; sinon on garde goods_id.
    else if (/-[pg]-\d+/.test(u.pathname)) u.search = '';
    return { url: u.toString(), source, key: `${source}:${productId}`, productId };
  }
  for (const name of [...u.searchParams.keys()]) if (TRACKING.test(name)) u.searchParams.delete(name);
  u.searchParams.sort();
  const url = u.toString();
  return { url, source, key: `url:${host}${u.pathname.replace(/\/+$/, '')}${u.search}`.slice(0, 900), productId: null };
}

/** Tous les liens d'un texte collé (un par ligne, ou mêlés à du texte de partage). */
export function extractLinks(text: string): { links: ParsedLink[]; invalid: string[] } {
  const links: ParsedLink[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string): boolean => {
    const l = parseLink(raw.replace(/[)\]}>.,;!"'»]+$/, ''));
    if (!l) return false;
    if (!seen.has(l.key)) { seen.add(l.key); links.push(l); }
    return true;
  };
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean) continue;
    // Deux liens collés l'un à l'autre (« …htmlhttps://… ») sont séparés.
    const found = clean.replace(/(\S)(?=https?:\/\/)/gi, (m) => (/[=/?&%]/.test(m) ? m : `${m} `)).match(/https?:\/\/[^\s<>"]+/gi);
    if (found) { for (const f of found) if (!push(f)) invalid.push(f.slice(0, 200)); continue; }
    // « amazon.fr/dp/… » sans https://
    const bare = clean.split(/\s+/).filter((w) => /^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S+/i.test(w));
    if (!bare.length || !bare.every(push)) invalid.push(clean.slice(0, 200));
  }
  return { links, invalid };
}
