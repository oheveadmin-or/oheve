/**
 * « Mes démarches » — accueil.
 * En 5 secondes : quoi faire maintenant, ce qui peut bloquer, où on en est.
 */
import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  BlocAlerte,
  Bouton,
  Carte,
  Entete,
  LigneDemarche,
  Mention,
  TitreSection,
  fmtCourt,
} from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS, SERIF } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { resynchroniserCalendrier } from '@/lib/demarches/calendar';
import { demarchePourTache } from '@/lib/demarches/engine';
import { effacerDemarches } from '@/lib/demarches/store';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

const OUTILS: { route: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { route: '/(app)/demarches/appels', label: 'Appels et rendez-vous', icon: 'call-outline' },
  { route: '/(app)/demarches/dossier', label: 'Dossier à emporter', icon: 'folder-open-outline' },
  { route: '/(app)/demarches/noms', label: 'Vérification des noms', icon: 'text-outline' },
  { route: '/(app)/demarches/ajouter', label: 'Ma mairie ou mon rabbin demande autre chose', icon: 'add-circle-outline' },
];

export default function DemarchesAccueil() {
  const { user } = useAuth();
  const { doc, ready, resultat } = useDemarches();

  // Ouvert depuis une tâche de la to-do : on va droit à la démarche liée.
  const { tache } = useLocalSearchParams<{ tache?: string }>();
  useEffect(() => {
    if (!tache || !ready || !doc.questionnaireFini) return;
    const d = demarchePourTache(resultat, String(tache));
    router.setParams({ tache: undefined } as never);
    if (d) router.push(`/(app)/demarches/${encodeURIComponent(d.id)}` as never);
  }, [tache, ready, doc.questionnaireFini, resultat]);

  // Date déplacée : les rappels déjà ajoutés au calendrier suivent (jamais de doublon).
  const token = user?.accessToken;
  useEffect(() => {
    if (ready && token) resynchroniserCalendrier(token, resultat.demarches).catch(() => {});
  }, [ready, token, resultat.demarches]);

  // Bar/Bat Mitsva, Brit Mila… : cet écran n'existe pas.
  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  const ouvrir = (id: string) => router.push(`/(app)/demarches/${encodeURIComponent(id)}` as never);

  if (!ready && !doc.questionnaireFini) {
    return (
      <ScreenLayout edges={['top', 'left', 'right']}>
        <Entete titre="Mes démarches" surtitre="Papiers du mariage" />
        <ActivityIndicator color={C.sauge} style={{ marginTop: 60 }} />
      </ScreenLayout>
    );
  }

  if (!doc.questionnaireFini) {
    return (
      <ScreenLayout edges={['top', 'left', 'right']}>
        <Entete titre="Mes démarches" surtitre="Papiers du mariage" />
        <ScrollView contentContainerStyle={st.contenu}>
          <Carte>
            <ThemedText style={st.introTitre}>Quels papiers, pour qui, et quand ?</ThemedText>
            <ThemedText style={st.introTexte}>
              Répondez à quelques questions (2 minutes). Oheve vous dit ensuite quoi préparer pour la mairie, le mariage
              juif et, si besoin, le consulat et Israël, avec les bonnes dates.
            </ThemedText>
            <View style={st.puce}>
              <Ionicons name="people-outline" size={16} color={C.saugeDark} />
              <ThemedText style={st.puceTxt}>
                Vos réponses sont visibles par vous deux, sur ce compte partagé.
              </ThemedText>
            </View>
            <View style={st.puce}>
              <Ionicons name="lock-closed-outline" size={16} color={C.saugeDark} />
              <ThemedText style={st.puceTxt}>
                Aucun scan, aucun numéro de passeport ou de teoudat zehout : seulement des statuts et des dates.
              </ThemedText>
            </View>
            <Bouton label="Commencer" icone="arrow-forward" onPress={() => router.push('/(app)/demarches/questionnaire' as never)} />
          </Carte>
          <Mention />
        </ScrollView>
      </ScreenLayout>
    );
  }

  const { progression, maintenant, alertes, sections, manquantes, parcours, dates, urgent } = resultat;
  const alertesFortes = alertes.filter((a) => a.niveau !== 'info');
  const alertesInfo = alertes.filter((a) => a.niveau === 'info');

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre="Mes démarches" surtitre="Papiers du mariage" />
      <ScrollView contentContainerStyle={st.contenu} showsVerticalScrollIndicator={false}>
        {/* 1. Où on en est */}
        <Carte style={{ backgroundColor: C.saugeDark }}>
          <ThemedText style={st.parcours}>{parcours.libelle}</ThemedText>
          <View style={st.progressRow}>
            <ThemedText style={st.pourcent}>{progression.pourcent} %</ThemedText>
            <ThemedText style={st.progressTxt}>
              {progression.faites} étape{progression.faites > 1 ? 's' : ''} sur {progression.total}
            </ThemedText>
          </View>
          <View style={st.barre}>
            <View style={[st.barreFill, { width: `${progression.pourcent}%` }]} />
          </View>
          <View style={st.datesRow}>
            {dates.mairie ? <ThemedText style={st.dateTxt}>Mairie : {fmtCourt(dates.mairie)}</ThemedText> : null}
            {dates.houppa ? <ThemedText style={st.dateTxt}>Houppa : {fmtCourt(dates.houppa)}</ThemedText> : null}
          </View>
        </Carte>

        {/* 2. Ce qui peut bloquer */}
        {alertesFortes.map((a) => (
          <BlocAlerte
            key={a.id}
            niveau={a.niveau}
            titre={a.titre}
            texte={a.texte}
            onPress={a.demarcheId ? () => ouvrir(a.demarcheId!) : undefined}
          />
        ))}

        {/* 3. Quoi faire maintenant */}
        <TitreSection>{urgent ? 'D’abord, l’essentiel' : 'À faire maintenant'}</TitreSection>
        <Carte style={{ paddingVertical: 4 }}>
          {maintenant.length === 0 ? (
            <ThemedText style={st.vide}>Rien d’urgent pour l’instant. Bravo !</ThemedText>
          ) : (
            maintenant.map((d, i) => (
              <View key={d.id} style={i > 0 ? st.sep : undefined}>
                <LigneDemarche d={d} onPress={() => ouvrir(d.id)} />
              </View>
            ))
          )}
        </Carte>

        {manquantes.length > 0 ? (
          <Pressable onPress={() => router.push('/(app)/demarches/questionnaire' as never)}>
            <BlocAlerte
              niveau="info"
              titre={`Il manque ${manquantes.length} réponse${manquantes.length > 1 ? 's' : ''}`}
              texte={`${manquantes
                .slice(0, 3)
                .map((q) => q.label)
                .join(', ')}${manquantes.length > 3 ? '…' : ''}. Vous pouvez répondre quand vous voulez.`}
              onPress={() => router.push('/(app)/demarches/questionnaire' as never)}
            />
          </Pressable>
        ) : null}

        {alertesInfo.map((a) => (
          <BlocAlerte key={a.id} niveau={a.niveau} titre={a.titre} texte={a.texte} />
        ))}

        {/* 4. Sections */}
        {sections.map((sec) => (
          <View key={sec.section} style={{ gap: 8 }}>
            <TitreSection
              droite={
                <ThemedText style={st.compteur}>
                  {sec.faites}/{sec.demarches.length}
                </ThemedText>
              }
            >
              {sec.label}
            </TitreSection>
            <Carte style={{ paddingVertical: 4 }}>
              {sec.demarches.map((d, i) => (
                <View key={d.id} style={i > 0 ? st.sep : undefined}>
                  <LigneDemarche d={d} onPress={() => ouvrir(d.id)} />
                </View>
              ))}
            </Carte>
            {sec.section === 'religieux' ? (
              <ThemedText style={st.note}>
                Liste habituelle, à confirmer avec votre rabbin. Si le Consistoire ou le Rabbinat ne peut pas vous marier,
                le mariage civil reste possible : parlez-en à un rabbin de votre choix.
              </ThemedText>
            ) : null}
          </View>
        ))}

        {/* 5. Outils */}
        <TitreSection>Outils</TitreSection>
        <Carte style={{ paddingVertical: 4 }}>
          {OUTILS.map((o, i) => (
            <Pressable key={o.route} style={[st.outil, i > 0 && st.sep]} onPress={() => router.push(o.route as never)}>
              <Ionicons name={o.icon} size={19} color={C.saugeDark} />
              <ThemedText style={st.outilTxt}>{o.label}</ThemedText>
              <Ionicons name="chevron-forward" size={16} color={C.textLight} />
            </Pressable>
          ))}
        </Carte>

        <View style={{ gap: 10, marginTop: 6 }}>
          <Bouton
            label="Modifier mes réponses"
            secondaire
            icone="create-outline"
            onPress={() => router.push('/(app)/demarches/questionnaire' as never)}
          />
          <Pressable
            style={st.effacer}
            onPress={() =>
              Alert.alert(
                'Effacer mes réponses',
                'Vos réponses, statuts, notes et pièces ajoutées seront effacés, sur les deux téléphones.',
                [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Effacer', style: 'destructive', onPress: effacerDemarches },
                ],
              )
            }
          >
            <ThemedText style={st.effacerTxt}>Effacer mes réponses</ThemedText>
          </Pressable>
        </View>

        <Mention />
      </ScrollView>
    </ScreenLayout>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  introTitre: { fontSize: 20, fontFamily: SERIF.medium, color: C.textDark },
  introTexte: { fontSize: 15, color: C.textMid, lineHeight: 22 },
  puce: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  puceTxt: { flex: 1, fontSize: 13.5, color: C.textMid, lineHeight: 19 },
  parcours: { color: '#fff', fontSize: 13, opacity: 0.9 },
  progressRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  pourcent: { color: '#fff', fontSize: 34, fontFamily: SERIF.medium },
  progressTxt: { color: '#fff', opacity: 0.85, fontSize: 14 },
  barre: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  barreFill: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  datesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  dateTxt: { color: '#fff', fontSize: 13, opacity: 0.9 },
  vide: { paddingVertical: 14, color: C.textMid },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.taupe },
  compteur: { fontSize: 13, color: C.textLight },
  note: { fontSize: 12.5, color: C.textLight, lineHeight: 18, paddingHorizontal: 4 },
  outil: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  outilTxt: { flex: 1, fontSize: 15, color: C.textDark },
  effacer: { alignSelf: 'center', padding: 10, borderRadius: RADIUS.pill },
  effacerTxt: { color: C.error, fontSize: 14, fontWeight: '600' },
});
