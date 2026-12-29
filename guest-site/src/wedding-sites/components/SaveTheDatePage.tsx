import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

// Même générateur que l'app (MonApp) : un seul système de décors par thème.
import { buildSiteStyle, type SiteLike } from '@print/site-style';
import { renderSaveTheDatePage, saveTheDateCss, saveTheDateInfoOf, SAVE_THE_DATE_FONT_IMPORT } from '@print/save-the-date';

import { getGuestViewOfSite, getSiteAccessKey, setSiteAccessKey } from '../services/weddingSiteService';
import type { WeddingSite } from '../types';
import { withPrettyNames } from '../utils/names';
import { sitePath } from '../utils/eventRoutes';
import { eventLabel as eventLabelOf, isWeddingEvent } from '../utils/eventType';

/** A4 = 210 mm = 793,7 px CSS ; la page est dessinée dans un repère de 595 px. */
const PAGE_W = 595;
const PAGE_H = 842;
const PRINT_SCALE = 793.7 / PAGE_W;

/**
 * Save the Date imprimable aux couleurs du thème du site.
 * « Télécharger en PDF » ouvre l'impression du navigateur (Enregistrer en PDF).
 */
export function SaveTheDatePage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const k = searchParams.get('k');
  if (k) setSiteAccessKey(k);

  const [site, setSite] = useState<WeddingSite | null>(null);
  // Sans prénom, l'en-tête est « Halaké », pas « La Halaké de Famille X » : lu avant withPrettyNames
  const [hasChildName, setHasChildName] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [premiumRequired, setPremiumRequired] = useState(false);
  const [vw, setVw] = useState(() => window.innerWidth);

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    (async () => {
      try {
        // Réservé à Oheve Premium : chargé comme un invité, c'est le SERVEUR qui
        // refuse un compte non Premium (le jeton du propriétaire le laisserait passer).
        const r = await getGuestViewOfSite(slug);
        if (!alive) return;
        if (r.ok) {
          setHasChildName(!!saveTheDateInfoOf(r.site as unknown as SiteLike, r.site.eventType).hasChildName);
          setSite(withPrettyNames(r.site));
        }
        else if (r.premiumRequired) setPremiumRequired(true);
        else setErr(r.message);
      } catch (e) {
        if (alive) setErr((e as Error).message || 'Impossible de charger le site.');
      }
    })();
    return () => { alive = false; };
  }, [slug]);

  const doc = useMemo(() => {
    if (!site) return null;
    // Hors mariage : « Bar Mitsva Nathan » → le nom affiché est le prénom (ou « Famille X »).
    const eventLabel = isWeddingEvent(site.eventType) ? null : eventLabelOf(site.eventType, 'fr');
    const style = buildSiteStyle(site as unknown as SiteLike, eventLabel);
    // Visuels servis par ce même site (oheve.pages.dev en dur dans le générateur de l'app).
    style.images = Object.fromEntries(Object.entries(style.images).map(([key, url]) => [key, url.replace(/^https:\/\/oheve\.pages\.dev/, '')]));
    const css = saveTheDateCss(style);
    return {
      css,
      html: renderSaveTheDatePage(style, { ...saveTheDateInfoOf(site as unknown as SiteLike, site.eventType), hasChildName }),
      title: `Save the Date — ${style.coupleName}`,
    };
  }, [site, hasChildName]);

  useEffect(() => {
    if (doc) document.title = doc.title;
  }, [doc]);

  const scale = Math.min(1, (vw - 24) / PAGE_W);
  const he = site?.language === 'he';
  const key = k || getSiteAccessKey();
  const back = site && slug ? `${sitePath(site.eventType, slug)}${key ? `?k=${encodeURIComponent(key)}` : ''}` : '/';

  if (premiumRequired) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#F6F2EA' }}>
        <div style={{ maxWidth: 420, textAlign: 'center', fontFamily: "'Montserrat',-apple-system,sans-serif", color: '#343630' }}>
          <div style={{ fontSize: 34, marginBottom: 10 }}>🔒</div>
          <h1 style={{ fontFamily: "'Fraunces',Georgia,serif", fontSize: 24, margin: '0 0 10px' }}>Save the Date réservé à Oheve Premium</h1>
          <p style={{ fontSize: 15, lineHeight: 1.55, color: '#5C5F57', margin: 0 }}>
            Activez Oheve Premium depuis l’application Oheve pour télécharger votre Save the Date en PDF, aux couleurs de votre site.
          </p>
        </div>
      </div>
    );
  }
  if (err) {
    return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', background: '#F6F2EA', color: '#5a4a3a' }}>{err}</div>;
  }
  if (!doc) return <div style={{ minHeight: '100vh', background: '#DDD9CF' }} />;

  return (
    <div className="std-root">
      {/* @import des polices du thème : feuille à part, ils doivent être en tête */}
      <style>{SAVE_THE_DATE_FONT_IMPORT}</style>
      <style>{doc.css.imports}</style>
      <style>{doc.css.base}</style>
      <style>{`
        html,body{background:#DDD9CF;}
        .std-root{min-height:100vh;background:#DDD9CF;padding:0 0 40px;}
        .std-bar{position:sticky;top:0;z-index:5;display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;padding:12px;background:rgba(246,242,234,.94);backdrop-filter:blur(6px);border-bottom:1px solid rgba(0,0,0,.06);font-family:'Montserrat',-apple-system,sans-serif;}
        .std-bar a,.std-bar button{font:inherit;font-size:14px;font-weight:600;border-radius:999px;padding:10px 18px;cursor:pointer;text-decoration:none;}
        .std-bar button{background:#343630;color:#fff;border:none;}
        .std-bar a{color:#343630;border:1px solid #c9c3b4;background:#fff;}
        .std-hint{width:100%;text-align:center;font-size:12px;color:#6b665a;margin-top:2px;}
        .std-sheet{margin:18px auto 0;width:${PAGE_W * scale}px;height:${PAGE_H * scale}px;box-shadow:0 10px 34px rgba(0,0,0,.22);overflow:hidden;}
        .std-sheet>.pn{transform:scale(${scale});transform-origin:top left;}
        @media print{
          html,body,.std-root{background:none!important;padding:0!important;margin:0!important;}
          .std-bar{display:none!important;}
          /* Seule la feuille s'imprime (bandeau cookies & co. masqués) */
          body *{visibility:hidden!important;}
          .std-sheet,.std-sheet *{visibility:visible!important;}
          .std-sheet{position:absolute;top:0;left:0;}
          .std-sheet{margin:0;width:210mm;height:297mm;box-shadow:none;}
          .std-sheet>.pn{transform:scale(${PRINT_SCALE});}
        }
      `}</style>
      <div className="std-bar" dir={he ? 'rtl' : 'ltr'}>
        <Link to={back}>{he ? 'חזרה לאתר' : '← Retour au site'}</Link>
        <button type="button" onClick={() => window.print()}>{he ? 'הורדה כ-PDF' : 'Télécharger en PDF'}</button>
        <div className="std-hint">{he ? 'בחלון ההדפסה בחרו «שמירה כ-PDF»' : 'Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».'}</div>
      </div>
      <div className="std-sheet" dangerouslySetInnerHTML={{ __html: doc.html }} />
    </div>
  );
}
