/**
 * Polices des sites d'invitation (choix de police du builder + modèles).
 *
 * Avant, ces ~30 familles étaient chargées dans index.html sur TOUTES les pages,
 * y compris l'accueil qui n'utilise que Fraunces + Inter : 149 Ko de CSS bloquant
 * et 364 variantes déclarées. On ne les charge plus qu'en ouvrant un site
 * d'invitation, le builder ou la page RSVP (cf. App.tsx).
 */
const SITE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Allura&family=Arvo:wght@700&family=Baskervville:ital@0;1&family=Bodoni+Moda:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Cinzel:wght@400;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Cormorant+SC:wght@400;500&family=Courier+Prime:wght@700&family=DM+Sans:wght@400;500;700&family=Damion&family=Dancing+Script:wght@400;600;700&family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Euphoria+Script&family=Frank+Ruhl+Libre:wght@400;500;700&family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,300;1,9..144,400&family=GFS+Didot&family=Gelasio:ital,wght@0,400;0,700;1,400;1,700&family=Great+Vibes&family=Heebo:wght@300;400;600;900&family=Inter:wght@400;600;900&family=Italiana&family=Josefin+Sans:wght@300;400;600;700&family=Jost:wght@400;500;600&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Libre+Caslon+Display&family=Lora:ital,wght@0,400;0,600;1,400&family=Marcellus&family=Montserrat:wght@400;600;700;900&family=Parisienne&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Poppins:wght@400;500;600;700&family=Raleway:wght@300;400;600;700&family=Sacramento&family=Tangerine:wght@400;700&display=swap';

let injected = false;

export function loadSiteFonts(): void {
  if (injected || typeof document === 'undefined') return;
  injected = true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = SITE_FONTS_URL;
  document.head.appendChild(link);
}
