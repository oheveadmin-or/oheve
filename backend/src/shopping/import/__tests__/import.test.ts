import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fetchAliexpress, signParams } from '../aliexpress';
import { extractLinks, parseLink } from '../links';
import { formatMoney, isUsable, largestImage, normalizePage, parseMoney, readHtml, readRawBody, type RawPage } from '../normalize';
import { guessCategory } from '../organize';
import { isPublicIp } from '../safe-fetch';

const page = (p: Partial<RawPage>): RawPage => ({
  url: 'https://boutique.fr/p/1', title: '', h1: '', metas: {}, jsonld: [], ...p,
  dom: { price: '', oldPrice: '', description: '', images: [], options: [], ...(p.dom ?? {}) },
});
const key = (u: string) => parseLink(u)?.key;

test('reconnaît le site et le numéro, quelles que soient les variantes du lien', () => {
  assert.equal(key('https://fr.aliexpress.com/item/1005005975874852.html?spm=a2g0o.x&aff_fcid=1'), 'aliexpress:1005005975874852');
  assert.equal(key('http://fr.aliexpress.com/item/Elegant-5m-long/596683864.html'), 'aliexpress:596683864');
  assert.equal(key('https://fr.shein.com/SHEIN-Robe-p-5005592-cat-3099.html?x=1'), 'shein:5005592');
  assert.equal(key('https://m.shein.com/fr/goods-p-5005592.html'), 'shein:5005592');
  assert.equal(key('https://www.amazon.fr/Nom-Long/dp/B0BKW4X8ZJ/ref=mp_s_a_1_1?dib=abc&th=1'), 'amazon:B0BKW4X8ZJ');
  assert.equal(key('amazon.fr/gp/product/B0BKW4X8ZJ'), 'amazon:B0BKW4X8ZJ');
  assert.equal(key('https://www.temu.com/fr/voile-g-601099512345678.html?_x=1'), 'temu:601099512345678');
  assert.equal(key('https://www.temu.com/goods.html?goods_id=601099512345678'), 'temu:601099512345678');
  assert.equal(parseLink('https://a.aliexpress.com/_mKabc')?.source, 'aliexpress');
  assert.equal(parseLink('https://amzn.eu/d/abc')?.source, 'amazon');
  // Un site qui imite un grand nom n'est pas pris pour lui.
  assert.equal(parseLink('https://amazon.fr.evil.com/dp/B0BKW4X8ZJ')?.source, 'autre');
  assert.equal(parseLink('https://notshein.com/a-p-1.html')?.source, 'autre');
  assert.equal(key('https://Boutique.fr/voile/?utm_source=x&b=2&a=1#photos'), key('https://www.boutique.fr/voile?a=1&b=2'));
});

test('refuse ce qui n\'est pas un lien web', () => {
  for (const bad of ['', 'bonjour', 'javascript:alert(1)', 'file:///etc/passwd', 'https://user:mdp@site.fr/', 'ftp://a.fr/x']) assert.equal(parseLink(bad), null, bad);
});

test('extrait les liens d\'un texte de partage et enlève les doublons', () => {
  const r = extractLinks(`Regarde ça 😍 https://fr.shein.com/x-p-111.html, et (https://www.amazon.fr/dp/B0BKW4X8ZJ).
https://m.shein.com/fr/goods-p-111.html
amazon.fr/dp/B0H5Q134KB
https://fr.aliexpress.com/item/1005005975874852.htmlhttps://fr.aliexpress.com/item/1005011881542018.html
pas un lien`);
  assert.deepEqual(r.links.map((l) => l.key), ['shein:111', 'amazon:B0BKW4X8ZJ', 'amazon:B0H5Q134KB', 'aliexpress:1005005975874852', 'aliexpress:1005011881542018']);
  assert.deepEqual(r.invalid, ['pas un lien']);
});

test('comprend les prix de tous les formats', () => {
  const cases: [string, number, string][] = [
    ['56,49€', 56.49, 'EUR'], ['€ 1.299,90', 1299.9, 'EUR'], ['1 299,90 €', 1299.9, 'EUR'], ['US $1,299.90', 1299.9, 'USD'],
    ['₪166.39', 166.39, 'ILS'], ['1.299 €', 1299, 'EUR'], ['12,99 - 15,99 €', 12.99, 'EUR'], ['20 €', 20, 'EUR'], ['12.9', 12.9, ''],
  ];
  for (const [s, amount, currency] of cases) assert.deepEqual(parseMoney(s), { amount, currency }, s);
  assert.equal(parseMoney('gratuit'), null);
  assert.equal(parseMoney('0,00 €'), null);
  assert.equal(formatMoney({ amount: 1299.9, currency: 'EUR' }), '1 299,90 €');
  assert.equal(formatMoney({ amount: 154, currency: 'EUR' }), '154 €');
});

test('fiche SHEIN (structure réelle) : tailles, couleur, prix, sans le texte publicitaire', () => {
  const name = 'Robe de soirée longue rouge à paillettes';
  const variant = (size: string, ok = true) => ({ '@type': 'Product', name: `${name} - Taille ${size}`, size, offers: { '@type': 'Offer', priceCurrency: 'EUR', price: '56.49', availability: `https://schema.org/${ok ? 'InStock' : 'OutOfStock'}` } });
  const n = normalizePage(page({
    url: 'https://m.shein.com/fr/goods-p-48383735.html', h1: name,
    jsonld: ['{"@type":"BreadcrumbList"}', JSON.stringify([{ '@type': 'ProductGroup', name, color: 'Rouge',
      description: `Découvrez notre vaste gamme de ${name} chez SHEIN Retours gratuits✓`,
      image: ['https://img.ltwebstatic.com/a/1_thumbnail_750x999.webp', 'https://img.ltwebstatic.com/a/2_thumbnail_750x999.webp'],
      hasVariant: [variant('M'), variant('XL', false), variant('S')] }])],
  }));
  assert.equal(n.title, name);
  assert.equal(n.price_label, '56,49 €');
  assert.deepEqual(n.colors, ['Rouge']);
  assert.deepEqual(n.sizes, ['M', 'XL', 'S']);
  assert.equal(n.variants.find((v) => v.name === 'XL')?.available, false);
  assert.equal(n.images.length, 2);
  assert.equal(n.description, '');
  assert.ok(isUsable(n));
  assert.equal(largestImage(n.images[0]), 'https://img.ltwebstatic.com/a/1.webp');
});

test('ancien prix : gardé seulement s\'il est plus élevé', () => {
  const at = (price: string, oldPrice: string) => normalizePage(page({ h1: 'Voile long', dom: { price, oldPrice, images: ['https://x.fr/a.jpg'], description: '', options: [] } })).old_price_label;
  assert.equal(at('19,99 €', '39,99 €'), '39,99 €');
  assert.equal(at('19,99 €', '9,99 €'), '');
  assert.equal(at('19,99 €', '39,99 $'), '');
});

test('page HTML classique, JSON-LD cassé par des retours à la ligne, balises de partage', () => {
  const html = `<html><head><title>Bougies | Ma Boutique</title><meta property="og:image" content="/img/b.jpg?a=1&amp;b=2">
<script type="application/ld+json">{"@graph":[{"@type":["Product","Thing"],"name":"Lot de 6 bougies &amp; photophores","description":"<p>Cire
naturelle</p><script>x","offers":{"@type":"AggregateOffer","lowPrice":24.5,"priceCurrency":"EUR"}}]}</script></head></html>`.replace('<script>x', '');
  const n = normalizePage(readHtml(html, 'https://boutique.fr/bougies'));
  assert.equal(n.title, 'Lot de 6 bougies & photophores');
  assert.equal(n.description, 'Cire naturelle');
  assert.equal(n.price_label, '24,50 €');
  assert.deepEqual(n.images, ['https://boutique.fr/img/b.jpg?a=1&b=2']);
});

test('captcha, connexion ou page sans prix : jamais prise pour un produit', () => {
  assert.equal(isUsable(normalizePage(page({ title: 'Just a moment...', dom: { price: '5 €', images: ['https://x.fr/a.jpg'], oldPrice: '', description: '', options: [] } }))), false);
  assert.equal(isUsable(normalizePage(page({ h1: 'Robe', dom: { price: '', images: ['https://x.fr/a.jpg'], oldPrice: '', description: '', options: [] } }))), false);
});

test('données hostiles ou absurdes : nettoyées sans planter', () => {
  assert.equal(readRawBody(null), null);
  assert.equal(readRawBody({ url: 'javascript:1' }), null);
  const raw = readRawBody({ url: 'https://a.fr/x', title: 5, metas: 'x', jsonld: [1, '{'], dom: { price: {}, options: [{ name: 'Couleur', values: ['<b>Rouge</b>', 'rouge', 'Sélectionner', null] }, 7], images: ['data:x', 'javascript:1', '//cdn.fr/a.jpg'], description: '\u0000<script>alert(1)</script>Beau\u202e voile' } })!;
  const n = normalizePage(raw);
  assert.deepEqual(n.colors, ['Rouge']);
  assert.deepEqual(n.images, ['https://cdn.fr/a.jpg']);
  assert.ok(!/[<\u0000\u202e]/.test(n.description));
  const long = normalizePage(page({ h1: '😍é'.repeat(3000), dom: { price: '1 €', images: [], oldPrice: '', description: 'mot '.repeat(9000), options: [] } }));
  assert.ok(long.title.length <= 160 && long.description.length <= 5000);
});

test('adresses internes refusées', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::']) assert.equal(isPublicIp(ip), false, ip);
  for (const ip of ['8.8.8.8', '2606:4700::1111', '2001:4860:4860::8888']) assert.equal(isPublicIp(ip), true, ip);
});

test('rangement par catégorie sans IA', () => {
  const cats = [['evjf', 'EVJF'], ['robes_soiree', 'Robes de soirée'], ['cocktail_henne', 'Cocktail & Henné'], ['deco', 'Déco'], ['accessoires_jour_j', 'Accessoires'], ['chabbat_hatan', 'Chabbat Hatan']]
    .map(([k, label]) => ({ key: k, label, emoji: '', hint: '', sort_order: 0, is_active: true }));
  const g = (title: string) => guessCategory({ title, description: '' }, cats);
  assert.equal(g('Voile de mariée cathédrale'), 'accessoires_jour_j');
  assert.equal(g('Robe longue satin demoiselle d\'honneur'), 'robes_soiree');
  assert.equal(g('Caftan marocain brodé'), 'cocktail_henne');
  assert.equal(g('Écharpe EVJF Team Bride'), 'evjf');
  assert.equal(g('Plateau Chabbat Hatan argenté'), 'chabbat_hatan');
  assert.equal(g('Lot de bougies LED'), 'deco');
});

test('API AliExpress : requête signée et réponse traduite', async () => {
  process.env.ALIEXPRESS_APP_KEY = 'k'; process.env.ALIEXPRESS_APP_SECRET = 's';
  let sent = new URLSearchParams();
  const reply = (body: unknown) => (async (_u: unknown, init?: RequestInit) => { sent = init!.body as URLSearchParams; return { json: async () => body }; }) as unknown as typeof fetch;
  const ok = await fetchAliexpress('1005', reply({ aliexpress_affiliate_productdetail_get_response: { resp_result: { result: { products: { product: [{
    product_title: 'Voile', target_sale_price: '12.50', target_sale_price_currency: 'EUR', target_original_price: '25.00', target_original_price_currency: 'EUR',
    product_main_image_url: 'https://ae01.alicdn.com/1.jpg', product_small_image_urls: { string: ['https://ae01.alicdn.com/1.jpg', 'https://ae01.alicdn.com/2.jpg'] } }] } } } } }));
  assert.deepEqual([ok!.title, ok!.price_label, ok!.old_price_label, ok!.images.length], ['Voile', '12,50 €', '25 €', 2]);
  const { sign, ...rest } = Object.fromEntries(sent);
  assert.equal(sign, signParams(rest, 's'));
  assert.match(sign, /^[0-9A-F]{64}$/);
  await assert.rejects(fetchAliexpress('1', reply({ error_response: { code: 'IncompleteSignature', msg: 'x' } })), /IncompleteSignature/);
  assert.equal(await fetchAliexpress('1', reply({ aliexpress_affiliate_productdetail_get_response: { resp_result: { result: { products: [] } } } })), null);
  delete process.env.ALIEXPRESS_APP_KEY; delete process.env.ALIEXPRESS_APP_SECRET;
});
