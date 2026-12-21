/**
 * Dossier à emporter : liste à cocher par rendez-vous (originaux + copies),
 * à imprimer ou partager en PDF.
 */
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Bouton, Carte, Entete, MENTION_LEGALE, Mention } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import type { Demarche, Section } from '@/lib/demarches/types';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

const RDV: { id: Section; label: string }[] = [
  { id: 'mairie', label: 'Rendez-vous à la mairie' },
  { id: 'religieux', label: 'Rendez-vous avec le rabbin' },
  { id: 'israel', label: 'Rabbinat / consulat' },
];

type LignePiece = { cle: string; texte: string; pour: string };

function lignes(demarches: Demarche[], section: Section): LignePiece[] {
  return demarches
    .filter((d) => d.section === section && d.statut !== 'pas_concerne' && d.pieces.length > 0)
    .flatMap((d) => d.pieces.map((p, i) => ({ cle: `${section}:${d.id}:${i}`, texte: `${d.titre} — ${p}`, pour: d.pourQui })));
}

function echapper(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export default function Dossier() {
  const { user } = useAuth();
  const { doc, resultat, update } = useDemarches();
  const [busy, setBusy] = useState(false);
  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  const groupes = RDV.map((r) => ({ ...r, lignes: lignes(resultat.demarches, r.id) })).filter((g) => g.lignes.length > 0);

  const basculer = (cle: string) =>
    update((d) => ({ ...d, dossierCoche: { ...(d.dossierCoche ?? {}), [cle]: !d.dossierCoche?.[cle] } }));

  const exporter = async () => {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
      body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#343630;padding:32px;font-size:13px}
      h1{font-family:Georgia,serif;font-weight:500;font-size:24px;margin:0 0 4px}
      h2{font-family:Georgia,serif;font-weight:500;font-size:17px;margin:22px 0 8px;color:#747E68}
      li{list-style:none;margin:6px 0} .box{display:inline-block;width:11px;height:11px;border:1.4px solid #747E68;margin-right:8px;vertical-align:-1px}
      .pour{color:#9A9C93} .note{color:#9A9C93;font-size:11px;margin-top:28px}
    </style></head><body>
    <h1>Dossier à emporter</h1><div class="pour">Originaux + une copie de chaque pièce</div>
    ${groupes
      .map(
        (g) =>
          `<h2>${echapper(g.label)}</h2><ul style="padding:0">${g.lignes
            .map((l) => `<li><span class="box"></span>${echapper(l.texte)} <span class="pour">(${echapper(l.pour)})</span></li>`)
            .join('')}</ul>`,
      )
      .join('')}
    <div class="note">${echapper(MENTION_LEGALE)}</div></body></html>`;
    try {
      setBusy(true);
      if (Platform.OS === 'web') {
        const w = window.open('', '_blank');
        if (w) {
          w.document.write(html);
          w.document.close();
          setTimeout(() => w.print(), 400);
        }
        return;
      }
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Dossier à emporter', UTI: 'com.adobe.pdf' });
      } else {
        await Print.printAsync({ uri });
      }
    } catch {
      Alert.alert('Export', 'Impossible de créer le PDF pour le moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre="Dossier à emporter" surtitre="Mes démarches" />
      <ScrollView contentContainerStyle={st.contenu}>
        <ThemedText style={st.intro}>Pour chaque rendez-vous : les originaux, plus une copie de chaque pièce.</ThemedText>
        {groupes.length === 0 ? <ThemedText style={st.intro}>Aucune pièce à emporter pour l’instant.</ThemedText> : null}
        {groupes.map((g) => (
          <Carte key={g.id} style={{ paddingVertical: 6 }}>
            <ThemedText style={st.h}>{g.label}</ThemedText>
            {g.lignes.map((l) => {
              const ok = Boolean(doc.dossierCoche?.[l.cle]);
              return (
                <Pressable key={l.cle} style={st.ligne} onPress={() => basculer(l.cle)}>
                  <View style={[st.case, ok && st.caseOk]}>
                    {ok ? <Ionicons name="checkmark" size={13} color="#fff" /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={[st.txt, ok && { color: C.textLight }]}>{l.texte}</ThemedText>
                    <ThemedText style={st.pour}>{l.pour}</ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </Carte>
        ))}
        {groupes.length > 0 ? (
          <Bouton label={busy ? 'Création du PDF…' : 'Imprimer ou partager'} icone="share-outline" disabled={busy} onPress={exporter} />
        ) : null}
        <Mention />
      </ScrollView>
    </ScreenLayout>
  );
}

const st = StyleSheet.create({
  contenu: { paddingBottom: 60, gap: 12 },
  intro: { fontSize: 14, color: C.textMid },
  h: { fontSize: 16, fontWeight: '700', color: C.textDark, paddingTop: 6 },
  ligne: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 9 },
  case: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: C.taupe, alignItems: 'center', justifyContent: 'center' },
  caseOk: { backgroundColor: C.sauge, borderColor: C.sauge },
  txt: { fontSize: 14.5, color: C.textDark, lineHeight: 20 },
  pour: { fontSize: 12, color: C.textLight },
});
