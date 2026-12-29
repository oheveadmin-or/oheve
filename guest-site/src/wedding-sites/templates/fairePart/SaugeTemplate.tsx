/**
 * « Sauge » (style `faire-part-sauge`), réservé à la Brit Mila.
 * La même maquette que « Noisette » (NoisetteTemplate.tsx) en vert sauge : mêmes places,
 * mêmes mouvements, même mélodie. Seuls changent les couleurs et les dessins
 * (public/faire-part-sauge), qui ne contiennent aucun texte.
 * Styles : ceux de « Noisette », puis sauge.css.
 */
import type { WeddingTemplateProps } from '../../types';
import { STYLE_SAUGE } from '../../data/barMitsvaTexts';
import { ribbonLook } from './NoisetteTemplate';
import { BritMilaCards } from './SavaneTemplate';
import './sauge.css';

const LOOK = ribbonLook('/faire-part-sauge', {
  style: STYLE_SAUGE,
  className: 'no-root sg-root',
  ink: '#234a35',
  paper: '#eeece0',
  cream: '#fcfbef',
});

export const SaugeTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={LOOK} />;
