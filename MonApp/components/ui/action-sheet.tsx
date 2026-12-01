import { useEffect, useState } from 'react';
import { ActionSheetIOS, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';

export type SheetOption = {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
};

type SheetRequest = { title?: string; message?: string; options: SheetOption[] };

let pushRequest: ((r: SheetRequest) => void) | null = null;

/**
 * Menu de choix qui marche partout.
 * Pourquoi : sur Android, `Alert.alert` n'affiche que les 3 PREMIERS boutons
 * (le 4e, souvent « Supprimer » ou « Annuler », disparaissait).
 * iOS → feuille native ; Android/web → feuille maison (ActionSheetHost).
 */
export function showActionSheet(title: string | undefined, message: string | undefined, options: SheetOption[]) {
  const choices = options.filter((o) => o.style !== 'cancel');
  if (Platform.OS === 'ios') {
    const labels = [...choices.map((o) => o.text), 'Annuler'];
    const destructiveButtonIndex = choices
      .map((o, i) => (o.style === 'destructive' ? i : -1))
      .filter((i) => i >= 0);
    ActionSheetIOS.showActionSheetWithOptions(
      { title, message, options: labels, cancelButtonIndex: labels.length - 1, destructiveButtonIndex },
      // On attend la fin de l'animation de fermeture : une alerte ouverte
      // pendant qu'iOS referme la feuille est ignorée en silence (ex. « Définir
      // comme couverture » → question « reels ? » jamais affichée → rien ne
      // se passait).
      (idx) => { if (idx < choices.length) { const o = choices[idx]; setTimeout(() => o.onPress?.(), 450); } },
    );
    return;
  }
  pushRequest?.({ title, message, options: choices });
}

/** À monter une seule fois à la racine de l'app (app/_layout.tsx). */
export function ActionSheetHost() {
  const [req, setReq] = useState<SheetRequest | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    pushRequest = setReq;
    return () => { if (pushRequest === setReq) pushRequest = null; };
  }, []);

  const close = () => setReq(null);
  const pick = (o: SheetOption) => {
    setReq(null);
    // Laisse la feuille se fermer avant d'ouvrir une éventuelle alerte suivante.
    setTimeout(() => o.onPress?.(), 50);
  };

  return (
    <Modal visible={!!req} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} onPress={(e) => e.stopPropagation()}>
          {req?.title ? <ThemedText style={styles.title}>{req.title}</ThemedText> : null}
          {req?.message ? <ThemedText style={styles.message}>{req.message}</ThemedText> : null}
          <ScrollView style={{ maxHeight: 420 }} bounces={false}>
            {req?.options.map((o, i) => (
              <Pressable
                key={`${o.text}-${i}`}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: C.beige }]}
                onPress={() => pick(o)}
              >
                <ThemedText style={[styles.optionText, o.style === 'destructive' && { color: C.error }]}>
                  {o.text}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.sep} />
          <Pressable style={styles.cancel} onPress={close}>
            <ThemedText style={styles.cancelText}>Annuler</ThemedText>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    paddingTop: 16, paddingHorizontal: 12,
  },
  title: { fontSize: 16, fontWeight: '700', color: C.textDark, textAlign: 'center', paddingHorizontal: 8 },
  message: { fontSize: 13, color: C.textMid, textAlign: 'center', marginTop: 4, paddingHorizontal: 8 },
  option: { paddingVertical: 15, paddingHorizontal: 12, borderRadius: 12, marginTop: 2 },
  optionText: { fontSize: 16, color: C.textDark, textAlign: 'center' },
  sep: { height: 1, backgroundColor: C.border, marginVertical: 6 },
  cancel: { paddingVertical: 14, alignItems: 'center' },
  cancelText: { fontSize: 16, fontWeight: '700', color: C.textMid },
});
