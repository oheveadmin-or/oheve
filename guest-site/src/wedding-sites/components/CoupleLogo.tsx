import type { CSSProperties } from 'react';

import type { WeddingSite } from '../types';

/**
 * Logo du couple : SVG généré par « 50 logos monogrammes », ou image importée
 * (data:…), qui doit passer par <img> — injectée comme du HTML, elle
 * s'affichait en texte brut. Remplit la boîte donnée par `style` / `className`.
 */
export function CoupleLogo({ svg, className, style }: { svg: string; className?: string; style?: CSSProperties }) {
  if (svg.startsWith('data:')) {
    return <img src={svg} alt="" className={className} style={{ display: 'block', objectFit: 'contain', ...style }} />;
  }
  return (
    <span
      aria-hidden
      className={className}
      style={{ display: 'block', ...style }}
      dangerouslySetInnerHTML={{
        // overflow visible : les grandes calligraphies dépassent un peu du cadre du SVG
        __html: svg.replace('<svg ', '<svg overflow="visible" ').replace(/width="[^"]*"/, 'width="100%"').replace(/height="[^"]*"/, 'height="100%"'),
      }}
    />
  );
}

/**
 * Logo à afficher dans les faire-part Oheve, qui ont leur propre emblème
 * (ovale, camée, cachet). Le builder enregistre d'office le 1er logo (« m01 »)
 * dès l'étape Mariés : il ne remplace l'emblème du modèle que si le couple l'a
 * vraiment choisi. Tout autre style est forcément un choix.
 */
export function chosenLogo(site: WeddingSite): string | null {
  const c = site.content;
  if (!c?.monogramSvg) return null;
  return c.monogramChosen || (c.monogramStyle && c.monogramStyle !== 'm01') ? c.monogramSvg : null;
}
