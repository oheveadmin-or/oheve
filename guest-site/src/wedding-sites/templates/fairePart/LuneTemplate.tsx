/**
 * « Au clair de la lune » (style `faire-part-lune`), réservé à la Brit Mila.
 * Reprend la maquette fournie : une nuit étoilée où un ourson dort dans la lune ; on la
 * touche, un cercle s'ouvre autour d'elle et découvre l'invitation (nuage, lune, Saturne),
 * la matinée (coupe de Kiddouch et halla), le compte à rebours et la réponse (la fusée).
 *
 * Les dessins (public/faire-part-lune) ne contiennent aucun texte : tout ce qui est
 * écrit vient du site. Les cartes sont celles de « Petit roi de la savane »
 * (SavaneTemplate.tsx) ; ici, seulement l'habillage.
 * Styles : harpe.css, savane.css, puis lune.css.
 */
import type { WeddingTemplateProps } from '../../types';
import { STYLE_LUNE } from '../../data/barMitsvaTexts';
import { Lettering } from './barMitsvaParts';
import { TUNE_LUNE } from './harpeSound';
import { BritMilaCards, Img, Spark } from './SavaneTemplate';
import type { BritMilaLook } from './SavaneTemplate';
import './lune.css';

const ART = '/faire-part-lune';
/** Étoiles qui scintillent, aux places de la maquette (planche de 432 × 864) */
const twinkle = (n: number, x: (k: number) => number, y: (k: number) => number, s: (k: number) => number) =>
  Array.from({ length: n }, (_, k) => <Spark key={k} x={x(k) / 4.32} y={y(k) / 4.32} s={s(k)} delay={-k / 1.95} />);

const LOOK: BritMilaLook = {
  variant: 'lune',
  style: STYLE_LUNE,
  // Anciens navigateurs sans @property (Safari avant 16.4) : fondu au lieu du cercle
  className: 'CSSPropertyRule' in window ? 'ln-root' : 'ln-root is-simple',
  ink: '#24385b',
  paper: '#f1eadc',
  cream: '#fff8e9',
  tune: TUNE_LUNE,
  words: {
    fr: { cover: 'Une étoile est née', king: 'Au clair', savanna: 'de la lune', lure: 'Touchez la lune', open: 'Touchez la lune pour ouvrir le faire-part.', kicker: 'Notre petite étoile' },
    he: { cover: 'כוכב נולד', king: 'לאור', savanna: 'הירח', lure: 'געו בירח', open: 'געו בירח כדי לפתוח את ההזמנה.', kicker: 'הכוכב הקטן שלנו' },
    en: { cover: 'A star is born', king: 'By the light', savanna: 'of the moon', lure: 'Tap the moon', open: 'Tap the moon to open the invitation.', kicker: 'Our little star' },
  },
  split: false,
  cover: (t, guest) => (
    <>
      <Img src={`${ART}/couverture`} w={864} h={1728} className="hp-art" first />
      <span className="sv-caps sv-cover-pre">{t.cover}</span>
      <Lettering as="span" className="ln-title">{t.king}</Lettering>
      <Lettering as="span" className="ln-title is-second">{t.savanna}</Lettering>
      <Img src={`${ART}/lune`} className="sv-art ln-moon" first />
      <span className="ln-sparks">{twinkle(16, (k) => 58 + ((k * 71) % 318), (k) => 90 + ((k * k * 41) % 640), (k) => (k % 3 ? 0.8 : 1.55))}</span>
      <span className="sv-caps sv-lure">{t.lure}</span>
      {guest ? <Lettering as="span" fixed className="sv-guest">{guest}</Lettering> : null}
    </>
  ),
  letterArt: (
    <>
      <Img src={`${ART}/nuage`} className="sv-art ln-l-cloud" />
      <Img src={`${ART}/lune`} className="sv-art ln-l-moon" />
      {twinkle(9, (k) => 65 + k * 36, (k) => 115 + ((k * k * 23) % 143), () => 1)}
    </>
  ),
  road: <Img src={`${ART}/saturne`} className="sv-art ln-l-saturn" />,
  programArt: <Img src={`${ART}/saturne`} className="sv-art ln-p-saturn" lazy />,
  rowArt: ['coupe', 'halla', 'nuage', 'fusee'].map((n) => `${ART}/${n}`),
  moreArt: <Img src={`${ART}/nuage`} className="sv-art ln-m-cloud" lazy />,
  replyArt: <Img src={`${ART}/fusee`} className="sv-art ln-r-rocket" lazy />,
  preload: ['carte-haut', 'carte-milieu', 'carte-bas', 'etoiles', 'nuage', 'saturne'].map((n) => `${ART}/${n}.webp`),
};

export const LuneTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={LOOK} />;
