/**
 * « Dolce vita » (style `faire-part-dolce-vita`), réservé à la Brit Mila.
 * Reprend la maquette fournie : un damier jaune, « Dolce vita » et une branche de
 * citrons ; on la touche, la couverture glisse en tournant comme une carte qu'on
 * retire et découvre l'invitation (citronnier, Vespa), la matinée, le compte à
 * rebours et la réponse (panier de citrons).
 *
 * Les cartes sont celles de « Petit roi de la savane » (SavaneTemplate.tsx) ; ici,
 * seulement l'habillage. Le titre « Dolce vita » fait partie du dessin : il est le
 * même dans les trois langues.
 * Styles : harpe.css, savane.css, puis dolceVita.css.
 */
import type { WeddingTemplateProps } from '../../types';
import { STYLE_DOLCE_VITA } from '../../data/barMitsvaTexts';
import { Lettering } from './barMitsvaParts';
import { TUNE_DOLCE_VITA } from './harpeSound';
import { BritMilaCards, Img } from './SavaneTemplate';
import type { BritMilaLook } from './SavaneTemplate';
import './dolceVita.css';

const ART = '/faire-part-dolce-vita';

const LOOK: BritMilaLook = {
  variant: 'dolce-vita',
  style: STYLE_DOLCE_VITA,
  className: 'dv-root',
  ink: '#195377',
  paper: '#f1efe4',
  cream: '#fffdf1',
  tune: TUNE_DOLCE_VITA,
  words: {
    fr: { cover: 'Benvenuto, piccolo', savanna: 'Un air d’Italie', lure: 'Touchez les citrons', open: 'Touchez les citrons pour ouvrir le faire-part.', kicker: 'Notre rayon de soleil' },
    he: { cover: 'ברוך הבא, קטנטן', savanna: 'ניחוח של איטליה', lure: 'געו בלימונים', open: 'געו בלימונים כדי לפתוח את ההזמנה.', kicker: 'קרן השמש שלנו' },
    en: { cover: 'Benvenuto, piccolo', savanna: 'A taste of Italy', lure: 'Tap the lemons', open: 'Tap the lemons to open the invitation.', kicker: 'Our ray of sunshine' },
  },
  split: false,
  cover: (t, guest) => (
    <>
      <Img src={`${ART}/couverture`} w={864} h={1728} className="hp-art" first />
      <Img src={`${ART}/citrons`} className="sv-art dv-lemons" />
      <span className="sv-caps sv-copper dv-welcome">{t.cover}</span>
      <span className="sv-caps sv-copper dv-italy">{t.savanna}</span>
      {guest ? <Lettering as="span" fixed className="dv-guest">{guest}</Lettering> : null}
      <span className="sv-caps sv-lure">{t.lure}</span>
    </>
  ),
  letterArt: (
    <>
      <Img src={`${ART}/arbre`} w={311} h={312} className="sv-art dv-tree" />
      <Img src={`${ART}/citrons`} className="sv-art dv-sprig" />
      <Img src={`${ART}/citrons`} className="sv-art dv-sprig is-right" />
    </>
  ),
  road: <Img src={`${ART}/vespa`} w={311} h={312} className="sv-jeep" />,
  programArt: <Img src={`${ART}/citrons`} className="sv-art sv-p-bow" lazy />,
  // La coupe et la halla sont les mêmes dessins que ceux de la savane
  rowArt: ['/faire-part-savane/coupe', '/faire-part-savane/halla', `${ART}/panier`, `${ART}/arbre`],
  moreArt: <Img src={`${ART}/arbre`} w={311} h={312} className="sv-art sv-m-giraffe" lazy />,
  replyArt: <Img src={`${ART}/panier`} className="sv-art dv-basket" lazy />,
  preload: ['carte-haut', 'carte-milieu', 'carte-bas', 'arbre', 'vespa'].map((n) => `${ART}/${n}.webp`),
};

export const DolceVitaTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={LOOK} />;
