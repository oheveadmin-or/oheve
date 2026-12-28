/**
 * Carte « PDF » de Mes démarches : ajouter, ouvrir, partager, supprimer.
 * Sans `demarcheId`, elle montre tous les PDF du compte.
 */
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Bouton, Carte } from '@/components/demarches/ui';
import { ThemedText } from '@/components/themed-text';
import { C, SERIF } from '@/constants/OheveTheme';
import { effacerCopiesPdf } from '@/lib/demarches/copies-pdf';
import { telechargerPdf, useDocumentsPdf, type DocumentPdf } from '@/lib/demarches/documents';

function poids(octets: number): string {
  return octets >= 1024 * 1024
    ? `${(octets / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
    : `${Math.max(1, Math.round(octets / 1024))} Ko`;
}

export function CartePdf({
  demarcheId,
  titreDemarche,
}: {
  demarcheId?: string;
  /** Intitulé de la démarche liée (liste complète). */
  titreDemarche?: (id: string) => string | undefined;
}) {
  const insets = useSafeAreaInsets();
  const { token, docs, charge, erreur, recharger, ajouter, supprimer } = useDocumentsPdf();
  const [envoi, setEnvoi] = useState(false);
  const [ouverture, setOuverture] = useState<number | null>(null);
  const [lecteur, setLecteur] = useState<{ uri: string; titre: string } | null>(null);
  const liste = demarcheId ? docs.filter((d) => d.demarche_id === demarcheId) : docs;

  const choisir = async () => {
    if (envoi) return;
    let choix: DocumentPicker.DocumentPickerResult;
    try {
      choix = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', multiple: true, copyToCacheDirectory: true });
    } catch {
      Alert.alert('Fichier illisible', 'Le PDF n’a pas pu être lu. Réessayez.');
      return;
    }
    if (choix.canceled || !choix.assets?.length) return;
    setEnvoi(true);
    const soucis: string[] = [];
    for (const f of choix.assets) {
      const titre = (f.name || '').replace(/\.pdf$/i, '').trim() || 'Document';
      const r = await ajouter(f.uri, titre, demarcheId);
      if (!r.success) soucis.push(`${titre} : ${r.message ?? 'envoi impossible'}`);
    }
    await recharger();
    setEnvoi(false);
    if (soucis.length) Alert.alert('Ajout de PDF', soucis.join('\n'));
  };

  const partager = async (uri: string, titre: string) => {
    try {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: titre });
    } catch {
      Alert.alert('Partage', 'Impossible de partager ce PDF pour le moment.');
    }
  };

  const ouvrir = async (d: DocumentPdf) => {
    if (!token || ouverture !== null) return;
    setOuverture(d.id);
    const uri = await telechargerPdf(token, d);
    setOuverture(null);
    if (!uri) {
      Alert.alert('Ouverture impossible', 'Vérifiez votre connexion internet, puis réessayez.');
      return;
    }
    // iPhone : lecteur dans l'app. Android n'affiche pas les PDF dans une
    // WebView : on passe par la feuille « Ouvrir / partager » du téléphone.
    if (Platform.OS === 'web') window.open(uri, '_blank');
    else if (Platform.OS === 'ios') setLecteur({ uri, titre: d.title });
    else await partager(uri, d.title);
  };

  const fermer = () => {
    setLecteur(null);
    effacerCopiesPdf();
  };

  const retirer = (d: DocumentPdf) => {
    const go = async () => {
      const r = await supprimer(d.id);
      if (!r.success) Alert.alert('Suppression impossible', r.message ?? 'Réessayez.');
    };
    Alert.alert(`Supprimer « ${d.title} » ?`, 'Il sera effacé de votre compte, sur les deux téléphones.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: go },
    ]);
  };

  return (
    <Carte>
      <ThemedText style={st.h}>{demarcheId ? 'Mes PDF pour cette démarche' : 'Mes PDF'}</ThemedText>
      {!charge ? <ActivityIndicator color={C.sauge} /> : null}
      {erreur ? (
        <Pressable onPress={recharger}>
          <ThemedText style={st.erreur}>{erreur} Touchez pour réessayer.</ThemedText>
        </Pressable>
      ) : null}
      {charge && !erreur && liste.length === 0 ? (
        <ThemedText style={st.petit}>Acte de naissance, ketouba des parents, livret… gardez-les ici, à portée de main.</ThemedText>
      ) : null}
      {liste.map((d) => {
        const lie = !demarcheId && d.demarche_id ? titreDemarche?.(d.demarche_id) : undefined;
        return (
          <View key={d.id} style={st.ligne}>
            <Pressable
              style={st.ouvrir}
              onPress={() => ouvrir(d)}
              accessibilityRole="button"
              accessibilityLabel={`Ouvrir ${d.title}`}
            >
              <View style={st.icone}>
                {ouverture === d.id ? (
                  <ActivityIndicator size="small" color={C.saugeDark} />
                ) : (
                  <Ionicons name="document-text-outline" size={18} color={C.saugeDark} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={st.titre} numberOfLines={1}>
                  {d.title}
                </ThemedText>
                <ThemedText style={st.petit} numberOfLines={1}>
                  {lie ? `${lie} · ` : ''}
                  {poids(d.size)}
                </ThemedText>
              </View>
            </Pressable>
            <Pressable
              onPress={() => retirer(d)}
              hitSlop={10}
              style={st.croix}
              accessibilityRole="button"
              accessibilityLabel={`Supprimer ${d.title}`}
            >
              <Ionicons name="close" size={18} color={C.textLight} />
            </Pressable>
          </View>
        );
      })}
      <Bouton
        secondaire
        icone="document-attach-outline"
        label={envoi ? 'Envoi…' : 'Ajouter un PDF'}
        disabled={envoi}
        onPress={choisir}
      />
      <View style={st.prive}>
        <Ionicons name="lock-closed-outline" size={12} color={C.textLight} />
        <ThemedText style={[st.petit, { flex: 1 }]}>Privé : visible uniquement depuis votre compte.</ThemedText>
      </View>

      <Modal visible={lecteur !== null} animationType="slide" onRequestClose={fermer}>
        <View style={[st.lecteur, { paddingTop: insets.top }]}>
          <View style={st.barre}>
            <Pressable onPress={fermer} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fermer">
              <Ionicons name="close" size={26} color={C.textDark} />
            </Pressable>
            <ThemedText style={st.lecteurTitre} numberOfLines={1}>
              {lecteur?.titre}
            </ThemedText>
            <Pressable
              onPress={() => lecteur && partager(lecteur.uri, lecteur.titre)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Partager"
            >
              <Ionicons name="share-outline" size={24} color={C.saugeDark} />
            </Pressable>
          </View>
          {lecteur ? (
            <WebView
              source={{ uri: lecteur.uri }}
              originWhitelist={['file://*']}
              allowingReadAccessToURL={lecteur.uri}
              style={{ flex: 1, backgroundColor: C.ivoire }}
            />
          ) : null}
        </View>
      </Modal>
    </Carte>
  );
}

const st = StyleSheet.create({
  h: { fontSize: 15, fontWeight: '700', color: C.textDark },
  petit: { fontSize: 12.5, color: C.textLight, lineHeight: 18 },
  erreur: { fontSize: 13, color: C.error, lineHeight: 19 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ouvrir: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  icone: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.saugePale, alignItems: 'center', justifyContent: 'center' },
  titre: { fontSize: 14.5, fontWeight: '600', color: C.textDark },
  croix: { padding: 6 },
  prive: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lecteur: { flex: 1, backgroundColor: C.ivoire },
  barre: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  lecteurTitre: { flex: 1, textAlign: 'center', fontSize: 17, fontFamily: SERIF.medium, color: C.textDark },
});
