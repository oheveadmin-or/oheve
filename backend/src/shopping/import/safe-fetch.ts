import dns from 'dns';
import http from 'http';
import https from 'https';
import net from 'net';
import zlib from 'zlib';

/**
 * Télécharge une adresse donnée par un lien collé. Les adresses internes
 * (localhost, réseau privé, métadonnées du cloud) sont refusées au moment de la
 * connexion elle-même, y compris après une redirection : un lien piégé ne peut
 * pas faire lire au serveur ses propres services.
 */
const blocked = new net.BlockList();
for (const [ip, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
  ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(ip, bits, 'ipv4');

export function isPublicIp(ip: string): boolean {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  if (!net.isIPv6(ip)) return false;
  // IPv6 publiques = 2000::/3 ; on écarte aussi les plages qui encapsulent une
  // IPv4 (6to4 2002::, Teredo 2001:0::) et la documentation.
  const first = parseInt(ip.split(':')[0] || '0', 16);
  if (first < 0x2000 || first > 0x3fff || first === 0x2002) return false;
  return !/^2001:(0{0,4}:|db8:)/i.test(ip);
}

const safeLookup: net.LookupFunction = (hostname, options, cb) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    const callback = cb as (e: Error | null, a?: unknown, f?: number) => void;
    if (err) return callback(err);
    const ok = addresses.filter((a) => isPublicIp(a.address));
    if (!ok.length) return callback(new Error('Adresse refusée'));
    return (options as { all?: boolean }).all ? callback(null, ok) : callback(null, ok[0].address, ok[0].family);
  });
};

export interface FetchedFile { status: number; url: string; type: string; body: Buffer }

export async function safeFetch(url: string, opts: { maxBytes: number; accept: string; timeoutMs?: number }): Promise<FetchedFile> {
  const deadline = Date.now() + (opts.timeoutMs ?? 15000);
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    const r = await once(current, opts, deadline - Date.now());
    if (!('redirect' in r)) return r;
    current = new URL(r.redirect, current).toString();
  }
  throw new Error('Trop de redirections');
}

function once(url: string, opts: { maxBytes: number; accept: string }, timeLeft: number): Promise<FetchedFile | { redirect: string }> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return reject(new Error('Adresse refusée'));
    const host = u.hostname.replace(/^\[|\]$/g, '');
    // Une adresse IP écrite telle quelle ne passe pas par le DNS (donc pas par safeLookup).
    if (net.isIP(host) && !isPublicIp(host)) return reject(new Error('Adresse refusée'));
    if (timeLeft <= 0) return reject(new Error('Délai dépassé'));
    const req = (u.protocol === 'https:' ? https : http).get(u, {
      lookup: safeLookup,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ProductLinkPreview/1.0)',
        Accept: opts.accept,
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
      },
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy(); clearTimeout(timer);
        return resolve({ redirect: res.headers.location });
      }
      const enc = String(res.headers['content-encoding'] ?? '').toLowerCase();
      const unzip = enc === 'gzip' || enc === 'deflate' ? zlib.createUnzip() : enc === 'br' ? zlib.createBrotliDecompress() : null;
      const stream: NodeJS.ReadableStream = unzip ? res.pipe(unzip) : res;
      const chunks: Buffer[] = [];
      let size = 0;
      stream.on('data', (c: Buffer) => {
        size += c.length; // taille décompressée : protège aussi des « bombes » gzip
        if (size > opts.maxBytes) { req.destroy(new Error('Fichier trop lourd')); unzip?.destroy(); return; }
        chunks.push(c);
      });
      stream.on('end', () => {
        clearTimeout(timer);
        resolve({ status, url, type: String(res.headers['content-type'] ?? '').toLowerCase(), body: Buffer.concat(chunks) });
      });
      stream.on('error', fail);
      res.on('error', fail);
    });
    const fail = (e: Error) => { clearTimeout(timer); reject(e); };
    const timer = setTimeout(() => req.destroy(new Error('Délai dépassé')), timeLeft);
    req.on('error', fail);
  });
}
