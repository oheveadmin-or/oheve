import type { SiteLanguage } from '../types';
import type { WeddingTemplateComponent } from '../types';
import type { WeddingTheme } from '../types';

import { HebrewElegantTemplate } from '@guest/wedding-sites/templates/HebrewElegantTemplate';
import { UniversalTemplate } from '@guest/wedding-sites/templates/UniversalTemplate';
import { EditorialCardsTemplate } from '@guest/wedding-sites/templates/EditorialCardsTemplate';
import { StripesEditorialTemplate } from '@guest/wedding-sites/templates/StripesEditorialTemplate';
import { VoileIvoireTemplate } from '@guest/wedding-sites/templates/VoileIvoireTemplate';
import { InvitationTemplate } from '@guest/wedding-sites/templates/InvitationTemplate';
import { isFairePart } from '@guest/wedding-sites/themes/fairePart';
import { FairePartTemplate } from '@guest/wedding-sites/templates/fairePart/FairePartTemplate';
import { EscalierTemplate } from '@guest/wedding-sites/templates/fairePart/EscalierTemplate';
import { ChateauTemplate } from '@guest/wedding-sites/templates/fairePart/ChateauTemplate';
import { LettreTemplate } from '@guest/wedding-sites/templates/fairePart/LettreTemplate';
import { LysTemplate } from '@guest/wedding-sites/templates/fairePart/LysTemplate';
import { JerusalemTemplate } from '@guest/wedding-sites/templates/fairePart/JerusalemTemplate';
import { PapillonTemplate } from '@guest/wedding-sites/templates/fairePart/PapillonTemplate';
import { AquarelleTemplate } from '@guest/wedding-sites/templates/AquarelleTemplate';
import { NacreTemplate } from '@guest/wedding-sites/templates/NacreTemplate';
import { TulipeTemplate } from '@guest/wedding-sites/templates/TulipeTemplate';
import { SceauTemplate } from '@guest/wedding-sites/templates/SceauTemplate';
import { OrchideeTemplate } from '@guest/wedding-sites/templates/OrchideeTemplate';
import { LibelluleTemplate } from '@guest/wedding-sites/templates/fairePart/LibelluleTemplate';
import { GrenatTemplate } from '@guest/wedding-sites/templates/GrenatTemplate';
import { HarpeTemplate } from '@guest/wedding-sites/templates/fairePart/HarpeTemplate';
import { SeptCentSoixanteDixTemplate } from '@guest/wedding-sites/templates/fairePart/SeptCentSoixanteDixTemplate';
import { SoleilTemplate } from '@guest/wedding-sites/templates/fairePart/SoleilTemplate';
import { BasketTemplate } from '@guest/wedding-sites/templates/fairePart/BasketTemplate';
import { PoloTemplate } from '@guest/wedding-sites/templates/fairePart/PoloTemplate';
import { CirqueTemplate } from '@guest/wedding-sites/templates/fairePart/CirqueTemplate';
import { SavaneTemplate } from '@guest/wedding-sites/templates/fairePart/SavaneTemplate';
import { DolceVitaTemplate } from '@guest/wedding-sites/templates/fairePart/DolceVitaTemplate';
import { MatelotTemplate } from '@guest/wedding-sites/templates/fairePart/MatelotTemplate';
import { LuneTemplate } from '@guest/wedding-sites/templates/fairePart/LuneTemplate';
import { NoisetteTemplate } from '@guest/wedding-sites/templates/fairePart/NoisetteTemplate';
import { SaugeTemplate } from '@guest/wedding-sites/templates/fairePart/SaugeTemplate';
import { TaxiTemplate } from '@guest/wedding-sites/templates/fairePart/TaxiTemplate';
import { FlammeTemplate } from '@guest/wedding-sites/templates/fairePart/FlammeTemplate';
import { isAnimatedInvitation } from '@guest/wedding-sites/themes/InvitationTheme';

// Legacy templates — kept for sites created before the UniversalTemplate system
import { ArtDecoTemplate } from '@guest/wedding-sites/templates/ArtDecoTemplate';
import { BohoTemplate } from '@guest/wedding-sites/templates/BohoTemplate';
import { ClassicElegantTemplate } from '@guest/wedding-sites/templates/ClassicElegantTemplate';
import { LuxuryDarkTemplate } from '@guest/wedding-sites/templates/LuxuryDarkTemplate';
import { ModernMinimalTemplate } from '@guest/wedding-sites/templates/ModernMinimalTemplate';
import { OrientalRoyalTemplate } from '@guest/wedding-sites/templates/OrientalRoyalTemplate';
import { RomanticFloralTemplate } from '@guest/wedding-sites/templates/RomanticFloralTemplate';
import { TelAvivTemplate } from '@guest/wedding-sites/templates/TelAvivTemplate';

/**
 * Route a site to its template component.
 *
 * Sites that already have `theme.heroStyle` set are "v2" sites — they use
 * the UniversalTemplate which renders based on the full theme config.
 *
 * Sites without `heroStyle` are legacy sites — we keep their original template
 * for backwards compatibility.
 */
export function getTemplateByTheme(
  theme: WeddingTheme,
  language: SiteLanguage
): WeddingTemplateComponent {
  // L'Invitation animée (ivoire ou Bar Mitsva) a ses propres textes hébreux et
  // gère le RTL : elle garde son déroulé (carte → enveloppe → pages) en hébreu.
  if (theme && isAnimatedInvitation(theme.style)) return InvitationTemplate;
  // Faire-part Aquarelle : gère lui-même l'hébreu (bouton עברית) et son accueil
  if (theme?.style === 'invitation-aquarelle') return AquarelleTemplate;
  // Un Fil de Nacre : gère lui-même l'hébreu et son enveloppe
  if (theme?.style === 'faire-part-nacre') return NacreTemplate;
  // La Tulipe (Bat Mitsva) : gère lui-même l'hébreu et son ouverture à la tulipe
  if (theme?.style === 'faire-part-tulipe') return TulipeTemplate;
  // Le Sceau de Cire (Bat Mitsva) : même principe, ouverture au ruban et au sceau
  if (theme?.style === 'faire-part-sceau') return SceauTemplate;
  // L'Orchidée (Bat Mitsva) : enveloppe au ruban, douze bougies à souffler
  if (theme?.style === 'faire-part-orchidee') return OrchideeTemplate;
  // La Libellule (Bat Mitsva) : gère lui-même l'hébreu et sa carte à la libellule
  if (theme?.style === 'faire-part-libellule') return LibelluleTemplate;
  // La Lettre Grenat (Bat Mitsva) : enveloppe grenat au sceau, capsule du temps
  if (theme?.style === 'faire-part-grenat') return GrenatTemplate;
  // La Harpe de David (Bar Mitsva) : gère lui-même l'hébreu et ses cartons
  if (theme?.style === 'faire-part-harpe') return HarpeTemplate;
  // Le 770 (Bar Mitsva) : gère lui-même l'hébreu et sa carte au médaillon
  if (theme?.style === 'faire-part-770') return SeptCentSoixanteDixTemplate;
  // La Flamme (Bar Mitsva) : gère elle-même l'hébreu et sa carte fleurie
  if (theme?.style === 'faire-part-flamme') return FlammeTemplate;
  // Le Soleil (Coupe de cheveux) : gère lui-même l'hébreu et son lever de soleil
  if (theme?.style === 'faire-part-soleil') return SoleilTemplate;
  // Le Billet de Match (Coupe de cheveux) : gère lui-même l'hébreu et son talon à détacher
  if (theme?.style === 'faire-part-basket') return BasketTemplate;
  // Le Taxi Jaune (Coupe de cheveux) : gère lui-même l'hébreu et le départ du taxi
  if (theme?.style === 'faire-part-taxi') return TaxiTemplate;
  // Le Polo (Coupe de cheveux) : gère lui-même l'hébreu et son enveloppe au médaillon
  if (theme?.style === 'faire-part-polo') return PoloTemplate;
  // Petit roi de la savane (Brit Mila) : gère lui-même l'hébreu et sa couverture au lionceau
  if (theme?.style === 'faire-part-savane') return SavaneTemplate;
  // Le petit cirque (Brit Mila) : gère lui-même l'hébreu et son chapiteau
  if (theme?.style === 'faire-part-cirque') return CirqueTemplate;
  // Dolce vita (Brit Mila) : mêmes cartes, couverture aux citrons
  if (theme?.style === 'faire-part-dolce-vita') return DolceVitaTemplate;
  // Petit matelot (Brit Mila) : mêmes cartes, carte postale au voilier
  if (theme?.style === 'faire-part-matelot') return MatelotTemplate;
  // Au clair de la lune (Brit Mila) : même déroulé, couverture à la lune
  if (theme?.style === 'faire-part-lune') return LuneTemplate;
  // Noisette (Brit Mila) : même déroulé, enveloppe nouée d'un ruban
  if (theme?.style === 'faire-part-noisette') return NoisetteTemplate;
  // Sauge (Brit Mila) : Noisette en vert
  if (theme?.style === 'faire-part-sauge') return SaugeTemplate;
  // Les portes de Jérusalem : gère lui-même l'hébreu et sa porte
  if (theme?.style === 'faire-part-jerusalem') return JerusalemTemplate;
  // Le Grand Escalier : gère lui-même l'hébreu et son enveloppe
  if (theme?.style === 'faire-part-escalier') return EscalierTemplate;
  // Les Portes du Château : gère lui-même l'hébreu et ses battants
  if (theme?.style === 'faire-part-chateau') return ChateauTemplate;
  // Lettre grenat : gère lui-même l'hébreu et son enveloppe
  if (theme?.style === 'faire-part-lettre') return LettreTemplate;
  // Le Jardin des Lys : gère lui-même l'hébreu et ses battants fleuris
  if (theme?.style === 'faire-part-lys') return LysTemplate;
  // Le Papillon (Bat Mitsva) : gère lui-même l'hébreu et son enveloppe
  if (theme?.style === 'faire-part-papillon') return PapillonTemplate;

  // Faire-part Oheve : gèrent eux-mêmes l'hébreu
  if (isFairePart(theme?.style)) return FairePartTemplate;

  // Hebrew always uses the dedicated RTL template
  if (language === 'he') return HebrewElegantTemplate;

  // Guard: theme can be null if DB row was created before theme column existed
  if (!theme) return ClassicElegantTemplate;

  // Standalone templates — routed by style id before the heroStyle catch-all
  if (theme.style === 'stripes-editorial') return StripesEditorialTemplate;
  if (theme.style === 'editorial-cards') return EditorialCardsTemplate;
  if (theme.style === 'voile-ivoire') return VoileIvoireTemplate;
  if (isAnimatedInvitation(theme.style)) return InvitationTemplate;

  // v2 sites: heroStyle is set → use the new universal template
  if (theme.heroStyle) return UniversalTemplate;

  // v1 legacy routing (unchanged for old sites)
  if (theme.ambiance === 'religieux') return ClassicElegantTemplate;

  switch (theme.style) {
    // Vintage blue always uses UniversalTemplate (handles isVintage check internally)
    case 'vintage-blue':
      return UniversalTemplate;

    case 'luxury':
    case 'celestial':
    case 'dark-romance':
      return LuxuryDarkTemplate;

    case 'art-deco':
    case 'black-tie':
    case 'navy-gold':
    case 'gold-leaf':
    case 'ivory-lace':
    case 'midnight-blue':
    case 'emerald-luxury':
      return ArtDecoTemplate;

    case 'boho':
    case 'rustic-chic':
    case 'garden-party':
    case 'tropical':
    case 'desert-sunset':
    case 'marrakech':
      return BohoTemplate;

    case 'tel-aviv':
    case 'nordic-minimal':
      return TelAvivTemplate;

    case 'romantic':
    case 'floral':
    case 'english-garden':
    case 'parisian':
    case 'vintage-rose':
    case 'cherry-blossom':
      return RomanticFloralTemplate;

    case 'oriental':
    case 'royal':
    case 'sephardic':
      return OrientalRoyalTemplate;

    case 'modern':
    case 'minimal':
    case 'minimal-white':
    case 'mediterranean':
      return ModernMinimalTemplate;

    case 'classic':
    case 'provence':
    default:
      return ClassicElegantTemplate;
  }
}
