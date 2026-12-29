/**
 * « Noisette » (style `faire-part-noisette`), réservé à la Brit Mila.
 * Reprend la maquette fournie : une enveloppe couleur noisette nouée d'un ruban ; on touche
 * le nœud, il s'envole, le rabat se lève et l'enveloppe descend, ce qui découvre l'invitation
 * (montgolfière, ballons, cheval à bascule), la matinée, le compte à rebours et la réponse
 * (le nounours).
 *
 * Les dessins (public/faire-part-noisette) ne contiennent aucun texte : tout ce qui est
 * écrit vient du site. Les cartes sont celles de « Petit roi de la savane »
 * (SavaneTemplate.tsx) ; ici, seulement l'habillage.
 * Styles : harpe.css, savane.css, puis noisette.css.
 */
import type { WeddingTemplateProps } from '../../types';
import { STYLE_NOISETTE } from '../../data/barMitsvaTexts';
import { Lettering } from './barMitsvaParts';
import { TUNE_NOISETTE } from './harpeSound';
import { BritMilaCards, Img, Spark } from './SavaneTemplate';
import type { BritMilaLook } from './SavaneTemplate';
import './noisette.css';

/** Places de la maquette : planche de 432 × 864, soit 100cqw × 200cqw */
const cqw = (n: number) => `${(n / 4.32).toFixed(2)}cqw`;

const Twinkle = ({ x, y, s, n }: { x: number; y: number; s: number; n: number }) => <Spark x={x / 4.32} y={y / 4.32} s={s} delay={-n / 1.95} />;

/**
 * L'enveloppe nouée d'un ruban, dans une couleur donnée : `ART` est le dossier de ses dessins.
 * Sert aussi à « Sauge » (SaugeTemplate.tsx), la même maquette en vert.
 */
export function ribbonLook(ART: string, own: Pick<BritMilaLook, 'style' | 'className' | 'ink' | 'paper' | 'cream'>): BritMilaLook {
  /** Un dessin centré en (x, y) ; `low` : compté depuis le bas de la carte, qui s'allonge avec son texte */
  const Art = ({ n, x, y, w, low = false, delay = 0, className = '', first = false, lazy = false }: { n: string; x: number; y: number; w: number; low?: boolean; delay?: number; className?: string; first?: boolean; lazy?: boolean }) => (
    <span className={`no-at ${className}`} style={{ left: `${(x / 4.32).toFixed(2)}%`, width: cqw(w), animationDelay: `${delay}s`, ['--late' as string]: `${delay}s`, ...(low ? { bottom: cqw(864 - y) } : { top: cqw(y) }) }} aria-hidden="true">
      <Img src={`${ART}/${n}`} className="no-img" w={418} first={first} lazy={lazy} />
    </span>
  );
  const Cloud = ({ b = 0, ...at }: { x: number; y: number; w: number; b?: number; low?: boolean; lazy?: boolean }) => <Art n="nuage" className="no-cloud" delay={-b / 0.48} {...at} />;

  return {
    variant: 'noisette',
    ...own,
    tune: TUNE_NOISETTE,
    titleInPhrase: true,
    words: {
      fr: {
        lure: 'Touchez le nœud pour ouvrir',
        open: 'Touchez le nœud pour ouvrir le faire-part.',
        kicker: 'Avec une immense joie',
        thanksFamily: 'vous invite à la\nBrit Mila\nde son petit garçon',
        thanksAlone: 'nous vous invitons à la\nBrit Mila\nde notre petit garçon',
      },
      he: {
        lure: 'געו בסרט כדי לפתוח',
        open: 'געו בסרט כדי לפתוח את ההזמנה.',
        kicker: 'בשמחה רבה',
        thanksFamily: 'שמחה להזמינכם לשמחת\nברית המילה\nשל בנה הקטן',
        thanksAlone: 'אנו שמחים להזמינכם לשמחת\nברית המילה\nשל בננו הקטן',
      },
      en: {
        lure: 'Tap the bow to open',
        open: 'Tap the bow to open the invitation.',
        kicker: 'With great joy',
        thanksParents: 'invite you to the\nBrit Milah\nof their baby boy',
        thanksFamily: 'invites you to the\nBrit Milah\nof their baby boy',
        thanksAlone: 'we invite you to the\nBrit Milah\nof our baby boy',
      },
    },
    split: false,
    cover: (t, guest) => (
      <>
        <span className="no-layer no-pocket">
          <Img src={`${ART}/poche`} w={1080} h={2160} className="hp-art" first />
          <Cloud x={365} y={658} w={109} />
          <Cloud x={59} y={666} w={90} b={4} />
          <Art n="cheval" className="no-horse" x={216} y={681} w={148} />
          <span className="sv-caps sv-lure">{t.lure}</span>
          {guest ? <Lettering as="span" fixed className="sv-guest">{guest}</Lettering> : null}
        </span>
        <span className="no-layer no-flap">
          <Img src={`${ART}/rabat`} w={1080} h={2160} className="hp-art" first />
          <Cloud x={161} y={187} w={115} />
          <Cloud x={293} y={124} w={94} b={5} />
          <Art n="montgolfiere" className="no-balloon is-cover" x={217} y={162} w={211} />
          <Twinkle x={127} y={96} s={1} n={1} />
          <Twinkle x={309} y={212} s={0.9} n={2} />
        </span>
        <Art n="noeud" className="no-tie" x={216} y={442} w={228} first />
      </>
    ),
    letterArt: (
      <>
        <span className="hp-he no-bsd" lang="he" dir="rtl">בס״ד</span>
        <Cloud x={64} y={239} w={119} b={1} />
        <Cloud x={298} y={131} w={92} b={3} />
        <Cloud x={405} y={527} w={108} b={5} />
        <Cloud x={38} y={570} w={97} b={4} />
        <Cloud x={366} y={762} w={123} b={6} low />
        <Art n="montgolfiere" className="no-balloon" x={73} y={153} w={164} />
        <Art n="ballons" className="no-bunch" x={366} y={216} w={174} />
        <Art n="noeud" className="no-bow is-letter" x={216} y={58} w={224} />
        <Twinkle x={207} y={200} s={1.08} n={1} />
        <Twinkle x={221} y={185} s={0.48} n={1} />
        <Twinkle x={174} y={158} s={0.74} n={2} />
        <Twinkle x={285} y={239} s={0.73} n={3} />
      </>
    ),
    road: <Art n="cheval" className="no-horse" x={97} y={763} w={160} low />,
    programDecor: (
      <>
        <Art n="noeud" x={216} y={47} w={172} lazy />
        <Cloud x={61} y={189} w={108} b={3} lazy />
        <Cloud x={371} y={172} w={111} lazy />
      </>
    ),
    programArt: <Art n="enveloppe" className="no-envelope" x={216} y={125} w={124} lazy />,
    rowArt: ['coupe', 'halla', 'ballons', 'cheval'].map((n) => `${ART}/${n}`),
    moreArt: (
      <>
        <Art n="noeud" x={216} y={46} w={162} lazy />
        <Cloud x={115} y={200} w={120} lazy />
        <Cloud x={330} y={180} w={106} b={2} lazy />
        <Art n="montgolfiere" className="no-balloon is-cover" x={216} y={176} w={170} lazy />
      </>
    ),
    replyArt: (
      <>
        <Art n="noeud" x={216} y={46} w={162} lazy />
        <Cloud x={115} y={210} w={141} lazy />
        <Cloud x={330} y={214} w={106} b={2} lazy />
        <Art n="nounours" className="no-bear" x={217} y={185} w={204} lazy />
        <Twinkle x={129} y={109} s={1.2} n={0} />
        <Twinkle x={307} y={126} s={1} n={3} />
        <Twinkle x={104} y={144} s={0.72} n={1} />
        <Cloud x={53} y={607} w={102} b={2} lazy />
        <Art n="ballons" className="no-bunch is-reply" x={369} y={626} w={100} lazy />
      </>
    ),
    preload: ['carte-haut', 'carte-milieu', 'carte-bas', 'ballons'].map((n) => `${ART}/${n}.webp`),
  };
}

const LOOK = ribbonLook('/faire-part-noisette', {
  style: STYLE_NOISETTE,
  className: 'no-root',
  ink: '#56331e',
  paper: '#f3ebdf',
  cream: '#fff8ee',
});

export const NoisetteTemplate = (props: WeddingTemplateProps) => <BritMilaCards {...props} look={LOOK} />;
