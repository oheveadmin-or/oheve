/**
 * Contenu de « Mes démarches », partagé par l'onglet To-do (sous-onglet
 * Démarches) et la page /demarches : où on en est, quoi faire maintenant, puis
 * tous les papiers rangés par rendez-vous, à cocher comme la to-do.
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CartePdf } from '@/components/demarches/pdfs';
import { BlocAlerte, Bouton, Carte, LigneDemarche, Mention, TitreSection, fmtCourt } from '@/components/demarches/ui';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS, SERIF } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { resynchroniserCalendrier } from '@/lib/demarches/calendar';
import { demarchePourTache } from '@/lib/demarches/engine';
import { effacerDemarches } from '@/lib/demarches/store';
import type { Demarche } from '@/lib/demarches/types';
import { useDemarches } from '@/lib/demarches/use-demarches';

type Icone = keyof typeof Ionicons.glyphMap;

const ICONES: Record<string, Icone> = {
  mairie: 'business-outline',
  religieux: 'heart-outline',
  israel: 'airplane-outline',
  apres: 'checkmark-done-outline',
};

const OUTILS: { route: string; label: string; icon: Icone }[] = [
  { route: '/(app)/demarches/questionnaire', label: 'Modifier mes réponses', icon: 'create-outline' },
  { route: '/(app)/demarches/ajouter', label: 'Ajouter une démarche demandée en plus', icon: 'add-circle-outline' },
  { route: '/(app)/demarches/dossier', label: 'Dossier à emporter', icon: 'folder-open-outline' },
  { route: '/(app)/demarches/appels', label: 'Appels et rendez-vous', icon: 'call-outline' },
  { route: '/(app)/demarches/noms', label: 'Vérification des noms', icon: 'text-outline' },
];

const aller = (route: string) => router.push(route as never);
const ouvrir = (id: string) => aller(`/(app)/demarches/${encodeURIComponent(id)}`);

export function DemarchesContenu({ tache, onTacheOuverte }: { tache?: string; onTacheOuverte?: () => void }) {
  const { user } = useAuth();
  const { doc, ready, resultat, update } = useDemarches();
  const [ouvertes, setOuvertes] = useState<Record<string, boolean>>({});

  // Ouvert depuis une tâche de la to-do : on va droit à la démarche liée.
  useEffect(() => {
    if (!tache || !ready || !doc.questionnaireFini) return;
    const d = demarchePourTache(resultat, tache);
    onTacheOuverte?.();
    if (d) ouvrir(d.id);
  }, [tache, ready, doc.questionnaireFini, resultat, onTacheOuverte]);

  // Date déplacée : les rappels déjà ajoutés au calendrier suivent (jamais de doublon).
  const token = user?.accessToken;
  useEffect(() => {
    if (ready && token) resynchroniserCalendrier(token, resultat.demarches).catch(() => {});
  }, [ready, token, resultat.demarches]);

  if (!ready && !doc.questionnaireFini) {
    return <ActivityIndicator color={C.sauge} style={{ marginTop: 60 }} />;
  }

  if (!doc.questionnaireFini) {
    const commence = Boolean(doc.reponses.plan);
    return (
      <ScrollView contentContainerStyle={st.contenu} showsVerticalScrollIndicator={false}>
        <Carte>
          <ThemedText style={st.introTitre}>Quels papiers, pour qui, et quand ?</ThemedText>
          <ThemedText style={st.introTexte}>
            Répondez à quelques questions (2 minutes). Oheve prépare votre liste pour la mairie, le mariage juif et, si
            besoin, le consulat et Israël, avec les bonnes dates.
          </ThemedText>
          <Bouton
            label={commence ? 'Reprendre les questions' : 'Commencer'}
            icone="arrow-forward"
            onPress={() => aller('/(app)/demarches/questionnaire')}
          />
          <View style={st.puce}>
            <Ionicons name="lock-closed-outline" size={14} color={C.textLight} />
            <ThemedText style={st.puceTxt}>Vos réponses restent sur votre compte partagé, visibles par vous deux.</ThemedText>
          </View>
        </Carte>
        <CartePdf />
        <Mention />
      </ScrollView>
    );
  }

  const { progression, maintenant, alertes, sections, manquantes, parcours, dates, urgent } = resultat;

  const cocher = (d: Demarche) =>
    update((dd) => ({
      ...dd,
      avancement: {
        ...dd.avancement,
        [d.id]: { ...dd.avancement[d.id], statut: d.fait ? 'a_faire' : 'valide', updatedAt: new Date().toISOString() },
      },
    }));

  const lignes = (liste: Demarche[]) =>
    liste.map((d, i) => (
      <View key={d.id} style={i > 0 ? st.sep : undefined}>
        <LigneDemarche d={d} onPress={() => ouvrir(d.id)} onCocher={() => cocher(d)} />
      </View>
    ));

  const basculer = (cle: string) => setOuvertes((o) => ({ ...o, [cle]: !o[cle] }));

  return (
    <ScrollView contentContainerStyle={st.contenu} showsVerticalScrollIndicator={false}>
      <Carte style={{ backgroundColor: C.saugeDark }}>
        <ThemedText style={st.parcours}>{parcours.libelle}</ThemedText>
        <ThemedText style={st.progres}>
          {progression.faites} sur {progression.total} fait{progression.faites > 1 ? 's' : ''}
        </ThemedText>
        <View style={st.barre}>
          <View style={[st.barreFill, { width: `${progression.pourcent}%` }]} />
        </View>
        {dates.mairie || dates.houppa ? (
          <View style={st.datesRow}>
            {dates.mairie ? <ThemedText style={st.dateTxt}>Mairie : {fmtCourt(dates.mairie)}</ThemedText> : null}
            {dates.houppa ? <ThemedText style={st.dateTxt}>Houppa : {fmtCourt(dates.houppa)}</ThemedText> : null}
          </View>
        ) : null}
      </Carte>

      {manquantes.length > 0 ? (
        <BlocAlerte
          niveau="info"
          titre={`Il manque ${manquantes.length} réponse${manquantes.length > 1 ? 's' : ''}`}
          texte="Touchez ici pour compléter : votre liste sera plus précise."
          onPress={() => aller('/(app)/demarches/questionnaire')}
        />
      ) : null}

      <TitreSection>{urgent ? 'D’abord, l’essentiel' : 'À faire maintenant'}</TitreSection>
      <Carte style={{ paddingVertical: 4 }}>
        {maintenant.length === 0 ? (
          <ThemedText style={st.vide}>
            {manquantes.length > 0
              ? 'Complétez vos réponses pour savoir par quoi commencer.'
              : 'Rien d’urgent pour l’instant. Bravo !'}
          </ThemedText>
        ) : (
          lignes(maintenant)
        )}
      </Carte>

      {alertes.length > 0 ? (
        <Volet
          icone="alert-circle-outline"
          titre="À savoir"
          compteur={String(alertes.length)}
          // Ce qui peut bloquer le mariage n'est jamais caché derrière un volet.
          ouvert={ouvertes.alertes ?? alertes.some((a) => a.niveau === 'bloquant')}
          onPress={() =>
            setOuvertes((o) => ({ ...o, alertes: !(o.alertes ?? alertes.some((a) => a.niveau === 'bloquant')) }))
          }
        >
          <View style={{ gap: 8, paddingBottom: 12 }}>
            {alertes.map((a) => (
              <BlocAlerte
                key={a.id}
                niveau={a.niveau}
                titre={a.titre}
                texte={a.texte}
                onPress={a.demarcheId ? () => ouvrir(a.demarcheId!) : undefined}
              />
            ))}
          </View>
        </Volet>
      ) : null}

      <TitreSection>Tous mes papiers</TitreSection>
      {sections.map((sec) => (
        <Volet
          key={sec.section}
          icone={ICONES[sec.section] ?? 'document-outline'}
          titre={sec.label}
          compteur={`${sec.faites}/${sec.demarches.length}`}
          ouvert={Boolean(ouvertes[sec.section])}
          onPress={() => basculer(sec.section)}
        >
          {lignes(sec.demarches)}
          {sec.section === 'religieux' ? (
            <ThemedText style={st.note}>
              Liste habituelle, à confirmer avec votre rabbin. Si le Consistoire ou le Rabbinat ne peut pas vous marier,
              le mariage civil reste possible : parlez-en à un rabbin de votre choix.
            </ThemedText>
          ) : null}
        </Volet>
      ))}

      <CartePdf titreDemarche={(id) => resultat.demarches.find((d) => d.id === id)?.titre} />

      <Volet
        icone="options-outline"
        titre="Mes réponses et outils"
        ouvert={Boolean(ouvertes.outils)}
        onPress={() => basculer('outils')}
      >
        {OUTILS.map((o, i) => (
          <Pressable key={o.route} style={[st.outil, i > 0 && st.sep]} onPress={() => aller(o.route)}>
            <Ionicons name={o.icon} size={19} color={C.saugeDark} />
            <ThemedText style={st.outilTxt}>{o.label}</ThemedText>
            <Ionicons name="chevron-forward" size={16} color={C.textLight} />
          </Pressable>
        ))}
        <Pressable
          style={[st.outil, st.sep]}
          onPress={() =>
            Alert.alert(
              'Effacer mes réponses',
              'Vos réponses, statuts, notes et démarches ajoutées seront effacés, sur les deux téléphones. Vos PDF sont conservés.',
              [
                { text: 'Annuler', style: 'cancel' },
                { text: 'Effacer', style: 'destructive', onPress: effacerDemarches },
              ],
            )
          }
        >
          <Ionicons name="trash-outline" size={19} color={C.error} />
          <ThemedText style={[st.outilTxt, { color: C.error }]}>Effacer mes réponses</ThemedText>
        </Pressable>
      </Volet>

      <Mention />
    </ScrollView>
  );
}

function Volet({
  icone,
  titre,
  compteur,
  ouvert,
  onPress,
  children,
}: {
  icone: Icone;
  titre: string;
  compteur?: string;
  ouvert: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Carte style={{ paddingVertical: 0, gap: 0 }}>
      <Pressable
        style={st.voletTete}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ expanded: ouvert }}
        accessibilityLabel={titre}
      >
        <Ionicons name={icone} size={19} color={C.saugeDark} />
        <ThemedText style={st.voletTitre}>{titre}</ThemedText>
        {compteur ? (
          <View style={st.compteur}>
            <ThemedText style={st.compteurTxt}>{compteur}</ThemedText>
          </View>
        ) : null}
        <Ionicons name={ouvert ? 'chevron-up' : 'chevron-down'} size={17} color={C.textLight} />
      </Pressable>
      {ouvert ? <View style={st.sep}>{children}</View> : null}
    </Carte>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  introTitre: { fontSize: 20, lineHeight: 27, fontFamily: SERIF.medium, color: C.textDark },
  introTexte: { fontSize: 15, color: C.textMid, lineHeight: 22 },
  puce: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  puceTxt: { flex: 1, fontSize: 12.5, color: C.textLight, lineHeight: 18 },
  parcours: { color: '#fff', fontSize: 13, opacity: 0.9 },
  progres: { color: '#fff', fontSize: 26, lineHeight: 34, fontFamily: SERIF.medium },
  barre: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', overflow: 'hidden' },
  barreFill: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  datesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  dateTxt: { color: '#fff', fontSize: 13, opacity: 0.9 },
  vide: { paddingVertical: 14, color: C.textMid },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.taupe },
  note: { fontSize: 12.5, color: C.textLight, lineHeight: 18, paddingBottom: 14, paddingTop: 4 },
  outil: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  outilTxt: { flex: 1, fontSize: 15, color: C.textDark },
  voletTete: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  voletTitre: { flex: 1, fontSize: 16, fontWeight: '700', color: C.textDark },
  compteur: { backgroundColor: C.saugePale, borderRadius: RADIUS.pill, paddingHorizontal: 9, paddingVertical: 2 },
  compteurTxt: { fontSize: 12, fontWeight: '700', color: C.saugeDark },
});
