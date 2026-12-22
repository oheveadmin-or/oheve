import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Linking, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Switch, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as XLSX from 'xlsx';

import { ProductPageReader } from '@/components/admin/product-page-webview';
import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import {
  shoppingCategory, sourceName,
  type ImportDetail, type ImportStatus, type ImportSummary, type ShoppingCategoryInfo,
} from '@/lib/shopping';
import { shoppingApi } from '@/services/auth/api';

// ── Admin → Shopping → Importer des produits ──────────────────────────────────
// Coller un ou plusieurs liens (ou un fichier Excel) → les fiches se
// remplissent → vérifier si on veut → « Importer ». La file est gardée sur le
// serveur : on peut fermer l'écran et revenir.

const CHUNK = 200;
const LINK = /https?:\/\/[^\s<>"]+/gi;
const WORKING: ImportStatus[] = ['pending', 'reading', 'queued', 'importing'];

function notify(title: string, message?: string) {
  if (Platform.OS === 'web') { window.alert(message ? `${title}\n\n${message}` : title); return; }
  Alert.alert(title, message);
}

function confirmAction(title: string, message: string, label: string, run: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n\n${message}`)) run(); return; }
  Alert.alert(title, message, [{ text: 'Annuler', style: 'cancel' }, { text: label, style: 'destructive', onPress: run }]);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

const BADGE: Record<ImportStatus, { label: string; color: string; bg: string }> = {
  pending: { label: 'En attente', color: C.textMid, bg: C.saugePale },
  reading: { label: 'Lecture…', color: C.textMid, bg: C.saugePale },
  phone: { label: 'À lire', color: '#8a6a3c', bg: C.warningPale },
  ready: { label: 'Prêt', color: '#fff', bg: C.saugeDark },
  queued: { label: 'Import…', color: C.textMid, bg: C.saugePale },
  importing: { label: 'Import…', color: C.textMid, bg: C.saugePale },
  imported: { label: '✓ Importé', color: C.saugeDark, bg: C.saugePale },
  duplicate: { label: 'Déjà au catalogue', color: C.textMid, bg: C.saugePale },
  failed: { label: 'N’a pas marché', color: '#9a4a4a', bg: '#F5E8E8' },
};

/** Tous les liens d'un classeur : texte des cellules et liens hypertextes. */
async function linksFromFile(uri: string): Promise<string[]> {
  let wb: XLSX.WorkBook;
  if (Platform.OS === 'web') wb = XLSX.read(await (await fetch(uri)).arrayBuffer(), { type: 'array' });
  else wb = XLSX.read(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 }), { type: 'base64' });
  const out = new Set<string>();
  for (const name of wb.SheetNames) {
    for (const [ref, cell] of Object.entries(wb.Sheets[name]) as [string, XLSX.CellObject][]) {
      if (ref[0] === '!' || !cell) continue;
      const inText = String(cell.v ?? '').match(LINK);
      if (inText) inText.forEach((l) => out.add(l));
      else if (cell.l?.Target && /^https?:/i.test(cell.l.Target)) out.add(cell.l.Target);
    }
  }
  return [...out];
}

export function ShoppingImport({ token, visible, cats, onClose }: {
  token: string;
  visible: boolean;
  cats: ShoppingCategoryInfo[];
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [running, setRunning] = useState(false);
  const [publish, setPublish] = useState(true);
  const [openId, setOpenId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const res = await shoppingApi.adminImports(token);
    if (res?.success && Array.isArray(res.data)) { setRows(res.data); setError(null); }
    else setError(res?.message ?? 'Chargement impossible');
    setLoaded(true);
  }, [token]);

  useEffect(() => { if (visible) Promise.resolve().then(load); }, [visible, load]);

  const working = rows.some((r) => WORKING.includes(r.status));
  useEffect(() => {
    if (!visible || !working) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [visible, working, load]);

  const phoneQueue = useMemo(() => rows.filter((r) => r.status === 'phone'), [rows]);

  // En haut ce qui demande une action, en bas ce qui est terminé ; le plus récent d'abord.
  const rank = (r: ImportSummary) => (['ready', 'failed'].includes(r.status) ? 0 : ['imported', 'duplicate'].includes(r.status) ? 2 : 1);
  const sortedRows = [...rows].sort((a, b) => rank(a) - rank(b) || b.id - a.id);

  const count = (...s: ImportStatus[]) => rows.filter((r) => s.includes(r.status)).length;
  const ready = count('ready');
  const failed = count('failed');
  const finished = count('imported', 'duplicate');
  const importing = count('queued', 'importing');
  // Lire = la 1re moitié du travail, importer = la 2e.
  const progress = rows.length
    ? rows.reduce((s, r) => s + (['imported', 'duplicate', 'failed'].includes(r.status) ? 1 : ['ready', 'queued', 'importing'].includes(r.status) ? 0.5 : 0), 0) / rows.length
    : 0;
  const linkCount = (text.match(/https?:\/\//gi) ?? []).length;

  const add = async () => {
    if (!text.trim() || adding) return;
    setAdding(true);
    const links = text.match(LINK) ?? [];
    // Beaucoup de liens : envoyés par paquets ; sinon le texte tel quel.
    const parts = links.length > CHUNK
      ? Array.from({ length: Math.ceil(links.length / CHUNK) }, (_, i) => links.slice(i * CHUNK, (i + 1) * CHUNK).join('\n'))
      : [text];
    let added = 0; let known = 0; const invalid: string[] = [];
    for (const [i, part] of parts.entries()) {
      const res = await shoppingApi.adminImportAdd(token, part, category);
      if (!res?.success) {
        setAdding(false);
        // Ce qui est déjà passé ne doit pas être renvoyé.
        if (i > 0) setText(parts.slice(i).join('\n'));
        notify('Lecture impossible', res?.message ?? 'Réessayez.');
        load();
        return;
      }
      added += res.data.added; known += res.data.duplicates.length; invalid.push(...res.data.invalid);
    }
    setText('');
    await load();
    setAdding(false);
    if (known || (invalid.length && !added)) {
      notify(added ? `${plural(added, 'produit ajouté', 'produits ajoutés')}` : 'Rien de nouveau', [
        known ? `${plural(known, 'lien déjà présent, ignoré', 'liens déjà présents, ignorés')}.` : '',
        invalid.length ? `Pas reconnu : ${invalid.slice(0, 3).join(', ')}` : '',
      ].filter(Boolean).join('\n'));
    }
  };

  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/csv', 'text/comma-separated-values', 'text/plain'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const links = await linksFromFile(result.assets[0].uri);
      if (!links.length) { notify('Aucun lien', 'Ce fichier ne contient pas de lien commençant par https://'); return; }
      setText((t) => [t.trim(), ...links].filter(Boolean).join('\n'));
    } catch {
      notify('Fichier illisible', 'Choisissez un fichier Excel (.xlsx, .xls) ou .csv.');
    }
  };

  const run = async (ids?: number[]) => {
    if (running) return false;
    setRunning(true);
    const res = await shoppingApi.adminImportRun(token, ids, publish);
    setRunning(false);
    if (!res?.success) notify('Import impossible', res?.message ?? 'Réessayez.');
    await load();
    return !!res?.success;
  };

  const retry = async (r: ImportSummary) => {
    // Un site connu se relit toujours depuis l'app.
    const res = await shoppingApi.adminImportRetry(token, r.id, r.source !== 'autre');
    if (!res?.success) notify('Impossible', res?.message ?? 'Réessayez.');
    load();
  };

  const remove = async (r: ImportSummary) => {
    const res = await shoppingApi.adminImportDelete(token, r.id);
    if (!res?.success) notify('Impossible', res?.message ?? 'Réessayez.');
    load();
  };

  const clear = async (scope: 'finished' | 'all') => {
    const res = await shoppingApi.adminImportClear(token, scope);
    if (!res?.success) notify('Impossible', res?.message ?? 'Réessayez.');
    load();
  };

  const header = (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <View style={styles.box}>
        <ThemedText style={styles.boxTitle}>Collez vos liens</ThemedText>
        <ThemedText style={styles.meta}>Un ou plusieurs : AliExpress, SHEIN, Amazon, Temu ou un autre site.</ThemedText>
        <TextInput
          style={[styles.input, styles.paste]} value={text} onChangeText={setText} multiline
          autoCapitalize="none" autoCorrect={false} placeholder={'https://…\nhttps://…'} placeholderTextColor={C.textLight}
          accessibilityLabel="Liens des produits"
        />
        <ThemedText style={styles.label}>Catégorie</ThemedText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
          <Chip label="✨ Automatique" on={category === null} onPress={() => setCategory(null)} />
          {cats.map((c) => <Chip key={c.key} label={`${c.emoji} ${c.label}`} on={category === c.key} onPress={() => setCategory(c.key)} />)}
        </ScrollView>
        <Pressable style={[styles.primary, (!text.trim() || adding) && { opacity: 0.5 }]} disabled={!text.trim() || adding} onPress={add}>
          {adding ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.primaryTxt}>{linkCount > 1 ? `Lire les ${linkCount} produits` : 'Lire le produit'}</ThemedText>}
        </Pressable>
        <Pressable style={styles.secondary} onPress={pickFile} disabled={adding}>
          <Ionicons name="document-attach-outline" size={17} color={C.saugeDark} />
          <ThemedText style={styles.secondaryTxt}>Prendre les liens d&apos;un fichier Excel</ThemedText>
        </Pressable>
      </View>

      {phoneQueue.length > 0 && <ProductPageReader token={token} queue={phoneQueue} onChanged={load} />}

      {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}

      {rows.length > 0 && (
        <View style={styles.box}>
          <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.round(progress * 100)}%` }]} /></View>
          <ThemedText style={styles.meta}>
            {[
              count('pending', 'reading', 'phone') ? `${count('pending', 'reading', 'phone')} à lire` : '',
              ready ? plural(ready, 'prêt') : '',
              importing ? `${importing} en cours d'import` : '',
              count('imported') ? plural(count('imported'), 'importé') : '',
              count('duplicate') ? plural(count('duplicate'), 'doublon') : '',
              failed ? `${failed} à revoir` : '',
            ].filter(Boolean).join(' · ')}
          </ThemedText>
          {ready > 0 && (
            <>
              <View style={styles.switchRow}>
                <ThemedText style={styles.switchTxt}>{publish ? 'Visibles tout de suite par les mariés' : 'Importés mais masqués aux mariés'}</ThemedText>
                <Switch value={publish} onValueChange={setPublish} trackColor={{ true: C.sauge, false: C.taupe }} accessibilityLabel="Publier tout de suite" />
              </View>
              <Pressable style={[styles.primary, running && { opacity: 0.5 }]} disabled={running} onPress={() => run()}>
                <ThemedText style={styles.primaryTxt}>{ready > 1 ? `Importer les ${ready} produits` : 'Importer le produit'}</ThemedText>
              </Pressable>
            </>
          )}
          <View style={{ flexDirection: 'row', gap: 18 }}>
            {finished > 0 && <Pressable onPress={() => clear('finished')} hitSlop={8}><ThemedText style={styles.link}>Retirer les terminés</ThemedText></Pressable>}
            <Pressable hitSlop={8} onPress={() => confirmAction('Vider la liste ?', 'Les produits déjà importés restent au catalogue.', 'Vider', () => clear('all'))}>
              <ThemedText style={[styles.link, { color: '#9a4a4a' }]}>Tout vider</ThemedText>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => (openId ? setOpenId(null) : onClose())} statusBarTranslucent>
      <KeyboardAvoidingView style={[styles.root, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.head}>
          <ThemedText style={styles.headTitle}>Importer des produits</ThemedText>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Fermer"><Ionicons name="close" size={26} color={C.textMid} /></Pressable>
        </View>
        <FlatList
          data={sortedRows}
          keyExtractor={(r) => String(r.id)}
          ListHeaderComponent={header}
          ListEmptyComponent={loaded && !error ? <ThemedText style={styles.empty}>Les fiches des produits apparaîtront ici.</ThemedText> : loaded ? null : <ActivityIndicator color={C.sauge} />}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: r }) => {
            const b = BADGE[r.status];
            const editable = r.status === 'ready';
            return (
              <Pressable style={styles.card} disabled={!editable} onPress={() => setOpenId(r.id)} accessibilityLabel={r.title ?? r.url}>
                {r.image ? <Image source={{ uri: r.image }} style={styles.thumb} contentFit="cover" /> : <View style={[styles.thumb, styles.center]}><Ionicons name="image-outline" size={22} color={C.textLight} /></View>}
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <ThemedText style={styles.cardTitle} numberOfLines={2}>{r.title || r.url.replace(/^https?:\/\/(www\.)?/, '')}</ThemedText>
                  <ThemedText style={styles.meta} numberOfLines={1}>
                    {sourceName(r.source, r.url)}{r.price_label ? ` · ${r.price_label}` : ''}{r.category ? ` · ${shoppingCategory(r.category, cats).label}` : ''}
                  </ThemedText>
                  {!!r.error && <ThemedText style={styles.error}>{r.error}</ThemedText>}
                  <View style={styles.cardFoot}>
                    <View style={[styles.badge, { backgroundColor: b.bg }]}><ThemedText style={[styles.badgeTxt, { color: b.color }]}>{b.label}</ThemedText></View>
                    {editable && <ThemedText style={styles.link}>Voir la fiche</ThemedText>}
                    {r.status === 'failed' && <Pressable onPress={() => retry(r)} hitSlop={10}><ThemedText style={styles.link}>Réessayer</ThemedText></Pressable>}
                    {r.status === 'failed' && <Pressable onPress={() => Linking.openURL(r.url).catch(() => {})} hitSlop={10}><ThemedText style={styles.link}>Ouvrir</ThemedText></Pressable>}
                  </View>
                </View>
                {!['importing', 'queued'].includes(r.status) && (
                  <Pressable onPress={() => remove(r)} hitSlop={10} accessibilityLabel="Retirer de la liste"><Ionicons name="close" size={18} color={C.textLight} /></Pressable>
                )}
              </Pressable>
            );
          }}
        />
        {/* Par-dessus la liste (et non à la place) : la lecture en cours continue. */}
        {openId !== null && (
          <ProductSheet
            key={openId} token={token} id={openId} cats={cats}
            onClose={() => { setOpenId(null); load(); }}
            onImport={async () => { if (await run([openId])) setOpenId(null); }}
          />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, on && styles.chipOn]} onPress={onPress}>
      <ThemedText style={[styles.chipTxt, on && { color: '#fff' }]}>{label}</ThemedText>
    </Pressable>
  );
}

// ── Fiche d'un produit lu, avant import ───────────────────────────────────────
function ProductSheet({ token, id, cats, onClose, onImport }: {
  token: string; id: number; cats: ShoppingCategoryInfo[]; onClose: () => void; onImport: () => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<ImportDetail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    shoppingApi.adminImport(token, id).then((res) => {
      if (!alive) return;
      if (res?.success && res.data?.data) setD(res.data); else setError(res?.message ?? 'Fiche introuvable');
    });
    return () => { alive = false; };
  }, [token, id]);

  const p = d?.data;
  const set = (patch: Partial<NonNullable<ImportDetail['data']>>) => setD((cur) => (cur?.data ? { ...cur, data: { ...cur.data, ...patch } } : cur));

  const save = async (then: 'close' | 'import') => {
    if (!d || !p || busy) return;
    if (!p.title.trim()) { notify('Nom manquant', 'Donnez un nom au produit.'); return; }
    setBusy(true);
    const res = await shoppingApi.adminImportUpdate(token, id, {
      title: p.title, price_label: p.price_label, old_price_label: p.old_price_label, description: p.description, images: p.images, category: d.category,
    });
    if (!res?.success) { setBusy(false); notify('Enregistrement impossible', res?.message ?? 'Réessayez.'); return; }
    if (then === 'import') await onImport(); else onClose();
    setBusy(false);
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root, { paddingTop: insets.top }]}>
      <View style={styles.head}>
        <ThemedText style={styles.headTitle}>Fiche produit</ThemedText>
        <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Fermer la fiche"><Ionicons name="close" size={26} color={C.textMid} /></Pressable>
      </View>
      {!d || !p ? (
        <View style={{ padding: 40 }}>{error ? <ThemedText style={styles.empty}>{error}</ThemedText> : <ActivityIndicator color={C.sauge} />}</View>
      ) : (
        <>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {p.images.map((u, i) => (
                <View key={u}>
                  <Pressable onPress={() => set({ images: [u, ...p.images.filter((x) => x !== u)] })} accessibilityLabel={i === 0 ? 'Photo principale' : 'Mettre en photo principale'}>
                    <Image source={{ uri: u }} style={[styles.photo, i === 0 && styles.photoMain]} contentFit="cover" />
                  </Pressable>
                  {p.images.length > 1 && (
                    <Pressable style={styles.photoX} hitSlop={6} onPress={() => set({ images: p.images.filter((x) => x !== u) })} accessibilityLabel="Retirer cette photo">
                      <Ionicons name="close" size={14} color="#fff" />
                    </Pressable>
                  )}
                </View>
              ))}
            </ScrollView>
            <ThemedText style={[styles.meta, { marginTop: 6 }]}>Touchez une photo pour la mettre en premier. Les 5 premières sont gardées.</ThemedText>

            {!!p.currency && p.currency !== 'EUR' && (
              <View style={styles.warn}><ThemedText style={styles.warnTxt}>Le vendeur affiche ce prix en {p.currency}. Corrigez-le si vous voulez un prix en euros.</ThemedText></View>
            )}

            <ThemedText style={styles.label}>Nom *</ThemedText>
            <TextInput style={styles.input} value={p.title} onChangeText={(v) => set({ title: v })} maxLength={160} multiline accessibilityLabel="Nom du produit" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.label}>Prix actuel</ThemedText>
                <TextInput style={styles.input} value={p.price_label} onChangeText={(v) => set({ price_label: v })} maxLength={60} accessibilityLabel="Prix actuel" />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={styles.label}>Ancien prix</ThemedText>
                <TextInput style={styles.input} value={p.old_price_label} onChangeText={(v) => set({ old_price_label: v })} maxLength={60} placeholder="Aucun" placeholderTextColor={C.textLight} accessibilityLabel="Ancien prix" />
              </View>
            </View>
            <ThemedText style={styles.label}>Catégorie</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {cats.map((c) => <Chip key={c.key} label={`${c.emoji} ${c.label}`} on={d.category === c.key} onPress={() => setD({ ...d, category: c.key })} />)}
            </View>
            {p.colors.length > 0 && <><ThemedText style={styles.label}>Couleurs</ThemedText><ThemedText style={styles.value}>{p.colors.join(' · ')}</ThemedText></>}
            {p.sizes.length > 0 && <><ThemedText style={styles.label}>Tailles</ThemedText><ThemedText style={styles.value}>{p.sizes.join(' · ')}</ThemedText></>}
            {p.variants.length > 0 && (
              <>
                <ThemedText style={styles.label}>Variantes ({p.variants.length})</ThemedText>
                {p.variants.slice(0, 12).map((v) => (
                  <ThemedText key={v.name} style={styles.value}>{v.name}{v.price_label ? ` — ${v.price_label}` : ''}{v.available === false ? ' (épuisé)' : ''}</ThemedText>
                ))}
                {p.variants.length > 12 && <ThemedText style={styles.meta}>et {p.variants.length - 12} autres</ThemedText>}
              </>
            )}
            <ThemedText style={styles.label}>Description</ThemedText>
            <TextInput style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]} value={p.description} onChangeText={(v) => set({ description: v })} multiline maxLength={5000}
              placeholder="Le vendeur n'en donne pas." placeholderTextColor={C.textLight} accessibilityLabel="Description" />
            <Pressable onPress={() => Linking.openURL(d.url).catch(() => {})} style={{ marginTop: 14 }}>
              <ThemedText style={styles.link} numberOfLines={1}>Voir chez {sourceName(d.source, d.url)} ↗</ThemedText>
            </Pressable>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Pressable style={[styles.secondary, { flex: 1 }]} disabled={busy} onPress={() => save('close')}><ThemedText style={styles.secondaryTxt}>Enregistrer</ThemedText></Pressable>
            <Pressable style={[styles.primary, { flex: 1.5, marginTop: 0 }, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => save('import')}>
              {busy ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.primaryTxt}>Importer le produit</ThemedText>}
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.saugePale },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  headTitle: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark },
  box: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 10 },
  boxTitle: { fontSize: 16, fontWeight: '700', color: C.textDark },
  meta: { fontSize: 12, color: C.textMid },
  label: { fontSize: 13, fontWeight: '600', color: C.textMid, marginTop: 12, marginBottom: 6 },
  value: { fontSize: 14, color: C.textDark },
  input: { borderWidth: 1, borderColor: C.taupe, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: C.textDark, backgroundColor: C.ivoire },
  paste: { minHeight: 96, maxHeight: 180, textAlignVertical: 'top', fontSize: 14 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.taupe },
  chipOn: { backgroundColor: '#4a5240', borderColor: '#4a5240' },
  chipTxt: { fontSize: 13, fontWeight: '600', color: C.textMid },
  primary: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#4a5240', borderRadius: 12, paddingVertical: 13, minHeight: 48 },
  primaryTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondary: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.saugeDark, borderRadius: 12, paddingVertical: 12, minHeight: 48 },
  secondaryTxt: { color: C.saugeDark, fontSize: 14, fontWeight: '700' },
  link: { color: C.saugeDark, fontSize: 13, fontWeight: '700' },
  error: { color: '#9a4a4a', fontSize: 12 },
  empty: { textAlign: 'center', color: C.textMid, marginTop: 16 },
  bar: { height: 8, borderRadius: 999, backgroundColor: C.beige, overflow: 'hidden' },
  barFill: { height: 8, backgroundColor: C.saugeDark, borderRadius: 999 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  switchTxt: { flex: 1, fontSize: 13, color: C.textDark },
  card: { flexDirection: 'row', gap: 12, backgroundColor: '#fff', borderRadius: 14, padding: 10 },
  thumb: { width: 72, height: 88, borderRadius: 10, backgroundColor: C.saugePale },
  center: { alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 14, fontWeight: '700', color: C.textDark },
  cardFoot: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 2 },
  badge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  badgeTxt: { fontSize: 11, fontWeight: '700' },
  photo: { width: 120, height: 160, borderRadius: 12, backgroundColor: C.beige },
  photoMain: { borderWidth: 3, borderColor: C.saugeDark },
  photoX: { position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(52,54,48,0.7)', alignItems: 'center', justifyContent: 'center' },
  warn: { backgroundColor: C.warningPale, borderRadius: 10, padding: 10, marginTop: 10 },
  warnTxt: { fontSize: 13, color: C.textDark },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.taupe },
});
