import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Modal, Platform,
  Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ErrorBanner } from '@/components/ui/error-banner';
import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { isWedding } from '@/lib/event-type';
import {
  linkHost, SHOPPING_CATEGORIES, shoppingCategory,
  type ShoppingCategory, type ShoppingCustomItem, type ShoppingItem, type ShoppingStatus,
} from '@/lib/shopping';
import { shoppingApi } from '@/services/auth/api';

// ── Shopping mariage ──────────────────────────────────────────────────────────
// « Sélection » : articles choisis par l'équipe Oheve, rangés par catégorie.
// « Ma liste » : ce que le couple a marqué « Il me le faut » + ses articles
// perso → ce qu'il lui manque encore, et ce qui est déjà acheté.

type View_ = 'catalogue' | 'liste';
type Filter = 'all' | ShoppingCategory;

function notify(title: string, message?: string) {
  if (Platform.OS === 'web') { window.alert(message ? `${title}\n\n${message}` : title); return; }
  Alert.alert(title, message);
}

function confirmAction(title: string, message: string, confirmLabel: string, onConfirm: () => void) {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n\n${message}`)) onConfirm(); return; }
  Alert.alert(title, message, [
    { text: 'Annuler', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

async function openLink(url: string) {
  if (!url) return;
  if (Platform.OS === 'web') { window.open(url, '_blank'); return; }
  try {
    await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
  } catch {
    Linking.openURL(url).catch(() => notify('Lien impossible à ouvrir', url));
  }
}

/** Une ligne de « Ma liste » : article du catalogue ou article perso. */
type ListRow =
  | { kind: 'item'; key: string; category: ShoppingCategory; title: string; url: string; bought: boolean; item: ShoppingItem }
  | { kind: 'custom'; key: string; category: ShoppingCategory; title: string; url: string; bought: boolean; custom: ShoppingCustomItem };

export default function ShoppingScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const token = user?.accessToken;
  const isAdmin = user?.role === 'admin';
  const allowed = isAdmin || (user?.role === 'client' && isWedding(user?.event_type));

  const [view, setView] = useState<View_>('catalogue');
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [custom, setCustom] = useState<ShoppingCustomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [showBought, setShowBought] = useState(false);

  const load = useCallback(async () => {
    if (!token || !allowed) { setLoading(false); return; }
    const res = await shoppingApi.list(token);
    if (res?.success && res.data) {
      setItems(Array.isArray(res.data.items) ? res.data.items : []);
      setCustom(Array.isArray(res.data.custom) ? res.data.custom : []);
      setError(null);
    } else {
      setError(res?.message ?? 'Chargement impossible');
    }
    setLoading(false);
    setRefreshing(false);
  }, [token, allowed]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // ── Statut d'un article du catalogue (mise à jour immédiate, annulée si erreur)
  const setStatus = async (item: ShoppingItem, status: ShoppingStatus | null) => {
    if (!token) return;
    const before = item.my_status ?? null;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, my_status: status } : i)));
    const res = await shoppingApi.setStatus(token, item.id, status);
    if (!res?.success) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, my_status: before } : i)));
      notify('Modification impossible', res?.message ?? 'Réessayez dans un instant.');
    }
  };

  const toggleCustomBought = async (c: ShoppingCustomItem) => {
    if (!token) return;
    setCustom((prev) => prev.map((x) => (x.id === c.id ? { ...x, bought: !c.bought } : x)));
    const res = await shoppingApi.updateCustom(token, c.id, { bought: !c.bought });
    if (!res?.success) {
      setCustom((prev) => prev.map((x) => (x.id === c.id ? { ...x, bought: c.bought } : x)));
      notify('Modification impossible', res?.message ?? 'Réessayez dans un instant.');
    }
  };

  const removeRow = (row: ListRow) => {
    confirmAction('Retirer de ma liste ?', `« ${row.title} » ne sera plus dans votre liste.`, 'Retirer', async () => {
      if (!token) return;
      if (row.kind === 'item') { setStatus(row.item, null); return; }
      const res = await shoppingApi.deleteCustom(token, row.custom.id);
      if (res?.success) setCustom((prev) => prev.filter((x) => x.id !== row.custom.id));
      else notify('Suppression impossible', res?.message ?? 'Réessayez dans un instant.');
    });
  };

  // ── Données dérivées ────────────────────────────────────────────────────────
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const i of items) m[i.category] = (m[i.category] ?? 0) + 1;
    return m;
  }, [items]);

  const listRows: ListRow[] = useMemo(() => [
    ...items.filter((i) => i.my_status).map((i): ListRow => ({
      kind: 'item', key: `i${i.id}`, category: i.category, title: i.title, url: i.url, bought: i.my_status === 'bought', item: i,
    })),
    ...custom.map((c): ListRow => ({
      kind: 'custom', key: `c${c.id}`, category: c.category, title: c.title, url: c.url, bought: c.bought, custom: c,
    })),
  ], [items, custom]);

  const missing = listRows.filter((r) => !r.bought);
  const bought = listRows.filter((r) => r.bought);
  const total = listRows.length;
  const progress = total ? bought.length / total : 0;

  // ── En-tête ─────────────────────────────────────────────────────────────────
  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)' as never))} hitSlop={12} accessibilityLabel="Retour">
        <Ionicons name="arrow-back" size={22} color={C.sauge} />
      </Pressable>
      <View style={styles.headerIcon}>
        <Ionicons name="bag-handle" size={18} color="#fff" />
      </View>
      <View style={styles.headerCenter}>
        <ThemedText style={styles.headerTitle} numberOfLines={1}>Shopping mariage</ThemedText>
        <ThemedText style={styles.headerSub} numberOfLines={1}>La sélection Oheve · votre liste d&apos;achats</ThemedText>
      </View>
      {isAdmin && (
        <Pressable onPress={() => router.push('/(app)/admin?tab=shopping' as never)} hitSlop={10} accessibilityLabel="Gérer le catalogue">
          <Ionicons name="create-outline" size={22} color={C.saugeDark} />
        </Pressable>
      )}
      {allowed && (
        <Pressable style={styles.plusBtn} onPress={() => setAddOpen(true)} hitSlop={8} accessibilityLabel="Ajouter un lien à ma liste">
          <Ionicons name="add" size={22} color="#fff" />
        </Pressable>
      )}
    </View>
  );

  if (!allowed) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {header}
        <View style={styles.center}>
          <ThemedText style={styles.stateEmoji}>💍</ThemedText>
          <ThemedText style={styles.stateTitle}>Réservé aux mariages</ThemedText>
          <ThemedText style={styles.stateSub}>Le Shopping mariage est proposé aux comptes qui organisent un mariage.</ThemedText>
        </View>
      </View>
    );
  }

  // ── Carte d'un article du catalogue ─────────────────────────────────────────
  const renderItem = (item: ShoppingItem) => {
    const cat = shoppingCategory(item.category);
    const host = linkHost(item.url);
    const wanted = item.my_status === 'wanted';
    const isBought = item.my_status === 'bought';
    return (
      <View key={item.id} style={styles.card}>
        <Pressable style={styles.cardTop} onPress={() => openLink(item.url)} disabled={!item.url}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={styles.cardImg} contentFit="cover" transition={150} />
          ) : (
            <View style={[styles.cardImg, styles.cardImgEmpty]}>
              <ThemedText style={styles.cardImgEmoji}>{cat.emoji}</ThemedText>
            </View>
          )}
          <View style={styles.cardBody}>
            <ThemedText style={styles.cardTitle} numberOfLines={2}>{item.title}</ThemedText>
            {(!!item.price_label || !!host) && (
              <View style={styles.metaRow}>
                {!!item.price_label && <ThemedText style={styles.price} numberOfLines={1}>{item.price_label}</ThemedText>}
                {!!host && <ThemedText style={styles.host} numberOfLines={1}>{host}</ThemedText>}
              </View>
            )}
            {!!item.description && <ThemedText style={styles.cardDesc} numberOfLines={3}>{item.description}</ThemedText>}
          </View>
        </Pressable>
        <View style={styles.cardActions}>
          <Pressable
            style={[styles.pill, wanted && styles.pillWanted]}
            onPress={() => setStatus(item, wanted ? null : 'wanted')}
            accessibilityLabel={wanted ? 'Retirer de ma liste' : 'Il me le faut'}
          >
            <Ionicons name={wanted ? 'heart' : 'heart-outline'} size={15} color={wanted ? '#fff' : C.saugeDark} />
            <ThemedText style={[styles.pillTxt, wanted && styles.pillTxtOn]} numberOfLines={1}>
              {wanted ? 'Dans ma liste' : 'Il me le faut'}
            </ThemedText>
          </Pressable>
          <Pressable
            style={[styles.pill, isBought && styles.pillBought]}
            onPress={() => setStatus(item, isBought ? null : 'bought')}
            accessibilityLabel={isBought ? 'Marquer comme non acheté' : 'Déjà acheté'}
          >
            <Ionicons name={isBought ? 'checkmark-circle' : 'checkmark-circle-outline'} size={15} color={isBought ? '#fff' : C.saugeDark} />
            <ThemedText style={[styles.pillTxt, isBought && styles.pillTxtOn]} numberOfLines={1}>
              {isBought ? 'Acheté' : 'Déjà acheté'}
            </ThemedText>
          </Pressable>
          {!!item.url && (
            <Pressable style={styles.linkBtn} onPress={() => openLink(item.url)} accessibilityLabel="Voir l'article">
              <Ionicons name="open-outline" size={16} color="#fff" />
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  // ── Vue « Sélection » ───────────────────────────────────────────────────────
  const visibleCats = filter === 'all' ? SHOPPING_CATEGORIES : SHOPPING_CATEGORIES.filter((c) => c.key === filter);
  const catalogue = (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        <Pressable style={[styles.chip, filter === 'all' && styles.chipOn]} onPress={() => setFilter('all')}>
          <ThemedText style={[styles.chipTxt, filter === 'all' && styles.chipTxtOn]}>Tout · {items.length}</ThemedText>
        </Pressable>
        {SHOPPING_CATEGORIES.map((c) => (
          <Pressable key={c.key} style={[styles.chip, filter === c.key && styles.chipOn]} onPress={() => setFilter(c.key)}>
            <ThemedText style={[styles.chipTxt, filter === c.key && styles.chipTxtOn]}>
              {c.emoji} {c.label}{counts[c.key] ? ` · ${counts[c.key]}` : ''}
            </ThemedText>
          </Pressable>
        ))}
      </ScrollView>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <ThemedText style={styles.stateEmoji}>🛍️</ThemedText>
          <ThemedText style={styles.stateTitle}>La sélection arrive bientôt</ThemedText>
          <ThemedText style={styles.stateSub}>
            L&apos;équipe Oheve prépare ses meilleurs liens. En attendant, notez ce qu&apos;il vous faut dans « Ma liste ».
          </ThemedText>
          <Pressable style={styles.primaryBtn} onPress={() => { setView('liste'); setAddOpen(true); }}>
            <Ionicons name="add" size={18} color="#fff" />
            <ThemedText style={styles.primaryTxt}>Ajouter un article à ma liste</ThemedText>
          </Pressable>
        </View>
      ) : (
        visibleCats.map((c) => {
          const list = items.filter((i) => i.category === c.key);
          if (filter === 'all' && list.length === 0) return null;
          return (
            <View key={c.key} style={styles.section}>
              <View style={styles.sectionHead}>
                <ThemedText style={styles.sectionEmoji}>{c.emoji}</ThemedText>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ThemedText style={styles.sectionTitle}>{c.label}</ThemedText>
                  <ThemedText style={styles.sectionHint} numberOfLines={2}>{c.hint}</ThemedText>
                </View>
              </View>
              {list.length === 0 ? (
                <ThemedText style={styles.emptyCat}>Pas encore d&apos;article dans cette catégorie.</ThemedText>
              ) : list.map(renderItem)}
            </View>
          );
        })
      )}
    </>
  );

  // ── Vue « Ma liste » ────────────────────────────────────────────────────────
  const renderRow = (row: ListRow) => {
    const cat = shoppingCategory(row.category);
    const toggle = () => (row.kind === 'item'
      ? setStatus(row.item, row.bought ? 'wanted' : 'bought')
      : toggleCustomBought(row.custom));
    return (
      <View key={row.key} style={styles.row}>
        <Pressable onPress={toggle} hitSlop={8} accessibilityLabel={row.bought ? 'Marquer comme à acheter' : 'Marquer comme acheté'}>
          <Ionicons name={row.bought ? 'checkbox' : 'square-outline'} size={24} color={row.bought ? C.saugeDark : C.textLight} />
        </Pressable>
        <Pressable style={styles.rowBody} onPress={toggle}>
          <ThemedText style={[styles.rowTitle, row.bought && styles.rowTitleDone]} numberOfLines={2}>{row.title}</ThemedText>
          <ThemedText style={styles.rowMeta} numberOfLines={1}>
            {cat.emoji} {cat.label}
            {row.kind === 'item' && row.item.price_label ? ` · ${row.item.price_label}` : ''}
            {row.kind === 'custom' ? ' · ajouté par vous' : ''}
          </ThemedText>
        </Pressable>
        {!!row.url && (
          <Pressable onPress={() => openLink(row.url)} hitSlop={8} style={styles.rowIcon} accessibilityLabel="Ouvrir le lien">
            <Ionicons name="open-outline" size={19} color={C.saugeDark} />
          </Pressable>
        )}
        <Pressable onPress={() => removeRow(row)} hitSlop={8} style={styles.rowIcon} accessibilityLabel="Retirer de ma liste">
          <Ionicons name="close" size={19} color={C.textLight} />
        </Pressable>
      </View>
    );
  };

  const groupByCategory = (rows: ListRow[]) => SHOPPING_CATEGORIES
    .map((c) => ({ cat: c, rows: rows.filter((r) => r.category === c.key) }))
    .filter((g) => g.rows.length > 0);

  const myList = (
    <>
      <View style={styles.progressCard}>
        <View style={styles.progressTop}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <ThemedText style={styles.progressTitle}>
              {total === 0 ? 'Votre liste est vide' : missing.length === 0 ? 'Tout est acheté 🎉' : `Il vous manque ${missing.length} article${missing.length > 1 ? 's' : ''}`}
            </ThemedText>
            <ThemedText style={styles.progressSub}>
              {total === 0
                ? 'Touchez « Il me le faut » dans la sélection ou ajoutez vos propres articles.'
                : `${bought.length} sur ${total} déjà acheté${bought.length > 1 ? 's' : ''}`}
            </ThemedText>
          </View>
          {total > 0 && <ThemedText style={styles.progressPct}>{Math.round(progress * 100)} %</ThemedText>}
        </View>
        {total > 0 && (
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        )}
      </View>

      <Pressable style={[styles.primaryBtn, { alignSelf: 'stretch', marginHorizontal: 16 }]} onPress={() => setAddOpen(true)}>
        <Ionicons name="add" size={18} color="#fff" />
        <ThemedText style={styles.primaryTxt}>Ajouter un article perso</ThemedText>
      </Pressable>

      {missing.length > 0 && (
        <View style={styles.section}>
          <ThemedText style={styles.listHeading}>À acheter</ThemedText>
          {groupByCategory(missing).map((g) => (
            <View key={g.cat.key} style={styles.group}>
              <ThemedText style={styles.groupTitle}>{g.cat.emoji} {g.cat.label} · {g.rows.length}</ThemedText>
              <View style={styles.groupCard}>{g.rows.map(renderRow)}</View>
            </View>
          ))}
        </View>
      )}

      {bought.length > 0 && (
        <View style={styles.section}>
          <Pressable style={styles.boughtToggle} onPress={() => setShowBought((v) => !v)}>
            <ThemedText style={styles.listHeading}>Déjà acheté · {bought.length}</ThemedText>
            <Ionicons name={showBought ? 'chevron-up' : 'chevron-down'} size={18} color={C.textMid} />
          </Pressable>
          {showBought && <View style={styles.groupCard}>{bought.map(renderRow)}</View>}
        </View>
      )}
    </>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {header}

      <View style={styles.segment}>
        {([['catalogue', 'Sélection Oheve'], ['liste', `Ma liste${missing.length ? ` · ${missing.length}` : ''}`]] as const).map(([k, label]) => (
          <Pressable key={k} style={[styles.segBtn, view === k && styles.segBtnOn]} onPress={() => setView(k)}>
            <ThemedText style={[styles.segTxt, view === k && styles.segTxtOn]} numberOfLines={1}>{label}</ThemedText>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={C.sauge} size="large" /></View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={C.sauge} />}
        >
          {error ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
              <ErrorBanner message={error} onRetry={() => { setLoading(true); setError(null); load(); }} />
            </View>
          ) : null}
          {view === 'catalogue' ? catalogue : myList}
        </ScrollView>
      )}

      <AddCustomModal
        visible={addOpen}
        defaultCategory={filter === 'all' ? 'accessoires_jour_j' : filter}
        onClose={() => setAddOpen(false)}
        onSubmit={async (data) => {
          if (!token) return false;
          const res = await shoppingApi.addCustom(token, data);
          if (res?.success && res.data) {
            setCustom((prev) => [...prev, res.data as ShoppingCustomItem]);
            setView('liste');
            return true;
          }
          notify('Ajout impossible', res?.message ?? 'Réessayez dans un instant.');
          return false;
        }}
      />
    </View>
  );
}

// ── Fenêtre « Ajouter un article perso » ──────────────────────────────────────
function AddCustomModal({ visible, defaultCategory, onClose, onSubmit }: {
  visible: boolean;
  defaultCategory: ShoppingCategory;
  onClose: () => void;
  onSubmit: (data: { category: ShoppingCategory; title: string; url: string }) => Promise<boolean>;
}) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<ShoppingCategory>(defaultCategory);
  const [saving, setSaving] = useState(false);

  const reset = () => { setTitle(''); setUrl(''); setCategory(defaultCategory); };

  const submit = async () => {
    if (!title.trim() || saving) return;
    setSaving(true);
    const ok = await onSubmit({ category, title: title.trim(), url: url.trim() });
    setSaving(false);
    if (ok) { reset(); onClose(); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={() => setCategory(defaultCategory)} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.overlay} onPress={onClose}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.handle} />
            <ThemedText style={styles.sheetTitle}>Ajouter à ma liste</ThemedText>

            <ThemedText style={styles.label}>Article</ThemedText>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Ex. Chaussures plates pour la soirée"
              placeholderTextColor={C.textLight}
              maxLength={160}
              returnKeyType="done"
            />

            <ThemedText style={styles.label}>Catégorie</ThemedText>
            <View style={styles.catWrap}>
              {SHOPPING_CATEGORIES.map((c) => (
                <Pressable key={c.key} style={[styles.chip, category === c.key && styles.chipOn]} onPress={() => setCategory(c.key)}>
                  <ThemedText style={[styles.chipTxt, category === c.key && styles.chipTxtOn]}>{c.emoji} {c.label}</ThemedText>
                </Pressable>
              ))}
            </View>

            <ThemedText style={styles.label}>Lien (facultatif)</ThemedText>
            <TextInput
              style={styles.input}
              value={url}
              onChangeText={setUrl}
              placeholder="https://…"
              placeholderTextColor={C.textLight}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />

            <Pressable
              style={[styles.primaryBtn, { alignSelf: 'stretch', marginTop: 16 }, (!title.trim() || saving) && { opacity: 0.5 }]}
              onPress={submit}
              disabled={!title.trim() || saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.primaryTxt}>Ajouter</ThemedText>}
            </Pressable>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.saugePale, backgroundColor: '#fff',
  },
  headerIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  headerCenter: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: C.textDark },
  headerSub: { fontSize: 12, color: C.textLight },
  plusBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.saugeDark, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },

  segment: { flexDirection: 'row', margin: 16, marginBottom: 4, padding: 4, borderRadius: 14, backgroundColor: C.beige },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center' },
  segBtnOn: { backgroundColor: '#fff', shadowColor: C.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segTxt: { fontSize: 14, fontWeight: '600', color: C.textMid },
  segTxtOn: { color: C.textDark },

  chipsScroll: { flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.taupe },
  chipOn: { backgroundColor: C.saugeDark, borderColor: C.saugeDark },
  chipTxt: { fontSize: 13, fontWeight: '600', color: C.textMid },
  chipTxtOn: { color: '#fff' },

  section: { paddingHorizontal: 16, marginTop: 12, gap: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  sectionEmoji: { fontSize: 26 },
  sectionTitle: { fontSize: 20, fontFamily: 'OheveSerif-Medium', color: C.textDark },
  sectionHint: { fontSize: 12, color: C.textLight },
  emptyCat: { fontSize: 13, color: C.textLight, fontStyle: 'italic', paddingVertical: 8 },

  card: {
    backgroundColor: '#fff', borderRadius: 16, padding: 12, gap: 10,
    shadowColor: C.shadow, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  cardTop: { flexDirection: 'row', gap: 12 },
  cardImg: { width: 92, height: 92, borderRadius: 12, backgroundColor: C.saugePale, flexShrink: 0 },
  cardImgEmpty: { alignItems: 'center', justifyContent: 'center' },
  cardImgEmoji: { fontSize: 34 },
  cardBody: { flex: 1, minWidth: 0, gap: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.textDark },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  price: { fontSize: 14, fontWeight: '700', color: C.saugeDark },
  host: { fontSize: 12, color: C.textLight, flexShrink: 1 },
  cardDesc: { fontSize: 13, color: C.textMid },
  cardActions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pill: {
    flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingVertical: 9, paddingHorizontal: 6, borderRadius: 999, backgroundColor: C.saugePale,
  },
  pillWanted: { backgroundColor: C.warning },
  pillBought: { backgroundColor: C.saugeDark },
  pillTxt: { fontSize: 13, fontWeight: '600', color: C.saugeDark, flexShrink: 1 },
  pillTxtOn: { color: '#fff' },
  linkBtn: { width: 40, height: 38, borderRadius: 19, backgroundColor: C.textDark, alignItems: 'center', justifyContent: 'center' },

  progressCard: { margin: 16, marginBottom: 12, padding: 16, borderRadius: 18, backgroundColor: '#fff', gap: 12,
    shadowColor: C.shadow, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  progressTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  progressTitle: { fontSize: 20, fontFamily: 'OheveSerif-Medium', color: C.textDark },
  progressSub: { fontSize: 13, color: C.textMid, marginTop: 2 },
  progressPct: { fontSize: 22, fontWeight: '700', color: C.saugeDark },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.beige, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: C.sauge },

  listHeading: { fontSize: 13, fontWeight: '700', color: C.textMid, textTransform: 'uppercase', letterSpacing: 0.6 },
  group: { gap: 6 },
  groupTitle: { fontSize: 14, fontWeight: '600', color: C.textDark },
  groupCard: { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.taupe },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, color: C.textDark, fontWeight: '500' },
  rowTitleDone: { color: C.textLight, textDecorationLine: 'line-through' },
  rowMeta: { fontSize: 12, color: C.textLight, marginTop: 2 },
  rowIcon: { padding: 2 },
  boughtToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyBox: { alignItems: 'center', padding: 32, gap: 8 },
  stateEmoji: { fontSize: 40 },
  stateTitle: { fontSize: 18, fontWeight: '700', color: C.textDark, textAlign: 'center' },
  stateSub: { fontSize: 14, color: C.textMid, textAlign: 'center' },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.saugeDark, paddingVertical: 13, paddingHorizontal: 18, borderRadius: 14, marginTop: 8, alignSelf: 'center',
  },
  primaryTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },

  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(52,54,48,0.35)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.taupe, alignSelf: 'center', marginVertical: 10 },
  sheetTitle: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark, marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '600', color: C.textMid, marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: C.taupe, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: C.textDark, backgroundColor: C.ivoire },
  catWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
