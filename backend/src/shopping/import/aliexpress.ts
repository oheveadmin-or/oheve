import crypto from 'crypto';
import { formatMoney, parseMoney, type ProductData } from './normalize';

/**
 * API officielle AliExpress (programme d'affiliation). Active dès que
 * ALIEXPRESS_APP_KEY et ALIEXPRESS_APP_SECRET sont définis sur le serveur.
 * Elle donne le nom, les prix et les photos, mais NI la description, NI les
 * couleurs/tailles : l'app peut compléter en ouvrant la page.
 */
const ENDPOINT = 'https://api-sg.aliexpress.com/sync';

export const aliexpressEnabled = () => !!(process.env.ALIEXPRESS_APP_KEY && process.env.ALIEXPRESS_APP_SECRET);

export function signParams(params: Record<string, string>, secret: string): string {
  const base = Object.keys(params).sort().map((k) => k + params[k]).join('');
  return crypto.createHmac('sha256', secret).update(base, 'utf8').digest('hex').toUpperCase();
}

export async function fetchAliexpress(productId: string, fetcher: typeof fetch = fetch): Promise<ProductData | null> {
  const params: Record<string, string> = {
    app_key: process.env.ALIEXPRESS_APP_KEY!.trim(),
    method: 'aliexpress.affiliate.productdetail.get',
    sign_method: 'sha256',
    timestamp: String(Date.now()),
    format: 'json',
    v: '2.0',
    product_ids: productId,
    target_currency: 'EUR',
    target_language: 'FR',
    country: 'FR',
  };
  const tracking = process.env.ALIEXPRESS_TRACKING_ID?.trim();
  if (tracking) params.tracking_id = tracking;
  params.sign = signParams(params, process.env.ALIEXPRESS_APP_SECRET!.trim());
  const res = await fetcher(ENDPOINT, { method: 'POST', body: new URLSearchParams(params), signal: AbortSignal.timeout(15000) });
  const json = (await res.json()) as Record<string, any>;
  if (json.error_response) throw new Error(`AliExpress : ${json.error_response.code} ${json.error_response.msg ?? ''}`.trim());
  const list = json.aliexpress_affiliate_productdetail_get_response?.resp_result?.result?.products;
  const p = (Array.isArray(list) ? list : list?.product)?.[0];
  if (!p?.product_title) return null;
  const small = p.product_small_image_urls;
  const price = parseMoney(p.target_sale_price ?? p.sale_price, p.target_sale_price_currency ?? p.sale_price_currency);
  const old = parseMoney(p.target_original_price ?? p.original_price, p.target_original_price_currency ?? p.original_price_currency);
  return {
    title: String(p.product_title).slice(0, 160),
    description: '',
    price_label: formatMoney(price),
    old_price_label: price && old && old.currency === price.currency && old.amount > price.amount ? formatMoney(old) : '',
    currency: price?.currency ?? '',
    images: [...new Set([p.product_main_image_url, ...(Array.isArray(small) ? small : small?.string ?? [])].filter((x): x is string => typeof x === 'string'))],
    colors: [], sizes: [], variants: [],
  };
}
