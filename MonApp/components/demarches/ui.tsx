/**
 * Briques visuelles de « Mes démarches » (charte Oheve : ivoire, sauge, Fraunces).
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { C, RADIUS, SERIF } from '@/constants/OheveTheme';
import type { Demarche, NiveauAlerte, Statut, TypeRegle } from '@/lib/demarches/types';
import { STATUT_LABELS } from '@/lib/demarches/types';

export const MENTION_LEGALE =
  'Oheve vous aide à vous organiser. La mairie, le consulat, le notaire ou le rabbin a le dernier mot.';

/** Croix : quitter Mes démarches d'un coup, retour à l'onglet d'où on vient. */
export function quitterDemarches(): void {
  Keyboard.dismiss(); // une note en cours de saisie s'enregistre à la perte du focus
  if (router.canDismiss()) router.dismissAll();
  else router.replace('/(app)/(tabs)' as never);
}

export function Entete({
  titre,
  surtitre,
  onBack,
  onFermer,
}: {
  titre: string;
  surtitre?: string;
  onBack?: () => void;
  /** À faire avant de quitter avec la croix (enregistrer les réponses). */
  onFermer?: () => void;
}) {
  return (
    <View style={s.entete}>
      <Pressable
        hitSlop={12}
        style={s.retour}
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)' as never)))}
        accessibilityRole="button"
        accessibilityLabel="Retour"
      >
        <Ionicons name="chevron-back" size={22} color={C.saugeDark} />
      </Pressable>
      <View style={{ flex: 1 }}>
        {surtitre ? <ThemedText style={s.surtitre}>{surtitre}</ThemedText> : null}
        <ThemedText style={s.titre} numberOfLines={3}>
          {titre}
        </ThemedText>
      </View>
      <Pressable
        hitSlop={12}
        style={s.retour}
        onPress={() => {
          onFermer?.();
          quitterDemarches();
        }}
        accessibilityRole="button"
        accessibilityLabel="Quitter"
      >
        <Ionicons name="close" size={22} color={C.saugeDark} />
      </Pressable>
    </View>
  );
}

export function Carte({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.carte, style]}>{children}</View>;
}

export function TitreSection({ children, droite }: { children: ReactNode; droite?: ReactNode }) {
  return (
    <View style={s.titreSectionRow}>
      <ThemedText style={s.titreSection}>{children}</ThemedText>
      {droite}
    </View>
  );
}

const TYPE_STYLE: Record<TypeRegle, { label: string; bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  officiel: { label: 'Délai officiel', bg: '#E9ECE3', fg: C.saugeDark, icon: 'shield-checkmark-outline' },
  habituel: { label: 'Pratique habituelle', bg: C.beige, fg: C.moka, icon: 'people-outline' },
  conseil: { label: 'Conseil Oheve', bg: C.warningPale, fg: '#8A6E4B', icon: 'bulb-outline' },
};

export function BadgeType({ type }: { type: TypeRegle }) {
  const t = TYPE_STYLE[type];
  return (
    <View style={[s.badge, { backgroundColor: t.bg }]}>
      <Ionicons name={t.icon} size={11} color={t.fg} />
      <ThemedText style={[s.badgeTxt, { color: t.fg }]}>{t.label}</ThemedText>
    </View>
  );
}

const STATUT_COULEUR: Record<Statut, { bg: string; fg: string }> = {
  a_faire: { bg: C.saugePale, fg: C.textMid },
  demande: { bg: C.warningPale, fg: '#8A6E4B' },
  recu: { bg: '#E9ECE3', fg: C.saugeDark },
  depose: { bg: '#E9ECE3', fg: C.saugeDark },
  valide: { bg: C.saugeDark, fg: '#fff' },
  pas_concerne: { bg: C.beige, fg: C.textLight },
};

export function PastilleStatut({ statut }: { statut: Statut }) {
  const c = STATUT_COULEUR[statut];
  return (
    <View style={[s.badge, { backgroundColor: c.bg }]}>
      <ThemedText style={[s.badgeTxt, { color: c.fg }]}>{STATUT_LABELS[statut]}</ThemedText>
    </View>
  );
}

const ALERTE_STYLE: Record<NiveauAlerte, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  bloquant: { bg: C.errorPale, fg: '#9E5555', icon: 'alert-circle' },
  attention: { bg: C.warningPale, fg: '#8A6E4B', icon: 'warning-outline' },
  info: { bg: C.saugePale, fg: C.saugeDark, icon: 'information-circle-outline' },
};

export function BlocAlerte({
  niveau,
  titre,
  texte,
  onPress,
}: {
  niveau: NiveauAlerte;
  titre: string;
  texte: string;
  onPress?: () => void;
}) {
  const a = ALERTE_STYLE[niveau];
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={[s.alerte, { backgroundColor: a.bg }]}>
      <Ionicons name={a.icon} size={20} color={a.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <ThemedText style={[s.alerteTitre, { color: a.fg }]}>{titre}</ThemedText>
        <ThemedText style={s.alerteTexte}>{texte}</ThemedText>
      </View>
    </Pressable>
  );
}

export function LigneDemarche({
  d,
  onPress,
  onCocher,
  compacte,
}: {
  d: Demarche;
  onPress: () => void;
  /** Case à cocher, comme dans la to-do : fait / à faire. */
  onCocher?: () => void;
  compacte?: boolean;
}) {
  const echeance = d.dernierDelai ?? d.idealementAvant;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.ligne, pressed && { opacity: 0.8 }]}>
      <Pressable
        disabled={!onCocher}
        onPress={onCocher}
        hitSlop={12}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: d.fait }}
        accessibilityLabel={`${d.titre}, ${d.pourQui}`}
        style={[s.puce, d.fait ? s.puceFaite : d.bloquant ? s.puceBloquante : null]}
      >
        {d.fait ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <ThemedText style={[s.ligneTitre, d.fait && s.ligneFaite]} numberOfLines={2}>
          {d.titre}
        </ThemedText>
        <ThemedText style={s.ligneSous} numberOfLines={1}>
          {d.pourQui}
          {!compacte && echeance && !d.fait
            ? d.tropTot
              ? ` · pas avant le ${fmtCourt(d.aPartirDu)}`
              : d.enRetard
                ? ' · à faire dès que possible'
                : ` · avant le ${fmtCourt(echeance)}`
            : ''}
        </ThemedText>
      </View>
      {d.statut !== 'a_faire' && d.statut !== 'valide' && !compacte ? <PastilleStatut statut={d.statut} /> : null}
      <Ionicons name="chevron-forward" size={16} color={C.textLight} />
    </Pressable>
  );
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function fmtCourt(day?: string): string {
  if (!day) return '';
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MOIS_COURTS[m - 1]} ${y}`;
}

export function Choix({
  label,
  sous,
  actif,
  onPress,
}: {
  label: string;
  sous?: string;
  actif: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: actif }}
      style={({ pressed }) => [s.choix, actif && s.choixActif, pressed && { opacity: 0.85 }]}
    >
      <View style={[s.radio, actif && s.radioActif]}>{actif ? <View style={s.radioPoint} /> : null}</View>
      <View style={{ flex: 1 }}>
        <ThemedText style={[s.choixLabel, actif && { color: C.textDark }]}>{label}</ThemedText>
        {sous ? <ThemedText style={s.choixSous}>{sous}</ThemedText> : null}
      </View>
    </Pressable>
  );
}

export function Bouton({
  label,
  onPress,
  secondaire,
  icone,
  disabled,
}: {
  label: string;
  onPress: () => void;
  secondaire?: boolean;
  icone?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.bouton,
        secondaire && s.boutonSecondaire,
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.85 },
      ]}
    >
      {icone ? <Ionicons name={icone} size={17} color={secondaire ? C.saugeDark : '#fff'} /> : null}
      <ThemedText style={[s.boutonTxt, secondaire && { color: C.saugeDark }]}>{label}</ThemedText>
    </Pressable>
  );
}

export function Mention() {
  return (
    <View style={s.mention}>
      <Ionicons name="information-circle-outline" size={14} color={C.textLight} />
      <ThemedText style={s.mentionTxt}>{MENTION_LEGALE}</ThemedText>
    </View>
  );
}

export const s = StyleSheet.create({
  entete: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6, paddingBottom: 10 },
  retour: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.saugePale },
  surtitre: { fontSize: 12, color: C.textLight, letterSpacing: 0.4, textTransform: 'uppercase' },
  titre: { fontSize: 24, fontFamily: SERIF.medium, color: C.textDark, lineHeight: 30 },
  carte: {
    backgroundColor: C.card,
    borderRadius: RADIUS.md,
    padding: 16,
    gap: 10,
    shadowColor: C.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  titreSectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  titreSection: { fontSize: 19, fontFamily: SERIF.medium, color: C.textDark },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  badgeTxt: { fontSize: 11, fontWeight: '600' },
  alerte: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: RADIUS.md },
  alerteTitre: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  alerteTexte: { fontSize: 13.5, color: C.textMid, lineHeight: 19 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  puce: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: C.taupe, alignItems: 'center', justifyContent: 'center' },
  puceFaite: { backgroundColor: C.sauge, borderColor: C.sauge },
  puceBloquante: { borderColor: C.error },
  ligneTitre: { fontSize: 15, color: C.textDark, fontWeight: '600' },
  ligneFaite: { color: C.textLight, textDecorationLine: 'line-through' },
  ligneSous: { fontSize: 12.5, color: C.textLight },
  choix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.md,
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderColor: C.beige,
  },
  choixActif: { borderColor: C.sauge, backgroundColor: '#F7F8F4' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: C.taupe, alignItems: 'center', justifyContent: 'center' },
  radioActif: { borderColor: C.saugeDark },
  radioPoint: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.saugeDark },
  choixLabel: { fontSize: 15, color: C.textMid, fontWeight: '600' },
  choixSous: { fontSize: 12.5, color: C.textLight, marginTop: 2 },
  bouton: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.saugeDark,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
  },
  boutonSecondaire: { backgroundColor: C.saugePale },
  boutonTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  mention: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', paddingVertical: 12 },
  mentionTxt: { flex: 1, fontSize: 12, color: C.textLight, lineHeight: 17 },
});
