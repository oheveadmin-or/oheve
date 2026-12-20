/**
 * ThemePicker — page de sélection de thème en grille de cartes carrées.
 * Affiché AVANT le builder complet : le client choisit son univers visuel
 * d'un seul clic, puis accède aux options de personnalisation.
 */
import { useState } from 'react';
import type { ThemePreset } from '../data/weddingThemes';
import { STYLE_PRESETS } from '../data/weddingThemes';
import { isAnimatedInvitation } from '../themes/InvitationTheme';
import { isFairePart } from '../themes/fairePart';
import { isWeddingEvent, normalizeEventType } from '../utils/eventType';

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

/** Faire-part Oheve et Invitations animées : vignette du modèle, mise en page et couleurs fixes */
function FairePartCard({ preset, selected, onClick, eventType, lavender = false }: { preset: ThemePreset; selected: boolean; onClick: () => void; eventType?: string; lavender?: boolean }) {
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
      {isFairePart(preset.id) ? (
        // Bat Mitsva : le modèle s'affiche en lavande, l'aperçu suit la même teinte
        <img src={`/faire-part-oheve/apercu-${preset.id}.webp`} alt="" width={390} height={520} loading="lazy" style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '3 / 4', objectFit: 'cover', objectPosition: 'top', filter: lavender ? 'hue-rotate(262deg)' : undefined }} />
      ) : (
        <ThemeApercu
          presetId={preset.id}
          eventType={eventType}
          style={{ aspectRatio: '3 / 4' }}
          fallback={<span style={{ display: 'flex', aspectRatio: '3 / 4' }}><ThemeCardSwatch bg={preset.theme.backgroundColor ?? '#faf7f2'} primary={primary} secondary={preset.theme.secondaryColor ?? '#c9a962'} /></span>}
        />
      )}
      <span style={{ padding: '8px 10px 11px', display: 'block' }}>
        <span style={{ display: 'block', fontFamily: "'Fraunces', Georgia, serif", fontSize: '0.9rem', fontWeight: 700, color: '#1e1e1e', lineHeight: 1.2 }}>{preset.label.replace('✦ ', '')}</span>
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
  // Thèmes de base (couleurs, polices et mise en page au choix) : présentés en bas de la page
  const customizable = STYLE_PRESETS.filter((p) => !isAnimatedInvitation(p.id) && !isFairePart(p.id) && p.id !== 'invitation-aquarelle');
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
    // Faire-part Aquarelle : mariage et Bat Mitsva
    .concat(isWeddingEvent(eventType) || eventType === 'bat_mitsva' || currentStyleId === 'invitation-aquarelle' ? ['invitation-aquarelle'] : [])
    .map((id) => STYLE_PRESETS.find((p) => p.id === id))
    .filter((p): p is ThemePreset => Boolean(p));
  // Faire-part Oheve (houppa, deux familles…) : mariage, ou site qui en utilise déjà un.
  // « La Tulipe », « Le Sceau de Cire », « L’Orchidée », « La Libellule » et « Le Papillon » sont faits pour la Bat Mitsva : proposés aux Bat Mitsva seulement.
  // « Un Fil de Nacre » n'est plus proposé aux Bat Mitsva ; un site de Bat Mitsva qui l'utilise déjà le garde, en lavande.
  const BAT_MITSVA_ONLY = new Set(['faire-part-tulipe', 'faire-part-sceau', 'faire-part-orchidee', 'faire-part-libellule', 'faire-part-papillon']);
  // « La Harpe de David », « Le 770 » et « La Flamme » : Bar Mitsva seulement.
  const BAR_MITSVA_ONLY = new Set(['faire-part-harpe', 'faire-part-770', 'faire-part-flamme']);
  // « Le Soleil », « Le Billet de Match » et « Le Taxi Jaune » : Coupe de cheveux (Halaké) seulement.
  const HALAKE_ONLY = new Set(['faire-part-soleil', 'faire-part-basket', 'faire-part-taxi']);
  const faireParts = STYLE_PRESETS.filter((p) => isFairePart(p.id) && (
    currentStyleId === p.id
    || (HALAKE_ONLY.has(p.id) ? eventType === 'halake' : BAR_MITSVA_ONLY.has(p.id) ? eventType === 'bar_mitsva' : BAT_MITSVA_ONLY.has(p.id)
      ? eventType === 'bat_mitsva'
      : isWeddingEvent(eventType))
  ));
  // Tous les modèles clé en main (décor et couleurs fixes), en haut de la page pour tous les événements
  const readyMade = [...faireParts, ...animatedList];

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
          Un faire-part Oheve prêt à envoyer, ou un thème personnalisable à vos couleurs, plus bas dans la page.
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
        <section style={{ maxWidth: 760, margin: '0 auto' }}>
          <PickerDivider>Les faire-part Oheve</PickerDivider>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.85rem' }}>
            {readyMade.map((p) => (
              <FairePartCard key={p.id} preset={p} selected={selected === p.id} onClick={() => setSelected(p.id)} eventType={eventType} lavender={eventType === 'bat_mitsva' && p.id === 'faire-part-nacre'} />
            ))}
          </div>
        </section>

        <section style={{ maxWidth: 760, margin: '2.8rem auto 0' }}>
          <PickerDivider>Thèmes personnalisables</PickerDivider>
          <p style={{ margin: '-0.3rem auto 1.1rem', maxWidth: 460, textAlign: 'center', color: '#7a6e63', fontSize: '0.88rem', lineHeight: 1.5 }}>
            <strong style={{ color: '#2c2416' }}>Mode couleurs</strong> : vous choisissez vos couleurs, vos polices et la mise en page à l'étape suivante.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '0.85rem' }}>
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
        </section>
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
