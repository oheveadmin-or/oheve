// Save the Date en PDF, au thème du site invités (même générateur que la page
// /wedding/:slug/save-the-date du guest-site : lib/seating-plan/save-the-date.ts).

import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { usePremiumAccess } from '@/hooks/use-premium-access';
import { useSiteStyle } from '@/hooks/use-site-style';
import { generateSaveTheDateHtml, saveTheDateInfoOf } from '@/lib/seating-plan/save-the-date';
import { useAuth } from '@/contexts/auth-context';

const A4_PAGE = { width: 595, height: 842, margins: { left: 0, top: 0, right: 0, bottom: 0 } };

/** Web : imprime le HTML dans une iframe cachée (window.print imprimerait l'app). */
function printHtmlOnWeb(html: string) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  Object.assign(iframe.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  if (!win) { iframe.remove(); throw new Error('print-unavailable'); }
  win.document.open();
  win.document.write(html);
  win.document.close();
  const go = () => { win.focus(); win.print(); setTimeout(() => iframe.remove(), 1000); };
  const fonts = (win.document as Document & { fonts?: { ready: Promise<unknown> } }).fonts;
  if (fonts?.ready) fonts.ready.then(() => setTimeout(go, 150), () => go());
  else setTimeout(go, 500);
}

type Props = { visible: boolean; onClose: () => void };

export function SaveTheDateModal({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width: winW } = useWindowDimensions();
  // Réservé à Oheve Premium : sans Premium, rien n'est chargé ni généré.
  const { hasPremiumAccess } = usePremiumAccess();
  const site = useSiteStyle(visible && hasPremiumAccess);
  const { user } = useAuth();
  const [busy, setBusy] = useState<'share' | 'print' | null>(null);

  const info = site.status === 'ready'
    ? saveTheDateInfoOf(site.site, user?.event_type)
    : null;
  const previewHtml = useMemo(
    () => (site.status === 'ready' && info ? generateSaveTheDateHtml(site.style, info, { preview: true }) : ''),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site.status, site.style],
  );

  const finalHtml = () => (site.status === 'ready' && info ? generateSaveTheDateHtml(site.style, info) : '');

  const handleShare = async () => {
    const html = finalHtml();
    if (!html || site.status !== 'ready') return;
    setBusy('share');
    try {
      if (Platform.OS === 'web') { printHtmlOnWeb(html); return; }
      const { uri } = await Print.printToFileAsync({ html, base64: false, ...A4_PAGE });
      // Nom lisible (« Save the Date - Léa & Yaakov.pdf ») au lieu d'un identifiant.
      let shareUri = uri;
      try {
        const safe = site.style.coupleName.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Oheve';
        const dest = `${FileSystem.cacheDirectory}Save the Date - ${safe}.pdf`;
        await FileSystem.deleteAsync(dest, { idempotent: true });
        await FileSystem.moveAsync({ from: uri, to: dest });
        shareUri = dest;
      } catch { /* nom par défaut */ }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(shareUri, { mimeType: 'application/pdf', dialogTitle: 'Save the Date', UTI: 'com.adobe.pdf' });
      } else {
        Alert.alert('PDF généré', `Fichier : ${shareUri}`);
      }
    } catch {
      Alert.alert('Erreur', 'Impossible de générer le PDF.');
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = async () => {
    const html = finalHtml();
    if (!html) return;
    setBusy('print');
    try {
      if (Platform.OS === 'web') printHtmlOnWeb(html);
      else await Print.printAsync({ html, ...A4_PAGE });
    } catch {
      Alert.alert('Erreur', 'Impossible de lancer l’impression.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Fermer">
            <Ionicons name="close" size={24} color={C.saugeDark} />
          </Pressable>
          <ThemedText style={styles.title}>Save the Date</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        {!hasPremiumAccess ? (
          <View style={styles.center}>
            <Ionicons name="lock-closed-outline" size={28} color={C.sauge} />
            <ThemedText style={[styles.msg, { marginTop: 10 }]}>Le Save the Date en PDF est réservé à Oheve Premium.</ThemedText>
          </View>
        ) : site.status === 'ready' ? (
          <>
            <ThemedText style={styles.sub}>Aux couleurs de votre site · {site.style.label}</ThemedText>
            {Platform.OS === 'web' ? (
              <iframe title="Aperçu" srcDoc={previewHtml.replace('</head>', `<style>body.preview{zoom:${Math.min(1, winW / 623)};}</style></head>`)} style={{ flex: 1, border: 0, width: '100%', backgroundColor: '#DDD9CF' }} />
            ) : (
              <WebView originWhitelist={['*']} source={{ html: previewHtml }} style={styles.webview} scalesPageToFit />
            )}
            <View style={[styles.actions, { paddingBottom: insets.bottom + 12 }]}>
              <Pressable style={styles.btnOutline} onPress={handlePrint} disabled={!!busy}>
                {busy === 'print' ? <ActivityIndicator color={C.sauge} size="small" /> : <Ionicons name="print-outline" size={18} color={C.sauge} />}
                <ThemedText style={styles.btnOutlineTxt}>Imprimer</ThemedText>
              </Pressable>
              <Pressable style={styles.btnFill} onPress={handleShare} disabled={!!busy}>
                {busy === 'share' ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="share-outline" size={18} color="#fff" />}
                <ThemedText style={styles.btnFillTxt}>Partager le PDF</ThemedText>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.center}>
            {site.status === 'loading' ? <ActivityIndicator color={C.sauge} /> : (
              <ThemedText style={styles.msg}>
                {site.status === 'none'
                  ? 'Créez d’abord votre site : le Save the Date reprend son thème.'
                  : 'Impossible de charger votre site. Vérifiez votre connexion et réessayez.'}
              </ThemedText>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ivoire },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.saugePale, backgroundColor: '#fff',
  },
  title: { fontSize: 16, fontWeight: '700', color: C.textDark, flex: 1, textAlign: 'center' },
  sub: { fontSize: 13, color: C.textMid, textAlign: 'center', paddingVertical: 8, backgroundColor: '#fff' },
  webview: { flex: 1, backgroundColor: '#DDD9CF' },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.saugePale },
  btnOutline: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1.5, borderColor: C.sauge, borderRadius: RADIUS.sm, paddingVertical: 12,
  },
  btnOutlineTxt: { color: C.sauge, fontWeight: '700', fontSize: 14 },
  btnFill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.sauge, borderRadius: RADIUS.sm, paddingVertical: 12,
  },
  btnFillTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  msg: { fontSize: 15, color: C.textMid, textAlign: 'center', lineHeight: 22 },
});
