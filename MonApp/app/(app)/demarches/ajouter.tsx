/**
 * « Ma mairie / mon rabbin demande autre chose » : ajouter une pièce ou une
 * étape, ou remettre une démarche retirée. Leur demande passe avant la règle
 * d'Oheve et n'est jamais écrasée par un recalcul.
 */
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Bouton, Carte, Entete, Mention } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { REGLES } from '@/lib/demarches/rules';
import { SECTION_LABELS, type Section } from '@/lib/demarches/types';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

const SECTIONS: Section[] = ['mairie', 'religieux', 'israel', 'apres'];

export default function Ajouter() {
  const { user } = useAuth();
  const { doc, update, profil } = useDemarches();
  const [titre, setTitre] = useState('');
  const [section, setSection] = useState<Section>('mairie');
  const [pieces, setPieces] = useState('');
  const [note, setNote] = useState('');
  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  const retirees = Object.entries(doc.surcharges ?? {}).filter(([, v]) => v.retiree);
  const libelle = (id: string) => {
    const [regleId, qui] = id.split(':');
    const r = REGLES.find((x) => x.id === regleId);
    const nom = qui === 'hatan' ? profil.prenomHatan || 'hatan' : qui === 'kala' ? profil.prenomKala || 'kala' : null;
    return `${r?.titre ?? regleId}${nom ? ` (${nom})` : ''}`;
  };

  const ajouter = () => {
    const t = titre.trim();
    if (!t) {
      Alert.alert('Titre requis', 'Écrivez ce que votre interlocuteur demande.');
      return;
    }
    const id = `perso-${Date.now()}`;
    update((d) => ({
      ...d,
      persos: [
        ...d.persos,
        {
          id,
          titre: t,
          section,
          pieces: pieces
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean),
          note: note.trim() || undefined,
        },
      ],
    }));
    router.replace(`/(app)/demarches/${id}` as never);
  };

  const remettre = (id: string) =>
    update((d) => {
      const { retiree: _r, ...reste } = d.surcharges[id] ?? {};
      return { ...d, surcharges: { ...d.surcharges, [id]: reste } };
    });

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre="Une demande en plus" surtitre="Mes démarches" />
      <ScrollView contentContainerStyle={st.contenu} keyboardShouldPersistTaps="handled">
        <ThemedText style={st.intro}>
          Votre mairie, votre rabbin ou le consulat demande autre chose ? Ajoutez-le : leur demande passe avant la liste
          d’Oheve. Pour modifier les pièces d’une démarche existante, ouvrez-la et touchez « Modifier ».
        </ThemedText>
        <Carte>
          <ThemedText style={st.label}>Ce qui est demandé</ThemedText>
          <TextInput
            style={st.input}
            placeholder="Ex. : attestation sur l’honneur"
            placeholderTextColor={C.textLight}
            value={titre}
            onChangeText={setTitre}
          />
          <ThemedText style={st.label}>Pour quel rendez-vous ?</ThemedText>
          <View style={st.chips}>
            {SECTIONS.map((s) => (
              <Pressable key={s} style={[st.chip, section === s && st.chipActif]} onPress={() => setSection(s)}>
                <ThemedText style={[st.chipTxt, section === s && { color: '#fff' }]}>{SECTION_LABELS[s]}</ThemedText>
              </Pressable>
            ))}
          </View>
          <ThemedText style={st.label}>Pièces (une par ligne, facultatif)</ThemedText>
          <TextInput style={[st.input, { minHeight: 80 }]} multiline textAlignVertical="top" value={pieces} onChangeText={setPieces} />
          <ThemedText style={st.label}>Note (jamais de numéro de pièce d’identité)</ThemedText>
          <TextInput style={[st.input, { minHeight: 60 }]} multiline textAlignVertical="top" value={note} onChangeText={setNote} />
          <Bouton label="Ajouter" icone="add" onPress={ajouter} />
        </Carte>

        {retirees.length > 0 ? (
          <Carte>
            <ThemedText style={st.label}>Démarches retirées</ThemedText>
            {retirees.map(([id]) => (
              <View key={id} style={st.retiree}>
                <ThemedText style={{ flex: 1, color: C.textMid }}>{libelle(id)}</ThemedText>
                <Pressable onPress={() => remettre(id)} hitSlop={8}>
                  <ThemedText style={{ color: C.saugeDark, fontWeight: '700' }}>Remettre</ThemedText>
                </Pressable>
              </View>
            ))}
          </Carte>
        ) : null}
        <Mention />
      </ScrollView>
    </ScreenLayout>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  intro: { fontSize: 14.5, color: C.textMid, lineHeight: 21 },
  label: { fontSize: 13, color: C.textLight, fontWeight: '600' },
  input: {
    backgroundColor: C.ivoire,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: C.beige,
    padding: 12,
    fontSize: 14.5,
    color: C.textDark,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.pill, backgroundColor: C.saugePale },
  chipActif: { backgroundColor: C.saugeDark },
  chipTxt: { fontSize: 13.5, color: C.textMid, fontWeight: '600' },
  retiree: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
});
