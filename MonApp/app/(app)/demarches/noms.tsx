/**
 * Vérification des noms : la même orthographe partout (acte, passeport,
 * ketouba, billets). Une lettre de différence peut bloquer un dossier.
 */
import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Carte, Entete, Mention } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

export default function Noms() {
  const { user } = useAuth();
  const { doc, resultat, update } = useDemarches();
  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  const p = resultat.parcours;
  const religieux = p.religieuxFR || p.rabbinatIL || p.religieuxAutrePays || p.horsRabbinatIL;
  const documents = [
    { id: 'acte', label: 'Acte de naissance' },
    { id: 'identite', label: 'Passeport / carte d’identité' },
    ...(religieux ? [{ id: 'ketouba', label: 'Texte de la ketouba (prénoms hébraïques, prénoms des pères)' }] : []),
    ...(p.rabbinatIL ? [{ id: 'teoudat', label: 'Teoudat zehout et dossier du Rabbinat' }] : []),
    { id: 'acte-mariage', label: 'Acte de mariage' },
    { id: 'billets', label: 'Billets du voyage de noces' },
  ];

  const basculer = (id: string) =>
    update((d) => ({ ...d, nomsVerifies: { ...(d.nomsVerifies ?? {}), [id]: !d.nomsVerifies?.[id] } }));

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre="Vérification des noms" surtitre="Mes démarches" />
      <ScrollView contentContainerStyle={st.contenu}>
        <Carte>
          <ThemedText style={st.texte}>
            Comparez l’orthographe exacte de vos noms et prénoms sur chaque document : accents, traits d’union, second
            prénom, nom d’usage, transcription de l’hébreu.
          </ThemedText>
          <ThemedText style={st.texte}>
            Ne changez pas un passeport juste avant le voyage de noces sans vérifier le nom inscrit sur les billets.
          </ThemedText>
        </Carte>
        <Carte style={{ paddingVertical: 4 }}>
          {documents.map((d, i) => {
            const ok = Boolean(doc.nomsVerifies?.[d.id]);
            return (
              <Pressable key={d.id} style={[st.ligne, i > 0 && st.sep]} onPress={() => basculer(d.id)}>
                <View style={[st.case, ok && st.caseOk]}>{ok ? <Ionicons name="checkmark" size={13} color="#fff" /> : null}</View>
                <ThemedText style={[st.label, ok && { color: C.textLight }]}>{d.label}</ThemedText>
              </Pressable>
            );
          })}
        </Carte>
        <Mention />
      </ScrollView>
    </ScreenLayout>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  texte: { fontSize: 14.5, color: C.textMid, lineHeight: 21 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.taupe },
  case: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.taupe, alignItems: 'center', justifyContent: 'center' },
  caseOk: { backgroundColor: C.sauge, borderColor: C.sauge },
  label: { flex: 1, fontSize: 15, color: C.textDark },
});
