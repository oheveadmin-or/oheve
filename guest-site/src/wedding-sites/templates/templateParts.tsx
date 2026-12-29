import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Link } from 'react-router-dom';

import type { WeddingSite } from '../types';

import { formatWeddingDate } from '../utils/date';
import { frenchLongDate, hebrewDateFromIso } from '../utils/hebrewDate';
import { orderProgramEvents, weddingYear } from '../utils/eventOrder';
import { frenchAt, placeQuery, weddingPlaceQuery, weddingPlaces } from '../utils/places';
import { directionsLinks } from '../utils/directions';
import type { WeddingPlace } from '../utils/places';
import { sectionLabels } from '../i18n';
import { deezerTrackId, defaultStartSeconds, fullTrackForDeezer, isYouTubeUrl, resolveDeezerPreview } from '../data/musicSuggestions';

import { cardStyleSurface } from './templateCardStyles';
import { resolveThemeColors } from '../utils/themeColors';
import { vintageTokens } from '../themes/VintageTheme';
import { isWeddingEvent, mainEventLabel, shabbatHotelLabel } from '../utils/eventType';
import { sitePath } from '../utils/eventRoutes';
import { filledFaq } from '../utils/autoSections';

type GrandparentsData = {
  grandfather?: string;
  grandmother?: string;
  paternalGrandfather?: string;
  paternalGrandmother?: string;
  maternalGrandfather?: string;
  maternalGrandmother?: string;
};

// ─── Familles : colonnes libres, rendu partagé par tous les thèmes ───────────

export type ResolvedFamilyColumn = { title: string; lines: string[] };

const familyLastName = (full?: string) => (full ? full.trim().split(/\s+/).slice(-1)[0] : '');

function legacyFamilyColumn(
  parents: { father?: string; mother?: string; isDivorced?: boolean; titleStyle?: 'couple' | 'mr' | 'mme' } | undefined,
  gp: GrandparentsData | undefined,
  familyName: string | undefined,
  fallbackName: string,
): ResolvedFamilyColumn | null {
  const name = familyName?.trim() || familyLastName(parents?.father) || familyLastName(parents?.mother) || familyLastName(fallbackName);
  const lines: string[] = [];
  if (parents?.isDivorced) {
    if (parents.father) lines.push(`M. ${parents.father}`);
    if (parents.mother) lines.push(`Mme ${parents.mother}`);
  } else if (parents?.father || parents?.mother) {
    const style = parents?.titleStyle ?? 'couple';
    if (style === 'mr') lines.push(`M. ${name}`);
    else if (style === 'mme') lines.push(`Mme ${name}`);
    else if (name) lines.push(`M. et Mme ${name}`);
  }
  const gpNames = [
    gp?.grandfather || gp?.paternalGrandfather,
    gp?.grandmother || gp?.paternalGrandmother,
    gp?.maternalGrandfather,
    gp?.maternalGrandmother,
  ].filter(Boolean) as string[];
  lines.push(...gpNames);
  if (!lines.length) return null;
  return { title: name ? `Famille ${name}` : '', lines };
}

/**
 * Source unique des colonnes familles pour TOUS les templates :
 * `content.familyColumns` (colonnes libres du builder) en priorité, sinon
 * conversion des anciens champs parents/grands-parents des sites existants.
 */
export function getFamilyColumns(site: WeddingSite): ResolvedFamilyColumn[] {
  const c = site.content;
  if (!c) return [];
  // Plus de titre de colonne (« Famille Layani ») : seules les lignes sont
  // affichées, les colonnes suffisent à séparer les familles. Les titres déjà
  // enregistrés sont ignorés.
  const explicit = (c.familyColumns ?? [])
    .map((col) => ({
      title: '',
      lines: (col.lines ?? []).map((l) => (l ?? '').trim()).filter(Boolean),
    }))
    .filter((col) => col.lines.length);
  if (explicit.length) return explicit;

  return [
    legacyFamilyColumn(c.parentsBride, c.grandparentsBride, c.brideFamilyName, site.brideName),
    legacyFamilyColumn(c.parentsGroom, c.grandparentsGroom, c.groomFamilyName, site.groomName),
  ]
    .filter((col): col is ResolvedFamilyColumn => !!col && col.lines.length > 0)
    .map((col) => ({ ...col, title: '' }));
}

/**
 * Rendu commun : colonnes élégantes côte à côte, filet vertical entre elles.
 * Chaque thème passe ses polices/couleurs — la STRUCTURE est identique partout.
 */
export function FamilyColumnsRow({
  columns,
  accent,
  textColor,
  titleFontFamily,
  bodyFontFamily,
  titleVariant = 'caps',
  titleSize,
  lineSize = '0.95rem',
  hideTitles = false,
}: {
  columns: ResolvedFamilyColumn[];
  accent: string;
  textColor?: string;
  titleFontFamily?: string;
  bodyFontFamily?: string;
  /** caps : petites capitales espacées · script : calligraphie */
  titleVariant?: 'caps' | 'script';
  titleSize?: string;
  lineSize?: string;
  /** Masque les noms de famille (titres) tout en gardant la mise en page en colonnes */
  hideTitles?: boolean;
}) {
  if (!columns.length) return null;
  const titleStyle: CSSProperties =
    titleVariant === 'script'
      ? { fontFamily: titleFontFamily, fontSize: titleSize ?? '1.55rem', lineHeight: 1.15, margin: 0, color: textColor }
      : { fontFamily: titleFontFamily, fontSize: titleSize ?? '0.72rem', letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.65, margin: 0, color: textColor };
  // Grille à colonnes fixes (jamais de flex-wrap) : avec 3-4 colonnes, une
  // colonne courte ne doit jamais retomber seule, centrée, sur sa propre
  // ligne — toutes les colonnes restent alignées sur une seule rangée et se
  // partagent l'espace disponible.
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
        alignItems: 'stretch',
        gap: 'clamp(0.8rem, 3cqw, 2.5rem)',
      }}
    >
      {columns.map((col, i) => {
        const showTitle = !hideTitles && !!col.title;
        return (
          <div
            key={i}
            style={{
              textAlign: 'center',
              borderInlineStart: i > 0 ? `1px solid ${accent}40` : undefined,
              paddingInlineStart: i > 0 ? 'clamp(0.8rem, 3cqw, 1.25rem)' : undefined,
            }}
          >
            {showTitle ? <p style={titleStyle}>{col.title}</p> : null}
            <div style={{ marginTop: showTitle ? '0.45rem' : 0 }}>
              {col.lines.map((line, j) => (
                <p
                  key={j}
                  style={{ margin: '0.18rem 0', fontFamily: bodyFontFamily, fontSize: lineSize, fontWeight: 500, lineHeight: 1.55, color: textColor, overflowWrap: 'anywhere' }}
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SectionBlock({
  site,
  title,
  children,
}: {
  site: WeddingSite;
  title: string;
  children: ReactNode;
}) {
  const t = site.theme;
  return (
    <section
      className="wedding-fade-in"
      style={{ marginTop: '2.5rem', textAlign: site.language === 'he' ? 'right' : 'center' }}
    >
      <h2 style={{ fontSize: '1.1rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: t.primaryColor, marginBottom: '1rem' }}>
        {title}
      </h2>
      <div style={cardStyleSurface({ theme: t })}>{children}</div>
    </section>
  );
}

/**
 * Recolore le monogramme SVG généré aux couleurs du thème : l'encre (couleur
 * déclarée dans `style="color:…"` du SVG) devient `ink`, et les tons très clairs
 * (contour « détourage » d'une lettre sur l'autre) prennent le fond `paper`.
 * Sans ça, le monogramme restait noir quelle que soit la palette choisie.
 * Les images importées (data:) ne sont pas modifiées.
 */
export function tintMonogram(svg: string, ink: string, paper: string): string {
  if (svg.startsWith('data:')) return svg;
  const declared = /style="[^"]*color:\s*(#[0-9a-f]{3,8})/i.exec(svg)?.[1];
  const isLight = (hex: string) => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
    if (!m) return false;
    const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.85;
  };
  return svg.replace(/(fill|stroke|color)(=|:\s*)"?(#[0-9a-f]{3,8})/gi, (all, attr: string, sep: string, hex: string) => {
    const quote = all.includes('"') ? '"' : '';
    if (declared && hex.toLowerCase() === declared.toLowerCase()) return `${attr}${sep}${quote}${ink}`;
    if (isLight(hex)) return `${attr}${sep}${quote}${paper}`;
    return all;
  });
}

export function HeroMonogram({ site }: { site: WeddingSite }) {
  const raw = site.content?.monogramSvg;
  if (!raw) return null;
  const svg = tintMonogram(raw, site.theme.primaryColor, site.theme.backgroundColor);
  const isDataUrl = svg.startsWith('data:');
  // Taille choisie par le couple, bornée : l'export brut (300 px+) écrasait le hero
  const size = Math.min(170, Math.max(90, site.content?.monogramSizePx ?? 140));
  return (
    <div style={{ display: 'flex', justifyContent: 'center', margin: '0.5rem 0 1.25rem' }}>
      {isDataUrl ? (
        <img src={svg} alt="Monogramme" style={{ width: size, height: size, objectFit: 'contain' }} />
      ) : (
        <div
          style={{ width: size, height: size }}
          dangerouslySetInnerHTML={{ __html: svg.replace(/width="[^"]*"/, 'width="100%"').replace(/height="[^"]*"/, 'height="100%"') }}
        />
      )}
    </div>
  );
}

/** Textes du corps : texte principal, texte famille, « À la mémoire de… ». */
export function hasSiteBodyTexts(site: WeddingSite): boolean {
  return !!(site.mainText?.trim() || site.content?.texts?.familyText?.trim() || site.content?.texts?.memorialText?.trim());
}

/**
 * Rendu partagé des textes du corps (dans la carte du modèle). Toujours
 * affiché, que la section hero ou « Message aux invités » soit active ou non
 * — avant, selon ces réglages, le texte principal disparaissait ou était doublé.
 */
export function SiteBodyTexts({ site, style }: { site: WeddingSite; style?: CSSProperties }) {
  const main = site.mainText?.trim();
  const family = site.content?.texts?.familyText?.trim();
  const memorial = site.content?.texts?.memorialText?.trim();
  const base: CSSProperties = { margin: 0, lineHeight: 1.8, whiteSpace: 'pre-wrap', ...style };
  return (
    <>
      {main ? <p style={base}>{site.mainText}</p> : null}
      {family ? <p style={{ ...base, marginTop: main ? '0.9rem' : 0, fontSize: '0.95em' }}>{site.content!.texts!.familyText}</p> : null}
      {memorial ? (
        <p style={{ ...base, marginTop: main || family ? '0.9rem' : 0, fontSize: '0.9em', fontStyle: 'italic', opacity: 0.85 }}>
          {site.content!.texts!.memorialText}
        </p>
      ) : null}
    </>
  );
}

/** `hideMonogram` : le hero affiche déjà le monogramme lui-même (pas de doublon). */
export function HeroMeta({ site, hideMonogram = false }: { site: WeddingSite; hideMonogram?: boolean }) {
  // Ville et lieu identiques (« Marseille · Marseille ») : affichés une fois
  const seen = new Set<string>();
  const line = [formatWeddingDate(site.date, site.language), site.city, site.venue]
    .map((x) => x?.trim())
    .filter((x): x is string => !!x && !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()))
    .join(' · ');
  const countdown = useCountdown(site.date);

  const familyColumns = getFamilyColumns(site);
  const garde = hasInvitationTexts(site);

  return (
    <>
      {/* Monogram hero */}
      {hideMonogram ? null : <HeroMonogram site={site} />}

      {/* Phrase d'accueil : juste sous les prénoms, comme sur un faire-part */}
      {site.welcomeText?.trim() ? (
        <p style={{ margin: '0 auto 0.85rem', fontSize: '1.15rem', fontStyle: 'italic', maxWidth: 520, lineHeight: 1.6, opacity: 0.85 }}>
          {site.welcomeText}
        </p>
      ) : null}
      {garde ? (
        <InvitationDetails site={site} s={universalInvitationStyle(site)} style={{ margin: '0.75rem auto 0', maxWidth: 520 }} />
      ) : (
        <p style={{ margin: '0.5rem 0 0', fontSize: '1.02rem', fontWeight: 600, letterSpacing: '0.02em', color: site.theme.primaryColor }}>
          {line}
        </p>
      )}
      <CountdownRow site={site} countdown={countdown} />
      {/* Garde au format faire-part : les familles sont déjà en tête (HeroLead) */}
      {familyColumns.length && !garde ? (
        <div style={{ marginTop: '1.5rem' }}>
          <FamilyColumnsRow
            columns={familyColumns}
            accent={site.theme.primaryColor}
            textColor={site.theme.textColor}
            titleFontFamily={site.theme.titleFontFamily || site.theme.fontFamily}
            bodyFontFamily={site.theme.fontFamily}
          />
        </div>
      ) : null}
    </>
  );
}

/**
 * Le site a-t-il ses phrases de faire-part ? Si oui, la carte de garde suit
 * l'ordre d'une invitation papier (voir InvitationThanks / InvitationDetails) ;
 * sinon (anciens sites) chaque thème garde sa mise en page d'origine.
 */
export function hasInvitationTexts(site: WeddingSite): boolean {
  const t = site.content?.invitationTexts;
  return !!t && Object.values(t).some((v) => v?.fr?.trim());
}

/** Habillage des phrases : chaque thème passe ses polices et couleurs. */
export type InvitationStyle = {
  text: string;
  muted?: string;
  /** Couleur de la date et du lieu */
  accent: string;
  /** Police des phrases */
  body?: string;
  /** Police de la date et du lieu */
  display?: string;
  /** Taille des phrases */
  size?: string;
  /** Taille de la date */
  dateSize?: string;
  /** Petites capitales espacées (identité Vintage) */
  caps?: boolean;
};

const HEBREW_FONT = "'Frank Ruhl Libre', 'Noto Serif Hebrew', serif";

function InvitationPhrase({ text, s, soft = false, heOnly = false }: { text?: { fr: string; he?: string }; s: InvitationStyle; soft?: boolean; /** Site en hébreu : la version hébraïque seule, si elle existe */ heOnly?: boolean }) {
  if (!text?.fr?.trim()) return null;
  if (heOnly && text.he?.trim()) {
    return (
      <p dir="rtl" lang="he" style={{ margin: 0, fontFamily: HEBREW_FONT, fontSize: s.size ?? '1rem', lineHeight: 1.7, color: soft ? (s.muted ?? s.text) : s.text, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {text.he.trim()}
      </p>
    );
  }
  const size = s.size ?? '1rem';
  const style: CSSProperties = {
    margin: 0,
    fontFamily: s.body,
    fontSize: size,
    lineHeight: s.caps ? 1.9 : 1.7,
    color: soft ? (s.muted ?? s.text) : s.text,
    fontStyle: soft && !s.caps ? 'italic' : undefined,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    ...(s.caps ? { textTransform: 'uppercase', letterSpacing: '0.1em' } : null),
  };
  return (
    <div>
      <p style={style}>{text.fr.trim()}</p>
      {text.he?.trim() ? (
        <p dir="rtl" lang="he" style={{ margin: '0.3rem 0 0', fontFamily: HEBREW_FONT, fontSize: `calc(${size} * ${s.caps ? 1.15 : 0.95})`, lineHeight: 1.65, color: s.muted ?? s.text, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {text.he.trim()}
        </p>
      ) : null}
    </div>
  );
}

/** Garde, au-dessus des prénoms (juste après les familles) : « Remercient Hachem… » */
export function InvitationThanks({ site, s, style }: { site: WeddingSite; s: InvitationStyle; style?: CSSProperties }) {
  const thanks = site.content?.invitationTexts?.thanks;
  if (!thanks?.fr?.trim()) return null;
  return (
    <div style={{ textAlign: 'center', ...style }}>
      <InvitationPhrase text={thanks} s={s} heOnly={site.language === 'he'} />
    </div>
  );
}

/**
 * Garde, sous les prénoms : invitation → date (+ date hébraïque, heure) →
 * réception → lieu → pensée → tenue. La date et le lieu sont TOUJOURS
 * affichés ici (la garde ne les répète pas ailleurs) ; les phrases vidées
 * dans le builder disparaissent simplement.
 */
export function InvitationDetails({ site, s, style }: { site: WeddingSite; s: InvitationStyle; style?: CSSProperties }) {
  const texts = site.content?.invitationTexts ?? {};
  const dateIso = site.date?.slice(0, 10) ?? '';
  const he = site.language === 'he';
  // Site en hébreu : date grégorienne en hébreu, pas de translittération (« téveth »)
  const longDate = !dateIso ? '' : he
    ? new Date(`${dateIso}T12:00:00`).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : frenchLongDate(dateIso);
  const hebDate = dateIso && !he ? hebrewDateFromIso(dateIso)?.fr : '';
  // Date en lettres hébraïques (« י״ד באלול תשפ״ו »)
  const hebLetters = dateIso ? hebrewDateFromIso(dateIso)?.he : '';
  const time = /^\d{1,2}:\d{2}/.test(site.time ?? '') ? site.time.slice(0, 5).replace(':', 'h') : '';
  const { ceremony, reception } = weddingPlaces(site);
  const fr = site.language !== 'he' && site.language !== 'en';

  const size = s.size ?? '1rem';
  const lineStyle: CSSProperties = {
    margin: 0,
    fontFamily: s.display ?? s.body,
    color: s.accent,
    lineHeight: 1.4,
    overflowWrap: 'anywhere',
    ...(s.caps ? { textTransform: 'uppercase', letterSpacing: '0.08em' } : null),
  };

  return (
    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '1.1rem', ...style }}>
      <InvitationPhrase text={texts.invitation} s={s} heOnly={he} />
      {longDate ? (
        <div>
          <p style={{ ...lineStyle, fontSize: s.dateSize ?? `calc(${size} * 1.25)` }}>{longDate}</p>
          {hebDate || time ? (
            <p style={{ ...lineStyle, marginTop: '0.25rem', fontSize: size, opacity: 0.85 }}>
              {[hebDate, time ? (he ? `בשעה ${time.replace('h', ':')}` : `à ${time}`) : ''].filter(Boolean).join(' · ')}
            </p>
          ) : null}
          {hebLetters ? (
            <p dir="rtl" lang="he" style={{ margin: '0.25rem 0 0', fontFamily: HEBREW_FONT, fontSize: `calc(${size} * 1.05)`, color: s.accent, opacity: 0.85, lineHeight: 1.4, textTransform: 'none', letterSpacing: 0 }}>
              {hebLetters}
            </p>
          ) : null}
        </div>
      ) : null}
      {/* Lieu de la Houppa juste après la date : « au Domaine des Calanques » + adresse */}
      {ceremony ? <PlaceLines place={ceremony} fr={fr} lineStyle={lineStyle} size={size} /> : null}
      {/* La soirée : la phrase, puis son propre lieu si elle a lieu ailleurs */}
      <InvitationPhrase
        text={reception && texts.reception ? { ...texts.reception, fr: texts.reception.fr.trim().replace(/[.\s]+$/, '') } : texts.reception}
        s={s}
        heOnly={he}
      />
      {reception ? <PlaceLines place={reception} fr={fr} lineStyle={lineStyle} size={size} /> : null}
      <InvitationPhrase text={texts.memorial} s={s} soft heOnly={he} />
      <InvitationPhrase text={texts.dressCode} s={s} soft heOnly={he} />
    </div>
  );
}

/** « au Domaine des Calanques » puis l'adresse complète, en plus petit */
function PlaceLines({ place, fr, lineStyle, size }: { place: WeddingPlace; fr: boolean; lineStyle: CSSProperties; size: string }) {
  return (
    <div>
      {place.name ? <p style={{ ...lineStyle, fontSize: `calc(${size} * 1.08)` }}>{fr ? frenchAt(place.name) : place.name}</p> : null}
      {place.address ? (
        <p style={{ ...lineStyle, marginTop: place.name ? '0.2rem' : 0, fontSize: `calc(${size} * ${place.name ? 0.88 : 1.08})`, opacity: place.name ? 0.8 : 1 }}>
          {place.address}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Compatibilité : toutes les phrases d'un bloc (remerciements puis détails),
 * pour un modèle qui n'a pas encore de garde au format faire-part.
 */
export function InvitationTextsBlock({
  site,
  textColor,
  mutedColor,
  accent,
  bodyFontFamily,
  dateFontFamily,
  size = '1rem',
}: {
  site: WeddingSite;
  textColor: string;
  mutedColor?: string;
  accent: string;
  bodyFontFamily?: string;
  dateFontFamily?: string;
  size?: string;
}) {
  if (!hasInvitationTexts(site)) return null;
  const s: InvitationStyle = { text: textColor, muted: mutedColor, accent, body: bodyFontFamily, display: dateFontFamily, size };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <InvitationThanks site={site} s={s} />
      <InvitationDetails site={site} s={s} />
    </div>
  );
}

/** Style des phrases pour les gardes du modèle universel (Classique & co.). */
function universalInvitationStyle(site: WeddingSite): InvitationStyle {
  const t = site.theme;
  return {
    text: t.textColor,
    muted: t.mutedTextColor ?? t.textColor,
    accent: t.primaryColor,
    body: t.fontFamily,
    display: t.titleFontFamily || t.fontFamily,
    size: '1.02rem',
  };
}

/**
 * Garde du modèle universel, AVANT les prénoms : familles puis remerciements
 * (« M. et Mme … remercient Hachem… »). Rien pour les anciens sites sans
 * phrases : HeroMeta garde alors les familles sous le décompte.
 */
export function HeroLead({ site }: { site: WeddingSite }) {
  if (!hasInvitationTexts(site)) return null;
  const columns = getFamilyColumns(site);
  const t = site.theme;
  return (
    <div style={{ marginBottom: '1.5rem' }}>
      {columns.length ? (
        <div style={{ marginBottom: '1.1rem' }}>
          <FamilyColumnsRow
            columns={columns}
            accent={t.primaryColor}
            textColor={t.textColor}
            titleFontFamily={t.titleFontFamily || t.fontFamily}
            bodyFontFamily={t.fontFamily}
            hideTitles
          />
        </div>
      ) : null}
      <InvitationThanks site={site} s={universalInvitationStyle(site)} />
    </div>
  );
}

export function renderOptionalSections(site: WeddingSite, useCard: typeof cardStyleSurface) {
  return <OptionalSections site={site} useCard={useCard} />;
}

/** Musique du site : lecture au 1er geste de l'invité (toucher, clavier, défilement). */
export function usePublicMusic(site: WeddingSite) {
  const { hasMusic, playing, toggle, requestPlay } = useMusicPlayer(site.content?.musicUrl);
  useEffect(() => {
    if (!hasMusic || playing) return;
    const start = (e: Event) => {
      // Le tap sur la pastille musique est géré par son propre onClick
      // (sinon pointerdown relance la musique juste avant que le clic la coupe).
      if (e.target instanceof Element && e.target.closest('[data-music-toggle]')) return;
      requestPlay();
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('keydown', start);
    window.addEventListener('scroll', start, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('touchstart', start);
      window.removeEventListener('keydown', start);
      window.removeEventListener('scroll', start);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMusic, playing, site.content?.musicUrl]);
  return { hasMusic, playing, toggle };
}

/**
 * Bouton rond lecture / pause, seul (sans barre de navigation) — pour les
 * modèles plein écran. Même lecture automatique que `PublicStickyNav`.
 */
/** `note` : une note de musique au lieu de lecture / pause (estompée quand la musique est coupée) */
export function PublicMusicButton({ site, color, background, className, note }: { site: WeddingSite; color: string; background: string; className?: string; note?: boolean }) {
  const { hasMusic, playing, toggle } = usePublicMusic(site);
  if (!hasMusic) return null;
  const label = {
    fr: ['Lancer la musique', 'Couper la musique'],
    he: ['הפעלת המוזיקה', 'השתקת המוזיקה'],
    en: ['Play the music', 'Pause the music'],
  }[site.language ?? 'fr'][playing ? 1 : 0];
  return (
    <button
      type="button"
      data-music-toggle
      className={className}
      onClick={toggle}
      // Le nom reste le même : c'est aria-pressed qui dit si la musique joue
      aria-label={{ fr: 'Musique', he: 'מוזיקה', en: 'Music' }[site.language ?? 'fr']}
      aria-pressed={playing}
      title={label}
      style={{ width: 44, height: 44, borderRadius: '50%', border: `1.5px solid ${color}`, background, color, display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0, opacity: note && !playing ? 0.65 : 1 }}
    >
      <svg aria-hidden width={note ? 20 : 16} height={note ? 20 : 16} viewBox="0 0 24 24" fill="currentColor">
        {note ? (
          <path d="M9 4.6 19 2.5v12.9a3 2.4 0 1 1-1.6-2.1V7.2l-6.8 1.5v8.9A3 2.4 0 1 1 9 15.5z" />
        ) : playing ? (
          <>
            <rect x="6.5" y="5" width="3.6" height="14" rx="1" />
            <rect x="13.9" y="5" width="3.6" height="14" rx="1" />
          </>
        ) : (
          <path d="M8 5.5v13l10.5-6.5z" />
        )}
      </svg>
    </button>
  );
}

/**
 * Hôtel rangé dans la section « Chabbat » (Chabbat Hatan / Bar Mitsva…).
 * Brit Mila : pas de Chabbat, une case cochée reste dans les hébergements.
 */
function shabbatHotelFilter(site: WeddingSite) {
  const hasShabbat = !!shabbatHotelLabel(site.eventType, site.language);
  return (h: { isShabbatHatan?: boolean }) => hasShabbat && !!h.isShabbatHatan;
}

export function PublicStickyNav({ site }: { site: WeddingSite }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [visible, setVisible] = useState(true);
  const lastY = useRef(0);
  const L = sectionLabels(site.language, site.eventType);
  const navStyle = site.theme.navStyle ?? 'horizontal';
  const t = site.theme;

  // Musique : lecture auto au 1er geste de l'invité + pastille pour la couper,
  // logée dans la barre de nav (sticky, déjà éprouvée) plutôt qu'un bouton
  // flottant `position: fixed` — celui-ci « sortait de l'écran » dès qu'un
  // ancêtre pose un `transform`/`container-type` (aperçu iPhone du builder,
  // cartes en `containerType: inline-size`…), qui redéfinit son point d'ancrage.
  const { hasMusic, playing, toggle } = usePublicMusic(site);

  const musicBtn = hasMusic ? (
    <button
      type="button"
      data-music-toggle
      onClick={toggle}
      aria-label={playing ? 'Couper la musique' : 'Activer la musique'}
      title={playing ? 'Couper la musique' : 'Activer la musique'}
      style={{
        flex: '0 0 auto',
        width: 30,
        height: 30,
        borderRadius: '50%',
        border: `1px solid ${t.primaryColor}55`,
        background: playing ? `${t.primaryColor}1e` : 'transparent',
        color: t.primaryColor,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        fontSize: '0.85rem',
        padding: 0,
      }}
    >
      {/* Icône dessinée aux couleurs du thème (l'emoji 🔇 était rouge sur toutes les palettes) */}
      <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fillOpacity="0.15" />
        {playing ? (
          <>
            <path d="M15.5 9a4 4 0 0 1 0 6" />
            <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
          </>
        ) : (
          <path d="M16 9.5l5 5M21 9.5l-5 5" />
        )}
      </svg>
    </button>
  ) : null;

  const isShabbatHotel = shabbatHotelFilter(site);
  const hasAccommodations = site.sections.accommodations && (site.content?.accommodations ?? []).some((h) => !isShabbatHotel(h));
  const hasFaq = site.sections.faq && filledFaq(site.content?.faq).length > 0;
  const hasLocation = site.sections.location && !!(site.content?.venue?.name || site.content?.venue?.address || site.venue || site.city);

  const anchors = [
    site.sections.coupleStory && (site.content?.coupleStory?.length ?? 0) > 0 ? { id: 'couple-story', label: L.coupleStory } : null,
    site.sections.program ? { id: 'program', label: L.program } : null,
    site.sections.jewishSection && (site.content?.jewishEvents ?? []).some((e) => e.enabled) ? { id: 'jewish-section', label: L.jewishSection } : null,
    hasLocation ? { id: 'location', label: L.location } : null,
    hasAccommodations ? { id: 'accommodations', label: L.accommodations } : null,
    site.sections.rsvp ? { id: 'rsvp', label: L.rsvp } : null,
    hasFaq ? { id: 'faq', label: L.faq } : null,
    site.sections.giftRegistry && site.content?.giftRegistry ? { id: 'gift-registry', label: L.giftRegistry } : null,
  ].filter(Boolean) as { id: string; label: string }[];

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 24) setVisible(true);
      else if (y > lastY.current + 6) setVisible(false);
      else if (y < lastY.current - 6) setVisible(true);
      lastY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const coupleLabel = site.coupleName || `${site.brideName} & ${site.groomName}`;
  const navBase: CSSProperties = {
    position: 'sticky',
    top: 0,
    zIndex: 60,
    transform: visible ? 'translateY(0)' : 'translateY(-105%)',
    transition: 'transform 220ms ease',
    backdropFilter: 'blur(8px)',
    background: `${t.backgroundColor}dd`,
    borderBottom: `1px solid ${t.primaryColor}30`,
  };

  // ── Minimal: couple name only, no links ──────────────────────────────────
  if (navStyle === 'minimal') {
    return (
      <nav style={navBase}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0.72rem 1rem', display: 'flex', alignItems: 'center', justifyContent: musicBtn ? 'space-between' : 'center', gap: 10 }}>
          {musicBtn ? <span aria-hidden style={{ width: 30, flex: '0 0 auto' }} /> : null}
          <a href="#top" style={{ textDecoration: 'none', color: t.textColor, fontWeight: 700, letterSpacing: '0.08em', textAlign: 'center' }}>
            {coupleLabel}
          </a>
          {musicBtn}
        </div>
      </nav>
    );
  }

  // ── Hamburger: always burger button (desktop + mobile), opens drawer ──────
  if (navStyle === 'hamburger') {
    return (
      <nav style={navBase}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0.72rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <a href="#top" style={{ textDecoration: 'none', color: t.textColor, fontWeight: 700, letterSpacing: '0.05em' }}>
            {coupleLabel}
          </a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {musicBtn}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              style={{ border: `1px solid ${t.primaryColor}66`, borderRadius: 10, background: menuOpen ? `${t.primaryColor}18` : 'transparent', padding: '0.35rem 0.65rem', color: t.primaryColor, fontWeight: 700, cursor: 'pointer', fontSize: '1rem' }}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <div style={{ borderTop: `1px solid ${t.primaryColor}22`, padding: '0.55rem 1rem 0.8rem', display: 'grid', gap: 4 }}>
            {anchors.map((a) => (
              <a
                key={a.id}
                href={`#${a.id}`}
                onClick={() => setMenuOpen(false)}
                style={{ display: 'block', padding: '0.45rem 0.5rem', textDecoration: 'none', color: t.textColor, fontSize: '0.9rem', letterSpacing: '0.06em' }}
              >
                {a.label}
              </a>
            ))}
          </div>
        ) : null}
      </nav>
    );
  }

  // ── Horizontal (default): links bar ──────────────────────────────────────
  if (!anchors.length && !musicBtn) return null;

  return (
    <nav style={navBase}>
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0.72rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <a
          href="#top"
          style={{
            textDecoration: 'none',
            color: t.textColor,
            fontWeight: 700,
            letterSpacing: '0.05em',
            // Nom du couple long : tronqué avec … au lieu de passer sous les liens
            flex: '0 1 auto',
            minWidth: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {coupleLabel}
        </a>
        {anchors.length ? (
          <button
            type="button"
            className="wedding-mobile-nav-btn"
            onClick={() => setMenuOpen((v) => !v)}
            style={{ display: 'none', border: `1px solid ${t.primaryColor}66`, borderRadius: 10, background: 'transparent', padding: '0.35rem 0.55rem', color: t.primaryColor, fontWeight: 700, cursor: 'pointer' }}
          >
            ☰
          </button>
        ) : null}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '0 0 auto' }}>
          {anchors.length ? (
            <div className="wedding-nav-links" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {anchors.map((a) => (
                <a key={a.id} href={`#${a.id}`} style={{ color: t.textColor, textDecoration: 'none', fontSize: '0.87rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                  {a.label}
                </a>
              ))}
            </div>
          ) : null}
          {musicBtn}
        </div>
      </div>
      {menuOpen ? (
        <div style={{ borderTop: `1px solid ${t.primaryColor}22`, padding: '0.55rem 1rem 0.8rem' }} className="wedding-mobile-nav">
          {anchors.map((a) => (
            <a key={a.id} href={`#${a.id}`} onClick={() => setMenuOpen(false)} style={{ display: 'block', marginTop: 8, textDecoration: 'none', color: t.textColor }}>
              {a.label}
            </a>
          ))}
        </div>
      ) : null}
    </nav>
  );
}

/**
 * Hook lecteur musique partagé — audio INVISIBLE (aucun lecteur vidéo affiché).
 * L'URL est pré-résolue au chargement : iOS n'autorise `play()` que DANS le
 * geste utilisateur — résoudre Deezer au moment du clic faisait échouer la
 * lecture en silence sur iPhone/iPad.
 *
 * Source jouée, par ordre de préférence :
 * 1. chanson de la playlist avec MP3 complet hébergé → chanson entière,
 *    démarrée vers le milieu puis reprise du début à la fin ;
 * 2. chanson de la playlist sans MP3 complet → extrait Deezer 30 s en boucle ;
 * 3. fichier envoyé / URL .mp3 du couple → lu tel quel, en boucle.
 * Les liens YouTube ne sont plus lus (le lecteur ne peut pas être caché).
 */
function useMusicPlayer(url: string | undefined) {
  const raw = url?.trim() || '';
  const trimmed = isYouTubeUrl(raw) ? '' : raw;
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLAudioElement | null>(null);
  // `src` en RÉF (et pas seulement en state) : les écouteurs de geste capturent
  // une closure figée au montage (src encore nul). En lisant `srcRef.current`,
  // `startPlayback` voit TOUJOURS l'extrait à jour → la lecture démarre même si
  // l'extrait Deezer a été résolu APRÈS l'attache de l'écouteur (c'est le bug
  // « je sélectionne la musique mais je n'entends rien »).
  const srcRef = useRef<string | null>(null);
  // Chanson complète : saut « au milieu » au tout premier départ seulement
  const fullTrackRef = useRef(false);
  const startedRef = useRef(false);
  // Intention d'autoplay : posée au 1er geste de l'invité. Si l'extrait n'est pas
  // encore résolu, on la retient et la lecture démarre dès qu'il l'est.
  const wantPlayRef = useRef(false);
  // L'invité a coupé la musique avec le bouton : on ne relance PLUS l'autoplay
  // (avant, le moindre scroll / tap après la pause relançait la musique →
  // « le bouton ne coupe pas la musique »).
  const userPausedRef = useRef(false);

  const ensureAudio = () => {
    const s = srcRef.current;
    if (!s) return null;
    if (!ref.current) {
      const audio = new Audio(s);
      audio.loop = true;
      audio.preload = 'auto';
      // Fondu d'entrée/sortie à chaque tour de boucle pour éviter la coupure
      // sèche des extraits 30 s (sans effet audible sur une chanson entière).
      const FADE = 2.5;
      audio.addEventListener('timeupdate', () => {
        const d = audio.duration;
        if (!Number.isFinite(d) || d <= FADE * 2) return;
        const tIn = audio.currentTime;
        const v = Math.min(1, tIn / FADE, (d - tIn) / FADE);
        try { audio.volume = Math.max(0.05, v); } catch { /* iOS : volume en lecture seule */ }
      });
      // Chanson complète : départ vers le milieu (le passage connu)
      audio.addEventListener('loadedmetadata', () => {
        if (!fullTrackRef.current || startedRef.current) return;
        startedRef.current = true;
        const at = defaultStartSeconds(audio.duration);
        if (at > 0) audio.currentTime = at;
      });
      // État synchronisé sur l'élément audio lui-même (pause système iOS,
      // fin de lecture…) plutôt que sur la seule promesse de play().
      audio.addEventListener('play', () => setPlaying(true));
      audio.addEventListener('pause', () => setPlaying(false));
      ref.current = audio;
    }
    return ref.current;
  };

  const startPlayback = () => {
    ensureAudio()?.play().catch(() => setPlaying(false));
  };

  useEffect(() => {
    ref.current?.pause();
    ref.current = null;
    setPlaying(false);
    wantPlayRef.current = false;
    userPausedRef.current = false;
    startedRef.current = false;
    fullTrackRef.current = false;
    srcRef.current = null;
    if (!trimmed) { setLoading(false); return; }
    const id = deezerTrackId(trimmed);
    let cancelled = false;
    const full = id != null ? fullTrackForDeezer(id) : null;
    if (id == null || full) {
      fullTrackRef.current = !!full;
      srcRef.current = full ?? trimmed;
      setLoading(false);
    } else {
      setLoading(true);
      resolveDeezerPreview(id).then((resolved) => {
        if (cancelled) return;
        srcRef.current = resolved;
        setLoading(false);
        // Un geste a déjà demandé la lecture avant la résolution → on démarre.
        if (wantPlayRef.current && !userPausedRef.current && resolved) startPlayback();
      });
    }
    return () => {
      cancelled = true;
      ref.current?.pause();
      ref.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmed]);

  const toggle = () => {
    if (playing) {
      userPausedRef.current = true;
      wantPlayRef.current = false;
      ref.current?.pause();
      return;
    }
    userPausedRef.current = false;
    wantPlayRef.current = true;
    startPlayback();
  };

  /** Demande la lecture (autoplay) : joue maintenant si prêt, sinon dès que résolu. */
  const requestPlay = () => {
    if (userPausedRef.current || playing) return;
    wantPlayRef.current = true;
    startPlayback();
  };

  return { hasMusic: !!trimmed, loading, playing, toggle, requestPlay };
}

/**
 * Lecteur musique INTÉGRÉ à la carte d'invitation (remplace l'ancien bouton
 * flottant qui sortait de l'écran) : pilule élégante ♫ aux couleurs du thème.
 */
export function InlineMusicPlayer({
  url,
  accent,
  textColor,
  fontFamily,
  style,
}: {
  url?: string;
  accent: string;
  textColor?: string;
  fontFamily?: string;
  style?: CSSProperties;
}) {
  const { hasMusic, loading, playing, toggle } = useMusicPlayer(url);
  if (!hasMusic) return null;

  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={toggle}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          border: `1px solid ${accent}66`,
          borderRadius: 999,
          padding: '0.45rem 1.1rem',
          background: playing ? `${accent}1e` : 'transparent',
          color: textColor ?? accent,
          fontFamily,
          fontSize: '0.74rem',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          fontWeight: 600,
          cursor: 'pointer',
          // Reste cliquable dans l'aperçu du builder (template en pointerEvents: none)
          pointerEvents: 'auto',
          ...style,
        }}
      >
        <span aria-hidden style={{ fontSize: '0.95rem', lineHeight: 1 }}>{playing ? '❚❚' : '♫'}</span>
        {loading ? '…' : playing ? 'Pause' : 'Notre musique'}
      </button>
    </span>
  );
}

/**
 * Musique de la carte : lecture AUTOMATIQUE au premier geste de l'invité
 * (tap / scroll / clic), car les navigateurs interdisent l'autoplay sans
 * interaction. N'affiche une pastille ronde ♫/🔇 QUE si le couple a
 * effectivement configuré une musique — permet à l'invité de la couper.
 * Actif aussi dans l'aperçu du builder pour que le couple entende sa musique
 * sur la carte pendant qu'il compose.
 */
export function HiddenAutoMusic(_props: { url?: string; enabled?: boolean }) {
  // Lecture auto + pastille de coupure : gérées par `PublicStickyNav`
  // (sticky, déjà éprouvée dans l'aperçu iPhone du builder) plutôt qu'ici.
  // Conservé comme no-op pour les templates qui l'importent déjà.
  return null;
}

/**
 * @deprecated Conservé pour compatibilité — la musique (lecture auto + pastille
 * de coupure) est désormais gérée par `PublicStickyNav`, qui reste visible en
 * scrollant sans le bug de positionnement `fixed` sous un ancêtre transformé.
 */
export function PublicAudioToggle(_props: { site: WeddingSite }) {
  return null;
}

function OptionalSections({ site, useCard }: { site: WeddingSite; useCard: typeof cardStyleSurface }) {
  const L = sectionLabels(site.language, site.eventType);
  const t = site.theme;
  const rc = resolveThemeColors(t);
  const blocks: ReactNode[] = [];

  if (site.sections.coupleStory && site.content?.coupleStory?.length) {
    blocks.push(
      <section id="couple-story" key="couple-story" className="wedding-fade-in" style={{ marginTop: '2.5rem', scrollMarginTop: 88 }}>
        <SectionHeading label={L.coupleStory} color={t.primaryColor} theme={t} />
        <CoupleStoryTimeline site={site} />
      </section>
    );
  }

  if (site.sections.program) {
    const isVintage = t.style === 'vintage-blue';
    const progCardStyle: CSSProperties = isVintage
      ? {
          // Section pleine couleur du modèle Vintage : bleu canonique par
          // défaut, couleur de la combinaison quand le couple en choisit une.
          background: vintageTokens(t).backgrounds.blueSection,
          borderRadius: 22,
          padding: '2rem 1.6rem',
          boxShadow: '0 22px 60px -30px rgba(52,70,97,0.7)',
          marginTop: '0.75rem',
        }
      : { ...useCard({ theme: t }), marginTop: '0.75rem' };
    blocks.push(
      <section id="program" key="program" className="wedding-fade-in" style={{ marginTop: '2.25rem', scrollMarginTop: 88 }}>
        <SectionTitle label={L.program} theme={t} />
        <div style={progCardStyle}>
          <ProgramTimeline site={site} isVintage={isVintage} />
        </div>
      </section>
    );
  }
  if (site.sections.location) {
    const { ceremony, reception } = weddingPlaces(site);
    const placeBlock = (p: WeddingPlace, heading?: string) => {
      // Liens saisis par le couple, sinon recherche directe de l'adresse
      const links = directionsLinks(placeQuery(p), p.googleMapsUrl, p.wazeUrl);
      return (
      <div style={{ display: 'grid', gap: '0.85rem' }}>
        {heading ? (
          <p style={{ margin: 0, fontSize: '0.72rem', letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.65 }}>{heading}</p>
        ) : null}
        {p.photoUrl ? (
          <img src={p.photoUrl} alt={p.name || 'Lieu'} loading="lazy" style={{ width: '100%', borderRadius: 12, maxHeight: 300, objectFit: 'cover' }} />
        ) : null}
        {p.name ? <p style={{ margin: 0, fontWeight: 700 }}>{p.name}</p> : null}
        {p.address ? <p style={{ margin: 0, lineHeight: 1.7 }}>{p.address}</p> : null}
        {p.description ? <p style={{ margin: 0, lineHeight: 1.65, opacity: 0.9 }}>{p.description}</p> : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {links.waze ? <a href={links.waze} target="_blank" rel="noreferrer" style={linkBtn(site)}>Ouvrir dans Waze</a> : null}
          {links.google ? <a href={links.google} target="_blank" rel="noreferrer" style={linkBtn(site)}>Ouvrir dans Google Maps</a> : null}
        </div>
      </div>
      );
    };
    const he = site.language === 'he';
    blocks.push(
      <section id="location" key="loc" className="wedding-fade-in" style={{ marginTop: '2.25rem', scrollMarginTop: 88 }}>
        <SectionTitle label={L.location} theme={t} />
        <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem' }}>
          {ceremony || reception ? (
            <div style={{ display: 'grid', gap: '1.6rem' }}>
              {ceremony ? placeBlock(ceremony, reception ? (isWeddingEvent(site.eventType) ? (he ? 'חופה' : 'Houppa & cérémonie') : mainEventLabel(site.eventType, site.language)) : undefined) : null}
              {reception ? placeBlock(reception, he ? 'סעודה' : 'Soirée') : null}
            </div>
          ) : (
            <p style={{ margin: 0, lineHeight: 1.7 }}>—</p>
          )}
        </div>
      </section>
    );
  }
  if (site.sections.accommodations) {
    const allHotels = site.content?.accommodations ?? [];
    const isShabbatHotel = shabbatHotelFilter(site);
    const mainHotels = allHotels.filter((h) => !isShabbatHotel(h));
    const shabbatHotels = allHotels.filter(isShabbatHotel);

    if (mainHotels.length) {
      blocks.push(
        <section id="accommodations" key="accommodations" className="wedding-fade-in" style={{ marginTop: '2.25rem', scrollMarginTop: 88 }}>
          <SectionHeading label={L.accommodations} color={t.primaryColor} theme={t} />
          <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem' }}>
            {site.content?.accommodationsIntro ? <p style={{ marginTop: 0, lineHeight: 1.6 }}>{site.content.accommodationsIntro}</p> : null}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
              {mainHotels.map((h) => (
                <HotelCard key={h.id} hotel={h} site={site} />
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (shabbatHotels.length) {
      blocks.push(
        <section id="shabbat-accommodations" key="shabbat-accommodations" className="wedding-fade-in" style={{ marginTop: '2.25rem', scrollMarginTop: 88 }}>
          <SectionHeading label={shabbatHotelLabel(site.eventType, site.language) ?? ''} color={t.primaryColor} theme={t} />
          <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
              {shabbatHotels.map((h) => (
                <HotelCard key={h.id} hotel={h} site={site} />
              ))}
            </div>
          </div>
        </section>
      );
    }
  }
  // Le programme affiche déjà ces événements : pas de deuxième liste
  if (site.sections.jewishSection && !site.sections.program) {
    const jevents = orderProgramEvents(
      (site.content?.jewishEvents ?? []).filter((e) => e.enabled),
      (e) => e.date,
      (e) => e.time,
      weddingYear(site.date),
    );
    if (jevents.length) {
      blocks.push(
        <section id="jewish-section" key="jewish-section" className="wedding-fade-in" style={{ marginTop: '2.5rem', scrollMarginTop: 88 }}>
          <SectionHeading label={L.jewishSection} color={t.primaryColor} theme={t} />
          <JewishEventsSection site={site} events={jevents} useCard={useCard} />
        </section>
      );
    }
  }

  if (site.sections.rsvp) {
    blocks.push(
      <section id="rsvp" key="rsvp" className="wedding-fade-in" style={{ marginTop: '2.5rem', scrollMarginTop: 88 }}>
        <SectionHeading label={L.rsvp} color={t.primaryColor} theme={t} />
        <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem', textAlign: 'center' }}>
          {site.rsvpForm?.introText ? <p style={{ marginTop: 0, lineHeight: 1.65 }}>{site.rsvpForm.introText}</p> : null}
          <Link
            to={sitePath(site.eventType, site.slug, 'rsvp')}
            style={{
              display: 'inline-block',
              marginTop: '0.5rem',
              padding: '0.85rem 2.5rem',
              borderRadius: Math.max(8, t.borderRadius),
              background: rc.button,
              color: rc.buttonText,
              fontWeight: 700,
              fontSize: '1rem',
              letterSpacing: '0.06em',
              textDecoration: 'none',
              boxShadow: `0 8px 24px ${rc.button}44`,
              transition: 'transform 160ms',
            }}
          >
            {L.rsvpCta}
          </Link>
        </div>
      </section>
    );
  }
  if (site.sections.faq) {
    const faq = filledFaq(site.content?.faq);
    if (faq.length) {
      blocks.push(
        <section id="faq" key="faq" className="wedding-fade-in" style={{ marginTop: '2.25rem', scrollMarginTop: 88 }}>
          <SectionTitle label={L.faq} theme={t} />
          <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem' }}>
            <FAQAccordion site={site} items={faq} />
          </div>
        </section>
      );
    }
  }
  if (site.sections.gallery) {
    const photos = (site.content?.galleryPhotos ?? []).filter(Boolean);
    if (photos.length) {
      blocks.push(
        <section key="gal" className="wedding-fade-in" style={{ marginTop: '2.5rem' }}>
          <SectionHeading label={L.gallery} color={t.primaryColor} theme={t} />
          <PhotoGallery site={site} photos={photos} />
        </section>
      );
    }
  }

  if (site.sections.giftRegistry && site.content?.giftRegistry) {
    blocks.push(
      <section id="gift-registry" key="gift-registry" className="wedding-fade-in" style={{ marginTop: '2.5rem', scrollMarginTop: 88 }}>
        <SectionHeading label={L.giftRegistry} color={t.primaryColor} theme={t} />
        <GiftRegistrySection site={site} useCard={useCard} />
      </section>
    );
  }

  if (site.sections.guestMessage && site.content?.guestMessageText?.trim()) {
    blocks.push(
      <section key="guest" className="wedding-fade-in" style={{ marginTop: '2.5rem' }}>
        <SectionHeading label={L.guestMessage} color={t.primaryColor} theme={t} />
        <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem' }}>
          <p style={{ margin: 0, lineHeight: 1.8, whiteSpace: 'pre-wrap', fontSize: '1.05rem', fontStyle: 'italic' }}>{site.content.guestMessageText}</p>
        </div>
      </section>
    );
  }

  if (site.sections.dressCode && site.content?.dressCode?.text) {
    blocks.push(
      <section id="dress-code" key="dressCode" className="wedding-fade-in" style={{ marginTop: '2.5rem', scrollMarginTop: 88 }}>
        <SectionHeading label={L.dressCode} color={t.primaryColor} theme={t} />
        <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem' }}>
          <p style={{ marginTop: 0, lineHeight: 1.65 }}>{site.content.dressCode.text}</p>
          {!!site.content.dressCode.colors?.length && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
              {site.content.dressCode.colors.map((c, i) => (
                <div key={`${c}-${i}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span style={{ width: 36, height: 36, borderRadius: 999, background: c, border: '2px solid #fff', boxShadow: '0 2px 8px #0002' }} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (site.sections.qrCode) {
    blocks.push(
      <section key="qr" className="wedding-fade-in" style={{ marginTop: '2.5rem', textAlign: 'center' }}>
        <SectionHeading label={L.qrCode} color={t.primaryColor} theme={t} />
        <QRCodeSection site={site} />
      </section>
    );
  }

  return blocks;
}

/**
 * Galerie éditoriale : mosaïque à colonnes (masonry), hauteurs naturelles,
 * la première photo mise en avant, lightbox plein écran avec navigation.
 */
export function PhotoGallery({ site, photos }: { site: WeddingSite; photos: string[] }) {
  const t = site.theme;
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? null : (i + 1) % photos.length));
      if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? null : (i - 1 + photos.length) % photos.length));
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [lightbox, photos.length]);

  const radius = Math.max(4, t.borderRadius);

  return (
    <>
      {/* Mise en avant de la 1re photo quand il y en a ≥ 3 — proportions d'origine
          (pas de recadrage forcé : un portrait reste un portrait). */}
      {photos.length >= 3 && (
        <button
          type="button"
          onClick={() => setLightbox(0)}
          style={{ display: 'block', width: '100%', padding: 0, border: 'none', background: 'none', cursor: 'zoom-in', marginTop: '0.75rem' }}
        >
          <img
            src={photos[0]}
            alt="Photo 1"
            loading="lazy"
            style={{ width: '100%', height: 'auto', display: 'block', borderRadius: radius, boxShadow: `0 18px 50px -22px ${t.primaryColor}66` }}
          />
        </button>
      )}
      <div style={{ columns: '2 220px', columnGap: 10, marginTop: 10 }}>
        {(photos.length >= 3 ? photos.slice(1) : photos).map((url, i) => {
          const idx = photos.length >= 3 ? i + 1 : i;
          return (
            <button
              key={`${idx}-${url.slice(-16)}`}
              type="button"
              onClick={() => setLightbox(idx)}
              style={{ display: 'block', width: '100%', padding: 0, border: 'none', background: 'none', cursor: 'zoom-in', marginBottom: 10, breakInside: 'avoid' }}
            >
              <img
                src={url}
                alt={`Photo ${idx + 1}`}
                loading="lazy"
                style={{ width: '100%', display: 'block', borderRadius: radius, boxShadow: `0 10px 30px -18px ${t.primaryColor}55`, transition: 'transform 0.3s ease' }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.015)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              />
            </button>
          );
        })}
      </div>

      {/* Lightbox */}
      {lightbox !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(12,10,8,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '3rem 1rem' }}
        >
          <img
            src={photos[lightbox]}
            alt={`Photo ${lightbox + 1}`}
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '92cqw', maxHeight: '86vh', objectFit: 'contain', borderRadius: 6, boxShadow: '0 30px 90px rgba(0,0,0,0.6)' }}
          />
          <button type="button" aria-label="Fermer" onClick={() => setLightbox(null)} style={lightboxBtn({ top: 14, right: 16 })}>✕</button>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Précédente"
                onClick={(e) => { e.stopPropagation(); setLightbox((lightbox - 1 + photos.length) % photos.length); }}
                style={lightboxBtn({ left: 12, top: '50%', transform: 'translateY(-50%)' })}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Suivante"
                onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + 1) % photos.length); }}
                style={lightboxBtn({ right: 12, top: '50%', transform: 'translateY(-50%)' })}
              >
                ›
              </button>
            </>
          )}
          <div style={{ position: 'absolute', bottom: 14, left: 0, right: 0, textAlign: 'center', color: '#fff', fontSize: '0.8rem', letterSpacing: '0.12em', opacity: 0.8 }}>
            {lightbox + 1} / {photos.length}
          </div>
        </div>
      )}
    </>
  );
}

function lightboxBtn(pos: CSSProperties): CSSProperties {
  return {
    position: 'absolute',
    ...pos,
    width: 42,
    height: 42,
    borderRadius: 999,
    border: '1px solid rgba(255,255,255,0.3)',
    background: 'rgba(255,255,255,0.08)',
    color: '#fff',
    fontSize: '1.3rem',
    lineHeight: 1,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
}

type TimelineItem = { id: string; type?: string; label: string; time?: string; place?: string; date?: string; description?: string; googleMapsUrl?: string; wazeUrl?: string };

function ProgramTimeline({ site, isVintage = false }: { site: WeddingSite; isVintage?: boolean }) {
  // Source du programme : jewishEvents en priorité (la date qu'on y saisit est
  // affichée telle quelle, sans passer par le `dayLabel` dérivé des rsvpEvents
  // qui ne se mettait jamais à jour visuellement) — même logique que Stripes.
  const jewishEvts = (site.content?.jewishEvents ?? []).filter((e) => e.enabled);
  // Le mariage (Houppa) en tête, puis les autres dans l'ordre chronologique
  // des dates/heures saisies (pas l'ordre d'activation).
  const events: TimelineItem[] = orderProgramEvents<TimelineItem>(
    jewishEvts.length
      ? jewishEvts.map((e) => ({ id: e.id, type: e.type, label: e.label, time: e.time, place: e.place, date: e.date, description: e.description, googleMapsUrl: e.googleMapsUrl, wazeUrl: e.wazeUrl }))
      : (site.rsvpForm?.events ?? [])
          .filter((e) => e.enabled)
          .map((e) => ({ id: e.id, label: e.label, time: e.time, place: e.place, date: e.dayLabel, description: e.shortDescription })),
    (e) => e.date,
    (e) => e.time,
    weddingYear(site.date),
  );
  const days = Array.from(new Set(events.map((e) => e.date?.trim() || '').filter(Boolean)));
  const [activeDay, setActiveDay] = useState(days[0] ?? '');

  useEffect(() => {
    if (!days.length) return;
    if (!activeDay || !days.includes(activeDay)) setActiveDay(days[0]);
  }, [days, activeDay]);

  const visible = useMemo(() => {
    if (!days.length || !activeDay) return events;
    return events.filter((e) => (e.date?.trim() || '') === activeDay);
  }, [activeDay, days, events]);

  // Couleurs adaptées à la section pleine couleur du modèle Vintage — bleu
  // canonique par défaut, couleurs de la combinaison quand il y en a une.
  const rc = resolveThemeColors(site.theme);
  const vt = vintageTokens(site.theme).colors;
  const hasCombo = Boolean(site.theme.colorCombination);
  const textColor = isVintage ? vt.onPrimary : site.theme.textColor;
  const mutedColor = isVintage ? (hasCombo ? vt.onPrimaryMuted : '#C7C2B4') : rc.mutedText;
  const dotColor = isVintage ? vt.onPrimaryMuted : rc.timeline;
  const lineColor = isVintage ? `${vt.lineOnPrimary}66` : `${rc.timeline}30`;
  const btnActiveBg = isVintage ? 'rgba(255,255,255,0.18)' : `${site.theme.secondaryColor}44`;
  const btnBg = isVintage ? 'rgba(255,255,255,0.08)' : '#fff';

  if (!events.length) {
    return <p style={{ margin: 0, opacity: 0.8, color: textColor }}>Programme à venir.</p>;
  }

  return (
    <div>
      {days.length > 1 ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {days.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setActiveDay(day)}
              style={{
                border: `1px solid ${isVintage ? `${vt.lineOnPrimary}66` : `${rc.border}60`}`,
                borderRadius: 999,
                padding: '0.35rem 0.75rem',
                background: activeDay === day ? btnActiveBg : btnBg,
                color: textColor,
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {day}
            </button>
          ))}
        </div>
      ) : null}
      <div style={{ display: 'grid', gap: '0.85rem' }}>
        {visible.map((ev, idx) => (
          <article key={ev.id} style={{ display: 'grid', gridTemplateColumns: '26px 1fr', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: dotColor, display: 'inline-block', marginTop: 7, opacity: 0.85 }} />
              {idx < visible.length - 1 ? <span style={{ marginTop: 4, width: 2, flex: 1, minHeight: 28, background: lineColor }} /> : null}
            </div>
            {/* Aligné sur la frise (et non centré à côté de la pastille) */}
            <div style={{ textAlign: 'start' }}>
              <p style={{ margin: '0 0 0.2rem', fontWeight: 700, color: textColor }}>{ev.label}</p>
              <p style={{ margin: '0 0 0.2rem', fontSize: '0.9rem', color: mutedColor }}>{[ev.date, ev.time, ev.place].filter(Boolean).join(' · ') || 'Horaire à confirmer'}</p>
              {ev.description ? <p style={{ margin: 0, fontSize: '0.9rem', color: mutedColor }}>{ev.description}</p> : null}
              {(() => {
                // Itinéraire de chaque événement : liens saisis, sinon son lieu,
                // sinon le lieu du mariage (tout événement a ses boutons)
                const links = directionsLinks(ev.place?.trim() || weddingPlaceQuery(site), ev.googleMapsUrl, ev.wazeUrl);
                if (!links.waze && !links.google) return null;
                const pill: CSSProperties = {
                  ...linkBtn(site),
                  color: textColor,
                  borderColor: isVintage ? `${vt.lineOnPrimary}88` : `${rc.border}66`,
                  borderRadius: 999,
                  padding: '0.32rem 0.85rem',
                  fontSize: '0.8rem',
                };
                return (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: '0.45rem' }}>
                    {links.waze ? <a href={links.waze} target="_blank" rel="noreferrer" style={pill}>Waze</a> : null}
                    {links.google ? <a href={links.google} target="_blank" rel="noreferrer" style={pill}>Google Maps</a> : null}
                  </div>
                );
              })()}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function FAQAccordion({ site, items }: { site: WeddingSite; items: { id: string; question: string; answer: string }[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const rc = resolveThemeColors(site.theme);
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {items.map((f, idx) => (
        <article key={f.id || idx} style={{ border: `1px solid ${rc.border}28`, borderRadius: 10, overflow: 'hidden' }}>
          <button
            type="button"
            onClick={() => setOpenIdx((p) => (p === idx ? null : idx))}
            style={{ width: '100%', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', padding: '0.62rem 0.75rem', fontWeight: 700, color: site.theme.textColor }}
          >
            {f.question}
          </button>
          {openIdx === idx ? <div style={{ padding: '0 0.75rem 0.75rem', lineHeight: 1.6, opacity: 0.92 }}>{f.answer}</div> : null}
        </article>
      ))}
    </div>
  );
}

function useCountdown(isoDate: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const target = isoDate ? new Date(isoDate).getTime() : NaN;
  const diff = !isNaN(target) ? Math.max(0, target - now) : 0;
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return { d, h, m, s };
}

function CountdownRow({ site, countdown }: { site: WeddingSite; countdown: { d: number; h: number; m: number; s: number } }) {
  const parts = [
    { label: site.language === 'fr' ? 'Jours' : site.language === 'he' ? 'ימים' : 'Days', value: String(countdown.d) },
    { label: site.language === 'fr' ? 'Heures' : site.language === 'he' ? 'שעות' : 'Hours', value: pad2(countdown.h) },
    { label: site.language === 'fr' ? 'Minutes' : site.language === 'he' ? 'דקות' : 'Minutes', value: pad2(countdown.m) },
    { label: site.language === 'fr' ? 'Secondes' : site.language === 'he' ? 'שניות' : 'Seconds', value: pad2(countdown.s) },
  ];
  const rc = resolveThemeColors(site.theme);
  // Décompte affiché UNE fois (avant : ligne « 0 Jours 00:00:00 » + cases),
  // cases sur fond carte pour se détacher du motif de fond.
  return (
    <div style={{ marginTop: '1.25rem' }}>
      <div className="wedding-countdown-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, maxWidth: 420, marginInline: 'auto' }}>
        {parts.map((p) => (
          <div key={p.label} style={{ border: `1px solid ${rc.border}40`, borderRadius: 12, padding: '0.7rem 0.35rem 0.6rem', background: site.theme.cardBackgroundColor ?? `${site.theme.backgroundColor}e6`, boxShadow: `0 6px 18px -14px ${site.theme.primaryColor}` }}>
            <div style={{ fontSize: '1.45rem', lineHeight: 1.1, fontWeight: 600, color: site.theme.primaryColor, fontVariantNumeric: 'tabular-nums' }}>{p.value}</div>
            <div style={{ marginTop: 4, fontSize: '0.62rem', letterSpacing: '0.16em', textTransform: 'uppercase', opacity: 0.7 }}>{p.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function linkBtn(site: WeddingSite): CSSProperties {
  const rc = resolveThemeColors(site.theme);
  return {
    border: `1px solid ${rc.border}55`,
    borderRadius: 10,
    padding: '0.4rem 0.65rem',
    textDecoration: 'none',
    color: site.theme.textColor,
    fontWeight: 600,
    fontSize: '0.84rem',
  };
}

/**
 * Titre des sections Programme / Lieux / FAQ : même style que les autres
 * sections (SectionHeading) sur Classique — avant, « PROGRAMME » en capitales
 * côtoyait « RSVP » en italique souligné. Les thèmes autonomes et Vintage
 * gardent leur titre historique.
 */
function SectionTitle({ label, theme }: { label: string; theme: WeddingSite['theme'] }) {
  const own = ['stripes-editorial', 'editorial-cards', 'voile-ivoire', 'vintage-blue'].includes(theme.style);
  if (!own) return <SectionHeading label={label} color={theme.primaryColor} theme={theme} />;
  return <h2 style={{ fontSize: '0.95rem', letterSpacing: '0.15em', textTransform: 'uppercase', color: theme.primaryColor }}>{label}</h2>;
}

function SectionHeading({ label, color, theme }: { label: string; color: string; theme?: WeddingSite['theme'] }) {
  const hs = theme?.heroStyle;

  // Magazine / editorial — left-aligned, bold rule
  if (hs === 'magazine' || hs === 'cinematic') {
    return (
      <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
        <div style={{ width: 3, height: 22, background: color, borderRadius: 2, flexShrink: 0 }} />
        <h2 style={{ fontSize: '0.95rem', fontWeight: 800, color: theme?.textColor ?? color, margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {label}
        </h2>
      </div>
    );
  }

  // Art-deco / oriental — geometric diamonds
  if (hs === 'art-deco') {
    return (
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', justifyContent: 'center' }}>
          <div style={{ width: 24, height: 1, background: color, opacity: 0.7 }} />
          <div style={{ width: 5, height: 5, background: color, transform: 'rotate(45deg)', opacity: 0.8 }} />
          <h2 style={{ fontSize: '0.62rem', letterSpacing: '0.55em', textTransform: 'uppercase', color, margin: 0, fontWeight: 700 }}>
            {label}
          </h2>
          <div style={{ width: 5, height: 5, background: color, transform: 'rotate(45deg)', opacity: 0.8 }} />
          <div style={{ width: 24, height: 1, background: color, opacity: 0.7 }} />
        </div>
      </div>
    );
  }

  // Luxe / royal — diamond flanked gradient lines
  if (hs === 'luxe' || hs === 'royal') {
    return (
      <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', justifyContent: 'center', marginBottom: '0.55rem' }}>
          <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, transparent, ${color}88)`, maxWidth: 80 }} />
          <div style={{ width: 5, height: 5, background: color, transform: 'rotate(45deg)', opacity: 0.85 }} />
          <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${color}88, transparent)`, maxWidth: 80 }} />
        </div>
        <h2 style={{ fontSize: '0.65rem', letterSpacing: '0.42em', textTransform: 'uppercase', color, margin: 0, fontWeight: 500 }}>
          {label}
        </h2>
      </div>
    );
  }

  // Letterpress / faire-part — italic serif with thin underline
  if (hs === 'letterpress' || hs === 'faire-part') {
    return (
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.2rem', fontStyle: 'italic', color: theme?.textColor ?? color, margin: '0 0 0.5rem', fontFamily: theme?.fontFamily, fontWeight: 500 }}>
          {label}
        </h2>
        <div style={{ width: 48, height: 1, background: color, margin: '0 auto', opacity: 0.4 }} />
      </div>
    );
  }

  // Garden / monogram — botanical flanked
  if (hs === 'garden' || hs === 'monogram') {
    return (
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', justifyContent: 'center' }}>
          <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="2.5" fill={color} opacity="0.6"/><circle cx="7" cy="2" r="1.5" fill={color} opacity="0.45"/><circle cx="7" cy="12" r="1.5" fill={color} opacity="0.45"/><circle cx="2" cy="7" r="1.5" fill={color} opacity="0.45"/><circle cx="12" cy="7" r="1.5" fill={color} opacity="0.45"/></svg>
          <h2 style={{ fontSize: '0.75rem', letterSpacing: '0.28em', textTransform: 'uppercase', color, margin: 0, fontWeight: 600 }}>
            {label}
          </h2>
          <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="2.5" fill={color} opacity="0.6"/><circle cx="7" cy="2" r="1.5" fill={color} opacity="0.45"/><circle cx="7" cy="12" r="1.5" fill={color} opacity="0.45"/><circle cx="2" cy="7" r="1.5" fill={color} opacity="0.45"/><circle cx="12" cy="7" r="1.5" fill={color} opacity="0.45"/></svg>
        </div>
      </div>
    );
  }

  // Minimal / editorial / split — thin left-anchored line
  if (hs === 'minimal' || hs === 'editorial' || hs === 'split') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.5rem' }}>
        <div style={{ width: 18, height: 1, background: color, flexShrink: 0, opacity: 0.7 }} />
        <h2 style={{ fontSize: '0.72rem', letterSpacing: '0.2em', textTransform: 'uppercase', color, margin: 0, fontWeight: 500 }}>
          {label}
        </h2>
      </div>
    );
  }

  // Default — centered underline (classic style)
  return (
    <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
      <h2
        style={{
          display: 'inline-block',
          fontSize: '0.82rem',
          letterSpacing: '0.22em',
          textTransform: 'uppercase',
          color,
          fontWeight: 700,
          margin: 0,
          paddingBottom: '0.5rem',
          borderBottom: `2px solid ${color}40`,
        }}
      >
        {label}
      </h2>
    </div>
  );
}

function CoupleStoryTimeline({ site }: { site: WeddingSite }) {
  const t = site.theme;
  const items = site.content?.coupleStory ?? [];
  return (
    <div style={{ position: 'relative', paddingLeft: 32, paddingRight: 8 }}>
      {/* vertical line */}
      <div
        style={{
          position: 'absolute',
          left: 14,
          top: 10,
          bottom: 10,
          width: 2,
          background: `linear-gradient(to bottom, ${t.primaryColor}60, ${t.secondaryColor}40)`,
          borderRadius: 2,
        }}
      />
      {items.map((item, idx) => (
        <article
          key={item.id}
          className="wedding-fade-in"
          style={{ position: 'relative', marginBottom: idx < items.length - 1 ? '2rem' : 0 }}
        >
          {/* dot */}
          <div
            style={{
              position: 'absolute',
              left: -23,
              top: 6,
              width: 20,
              height: 20,
              borderRadius: 999,
              background: t.primaryColor,
              border: `3px solid ${t.backgroundColor || '#fff'}`,
              boxShadow: `0 0 0 3px ${t.primaryColor}30`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
            }}
          >
            {item.emoji ? <span style={{ fontSize: 11 }}>{item.emoji}</span> : null}
          </div>
          <div
            style={{
              background: `${t.secondaryColor}12`,
              border: `1px solid ${t.primaryColor}20`,
              borderRadius: t.borderRadius,
              padding: '1rem 1.1rem',
            }}
          >
            <p style={{ margin: '0 0 0.25rem', fontSize: '0.75rem', fontWeight: 700, color: t.primaryColor, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              {item.year}
            </p>
            <p style={{ margin: '0 0 0.4rem', fontWeight: 700, fontSize: '1rem', color: t.textColor }}>{item.title}</p>
            {item.description ? (
              <p style={{ margin: 0, lineHeight: 1.7, fontSize: '0.93rem', opacity: 0.88 }}>{item.description}</p>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}

function JewishEventsSection({
  site,
  events,
  useCard,
}: {
  site: WeddingSite;
  events: import('../types').JewishWeddingEvent[];
  useCard: typeof cardStyleSurface;
}) {
  const t = site.theme;
  return (
    <div style={{ display: 'grid', gap: '0.85rem', marginTop: '0.75rem' }}>
      {events.map((ev) => (
        <article
          key={ev.id}
          style={{
            ...useCard({ theme: t }),
          }}
        >
          <div>
            <p style={{ margin: '0 0 0.2rem', fontWeight: 700, fontSize: '1rem' }}>{ev.label}</p>
            {(ev.date || ev.time) ? (
              <p style={{ margin: '0 0 0.2rem', fontSize: '0.88rem', color: t.primaryColor, fontWeight: 600 }}>
                {[ev.date, ev.time].filter(Boolean).join(' · ')}
              </p>
            ) : null}
            {ev.place ? <p style={{ margin: '0 0 0.2rem', fontSize: '0.88rem', opacity: 0.85 }}>{ev.place}</p> : null}
            {ev.description ? <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem', lineHeight: 1.6, opacity: 0.88 }}>{ev.description}</p> : null}
            {(() => {
              // Liens saisis, sinon le lieu de l'événement, sinon celui du mariage
              const links = directionsLinks(ev.place?.trim() || weddingPlaceQuery(site), ev.googleMapsUrl, ev.wazeUrl);
              return links.google || links.waze ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  {links.waze ? <a href={links.waze} target="_blank" rel="noreferrer" style={linkBtn(site)}>🚗 Waze</a> : null}
                  {links.google ? <a href={links.google} target="_blank" rel="noreferrer" style={linkBtn(site)}>📍 Google Maps</a> : null}
                </div>
              ) : null;
            })()}
          </div>
        </article>
      ))}
    </div>
  );
}

function HotelCard({ hotel: h, site }: { hotel: import('../types').AccommodationItem; site: WeddingSite }) {
  const t = site.theme;
  const rc = resolveThemeColors(t);
  const links = directionsLinks([h.name, h.address].filter((x) => x?.trim()).join(', '), h.googleMapsUrl, h.wazeUrl);
  return (
    <article style={{ border: `1px solid ${rc.border}25`, borderRadius: 12, padding: '0.85rem', display: 'grid', gap: '0.3rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <p style={{ margin: 0, fontWeight: 700, flex: 1 }}>🏨 {h.name || 'Hébergement'}</p>
        {h.stars ? (
          <span style={{ fontSize: '0.75rem', color: rc.icon }}>{'★'.repeat(Math.min(h.stars, 5))}</span>
        ) : null}
      </div>
      {h.address ? <p style={{ margin: 0, fontSize: '0.88rem', color: rc.mutedText }}>{h.address}</p> : null}
      {h.description ? <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.6, color: rc.mutedText }}>{h.description}</p> : null}
      {h.distanceOrDuration ? (
        <p style={{ margin: 0, fontSize: '0.82rem', color: rc.accent, fontWeight: 600 }}>{h.distanceOrDuration}</p>
      ) : null}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
        {links.google ? <a href={links.google} target="_blank" rel="noreferrer" style={linkBtn(site)}>📍 Maps</a> : null}
        {links.waze ? <a href={links.waze} target="_blank" rel="noreferrer" style={linkBtn(site)}>🚗 Waze</a> : null}
        {h.phone ? <a href={`tel:${h.phone}`} style={linkBtn(site)}>📞 Appeler</a> : null}
        {h.bookingUrl ? (
          <a href={h.bookingUrl} target="_blank" rel="noreferrer" style={{ ...linkBtn(site), background: rc.button, color: rc.buttonText, borderColor: rc.button }}>
            Réserver
          </a>
        ) : null}
      </div>
    </article>
  );
}

function GiftRegistrySection({ site, useCard }: { site: WeddingSite; useCard: typeof cardStyleSurface }) {
  const t = site.theme;
  const reg = site.content?.giftRegistry;
  if (!reg) return null;
  return (
    <div style={{ ...useCard({ theme: t }), marginTop: '0.75rem', textAlign: 'center' }}>
      {reg.introText ? (
        <p style={{ margin: '0 0 1.25rem', lineHeight: 1.7, fontSize: '1rem', fontStyle: 'italic' }}>{reg.introText}</p>
      ) : null}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {reg.externalUrl ? (
          <a
            href={reg.externalUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '0.75rem 1.5rem',
              borderRadius: t.borderRadius,
              border: `1px solid ${t.primaryColor}60`,
              color: t.textColor,
              textDecoration: 'none',
              fontWeight: 600,
              background: `${t.secondaryColor}18`,
              fontSize: '0.92rem',
            }}
          >
            🛍️ Voir la liste de cadeaux
          </a>
        ) : null}
        {reg.cagnotteUrl ? (
          <a
            href={reg.cagnotteUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '0.75rem 1.5rem',
              borderRadius: t.borderRadius,
              background: t.primaryColor,
              color: '#fff',
              textDecoration: 'none',
              fontWeight: 600,
              boxShadow: `0 6px 20px ${t.primaryColor}44`,
              fontSize: '0.92rem',
            }}
          >
            🎁 {reg.cagnotteLabel || 'Participer à la cagnotte'}
          </a>
        ) : null}
      </div>
      {reg.bankTransferInfo ? (
        <details style={{ marginTop: '1.25rem', textAlign: 'left' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem', color: t.primaryColor }}>
            Virement bancaire
          </summary>
          <pre style={{ marginTop: 8, fontSize: '0.85rem', lineHeight: 1.7, opacity: 0.88, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
            {reg.bankTransferInfo}
          </pre>
        </details>
      ) : null}
    </div>
  );
}

function QRCodeSection({ site }: { site: WeddingSite }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const url = typeof window !== 'undefined' ? window.location.href.split('?')[0] : '';

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, {
      width: 200,
      margin: 2,
      color: { dark: site.theme.primaryColor, light: '#ffffff00' },
    })
      .then(setDataUrl)
      .catch(() => null);
  }, [url, site.theme.primaryColor]);

  if (!dataUrl) return null;

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', marginTop: '0.5rem' }}>
      <div
        style={{
          padding: 16,
          borderRadius: site.theme.borderRadius,
          border: `1px solid ${site.theme.primaryColor}25`,
          background: '#fff',
          boxShadow: `0 8px 32px ${site.theme.primaryColor}14`,
        }}
      >
        <img src={dataUrl} alt="QR Code du site" width={160} height={160} />
      </div>
      <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.7, maxWidth: 220, lineHeight: 1.5 }}>
        {site.language === 'fr'
          ? 'Scannez ce QR code pour accéder au site depuis votre téléphone'
          : site.language === 'he'
          ? 'סרקו את הקוד לכניסה לאתר'
          : isWeddingEvent(site.eventType) ? 'Scan to open this wedding site on your phone' : 'Scan to open this site on your phone'}
      </p>
      <a
        href={dataUrl}
        download={`${site.slug}-qrcode.png`}
        style={{
          fontSize: '0.82rem',
          color: site.theme.primaryColor,
          fontWeight: 600,
          textDecoration: 'none',
          border: `1px solid ${site.theme.primaryColor}50`,
          borderRadius: 8,
          padding: '0.35rem 0.75rem',
        }}
      >
        ⬇ Télécharger
      </a>
    </div>
  );
}
