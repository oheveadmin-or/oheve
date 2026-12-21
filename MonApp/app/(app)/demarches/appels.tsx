/**
 * Appels et rendez-vous : questions prêtes à poser à la mairie, au rabbin,
 * au Rabbinat ou au consulat, avec une zone de notes par interlocuteur.
 */
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Bouton, Carte, Entete, Mention } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { questionsAppels } from '@/lib/demarches/engine';
import { AUTORITE_LABELS } from '@/lib/demarches/types';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

export default function Appels() {
  const { user } = useAuth();
  const { doc, resultat, update } = useDemarches();
  const [brouillons, setBrouillons] = useState<Record<string, string>>({});

  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  const listes = questionsAppels(resultat, doc.reponses);

  const enregistrer = (autorite: string) => {
    const texte = brouillons[autorite];
    if (texte === undefined) return;
    update((d) => ({ ...d, notesAppels: { ...(d.notesAppels ?? {}), [autorite]: texte.trim() } }));
  };

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre="Appels et rendez-vous" surtitre="Mes démarches" />
      <ScrollView contentContainerStyle={st.contenu} keyboardShouldPersistTaps="handled">
        {listes.length === 0 ? (
          <ThemedText style={st.vide}>Répondez au questionnaire pour voir les questions à poser.</ThemedText>
        ) : null}
        {listes.map((l) => (
          <Carte key={l.autorite}>
            <ThemedText style={st.h}>{AUTORITE_LABELS[l.autorite]}</ThemedText>
            {l.questions.map((q) => (
              <View key={q} style={st.q}>
                <Ionicons name="chatbubble-ellipses-outline" size={15} color={C.saugeDark} />
                <ThemedText style={st.qTxt}>{q}</ThemedText>
              </View>
            ))}
            <ThemedText style={st.petit}>
              Vos notes (jamais de numéro de passeport, de teoudat zehout ou de sécurité sociale)
            </ThemedText>
            <TextInput
              style={st.input}
              multiline
              textAlignVertical="top"
              placeholder="Réponses, nom de la personne, prochain rendez-vous…"
              placeholderTextColor={C.textLight}
              value={brouillons[l.autorite] ?? doc.notesAppels?.[l.autorite] ?? ''}
              onChangeText={(t) => setBrouillons((b) => ({ ...b, [l.autorite]: t }))}
              onBlur={() => enregistrer(l.autorite)}
            />
          </Carte>
        ))}
        <Bouton
          secondaire
          icone="calendar-outline"
          label="Noter un rendez-vous dans le calendrier"
          onPress={() => router.push('/(app)/(tabs)/calendar' as never)}
        />
        <Mention />
      </ScrollView>
    </ScreenLayout>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  vide: { color: C.textMid, marginTop: 20 },
  h: { fontSize: 17, fontWeight: '700', color: C.textDark },
  q: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  qTxt: { flex: 1, fontSize: 14.5, color: C.textMid, lineHeight: 20 },
  petit: { fontSize: 12.5, color: C.textLight, marginTop: 4 },
  input: {
    minHeight: 80,
    backgroundColor: C.ivoire,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: C.beige,
    padding: 12,
    fontSize: 14.5,
    color: C.textDark,
  },
});
