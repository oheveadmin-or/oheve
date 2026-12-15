import { useState, useEffect, useRef } from 'react';

/* Même langue que la page d'accueil (?lang=en ou sélecteur FR | EN, cf. homeI18n.ts) */
function readLang(): 'fr' | 'en' {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'fr') return q;
    return window.localStorage.getItem('ohv-lang') === 'en' ? 'en' : 'fr';
  } catch {
    return 'fr';
  }
}

const STORAGE_KEY = 'oheve_cookie_consent';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [lang, setLang] = useState<'fr' | 'en'>(readLang);

  useEffect(() => {
    const onLang = () => setLang(readLang());
    window.addEventListener('ohv-lang', onLang);
    return () => window.removeEventListener('ohv-lang', onLang);
  }, []);
  const en = lang === 'en';

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) setVisible(true);
  }, []);

  const accept = () => {
    localStorage.setItem(STORAGE_KEY, 'accepted');
    setVisible(false);
  };

  const decline = () => {
    localStorage.setItem(STORAGE_KEY, 'declined');
    setVisible(false);
  };

  // Hauteur du bandeau publiée en variable CSS (--cookie-banner-h) : les pages
  // plein écran (accueil des faire-part, bouton musique) se décalent d'autant
  // au lieu d'avoir leur bouton principal caché dessous.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (!visible || !el) {
      root.style.removeProperty('--cookie-banner-h');
      return;
    }
    const set = () => root.style.setProperty('--cookie-banner-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      root.style.removeProperty('--cookie-banner-h');
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div ref={ref} style={banner}>
      <p style={text}>
        {en
          ? 'This site uses Google Fonts loaded from Google servers (transfer outside the EU). By accepting, you consent to this loading in accordance with the GDPR.'
          : 'Ce site utilise des polices Google Fonts chargées depuis des serveurs Google (transfert hors UE). En acceptant, vous consentez à ce chargement conformément au RGPD.'}{' '}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={link}>
          {en ? 'Google Privacy Policy' : 'Politique Google'}
        </a>
      </p>
      <div style={buttons}>
        <button onClick={decline} style={btnSecondary}>{en ? 'Decline' : 'Refuser'}</button>
        <button onClick={accept} style={btnPrimary}>{en ? 'Accept' : 'Accepter'}</button>
      </div>
    </div>
  );
}

const banner: React.CSSProperties = {
  position: 'fixed',
  bottom: 0,
  left: 0,
  right: 0,
  background: '#343630',
  color: '#FCFBF9',
  padding: '16px 20px',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 12,
  zIndex: 9999,
  boxShadow: '0 -2px 12px rgba(0,0,0,0.25)',
};

const text: React.CSSProperties = {
  flex: 1,
  margin: 0,
  fontSize: 13,
  lineHeight: 1.5,
  minWidth: 200,
};

const link: React.CSSProperties = {
  color: '#D7C7B5',
  textDecoration: 'underline',
};

const buttons: React.CSSProperties = {
  display: 'flex',
  gap: 8,
  flexShrink: 0,
};

const btnBase: React.CSSProperties = {
  padding: '8px 18px',
  borderRadius: 8,
  border: 'none',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 600,
};

const btnPrimary: React.CSSProperties = {
  ...btnBase,
  background: '#929B83',
  color: '#fff',
};

const btnSecondary: React.CSSProperties = {
  ...btnBase,
  background: 'transparent',
  color: '#D7C7B5',
  border: '1px solid #7B7063',
};
