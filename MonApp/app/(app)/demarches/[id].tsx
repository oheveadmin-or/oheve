/**
 * Fiche d'une démarche : pourquoi, pour qui, où, quand, pièces, erreurs
 * fréquentes, source officielle, statut, note et calendrier.
 */
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { DateJour } from '@/components/demarches/date-jour';
import { CartePdf } from '@/components/demarches/pdfs';
import { BadgeType, Bouton, Carte, Entete, Mention, fmtCourt } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { ajouterAuCalendrier, dateCalendrier, retirerDuCalendrier } from '@/lib/demarches/calendar';
import { REGLES } from '@/lib/demarches/rules';
import { AUTORITE_LABELS, SECTION_LABELS, STATUTS, STATUT_LABELS, type Statut } from '@/lib/demarches/types';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

export default function FicheDemarche() {
  const { id: brut } = useLocalSearchParams<{ id: string }>();
  const id = decodeURIComponent(String(brut ?? ''));
  const { user } = useAuth();
  const { resultat, update, doc } = useDemarches();
  const d = resultat.demarches.find((x) => x.id === id);
  const [editPieces, setEditPieces] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [emis, setEmis] = useState(false);
  const [calBusy, setCalBusy] = useState(false);

  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  if (!d) {
    return (
      <ScreenLayout edges={['top', 'left', 'right']}>
        <Entete titre="Démarche" />
        <ThemedText style={{ color: C.textMid, marginTop: 20 }}>
          Cette démarche ne vous concerne plus avec vos réponses actuelles.
        </ThemedText>
      </ScreenLayout>
    );
  }

  const regle = REGLES.find((r) => r.id === d.regleId);
  const validiteJours = regle?.delais?.validiteJours;

  const setAvancement = (patch: Partial<{ statut: Statut; emisLe?: string; note?: string }>) =>
    update((dd) => ({
      ...dd,
      avancement: {
        ...dd.avancement,
        [d.id]: {
          ...dd.avancement[d.id],
          statut: dd.avancement[d.id]?.statut ?? 'a_faire',
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      },
    }));

  const enregistrerPieces = () => {
    const pieces = (editPieces ?? '')
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
    if (d.perso) {
      update((dd) => ({ ...dd, persos: dd.persos.map((p) => (p.id === d.id ? { ...p, pieces } : p)) }));
    } else {
      update((dd) => ({ ...dd, surcharges: { ...dd.surcharges, [d.id]: { ...dd.surcharges[d.id], pieces } } }));
    }
    setEditPieces(null);
  };

  const retirer = () =>
    Alert.alert(
      d.perso ? 'Supprimer cette démarche ?' : 'Retirer cette démarche ?',
      d.perso
        ? 'Elle disparaîtra de votre liste.'
        : 'Votre mairie ou votre rabbin ne la demande pas ? Elle disparaîtra de votre liste. Vous pourrez la remettre depuis « Ajouter une démarche demandée en plus ».',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: d.perso ? 'Supprimer' : 'Retirer',
          style: 'destructive',
          onPress: () => {
            if (d.perso) update((dd) => ({ ...dd, persos: dd.persos.filter((p) => p.id !== d.id) }));
            else update((dd) => ({ ...dd, surcharges: { ...dd.surcharges, [d.id]: { ...dd.surcharges[d.id], retiree: true } } }));
            router.back();
          },
        },
      ],
    );

  const calendrier = async () => {
    if (!user?.accessToken) return;
    setCalBusy(true);
    const ok = d.calendarEventId && d.calendarDate === dateCalendrier(d)
      ? (await retirerDuCalendrier(user.accessToken, d), true)
      : await ajouterAuCalendrier(user.accessToken, d);
    setCalBusy(false);
    if (!ok) Alert.alert('Calendrier', 'Impossible d’ajouter la date pour le moment. Réessayez plus tard.');
  };

  const dateCal = dateCalendrier(d);
  const dansCalendrier = Boolean(d.calendarEventId) && d.calendarDate === dateCal;

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre={d.titre} surtitre={SECTION_LABELS[d.section]} />
      <ScrollView contentContainerStyle={st.contenu} keyboardShouldPersistTaps="handled">
        <View style={st.badges}>
          <BadgeType type={d.type} />
          {d.bloquant ? (
            <View style={[st.badge, { backgroundColor: C.errorPale }]}>
              <ThemedText style={[st.badgeTxt, { color: '#9E5555' }]}>Peut bloquer le mariage</ThemedText>
            </View>
          ) : null}
          {d.surchargee || d.perso ? (
            <View style={[st.badge, { backgroundColor: C.beige }]}>
              <ThemedText style={st.badgeTxt}>Modifié selon votre interlocuteur</ThemedText>
            </View>
          ) : null}
        </View>

        <Carte>
          <Ligne icone="person-outline" label="Pour qui" valeur={d.pourQui} />
          {d.ou ? <Ligne icone="location-outline" label="Où" valeur={d.ou} /> : null}
          {!d.perso ? <Ligne icone="business-outline" label="Qui décide" valeur={AUTORITE_LABELS[d.autorite]} /> : null}
          <ThemedText style={st.pourquoi}>{d.pourquoi}</ThemedText>
        </Carte>

        <Carte>
          <ThemedText style={st.h}>Où en êtes-vous ?</ThemedText>
          <View style={st.statuts}>
            {STATUTS.map((s) => (
              <Pressable
                key={s}
                onPress={() => setAvancement({ statut: s })}
                style={[st.statut, d.statut === s && st.statutActif]}
              >
                <ThemedText style={[st.statutTxt, d.statut === s && { color: '#fff' }]}>{STATUT_LABELS[s]}</ThemedText>
              </Pressable>
            ))}
          </View>
        </Carte>

        {d.aPartirDu || d.idealementAvant || d.dernierDelai ? (
          <Carte>
            <ThemedText style={st.h}>Quand</ThemedText>
            {d.aPartirDu ? (
              <Ligne
                icone="hourglass-outline"
                label={validiteJours ? 'N’allez pas le demander avant le' : 'À partir du'}
                valeur={fmtCourt(d.aPartirDu)}
              />
            ) : null}
            {d.idealementAvant ? <Ligne icone="flag-outline" label="Idéalement avant le" valeur={fmtCourt(d.idealementAvant)} /> : null}
            {d.dernierDelai ? <Ligne icone="alert-circle-outline" label="Dernier délai" valeur={fmtCourt(d.dernierDelai)} /> : null}
            {d.datesEstimees ? (
              <ThemedText style={st.petit}>Dates estimées : précisez vos dates dans vos réponses pour un calcul exact.</ThemedText>
            ) : null}
            {d.enRetard ? (
              <ThemedText style={[st.petit, { color: '#8A6E4B' }]}>
                La date conseillée est passée : appelez votre interlocuteur, il vous dira ce qui reste possible.
              </ThemedText>
            ) : null}
            {dateCal ? (
              <Bouton
                secondaire
                icone={dansCalendrier ? 'calendar' : 'calendar-outline'}
                label={
                  calBusy
                    ? '…'
                    : dansCalendrier
                      ? 'Retirer du calendrier'
                      : d.calendarEventId
                        ? 'Mettre à jour dans le calendrier'
                        : 'Ajouter au calendrier'
                }
                disabled={calBusy}
                onPress={calendrier}
              />
            ) : null}
          </Carte>
        ) : null}

        {validiteJours ? (
          <Carte>
            <ThemedText style={st.h}>Date d’émission de l’acte</ThemedText>
            <ThemedText style={st.petit}>
              Indiquez-la pour savoir s’il sera encore valable au dépôt ({validiteJours} jours).
            </ThemedText>
            {d.emisLe ? (
              <ThemedText style={[st.valeur, { color: d.validite?.valable === false ? C.error : C.saugeDark }]}>
                Émis le {fmtCourt(d.emisLe)} ·{' '}
                {d.validite
                  ? d.validite.valable
                    ? `valable au dépôt (jusqu’au ${fmtCourt(d.validite.jusquAu)})`
                    : `périmé au dépôt prévu (valable jusqu’au ${fmtCourt(d.validite.jusquAu)})`
                  : 'date de dépôt inconnue'}
              </ThemedText>
            ) : null}
            {emis ? (
              <DateJour
                value={d.emisLe}
                onChange={(v) => {
                  setAvancement({ emisLe: v, statut: d.statut === 'a_faire' || d.statut === 'demande' ? 'recu' : d.statut });
                  setEmis(false);
                }}
              />
            ) : (
              <Pressable onPress={() => setEmis(true)}>
                <ThemedText style={st.lienTxt}>{d.emisLe ? 'Modifier la date' : 'Saisir la date d’émission'}</ThemedText>
              </Pressable>
            )}
          </Carte>
        ) : null}

        <Carte>
          <View style={st.rowBetween}>
            <ThemedText style={st.h}>Pièces</ThemedText>
            {editPieces === null ? (
              <Pressable onPress={() => setEditPieces(d.pieces.join('\n'))} hitSlop={8}>
                <ThemedText style={st.lienTxt}>Modifier</ThemedText>
              </Pressable>
            ) : null}
          </View>
          {editPieces !== null ? (
            <>
              <ThemedText style={st.petit}>Une pièce par ligne, comme votre interlocuteur les demande.</ThemedText>
              <TextInput
                style={[st.input, { minHeight: 110 }]}
                multiline
                value={editPieces}
                onChangeText={setEditPieces}
                textAlignVertical="top"
              />
              <Bouton label="Enregistrer" onPress={enregistrerPieces} />
            </>
          ) : d.pieces.length === 0 ? (
            <ThemedText style={st.petit}>Pas de pièce particulière.</ThemedText>
          ) : (
            d.pieces.map((p) => (
              <View key={p} style={st.piece}>
                <Ionicons name="document-text-outline" size={15} color={C.saugeDark} />
                <ThemedText style={st.pieceTxt}>{p}</ThemedText>
              </View>
            ))
          )}
        </Carte>

        <CartePdf demarcheId={d.id} />

        {d.erreurs.length > 0 ? (
          <Carte>
            <ThemedText style={st.h}>Erreurs fréquentes</ThemedText>
            {d.erreurs.map((e) => (
              <View key={e} style={st.piece}>
                <Ionicons name="alert-outline" size={15} color={C.warning} />
                <ThemedText style={st.pieceTxt}>{e}</ThemedText>
              </View>
            ))}
          </Carte>
        ) : null}

        {d.lien ? (
          <Pressable style={st.lienCarte} onPress={() => router.push(d.lien!.route as never)}>
            <Ionicons name="people-outline" size={18} color={C.saugeDark} />
            <ThemedText style={[st.valeur, { flex: 1 }]}>Voir : {d.lien.label}</ThemedText>
            <Ionicons name="chevron-forward" size={16} color={C.textLight} />
          </Pressable>
        ) : null}

        <Carte>
          <ThemedText style={st.h}>Note</ThemedText>
          <ThemedText style={st.petit}>N’écrivez jamais de numéro de passeport, de teoudat zehout ou de sécurité sociale.</ThemedText>
          <TextInput
            style={[st.input, { minHeight: 80 }]}
            multiline
            textAlignVertical="top"
            placeholder="Ex. : rendez-vous pris le 12, demander la liste par mail"
            placeholderTextColor={C.textLight}
            value={note ?? doc.avancement[d.id]?.note ?? ''}
            onChangeText={setNote}
            onBlur={() => {
              if (note !== null) setAvancement({ note: note.trim() || undefined });
            }}
          />
        </Carte>

        {d.aConfirmer ? (
          <View style={st.confirmer}>
            <Ionicons name="help-circle-outline" size={16} color={C.saugeDark} />
            <ThemedText style={st.confirmerTxt}>{d.aConfirmer}</ThemedText>
          </View>
        ) : null}

        {d.source ? (
          <Pressable onPress={() => Linking.openURL(d.source)} style={st.source}>
            <ThemedText style={st.lienTxt}>Source officielle</ThemedText>
            <ThemedText style={st.petit}>Vérifié le {fmtCourt(d.verifieLe)}</ThemedText>
          </Pressable>
        ) : null}

        <Pressable onPress={retirer} style={{ alignSelf: 'center', padding: 10 }}>
          <ThemedText style={{ color: C.error, fontWeight: '600' }}>
            {d.perso ? 'Supprimer cette démarche' : 'Ma mairie / mon rabbin ne la demande pas'}
          </ThemedText>
        </Pressable>
        <Mention />
      </ScrollView>
    </ScreenLayout>
  );
}

function Ligne({ icone, label, valeur }: { icone: keyof typeof Ionicons.glyphMap; label: string; valeur: string }) {
  return (
    <View style={st.ligne}>
      <Ionicons name={icone} size={16} color={C.saugeDark} />
      <ThemedText style={st.label}>{label}</ThemedText>
      <ThemedText style={st.valeur}>{valeur}</ThemedText>
    </View>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill },
  badgeTxt: { fontSize: 11, fontWeight: '600', color: C.moka },
  h: { fontSize: 15, fontWeight: '700', color: C.textDark },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  label: { fontSize: 13.5, color: C.textLight },
  valeur: { fontSize: 14, color: C.textDark, fontWeight: '600', flexShrink: 1 },
  pourquoi: { fontSize: 15, color: C.textMid, lineHeight: 22 },
  petit: { fontSize: 12.5, color: C.textLight, lineHeight: 18 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lienTxt: { color: C.saugeDark, fontWeight: '700', fontSize: 14 },
  piece: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  pieceTxt: { flex: 1, fontSize: 14, color: C.textMid, lineHeight: 20 },
  input: {
    backgroundColor: C.ivoire,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: C.beige,
    padding: 12,
    fontSize: 14.5,
    color: C.textDark,
  },
  statuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statut: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.pill, backgroundColor: C.saugePale },
  statutActif: { backgroundColor: C.saugeDark },
  statutTxt: { fontSize: 13.5, color: C.textMid, fontWeight: '600' },
  lienCarte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: RADIUS.md,
    backgroundColor: C.saugePale,
  },
  confirmer: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', paddingHorizontal: 4 },
  confirmerTxt: { flex: 1, fontSize: 13, color: C.saugeDark, lineHeight: 18 },
  source: { paddingHorizontal: 4, gap: 2 },
});
