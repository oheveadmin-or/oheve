/**
 * « Le petit cirque » (style `faire-part-cirque`), réservé à la Brit Mila.
 * Reprend la maquette fournie : un billet d'entrée rayé au chapiteau ; on le touche, il
 * s'ouvre comme un rideau et découvre l'invitation (fanions, éléphant, tambour), la
 * matinée (coupe de Kiddouch et halla), le compte à rebours et la réponse (ourson).
 *
 * Les cartes sont celles de « Petit roi de la savane » (SavaneTemplate.tsx) ; ici, seulement
 * l'habillage. Styles : harpe.css, savane.css, puis cirque.css.
 */
import type { WeddingTemplateProps } from '../../types';
import { STYLE_CIRQUE } from '../../data/barMitsvaTexts';
import { Lettering } from './barMitsvaParts';
import { TUNE_CIRQUE } from './harpeSound';
import { BritMilaCards, Img } from './SavaneTemplate';
import type { BritMilaLook } from './SavaneTemplate';
import './cirque.css';

const ART = '/faire-part-cirque';

const LOOK: BritMilaLook = {
  style: STYLE_CIRQUE,
  variant: 'cirque',
  className: 'cq-root',
  ink: '#853625',
  paper: '#efebdf',
  cream: '#fff2dc',
  words: {
    fr: {
      cover: 'Billet d’entrée', king: 'Le petit', savanna: 'Cirque', seat: 'Place réservée', lure: 'Touchez le chapiteau',
      open: 'Touchez le chapiteau pour ouvrir le faire-part.',
      kicker: 'Notre petit trésor',
    },
    he: {
      cover: 'כרטיס כניסה', king: 'הקרקס', savanna: 'הקטן', seat: 'מקום שמור', lure: 'געו באוהל הקרקס',
      open: 'געו באוהל הקרקס כדי לפתוח את ההזמנה.',
      kicker: 'האוצר הקטן שלנו',
    },
    en: {
      cover: 'Admission ticket', king: 'The little', savanna: 'Circus', seat: 'Reserved seat', lure: 'Tap the big top',
      open: 'Tap the big top to open the invitation.',
      kicker: 'Our little treasure',
    },
  },
  tune: TUNE_CIRQUE,
  split: true,
  cover: (t, guest) => (
    <>
      <Img src={`${ART}/couverture`} w={864} h={1728} className="hp-art" first />
      <Img src={`${ART}/chapiteau`} w={360} className="sv-art cq-tent" first />
      <Img src={`${ART}/fanions`} w={360} className="sv-art cq-flags" />
      <span className="sv-caps cq-pre">{t.cover}</span>
      <Lettering as="span" className="cq-small">{t.king}</Lettering>
      <Lettering as="span" className="cq-big">{t.savanna}</Lettering>
      <span className={`sv-caps cq-seat${guest ? ' has-guest' : ''}`}>{t.seat}</span>
      {guest ? <Lettering as="span" fixed className="cq-guest">{guest}</Lettering> : null}
      <span className="sv-caps sv-lure cq-lure">{t.lure}</span>
    </>
  ),
  letterArt: (
    <>
      <Img src={`${ART}/fanions`} w={360} className="sv-art cq-l-flags" />
      <Img src={`${ART}/elephant`} w={360} className="sv-art cq-elephant" />
    </>
  ),
  road: <Img src={`${ART}/tambour`} w={360} className="sv-art cq-drum" />,
  programArt: <Img src={`${ART}/tambour`} w={360} className="sv-art cq-p-drum" lazy />,
  rowArt: ['coupe', 'halla', 'elephant', 'tambour'].map((n) => `${ART}/${n}`),
  moreArt: <Img src={`${ART}/elephant`} w={360} className="sv-art cq-m-elephant" lazy />,
  replyArt: <Img src={`${ART}/ourson`} w={360} className="sv-art cq-bear" lazy />,
  preload: ['carte-haut', 'carte-milieu', 'carte-bas', 'elephant', 'tambour'].map((n) => `${ART}/${n}.webp`),
};

export const CirqueTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={LOOK} />;
