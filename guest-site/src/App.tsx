import { Fragment, lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';

import Home from '@guest/Home';
import { loadSiteFonts } from '@guest/siteFonts';
import { CookieBanner } from '@guest/components/CookieBanner';
import { ErrorBoundary } from '@guest/components/ErrorBoundary';
import { PrivacyPage, CguPage, SupportPage } from '@guest/legal/LegalPages';
import PostSharePage from '@guest/share/PostSharePage';
import { EVENT_PATH_PREFIXES } from '@guest/wedding-sites/utils/eventRoutes';

/* Sites d'invitation, builder et RSVP : chargés à la demande (avant, ~1 Mo de JS
   téléchargé par chaque visiteur de l'accueil) + leurs polices seulement là. */
const GuestSiteView = lazy(() => { loadSiteFonts(); return import('@guest/GuestSiteView'); });
const WeddingPublicPage = lazy(() => { loadSiteFonts(); return import('@guest/wedding-sites/components/WeddingPublicPage').then((m) => ({ default: m.WeddingPublicPage })); });
const WeddingSiteBuilder = lazy(() => { loadSiteFonts(); return import('@guest/wedding-sites/components/WeddingSiteBuilder').then((m) => ({ default: m.WeddingSiteBuilder })); });
const SaveTheDatePage = lazy(() => { loadSiteFonts(); return import('@guest/wedding-sites/components/SaveTheDatePage').then((m) => ({ default: m.SaveTheDatePage })); });
const WeddingRSVPPage = lazy(() => { loadSiteFonts(); return import('@guest/rsvp/WeddingRSVPPage').then((m) => ({ default: m.WeddingRSVPPage })); });
const PresentationPage = lazy(() => import('@guest/presentation/PresentationPage'));
const DemandePage = lazy(() => import('@guest/demandes/DemandePage'));
const DesabonnementPage = lazy(() => import('@guest/demandes/DesabonnementPage'));
const FichePrestatairePage = lazy(() => import('@guest/demandes/FichePrestatairePage'));
const pageFallback = <div style={{ minHeight: '100vh', background: '#F6F2EA' }} />;

/** Nouvelle page = haut de page (sinon /presentation s'ouvre au niveau où l'on était sur l'accueil) */
function ScrollToTopOnNavigate() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary fallback={
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', textAlign: 'center', background: '#F6F2EA' }}>
        <div>
          <p style={{ fontSize: '1.1rem', color: '#991b1b', marginBottom: '1rem' }}>Une erreur est survenue.</p>
          <button onClick={() => window.location.reload()} style={{ padding: '0.6rem 1.2rem', borderRadius: 10, border: 'none', background: '#8F947F', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            Recharger la page
          </button>
        </div>
      </div>
    }>
      <ScrollToTopOnNavigate />
      <CookieBanner />
      <Suspense fallback={pageFallback}>
      <Routes>
        <Route path="/" element={<Home />} />
        {/* Pages légales — URLs publiques exigées par l'App Store (avant le catch-all /:slug) */}
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/cgu" element={<CguPage />} />
        <Route path="/support" element={<SupportPage />} />
        {/* Présentation globale OHEVE (le PDF en version interactive) — lien à partager aux prestataires */}
        <Route path="/presentation" element={<Suspense fallback={<div style={{ minHeight: '100vh', background: '#ece8e0' }} />}><PresentationPage /></Suspense>} />
        {/* Page publique d'un post partagé depuis l'app (avant le catch-all /:slug) */}
        <Route path="/p/:photoId" element={<PostSharePage />} />
        {/* Demandes aux prestataires : liens des e-mails (avant le catch-all /:slug) */}
        <Route path="/demande/:id" element={<Suspense fallback={pageFallback}><DemandePage /></Suspense>} />
        <Route path="/se-desabonner" element={<Suspense fallback={pageFallback}><DesabonnementPage /></Suspense>} />
        <Route path="/prestataire/:id" element={<Suspense fallback={pageFallback}><FichePrestatairePage /></Suspense>} />
        {/* Une route par événement : /wedding (mariage), /bar-mitsva, /bat-mitsva,
            /brit-mila — mêmes pages, le préfixe suit le type du site
            (cf. wedding-sites/utils/eventRoutes.ts). */}
        {EVENT_PATH_PREFIXES.map((prefix) => (
          <Fragment key={prefix}>
            <Route path={`/${prefix}`} element={<Navigate to={`/${prefix}/build`} replace />} />
            <Route path={`/${prefix}/build`} element={<WeddingSiteBuilder />} />
            {/* RSVP public — toutes les invitations ou via token */}
            <Route path={`/${prefix}/:slug/rsvp`} element={<WeddingRSVPPage />} />
            {/* Save the Date imprimable (PDF) aux couleurs du thème */}
            <Route path={`/${prefix}/:slug/save-the-date`} element={<SaveTheDatePage />} />
            {/* Lien d'invitation segmenté par événement */}
            <Route path={`/${prefix}/:slug/invite/:token`} element={<WeddingRSVPPage />} />
            {/* Builder depuis l'app mobile — charge le site existant, prénoms verrouillés */}
            <Route path={`/${prefix}/:slug/build`} element={<WeddingSiteBuilder />} />
            {/* Page publique riche — templates + thème */}
            <Route path={`/${prefix}/:slug`} element={<WeddingPublicPage />} />
          </Fragment>
        ))}
        {/* Legacy : slug racine depuis l'ancienne route API invité */}
        <Route path="/:slug" element={<GuestSiteView />} />
      </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
