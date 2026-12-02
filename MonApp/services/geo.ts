/**
 * Géocodage via Nominatim (OpenStreetMap) — gratuit, sans clé API
 * Limite : 1 requête/seconde pour usage gratuit
 */

export type GeoResult = {
  displayName: string;
  lat: number;
  lon: number;
  city?: string;
  country?: string;
};

export async function searchCity(q: string): Promise<GeoResult[]> {
  if (!q || q.trim().length < 3) return [];

  const url =
    'https://nominatim.openstreetmap.org/search?' +
    new URLSearchParams({
      // France ET Israël (+ voisins francophones) : l'écran propose
      // « Jérusalem, Tel Aviv… » — limité à la France, « Jérusalem » tombait
      // sur des lieux-dits des Alpes-Maritimes ou de Moselle.
      q: q.trim(),
      format: 'json',
      addressdetails: '1',
      limit: '10',
      countrycodes: 'fr,il,be,ch,lu,mc',
      'accept-language': 'fr',
    }).toString();

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'WeddingPlanner/1.0',
    },
  });

  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
    address?: {
      city?: string;
      town?: string;
      village?: string;
      country_code?: string;
    };
  }>;

  // Nominatim renvoie souvent plusieurs entrées pour la même ville (commune,
  // limite administrative, arrondissement…) → « Paris » affiché 3 fois.
  const seen = new Set<string>();
  const out: GeoResult[] = [];
  for (const item of data) {
    const city = item.address?.city || item.address?.town || item.address?.village;
    const country = item.address?.country_code?.toUpperCase();
    const key = city ? `${city.toLowerCase()}|${country ?? ''}` : item.display_name;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      displayName: item.display_name,
      lat: Number(item.lat),
      lon: Number(item.lon),
      city,
      country,
    });
    if (out.length >= 8) break;
  }
  return out;
}
