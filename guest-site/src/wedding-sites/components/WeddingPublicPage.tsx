import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import { mapLegacyPublicSiteToWeddingSite, type LegacyPublicPayload } from '../utils/legacyPublicSite';
import { publicSitesFetchUrl } from '../utils/publicApiUrl';
import { getWeddingSiteBySlug, setSiteAccessKey } from '../services/weddingSiteService';
import type { WeddingSite } from '../types';
import { defaultWeddingTheme } from '../types';
import { autoSections } from '../utils/autoSections';
import { withPrettyNames } from '../utils/names';
import { eventLabel, eventPageTitle, eventSiteConfig, isWeddingEvent } from '../utils/eventType';
import { useCanonicalEventPath } from '../utils/eventRoutes';
import { getTemplateByTheme } from '../utils/template-selector';
import { filterSiteForInvite, getActiveInviteToken, setActiveInviteToken } from '../utils/inviteFilter';
import { resolveGuestName } from '../utils/guestName';
import { EnvelopeOpening } from './EnvelopeOpening';
import { InvitationOpening } from './InvitationOpening';
import { invitationEffects, isAnimatedInvitation } from '../themes/InvitationTheme';
import { isFairePart } from '../themes/fairePart';

export function WeddingPublicPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const [site, setSite] = useState<WeddingSite | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // Enveloppe cachetée : ouverte une fois par session de navigation (pas à chaque retour du RSVP)
  const [envelopeDone, setEnvelopeDone] = useState(false);

  // Clé privée du site : arrive via ?k= dans le lien partagé aux invités.
  // Captée avant le fetch (et mémorisée pour les navigations internes → /rsvp).
  const accessKey = searchParams.get('k');
  if (accessKey) setSiteAccessKey(accessKey);
  // Lien général (?k=) : on oublie un éventuel lien d'invitation de groupe ouvert avant.
  if (accessKey && slug) setActiveInviteToken(slug, null);
  // Lien au nom d'un invité (?pour=) : son nom s'écrit sur l'enveloppe
  const guestName = slug ? resolveGuestName(slug, searchParams) : null;

  useEffect(() => {
    const s = slug ?? '';
    if (!s) {
      setLoading(false);
      setErr('Slug manquant.');
      return;
    }

    const ac = new AbortController();

    (async () => {
      try {
        const local = await getWeddingSiteBySlug(s);
        if (local) {
          setSite(withPrettyNames({
            ...local,
            theme: { ...defaultWeddingTheme(), ...(local.theme as object || {}) },
            sections: autoSections(local),
          }));
          return;
        }

        const url = publicSitesFetchUrl(s);
        if (!url) {
          setErr(
            import.meta.env.DEV
              ? "Installez un backend sur /api/public-sites ou créez le site depuis /wedding/build (localStorage)."
              : "Variable VITE_API_BASE_URL manquante ou site introuvable."
          );
          return;
        }

        const res = await fetch(url, { signal: ac.signal });
        const json = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          data?: LegacyPublicPayload | WeddingSite;
          message?: string;
        };

        if (!res.ok) {
          setErr(
            json.message === 'Non trouvé'
              ? "Ce mini-site n'existe pas en ligne. Republiez-le depuis l'application (bouton Publier) pour que vos invités puissent y accéder."
              : json.message || "Ce mini-site n'existe pas ou n'est pas encore publié."
          );
          return;
        }

        const d = json.data;
        if (!d) {
          setErr('Réponse serveur invalide.');
          return;
        }

        if ('theme' in d && 'sections' in d && 'language' in d) {
          const site = d as WeddingSite;
          setSite(withPrettyNames({
            ...site,
            theme: { ...defaultWeddingTheme(), ...(site.theme as object || {}) },
            sections: autoSections(site),
          }));
          return;
        }

        setSite(mapLegacyPublicSiteToWeddingSite(d as LegacyPublicPayload));
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        // Affiche le message serveur s'il existe (ex : site bloqué premium)
        const msg = (e as Error).message;
        setErr(
          msg && !/^Erreur serveur/.test(msg)
            ? msg
            : import.meta.env.DEV
              ? "Impossible de charger le site (réseau ou API)."
              : "Impossible de joindre l'API."
        );
      } finally {
        setLoading(false);
      }
    })();

    return () => ac.abort();
  }, [slug]);

  const wedding = isWeddingEvent(site?.eventType);
  // Lien arrivé avec le mauvais préfixe (/wedding/… d'une Brit Mila…) → bon préfixe
  useCanonicalEventPath(site?.eventType, !!site);
  const coupleLabel = site
    ? site.coupleName || [site.brideName, site.groomName].filter(Boolean).join(' & ') || eventLabel(site.eventType)
    : 'Mariage';
  const weddingDate = site?.date
    ? new Date(site.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';
  const locationLabel = site?.city || site?.venue || '';
  const description = [coupleLabel, weddingDate, locationLabel].filter(Boolean).join(' · ');
  const pageTitle = wedding
    ? `${coupleLabel} — Site de mariage`
    : eventPageTitle(site?.eventType, coupleLabel, site?.language);
  const heroImage = (site?.content as Record<string, unknown> | undefined)?.heroImageUrl as string | undefined;

  // Invitation animée : son ouverture (carte → enveloppe → accueil) fait partie du modèle
  const animatedInvitation = isAnimatedInvitation(site?.theme?.style);
  // Un lien au nom d'un invité ouvre toujours l'enveloppe (c'est tout son intérêt)
  // Faire-part Aquarelle et faire-part Oheve : leur propre écran d'accueil, pas d'enveloppe
  const ownCover = site?.theme?.style === 'invitation-aquarelle' || isFairePart(site?.theme?.style);
  const wantsOpening = !site || ownCover ? false : animatedInvitation
    ? invitationEffects(site.theme).opening || !!guestName
    : site?.theme?.opening === 'envelope' || !!guestName;
  const showEnvelope = !!site && wantsOpening && !envelopeDone && !envelopeSeen(site.slug);

  // Site derrière l'ouverture : ni clavier ni lecteur d'écran tant qu'elle est affichée
  const behindRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = behindRef.current;
    if (!el) return;
    if (showEnvelope) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }, [showEnvelope, site]);

  // Pas de défilement du site derrière l'enveloppe fermée
  useEffect(() => {
    if (!showEnvelope) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.scrollTo(0, 0);
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showEnvelope]);

  // Must be before any conditional return — hooks must always run in the same order
  useEffect(() => {
    if (!site) return;
    document.title = pageTitle;
    const setMeta = (property: string, content: string, attr = 'property') => {
      let el = document.querySelector(`meta[${attr}="${property}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, property);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    setMeta('og:title', pageTitle);
    setMeta('og:description', description || (wedding ? 'Retrouvez toutes les informations sur notre mariage.' : `Retrouvez toutes les informations ${eventSiteConfig(site?.eventType).ofThe}.`));
    setMeta('og:type', 'website');
    if (heroImage) setMeta('og:image', heroImage);
    setMeta('description', description, 'name');
  }, [site, pageTitle, description, heroImage, wedding]);

  if (loading) {
    return (
      <main style={center}>
        <p>Chargement…</p>
      </main>
    );
  }

  if (err || !site) {
    return (
      <main style={center}>
        <p style={{ color: '#991b1b', maxWidth: 420 }}>{err || 'Introuvable.'}</p>
      </main>
    );
  }

  const Template = getTemplateByTheme(site.theme, site.language);
  // Invité arrivé par un lien de groupe : programme et cérémonies filtrés comme son RSVP.
  const visibleSite = filterSiteForInvite(site, getActiveInviteToken(site.slug));
  return (
    <>
      <div ref={behindRef}>
        <Template site={visibleSite} guestName={guestName} />
      </div>
      {showEnvelope &&
        (() => {
          const done = () => {
            markEnvelopeSeen(site.slug);
            setEnvelopeDone(true);
          };
          return animatedInvitation ? (
            <InvitationOpening site={visibleSite} guestName={guestName} onDone={done} />
          ) : (
            <EnvelopeOpening site={site} guestName={guestName} onDone={done} />
          );
        })()}
      {!site.hideSignature && (
        <footer style={footerStyle}>
          <a href="mailto:support@ohevewedding.com" style={footerLinkStyle}>
            support@ohevewedding.com
          </a>
          <span style={footerSepStyle}>·</span>
          <span>© {new Date().getFullYear()} Oheve Wedding</span>
        </footer>
      )}
    </>
  );
}

const center: CSSProperties = {
  minHeight: '60vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1.5rem',
  textAlign: 'center',
};

const footerStyle: CSSProperties = {
  textAlign: 'center',
  padding: '1.5rem 1rem',
  fontSize: '0.75rem',
  color: '#9ca3af',
  borderTop: '1px solid #e5e7eb',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.5rem',
  flexWrap: 'wrap',
};

const footerLinkStyle: CSSProperties = {
  color: '#7C8C6E',
  textDecoration: 'none',
};

const footerSepStyle: CSSProperties = {
  color: '#d1d5db',
};

const ENVELOPE_SEEN_KEY = 'oheve_envelope_seen:';

/** Confort de navigation seulement (sessionStorage peut être indisponible : on rejoue alors l'enveloppe). */
function envelopeSeen(slug: string): boolean {
  try {
    return sessionStorage.getItem(ENVELOPE_SEEN_KEY + slug) === '1';
  } catch {
    return false;
  }
}

function markEnvelopeSeen(slug: string) {
  try {
    sessionStorage.setItem(ENVELOPE_SEEN_KEY + slug, '1');
  } catch {
    /* navigation privée : sans conséquence */
  }
}
