/**
 * « Petit matelot » (style `faire-part-matelot`), réservé à la Brit Mila.
 * Reprend la maquette fournie : une carte postale au liseré « par avion » et son voilier ;
 * on le touche, une vague emporte la carte vers le bas et découvre l'invitation (phare,
 * voilier, crabe), la matinée (ancre), le compte à rebours et la réponse.
 *
 * Les cartes sont celles de « Petit roi de la savane » (SavaneTemplate.tsx) ; ici,
 * seulement l'habillage. Les dessins ne contiennent aucun texte, et le liseré comme les
 * vagues se répètent : les cartes grandissent avec leur contenu.
 * Styles : harpe.css, savane.css, puis matelot.css.
 */
import { Fragment } from 'react';
import type { SiteLanguage, WeddingTemplateProps } from '../../types';
import { STYLE_MATELOT } from '../../data/barMitsvaTexts';
import { deFr, Lettering, oneLine } from './barMitsvaParts';
import { TUNE_MATELOT } from './harpeSound';
import { BritMilaCards, Img } from './SavaneTemplate';
import type { BritMilaLook } from './SavaneTemplate';
import './matelot.css';

const ART = '/faire-part-matelot';

/** « Carte postale de Paris », « du Raincy », « des Lilas » */
const fromFr = (city: string) => (/^les /i.test(city) ? `des ${city.slice(4)}` : /^le /i.test(city) ? `du ${city.slice(3)}` : deFr(city));
const POSTCARD: Record<SiteLanguage, (city: string) => string> = {
  fr: (city) => (city ? `Carte postale ${fromFr(city)}` : 'Carte postale'),
  he: (city) => (city ? `גלויה מ${city}` : 'גלויה'),
  en: (city) => (city ? `Postcard from ${city}` : 'Postcard'),
};
/** Sur deux lignes, « Saint-Germain-en-Laye » ne se coupe pas à ses traits d'union */
const wholeWords = (text: string) => text.split(' ').map((w, i) => (
  <Fragment key={i}>{i ? ' ' : ''}{w.length > 26 ? w : <span className="mt-word">{w}</span>}</Fragment>
));
const HAPPY: Record<SiteLanguage, string> = { fr: 'Un heureux événement', he: 'אירוע משמח', en: 'A happy event' };

const LOOK: BritMilaLook = {
  variant: 'matelot',
  style: STYLE_MATELOT,
  className: 'mt-root',
  ink: '#1d4461',
  paper: '#f0e9da',
  cream: '#fff8e9',
  tune: TUNE_MATELOT,
  words: {
    fr: { king: 'Petit', savanna: 'Matelot', lure: 'Touchez le bateau', open: 'Touchez le bateau pour ouvrir le faire-part.', kicker: 'Notre petit marin' },
    he: { king: 'מלח', savanna: 'קטן', lure: 'געו בסירה', open: 'געו בסירה כדי לפתוח את ההזמנה.', kicker: 'המלח הקטן שלנו' },
    en: { king: 'Little', savanna: 'Sailor', lure: 'Tap the boat', open: 'Tap the boat to open the invitation.', kicker: 'Our little sailor' },
  },
  split: false,
  cover: (t, guest, { city, lang }) => {
    // « Paris 9e » : la carte postale vient de Paris
    const postcard = (POSTCARD[lang] ?? POSTCARD.fr)(city.replace(/\s+\d+\s*(er|e|è|ème|eme)?$/i, ''));
    // L'hébreu n'a pas de capitales : lettres plus grandes, mais plus étroites
    // Une ville longue passe sur deux lignes au lieu de devenir minuscule
    const two = postcard.length > 30;
    const size = lang === 'he' ? oneLine(postcard, 4.2, two ? 150 : 80, 0.5) : oneLine(postcard, 3.08, two ? 140 : 80, 0.86);
    return (
      <>
        <span className={`sv-caps sv-cover-pre${two ? ' is-two' : ''}`} style={size}>{two ? wholeWords(postcard) : postcard}</span>
        <Lettering as="span" className="mt-little">{t.king}</Lettering>
        <span className="mt-sailor">{t.savanna}</span>
        <span className="mt-sea" />
        <Img src={`${ART}/voilier`} className="sv-art mt-c-boat" first />
        <span className="sv-caps sv-copper mt-happy">{HAPPY[lang] ?? HAPPY.fr}</span>
        <span className="sv-caps sv-lure">{t.lure}</span>
        {guest ? <Lettering as="span" fixed className="sv-guest">{guest}</Lettering> : null}
      </>
    );
  },
  letterArt: (
    <>
      <Img src={`${ART}/phare`} className="sv-art mt-l-tower" />
      <Img src={`${ART}/voilier`} className="sv-art mt-l-boat" />
    </>
  ),
  road: <Img src={`${ART}/crabe`} className="mt-l-crab" />,
  programArt: <Img src={`${ART}/ancre`} className="sv-art mt-p-anchor" lazy />,
  // La coupe et la halla sont les mêmes dessins que ceux de la savane
  rowArt: ['/faire-part-savane/coupe', '/faire-part-savane/halla', `${ART}/ancre`, `${ART}/phare`],
  moreArt: <Img src={`${ART}/phare`} className="sv-art mt-m-tower" lazy />,
  replyArt: <Img src={`${ART}/crabe`} className="sv-art mt-r-crab" lazy />,
  preload: ['papier.webp', 'phare.webp', 'crabe.webp', 'vague.svg', 'bord.svg', 'cote.svg'].map((n) => `${ART}/${n}`),
};

export const MatelotTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={LOOK} />;
