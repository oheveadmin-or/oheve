/**
 * Fichiers générés par Vite (/static/*). Un fichier absent (mise en ligne en cours,
 * ancienne version) renvoie par défaut index.html avec un statut 200 : mise en cache,
 * cette réponse donne une page blanche. Ici : un vrai 404, jamais gardé en cache.
 */
export const onRequest = async (context: { next: () => Promise<Response> }): Promise<Response> => {
  const res = await context.next();
  if (!(res.headers.get('content-type') ?? '').includes('text/html')) return res;
  return new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};
