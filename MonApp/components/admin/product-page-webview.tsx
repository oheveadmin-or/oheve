import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';

import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import { READ_PRODUCT_JS } from '@/lib/product-page-reader';
import { sourceName, type ImportSummary } from '@/lib/shopping';
import { shoppingApi } from '@/services/auth/api';

// AliExpress, SHEIN, Amazon et Temu ne laissent pas un serveur lire leurs
// pages. L'app de l'admin ouvre donc chaque page ici, une par une, relève la
// fiche et passe à la suivante. Si le site demande « Je suis humain » ou une
// connexion, l'admin le fait dans la page et la lecture reprend toute seule.

const POLL_MS = 1500;
const GIVE_UP_MS = 40_000;

export function ProductPageReader({ token, queue, onChanged }: {
  token: string;
  queue: ImportSummary[];
  onChanged: () => Promise<void> | void;
}) {
  // Déjà traités ici : la liste du serveur peut avoir une seconde de retard.
  const [done, setDone] = useState<number[]>([]);
  const [paused, setPaused] = useState(false);
  const current = queue.find((q) => !done.includes(q.id));
  const left = queue.filter((q) => !done.includes(q.id)).length;

  if (!current) return null;
  if (Platform.OS === 'web') {
    return (
      <View style={styles.box}>
        <ThemedText style={styles.title}>{left} produit{left > 1 ? 's' : ''} à lire depuis votre téléphone</ThemedText>
        <ThemedText style={styles.hint}>
          Ces sites se lisent seulement depuis l&apos;app Oheve sur iPhone ou Android. Ouvrez cet écran sur votre téléphone : la lecture démarre toute seule.
        </ThemedText>
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <ThemedText style={styles.title}>Lecture sur {sourceName(current.source, current.url)}{left > 1 ? ` · encore ${left} produits` : ''}</ThemedText>
          <ThemedText style={styles.hint}>Gardez cet écran ouvert pendant la lecture.</ThemedText>
        </View>
        <Pressable style={styles.small} onPress={() => setPaused((p) => !p)}>
          <ThemedText style={styles.smallTxt}>{paused ? 'Reprendre' : 'Pause'}</ThemedText>
        </Pressable>
      </View>
      {!paused && (
        <OnePage
          key={current.id}
          token={token}
          item={current}
          onDone={async () => {
            setDone((d) => [...d, current.id]);
            await onChanged();
            // La file est à jour : on l'oublie, pour pouvoir le relire (« Réessayer »).
            setDone((d) => d.filter((id) => id !== current.id));
          }}
        />
      )}
    </View>
  );
}

/** Adresse courte d'un article Amazon (« …/dp/B097DT9CS6 »), sans les paramètres de partage. */
function directUrl(url: string): string | null {
  const m = url.match(/^https:\/\/((?:[a-z0-9-]+\.)*amazon\.[a-z.]{2,6})\/(?:.*\/)?(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?=[/?#]|$)/i);
  return m ? `https://${m[1]}/dp/${m[2]}` : null;
}

function OnePage({ token, item, onDone }: { token: string; item: ImportSummary; onDone: () => void }) {
  const web = useRef<WebView>(null);
  const deadline = useRef(0);
  const busy = useRef(false);
  const closed = useRef(false);
  const lastError = useRef('');
  const missing = useRef<string[]>([]);
  // 2e essai automatique, sur l'adresse directe de l'article si on la connaît.
  const retried = useRef(false);
  const seenUrl = useRef('');
  const [page, setPage] = useState({ url: item.url, essai: 1 });
  const [challenge, setChallenge] = useState(false);
  const challengeRef = useRef(false);

  const finish = async (failure?: string) => {
    if (closed.current) return;
    closed.current = true;
    if (failure) await shoppingApi.adminImportFail(token, item.id, failure);
    onDone();
  };
  const finishRef = useRef(finish);
  useEffect(() => { finishRef.current = finish; });

  useEffect(() => {
    closed.current = false;
    deadline.current = Date.now() + GIVE_UP_MS;
    const t = setInterval(() => {
      if (closed.current || busy.current) return;
      // Pendant une vérification, on attend l'admin sans limite de temps.
      if (!challengeRef.current && Date.now() > deadline.current) {
        if (!retried.current) {
          retried.current = true;
          deadline.current = Date.now() + GIVE_UP_MS;
          setPage({ url: directUrl(seenUrl.current) ?? item.url, essai: 2 });
          return;
        }
        finishRef.current(lastError.current || `La page n’a pas montré ${missing.current.join(' ni ') || 'le produit'}. Touchez « Réessayer », ou connectez-vous au site dans la page.`);
        return;
      }
      web.current?.injectJavaScript(READ_PRODUCT_JS);
    }, POLL_MS);
    return () => { clearInterval(t); closed.current = true; };
  }, [item.url]);

  const onMessage = async (e: WebViewMessageEvent) => {
    let msg: { type?: string; ready?: boolean; challenge?: boolean; missing?: string[]; page?: { url?: string } };
    try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (msg?.type !== 'product-page' || closed.current || busy.current) return;
    if (Array.isArray(msg.missing)) missing.current = msg.missing;
    if (msg.page?.url) seenUrl.current = msg.page.url;
    const asks = !!msg.challenge && !msg.ready;
    if (asks !== challengeRef.current) {
      challengeRef.current = asks;
      setChallenge(asks);
      if (!asks) deadline.current = Date.now() + GIVE_UP_MS;
    }
    if (!msg.ready || !msg.page) return;
    busy.current = true;
    const res = await shoppingApi.adminImportPage(token, item.id, msg.page);
    busy.current = false;
    if (res?.success) { finishRef.current(); return; }
    // 422 = fiche encore incomplète à l'écran : on relit jusqu'à la limite.
    lastError.current = res?.message ?? '';
    if (res?.status === 404) finishRef.current();
  };

  return (
    <>
      {challenge && (
        <View style={styles.alert}>
          <ThemedText style={styles.alertTxt}>
            {sourceName(item.source, item.url)} demande une vérification : faites-la dans la page ci-dessous, la lecture continuera toute seule.
          </ThemedText>
        </View>
      )}
      <View style={[styles.page, challenge && { height: 460 }]} onTouchStart={() => { deadline.current = Date.now() + GIVE_UP_MS; }}>
        <WebView
          key={page.essai}
          ref={web}
          source={{ uri: page.url }}
          style={{ flex: 1 }}
          originWhitelist={['http://*', 'https://*', 'about:*']}
          // Les sites essaient d'ouvrir leur propre app : on reste dans la page.
          onShouldStartLoadWithRequest={(r) => /^(https?|about|blob|data):/i.test(r.url)}
          setSupportMultipleWindows={false}
          onHttpError={(ev) => {
            const s = ev.nativeEvent.statusCode;
            if (s === 404 || s === 410) finishRef.current('Cette page n’existe plus chez le vendeur.');
          }}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          nestedScrollEnabled
          mediaPlaybackRequiresUserAction
        />
      </View>
      <Pressable style={[styles.small, { alignSelf: 'flex-end' }]} onPress={() => finish('Passé : touchez « Réessayer » pour le relire.')}>
        <ThemedText style={styles.smallTxt}>Passer ce produit</ThemedText>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#fff', borderRadius: 14, padding: 12, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 15, fontWeight: '700', color: C.textDark },
  hint: { fontSize: 12, color: C.textMid },
  page: { height: 260, borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: C.taupe },
  alert: { backgroundColor: C.warningPale, borderRadius: 10, padding: 10 },
  alertTxt: { fontSize: 13, fontWeight: '600', color: C.textDark },
  small: { borderWidth: 1, borderColor: C.saugeDark, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  smallTxt: { fontSize: 13, fontWeight: '700', color: C.saugeDark },
});
