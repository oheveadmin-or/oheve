/**
 * ThemePicker — page de sélection de thème en grille de cartes carrées.
 * Affiché AVANT le builder complet : le client choisit son univers visuel
 * d'un seul clic, puis accède aux options de personnalisation.
 */
import { useState } from 'react';
import type { ThemePreset } from '../data/weddingThemes';
import { STYLE_PRESETS } from '../data/weddingThemes';
import { invitationTokens, isAnimatedInvitation } from '../themes/InvitationTheme';
import { isFairePart } from '../themes/fairePart';
import { isWeddingEvent, normalizeEventType } from '../utils/eventType';
import { GardenFrame, INVITATION_PARTS_CSS, TefillinArt } from '../templates/invitationParts';
import type { WeddingTheme } from '../types';

type Props = {
  onSelect: (preset: ThemePreset) => void;
  /** Preset déjà actif (si édition d'un site existant) */
  currentStyleId?: string;
  /** Site déjà enregistré : présélectionne son thème tel quel. */
  isExisting?: boolean;
  /** Événement du site : le décor tefillin n'est proposé qu'aux Bar Mitsva */
  eventType?: string;
  /** Retour au site en cours sans changer de thème (absent : pas de bouton) */
  onBack?: () => void;
  backLabel?: string;
};

/** Génère un dégradé représentatif à partir de la couleur principale + fond */
function ThemeCardSwatch({ bg, primary, secondary }: { bg: string; primary: string; secondary: string }) {
  return (
    <div
      style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '12px 12px 0 0',
      }}
    >
      {/* Fond */}
      <div style={{ position: 'absolute', inset: 0, background: bg }} />

      {/* Bloc couleur principale */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '52%',
          background: primary,
          opacity: 0.88,
        }}
      />

      {/* Accent secondaire */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: '35%',
          height: '35%',
          background: secondary,
          opacity: 0.7,
        }}
      />

      {/* Cercle décoratif représentant le monogramme */}
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -62%)',
          width: 36,
          height: 36,
          borderRadius: '50%',
          border: `2px solid ${primary}`,
          background: bg,
          opacity: 0.9,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: '50%',
            background: primary,
            opacity: 0.4,
          }}
        />
      </div>

      {/* Deux lignes simulant du texte */}
      <div
        style={{
          position: 'absolute',
          bottom: '46%',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          width: '70%',
        }}
      >
        <div style={{ height: 4, width: '90%', borderRadius: 2, background: primary, opacity: 0.35 }} />
        <div style={{ height: 3, width: '60%', borderRadius: 2, background: primary, opacity: 0.2 }} />
      </div>
    </div>
  );
}

/**
 * Vraie image du modèle (haut du site, prénoms d'exemple), une par événement :
 * /apercus-themes/<événement>/<thème>.webp. Si l'image manque, on essaie celle
 * du mariage, puis on garde les blocs de couleur.
 */
function ThemeApercu({ presetId, eventType, fallback, style }: { presetId: string; eventType?: string; fallback: React.ReactNode; style?: React.CSSProperties }) {
  const ev = normalizeEventType(eventType);
  const [step, setStep] = useState(0);
  const src = step === 0 ? `/apercus-themes/${ev}/${presetId}.webp` : step === 1 && ev !== 'mariage' ? `/apercus-themes/mariage/${presetId}.webp` : null;
  if (!src) return <>{fallback}</>;
  return (
    <img
      key={src}
      src={src}
      alt=""
      width={480}
      height={640}
      loading="lazy"
      onError={() => setStep((n) => (n === 0 && ev !== 'mariage' ? 1 : 2))}
      style={{ display: 'block', width: '100%', height: 'auto', objectFit: 'cover', objectPosition: 'top', ...style }}
    />
  );
}

function ThemeCard({
  preset,
  selected,
  onClick,
  eventType,
}: {
  preset: ThemePreset;
  selected: boolean;
  onClick: () => void;
  eventType?: string;
}) {
  const [hovered, setHovered] = useState(false);
  const isVintage = preset.id === 'vintage-blue';
  const bg = preset.theme.backgroundColor ?? '#faf7f2';
  const primary = preset.theme.primaryColor ?? '#5b4636';
  const secondary = preset.theme.secondaryColor ?? '#c9a962';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 14,
        border: selected
          ? `3px solid ${primary}`
          : hovered
          ? `2px solid ${primary}66`
          : '2px solid #e5e0d8',
        background: '#fff',
        overflow: 'hidden',
        cursor: 'pointer',
        transform: hovered && !selected ? 'translateY(-3px)' : 'none',
        boxShadow: selected
          ? `0 0 0 4px ${primary}26, 0 6px 24px ${primary}22`
          : hovered
          ? '0 6px 20px rgba(0,0,0,0.10)'
          : '0 2px 8px rgba(0,0,0,0.06)',
        transition: 'box-shadow 0.18s, border-color 0.18s, transform 0.18s',
        position: 'relative',
      }}
    >
      {/* Badge Vintage Bleu */}
      {isVintage && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            zIndex: 2,
            background: primary,
            color: '#fff',
            fontSize: '0.55rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            padding: '2px 6px',
            borderRadius: 20,
          }}
        >
          ✦ Premium
        </div>
      )}

      {/* Check sélectionné */}
      {selected && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            left: 8,
            zIndex: 2,
            width: 22,
            height: 22,
            borderRadius: '50%',
            background: primary,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="11" height="8" viewBox="0 0 11 8" fill="none">
            <path d="M1 3.5L4.2 7L10 1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )}

      {/* Aperçu réel du modèle (blocs de couleur si l'image manque) */}
      <ThemeApercu
        presetId={preset.id}
        eventType={eventType}
        style={{ aspectRatio: '3 / 4' }}
        fallback={<div style={{ display: 'flex', aspectRatio: '3 / 4' }}><ThemeCardSwatch bg={bg} primary={primary} secondary={secondary} /></div>}
      />

      {/* Label zone */}
      <div
        style={{
          padding: '8px 10px 10px',
          background: '#fff',
        }}
      >
        <div
          style={{
            fontFamily: "'Fraunces', Georgia, serif",
            fontSize: '0.88rem',
            fontWeight: 700,
            color: '#1e1e1e',
            lineHeight: 1.2,
            marginBottom: 2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {preset.label.replace('✦ ', '')}
        </div>
        <div
          style={{
            fontSize: '0.62rem',
            color: '#888',
            lineHeight: 1.3,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {preset.description}
        </div>
      </div>
    </div>
  );
}

/** Carte large de l'Invitation animée : modèle clé en main, peu personnalisable */
function AnimatedInvitationCard({ preset, selected, onClick, eventType }: { preset: ThemePreset; selected: boolean; onClick: () => void; eventType?: string }) {
  const bg = preset.theme.backgroundColor ?? '#FFF9F2';
  const primary = preset.theme.primaryColor ?? '#A88D70';
  const secondary = preset.theme.secondaryColor ?? '#C9B79F';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'stretch',
        textAlign: 'start',
        padding: 0,
        borderRadius: 14,
        overflow: 'hidden',
        cursor: 'pointer',
        background: '#fff',
        border: `2px solid ${selected ? primary : 'transparent'}`,
        boxShadow: selected ? `0 0 0 3px ${primary}33, 0 8px 22px -12px rgba(0,0,0,0.25)` : '0 2px 10px rgba(0,0,0,0.07)',
        transition: 'box-shadow 0.18s, border-color 0.18s',
        position: 'relative',
        fontFamily: 'inherit',
      }}
    >
      {selected && (
        <span style={{ position: 'absolute', top: 8, left: 8, zIndex: 2, width: 22, height: 22, borderRadius: '50%', background: primary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="11" height="8" viewBox="0 0 11 8" fill="none">
            <path d="M1 3.5L4.2 7L10 1" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      <div style={{ width: 'min(34%, 190px)', flexShrink: 0, display: 'flex', minHeight: 112, borderRadius: 0, overflow: 'hidden' }}>
        {preset.id === 'invitation-tefillin' ? (
          <span style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
            <TefillinArt uid="picker" top style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
          </span>
        ) : preset.id === 'invitation-jardin' ? (
          <span style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
            <style>{INVITATION_PARTS_CSS}</style>
            <GardenFrame tk={invitationTokens(preset.theme as WeddingTheme)} logo="אש" style={{ position: 'absolute', inset: 0 }} />
          </span>
        ) : preset.id === 'invitation-papillons' || preset.id === 'invitation-eucalyptus' || preset.id === 'invitation-pivoines' ? (
          <span style={{ position: 'relative', flex: 1, overflow: 'hidden', background: preset.id === 'invitation-papillons' ? '#230E2F' : preset.id === 'invitation-pivoines' ? '#F4EBE4' : '#F3EEE2' }}>
            <img src={`/${preset.id}/top.jpg`} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }} />
          </span>
        ) : (
          <span style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', background: bg }}>
            <ThemeApercu
              presetId={preset.id}
              eventType={eventType}
              style={{ position: 'absolute', inset: 0, height: '100%' }}
              fallback={<ThemeCardSwatch bg={bg} primary={primary} secondary={secondary} />}
            />
          </span>
        )}
      </div>
      <div style={{ padding: '0.85rem 1rem', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 4 }}>
        <span style={{ fontFamily: "'Fraunces', Georgia, serif", fontSize: '1rem', fontWeight: 700, color: '#1e1e1e' }}>
          {preset.label.replace('✦ ', '')}
        </span>
        <span style={{ fontSize: '0.74rem', color: '#6f665c', lineHeight: 1.45 }}>
          {preset.id === 'invitation-tefillin'
            ? "Le même déroulé que l'Invitation animée, sur un fond bordeaux avec des tefillin et leurs lanières."
            : preset.id === 'invitation-papillons'
            ? "Le même déroulé que l'Invitation animée, sur un fond violet encadré de paillettes d'or et de papillons."
            : preset.id === 'invitation-eucalyptus'
            ? "Le même déroulé que l'Invitation animée, sur un papier ivoire avec une arche dorée, l'étoile de David et de l'eucalyptus."
            : preset.id === 'invitation-jardin'
            ? "Le même déroulé que l'Invitation animée, dans une bordure de fleurs bleues et roses, avec votre logo en lettres hébraïques (אש) en haut et en filigrane."
            : preset.id === 'invitation-pivoines'
            ? "Le même déroulé que l'Invitation animée, sur un papier rosé avec une arche dorée et des bouquets de pivoines bordeaux."
            : "Carte au nom de l'invité qui s'ouvre en enveloppe, une page par événement et la réponse intégrée."}
        </span>
        <span style={{ fontSize: '0.68rem', color: '#9a8f83', lineHeight: 1.4 }}>
          Modèle clé en main : décor et couleurs fixes, moins personnalisable que les thèmes ci-dessus.
        </span>
      </div>
    </button>
  );
}

/** Titre de section entre deux filets */
function PickerDivider({ children }: { children: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', marginBottom: '0.9rem' }}>
      <span style={{ flex: 1, height: 1, background: '#e2dacd' }} />
      <span style={{ fontFamily: "'Fraunces', Georgia, serif", fontSize: '1.05rem', fontWeight: 600, color: '#2c2416', letterSpacing: '0.03em' }}>{children}</span>
      <span style={{ flex: 1, height: 1, background: '#e2dacd' }} />
    </div>
  );
}

/** Faire-part Oheve : vignette du modèle, mise en page et couleurs fixes */
function FairePartCard({ preset, selected, onClick, lavender = false }: { preset: ThemePreset; selected: boolean; onClick: () => void; lavender?: boolean }) {
  const primary = lavender ? '#5a4475' : preset.theme.primaryColor ?? '#343630';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      style={{
        display: 'flex', flexDirection: 'column', padding: 0, textAlign: 'start', font: 'inherit', cursor: 'pointer',
        borderRadius: 14, overflow: 'hidden', background: '#fff',
        border: selected ? `3px solid ${primary}` : '2px solid #e5e0d8',
        boxShadow: selected ? `0 6px 20px ${primary}33` : '0 2px 8px rgba(0,0,0,0.05)',
      }}
    >
      {/* Bat Mitsva : le modèle s'affiche en lavande, l'aperçu suit la même teinte */}
      <img src={`/faire-part-oheve/apercu-${preset.id}.webp`} alt="" width={390} height={520} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '3 / 4', objectFit: 'cover', objectPosition: 'top', filter: lavender ? 'hue-rotate(262deg)' : undefined }} />
      <span style={{ padding: '8px 10px 11px', display: 'block' }}>
        <span style={{ display: 'block', fontFamily: "'Fraunces', Georgia, serif", fontSize: '0.9rem', fontWeight: 700, color: '#1e1e1e', lineHeight: 1.2 }}>{preset.label}</span>
        <span style={{ display: 'block', marginTop: 4, fontSize: '0.68rem', color: '#6f665c', lineHeight: 1.4 }}>{preset.description}</span>
      </span>
    </button>
  );
}

export function ThemePicker({ onSelect, currentStyleId, isExisting = false, eventType, onBack, backLabel = '← Retour à mon site' }: Props) {
  // Par défaut : vintage-blue si aucun style existant, sinon le style du site en cours d'édition
  // (« classic » est aussi le style par défaut d'un site neuf : on ne le garde
  // que pour un site existant, sinon « Commencer » basculait son site Classique
  // en Vintage Bleu.)
  const [selected, setSelected] = useState<string>(
    currentStyleId && (isExisting || currentStyleId !== 'classic') ? currentStyleId : 'vintage-blue'
  );

  const chosen = STYLE_PRESETS.find((p) => p.id === selected) ?? STYLE_PRESETS[0];
  // Les thèmes personnalisables d'abord ; l'Invitation animée (décor et couleurs
  // fixes) est présentée à part, en dessous, comme un autre style.
  const customizable = STYLE_PRESETS.filter((p) => !isAnimatedInvitation(p.id) && !isFairePart(p.id))
    // Faire-part Aquarelle : mariage et Bat Mitsva
    .filter((p) => p.id !== 'invitation-aquarelle' || isWeddingEvent(eventType) || eventType === 'bat_mitsva' || currentStyleId === 'invitation-aquarelle');
  // Décor tefillin : pour une Bar Mitsva (ou un site qui l'utilise déjà), présenté en premier
  const showTefillin = eventType === 'bar_mitsva' || currentStyleId === 'invitation-tefillin';
  // Décor papillons : pour une Bat Mitsva, juste en dessous de l'Invitation animée
  const showPapillons = eventType === 'bat_mitsva' || currentStyleId === 'invitation-papillons';
  const animatedList = (showTefillin ? ['invitation-tefillin', 'invitation-animee'] : ['invitation-animee'])
    .concat(showPapillons ? ['invitation-papillons'] : [])
    // Décor eucalyptus (arche dorée) : mariage, Bat Mitsva et Brit Mila, juste
    // en dessous de l'Invitation animée (pas pour une Bar Mitsva : tefillin)
    .concat(eventType !== 'bar_mitsva' || currentStyleId === 'invitation-eucalyptus' ? ['invitation-eucalyptus'] : [])
    // Décor pivoines bordeaux : mariage et Bat Mitsva
    .concat(isWeddingEvent(eventType) || eventType === 'bat_mitsva' || currentStyleId === 'invitation-pivoines' ? ['invitation-pivoines'] : [])
    // Décor jardin bleu (logo hébreu) : retiré du choix (déc. 2026). Montré
    // seulement à un site qui l'utilise déjà, pour qu'il garde son modèle.
    .concat(currentStyleId === 'invitation-jardin' ? ['invitation-jardin'] : [])
    .map((id) => STYLE_PRESETS.find((p) => p.id === id))
    .filter((p): p is ThemePreset => Boolean(p));
  const animated = animatedList[0];
  // Faire-part Oheve (houppa, deux familles…) : mariage, ou site qui en utilise déjà un.
  // « La Tulipe », « Le Sceau de Cire », « L’Orchidée », « La Libellule » et « Le Papillon » sont faits pour la Bat Mitsva : proposés aux Bat Mitsva seulement.
  // « Un Fil de Nacre » n'est plus proposé aux Bat Mitsva ; un site de Bat Mitsva qui l'utilise déjà le garde, en lavande.
  const BAT_MITSVA_ONLY = new Set(['faire-part-tulipe', 'faire-part-sceau', 'faire-part-orchidee', 'faire-part-libellule', 'faire-part-papillon']);
  // « La Harpe de David », « Le 770 » et « La Flamme » : Bar Mitsva seulement.
  const BAR_MITSVA_ONLY = new Set(['faire-part-harpe', 'faire-part-770', 'faire-part-flamme']);
  // « Le Soleil » et « Le Billet de Match » : Coupe de cheveux (Halaké) seulement.
  const HALAKE_ONLY = new Set(['faire-part-soleil', 'faire-part-basket']);
  const faireParts = STYLE_PRESETS.filter((p) => isFairePart(p.id) && (
    currentStyleId === p.id
    || (HALAKE_ONLY.has(p.id) ? eventType === 'halake' : BAR_MITSVA_ONLY.has(p.id) ? eventType === 'bar_mitsva' : BAT_MITSVA_ONLY.has(p.id)
      ? eventType === 'bat_mitsva'
      : isWeddingEvent(eventType))
  ));

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(160deg, #f9f7f4 0%, #f2ede5 100%)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* En-tête */}
      <header
        style={{
          padding: `${onBack ? '3.9rem' : '2.8rem'} 1.5rem 1.6rem`,
          textAlign: 'center',
          position: 'relative',
        }}
      >
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            style={{
              position: 'absolute',
              top: '1rem',
              insetInlineStart: '1.2rem',
              background: '#fff',
              border: '1px solid #e2dbd0',
              borderRadius: 999,
              padding: '0.45rem 0.95rem',
              fontSize: '0.88rem',
              color: '#343630',
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
            }}
          >
            {backLabel}
          </button>
        ) : null}
        <div
          style={{
            fontFamily: "'Fraunces', Georgia, serif",
            fontSize: 'clamp(1.7rem, 4vw, 2.4rem)',
            fontWeight: 600,
            color: '#2c2416',
            letterSpacing: '0.04em',
            marginBottom: '0.5rem',
          }}
        >
          Choisissez votre thème
        </div>
        <p
          style={{
            color: '#7a6e63',
            fontSize: '0.92rem',
            maxWidth: 420,
            margin: '0 auto',
            lineHeight: 1.6,
          }}
        >
          Sélectionnez un univers visuel — vous pourrez personnaliser les couleurs et la mise en page à l'étape suivante.
        </p>
      </header>

      {/* Grille de cartes */}
      <div
        style={{
          flex: 1,
          maxWidth: 960,
          width: '100%',
          margin: '0 auto',
          padding: '0 1rem 6rem',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.85rem',
            maxWidth: 760,
            margin: '0 auto',
          }}
        >
          {customizable.map((preset) => (
            <ThemeCard
              key={preset.id}
              preset={preset}
              selected={selected === preset.id}
              onClick={() => setSelected(preset.id)}
              eventType={eventType}
            />
          ))}
        </div>

        {faireParts.length ? (
          <div style={{ maxWidth: 760, margin: '2.4rem auto 0' }}>
            <PickerDivider>Les faire-part Oheve</PickerDivider>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.85rem' }}>
              {faireParts.map((p) => (
                <FairePartCard key={p.id} preset={p} selected={selected === p.id} onClick={() => setSelected(p.id)} lavender={eventType === 'bat_mitsva' && p.id === 'faire-part-nacre'} />
              ))}
            </div>
          </div>
        ) : null}

        {animated ? (
          <div style={{ maxWidth: 760, margin: '2.4rem auto 0' }}>
            <PickerDivider>Un autre style</PickerDivider>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {animatedList.map((p) => (
                <AnimatedInvitationCard key={p.id} preset={p} selected={selected === p.id} onClick={() => setSelected(p.id)} eventType={eventType} />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Barre de sélection fixe en bas */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          padding: '1rem 1.5rem',
          background: 'rgba(250,248,244,0.96)',
          backdropFilter: 'blur(12px)',
          borderTop: '1px solid #e5dfd5',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          zIndex: 100,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
          {/* Mini swatch */}
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 8,
              flexShrink: 0,
              background: `linear-gradient(135deg, ${chosen.theme.backgroundColor ?? '#faf7f2'} 50%, ${chosen.theme.primaryColor ?? '#5b4636'} 50%)`,
              border: '1.5px solid rgba(0,0,0,0.08)',
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontFamily: "'Fraunces', Georgia, serif",
                fontWeight: 700,
                fontSize: '1rem',
                color: '#1e1e1e',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {chosen.label.replace('✦ ', '')}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#8a7d72', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{chosen.description}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelect(chosen)}
          style={{
            flexShrink: 0,
            padding: '0.7rem 2rem',
            background: chosen.theme.primaryColor ?? '#5b4636',
            color: '#fff',
            border: 'none',
            borderRadius: 50,
            fontFamily: "'Fraunces', Georgia, serif",
            fontSize: '1rem',
            fontWeight: 600,
            letterSpacing: '0.04em',
            cursor: 'pointer',
            boxShadow: `0 4px 16px ${(chosen.theme.primaryColor ?? '#5b4636')}44`,
            transition: 'opacity 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.88')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          Commencer →
        </button>
      </div>
    </div>
  );
}

export default ThemePicker;
