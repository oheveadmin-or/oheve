import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, Linking, Platform,
  Pressable, RefreshControl, ScrollView, StyleSheet, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PremiumGate } from '@/components/premium-gate';
import { ThemedText } from '@/components/themed-text';
import { ErrorBanner } from '@/components/ui/error-banner';
import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { isWedding } from '@/lib/event-type';
import {
  itemImages, linkHost, SHOPPING_CATEGORIES, shoppingCategory,
  type ShoppingCategory, type ShoppingCategoryInfo, type ShoppingCustomItem, type ShoppingItem, type ShoppingStatus,
} from '@/lib/shopping';
import { shoppingApi } from '@/services/auth/api';

// ── Shopping mariage ──────────────────────────────────────────────────────────
// « Sélection » : articles (photo, prix, lien) publiés par l'équipe Oheve
//   depuis le compte admin, rangés par catégorie.
// « Favoris » : les articles marqués d'un cœur.
// « Ma liste » : ce que le couple a ajouté à sa liste → ce qu'il lui manque
//   encore, et ce qui est déjà acheté.
// Les couples n'ajoutent pas de liens eux-mêmes ; les anciens articles perso
// restent affichés (et supprimables) pour ceux qui en avaient.

type View_ = 'catalogue' | 'favoris' | 'liste';
type Filter = 'all' | ShoppingCategory;
// Un catalogue importé peut compter des centaines d'articles : on en montre
// quelques-uns par catégorie dans « Tout », puis par pages dans une catégorie.
const PREVIEW = 6;
const PAGE = 20;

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
  | { kind: 'item'; key: string; category: ShoppingCategory; title: string; url: string; image: string | null; bought: boolean; item: ShoppingItem }
  | { kind: 'custom'; key: string; category: ShoppingCategory; title: string; url: string; image: null; bought: boolean; custom: ShoppingCustomItem };

// ── Photos d'un article (à faire glisser s'il y en a plusieurs) ───────────────
function ItemPhotos({ images, emoji, title, onPress }: { images: string[]; emoji: string; title: string; onPress?: () => void }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  if (images.length === 0) {
    return (
      <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={`Voir ${title}`}>
        <View style={[styles.cardImg, styles.cardImgEmpty]}><ThemedText style={styles.cardImgEmoji}>{emoji}</ThemedText></View>
      </Pressable>
    );
  }
  if (images.length === 1) {
    return (
      <Pressable onPress={onPress} disabled={!onPress} accessibilityLabel={`Voir ${title}`}>
        <Image source={{ uri: images[0] }} style={styles.cardImg} contentFit="cover" transition={150} cachePolicy="memory-disk" />
      </Pressable>
    );
  }
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={64}
        onScroll={(e) => { if (width) setPage(Math.max(0, Math.min(images.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)))); }}
      >
        {images.map((u, i) => (
          <Pressable key={u} onPress={onPress} disabled={!onPress} style={{ width: width || '100%' }} accessibilityLabel={`Voir ${title}, photo ${i + 1}`}>
            {/* Seules la photo affichée et ses voisines sont chargées. */}
            {Math.abs(i - page) <= 1
              ? <Image source={{ uri: u }} style={styles.cardImg} contentFit="cover" transition={150} cachePolicy="memory-disk" />
              : <View style={styles.cardImg} />}
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.photoCount} pointerEvents="none"><ThemedText style={styles.photoCountTxt}>{page + 1}/{images.length}</ThemedText></View>
    </View>
  );
}

// ── Couleurs, tailles et description repliable ───────────────────────────────
function ItemDetails({ item }: { item: ShoppingItem }) {
  const [open, setOpen] = useState(false);
  const colors = item.colors ?? [];
  const sizes = item.sizes ?? [];
  const long = item.description.length > 140 || colors.length > 6 || sizes.length > 8;
  const line = (list: string[], max: number) => (open || list.length <= max ? list.join(' · ') : `${list.slice(0, max).join(' · ')} +${list.length - max}`);
  if (!item.description && !colors.length && !sizes.length) return null;
  return (
    <View style={{ gap: 3 }}>
      {colors.length > 0 && <ThemedText style={styles.choices}>Couleurs : {line(colors, 6)}</ThemedText>}
      {sizes.length > 0 && <ThemedText style={styles.choices}>Tailles : {line(sizes, 8)}</ThemedText>}
      {!!item.description && <ThemedText style={styles.cardDesc} numberOfLines={open ? undefined : 3}>{item.description}</ThemedText>}
      {long && (
        <Pressable onPress={() => setOpen((o) => !o)} hitSlop={8}>
          <ThemedText style={styles.more}>{open ? 'Réduire' : 'Voir plus'}</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

// Réservé aux comptes Premium (comme le Plan de table et le Budget).
export default function ShoppingScreen() {
  return <PremiumGate feature="Shopping mariage" icon="bag-handle-outline"><ShoppingContent /></PremiumGate>;
}

function ShoppingContent() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const token = user?.accessToken;
  const isAdmin = user?.role === 'admin';
  const allowed = isAdmin || (user?.role === 'client' && isWedding(user?.event_type));

  const [view, setView] = useState<View_>('catalogue');
  const [filter, setFilterRaw] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const setFilter = (f: Filter) => { setFilterRaw(f); setLimit(PAGE); };
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [custom, setCustom] = useState<ShoppingCustomItem[]>([]);
  // Catégories choisies par l'équipe (admin) ; celles d'origine en attendant.
  const [categories, setCategories] = useState<ShoppingCategoryInfo[]>(SHOPPING_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showBought, setShowBought] = useState(false);

  const load = useCallback(async () => {
    if (!token || !allowed) { setLoading(false); return; }
    const res = await shoppingApi.list(token);
    if (res?.success && res.data) {
      setItems(Array.isArray(res.data.items) ? res.data.items : []);
      setCustom(Array.isArray(res.data.custom) ? res.data.custom : []);
      if (Array.isArray(res.data.categories)) setCategories(res.data.categories);
      setError(null);
    } else {
      setError(res?.message ?? 'Chargement impossible');
    }
    setLoading(false);
    setRefreshing(false);
  }, [token, allowed]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // ── Mises à jour immédiates, annulées si le serveur refuse ──────────────────
  const patchItem = (id: number, patch: Partial<ShoppingItem>) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  const setStatus = async (item: ShoppingItem, status: ShoppingStatus | null) => {
    if (!token) return;
    const before = item.my_status ?? null;
    patchItem(item.id, { my_status: status });
    const res = await shoppingApi.setStatus(token, item.id, status);
    if (!res?.success) {
      patchItem(item.id, { my_status: before });
      notify('Modification impossible', res?.message ?? 'Réessayez dans un instant.');
    }
  };

  const toggleFavorite = async (item: ShoppingItem) => {
    if (!token) return;
    const next = !item.my_favorite;
    patchItem(item.id, { my_favorite: next });
    const res = await shoppingApi.setFavorite(token, item.id, next);
    if (!res?.success) {
      patchItem(item.id, { my_favorite: !next });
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

  const favorites = useMemo(() => items.filter((i) => i.my_favorite), [items]);
  // Sélection = articles des catégories visibles (pas ceux d'une catégorie masquée).
  const catalogueCount = useMemo(
    () => items.filter((i) => categories.some((c) => c.key === i.category)).length,
    [items, categories],
  );

  const listRows: ListRow[] = useMemo(() => [
    ...items.filter((i) => i.my_status).map((i): ListRow => ({
      kind: 'item', key: `i${i.id}`, category: i.category, title: i.title, url: i.url, image: i.image_url, bought: i.my_status === 'bought', item: i,
    })),
    ...custom.map((c): ListRow => ({
      kind: 'custom', key: `c${c.id}`, category: c.category, title: c.title, url: c.url, image: null, bought: c.bought, custom: c,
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
        <ThemedText style={styles.headerSub} numberOfLines={1}>La sélection Oheve · favoris · votre liste</ThemedText>
      </View>
      {isAdmin && (
        <Pressable style={styles.adminBtn} onPress={() => router.push('/(app)/admin?tab=shopping' as never)} hitSlop={8} accessibilityLabel="Gérer les articles">
          <Ionicons name="create-outline" size={16} color="#fff" />
          <ThemedText style={styles.adminBtnTxt}>Gérer</ThemedText>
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

  // ── Carte d'un article (grande photo, cœur, « Ajouter à ma liste ») ─────────
  const renderItem = (item: ShoppingItem) => {
    const cat = shoppingCategory(item.category, categories);
    const host = linkHost(item.url);
    const inList = !!item.my_status;
    const isBought = item.my_status === 'bought';
    const fav = !!item.my_favorite;
    return (
      <View key={item.id} style={styles.card}>
        <ItemPhotos images={itemImages(item)} emoji={cat.emoji} title={item.title} onPress={item.url ? () => openLink(item.url) : undefined} />
        <Pressable
          style={[styles.heartBtn, fav && styles.heartBtnOn]}
          onPress={() => toggleFavorite(item)}
          hitSlop={8}
          accessibilityLabel={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        >
          <Ionicons name={fav ? 'heart' : 'heart-outline'} size={21} color={fav ? '#fff' : C.textDark} />
        </Pressable>

        <View style={styles.cardBody}>
          <ThemedText style={styles.cardTitle} numberOfLines={2}>{item.title}</ThemedText>
          {(!!item.price_label || !!host) && (
            <View style={styles.metaRow}>
              {!!item.price_label && <ThemedText style={styles.price} numberOfLines={1}>{item.price_label}</ThemedText>}
              {!!item.old_price_label && <ThemedText style={styles.oldPrice} numberOfLines={1}>{item.old_price_label}</ThemedText>}
              {!!host && <ThemedText style={styles.host} numberOfLines={1}>{host}</ThemedText>}
            </View>
          )}
          <ItemDetails item={item} />

          <View style={styles.cardActions}>
            <Pressable
              style={[styles.pill, inList && (isBought ? styles.pillBought : styles.pillWanted)]}
              onPress={() => setStatus(item, inList ? null : 'wanted')}
              accessibilityLabel={inList ? 'Retirer de ma liste' : 'Ajouter à ma liste'}
            >
              <Ionicons name={inList ? 'checkmark-circle' : 'add-circle-outline'} size={17} color={inList ? '#fff' : C.saugeDark} />
              <ThemedText style={[styles.pillTxt, inList && styles.pillTxtOn]} numberOfLines={1}>
                {isBought ? 'Acheté' : inList ? 'Dans ma liste' : 'Ajouter à ma liste'}
              </ThemedText>
            </Pressable>
            {!!item.url && (
              <Pressable style={styles.linkBtn} onPress={() => openLink(item.url)} accessibilityLabel="Voir l'article sur le site">
                <ThemedText style={styles.linkBtnTxt}>Voir</ThemedText>
                <Ionicons name="open-outline" size={15} color="#fff" />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  };

  // ── Vue « Sélection » ───────────────────────────────────────────────────────
  // Filtre sur une catégorie que l'admin vient de masquer : on revient à « Tout ».
  const activeFilter: Filter = filter !== 'all' && !categories.some((c) => c.key === filter) ? 'all' : filter;
  const visibleCats = activeFilter === 'all' ? categories : categories.filter((c) => c.key === activeFilter);
  const catalogue = (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        <Pressable style={[styles.chip, activeFilter === 'all' && styles.chipOn]} onPress={() => setFilter('all')}>
          <ThemedText style={[styles.chipTxt, activeFilter === 'all' && styles.chipTxtOn]}>Tout · {catalogueCount}</ThemedText>
        </Pressable>
        {categories.map((c) => (
          <Pressable key={c.key} style={[styles.chip, activeFilter === c.key && styles.chipOn]} onPress={() => setFilter(c.key)}>
            <ThemedText style={[styles.chipTxt, activeFilter === c.key && styles.chipTxtOn]}>
              {c.emoji} {c.label}{counts[c.key] ? ` · ${counts[c.key]}` : ''}
            </ThemedText>
          </Pressable>
        ))}
      </ScrollView>

      {catalogueCount === 0 ? (
        <View style={styles.emptyBox}>
          <ThemedText style={styles.stateEmoji}>🛍️</ThemedText>
          <ThemedText style={styles.stateTitle}>La sélection arrive bientôt</ThemedText>
          <ThemedText style={styles.stateSub}>
            {isAdmin
              ? 'Ajoutez les premiers articles (photo, prix, lien) depuis « Gérer ».'
              : 'L’équipe Oheve prépare ses meilleurs liens. Revenez très vite !'}
          </ThemedText>
        </View>
      ) : (
        visibleCats.map((c) => {
          const list = items.filter((i) => i.category === c.key);
          if (activeFilter === 'all' && list.length === 0) return null;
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
              ) : list.slice(0, activeFilter === 'all' ? PREVIEW : limit).map(renderItem)}
              {list.length > (activeFilter === 'all' ? PREVIEW : limit) && (
                <Pressable style={styles.moreBtn} onPress={() => (activeFilter === 'all' ? setFilter(c.key) : setLimit((n) => n + PAGE))}>
                  <ThemedText style={styles.moreBtnTxt}>
                    {activeFilter === 'all' ? `Voir les ${list.length} articles` : `Afficher plus (${list.length - limit})`}
                  </ThemedText>
                </Pressable>
              )}
            </View>
          );
        })
      )}
    </>
  );

  // ── Vue « Favoris » ─────────────────────────────────────────────────────────
  const favoris = favorites.length === 0 ? (
    <View style={styles.emptyBox}>
      <Ionicons name="heart-outline" size={40} color={C.sauge} />
      <ThemedText style={styles.stateTitle}>Pas encore de favori</ThemedText>
      <ThemedText style={styles.stateSub}>Touchez le cœur sur un article de la sélection pour le retrouver ici.</ThemedText>
      <Pressable style={styles.primaryBtn} onPress={() => setView('catalogue')}>
        <ThemedText style={styles.primaryTxt}>Voir la sélection</ThemedText>
      </Pressable>
    </View>
  ) : (
    <View style={styles.section}>{favorites.map(renderItem)}</View>
  );

  // ── Vue « Ma liste » ────────────────────────────────────────────────────────
  const renderRow = (row: ListRow) => {
    const cat = shoppingCategory(row.category, categories);
    const toggle = () => (row.kind === 'item'
      ? setStatus(row.item, row.bought ? 'wanted' : 'bought')
      : toggleCustomBought(row.custom));
    return (
      <View key={row.key} style={styles.row}>
        <Pressable onPress={toggle} hitSlop={8} accessibilityLabel={row.bought ? 'Marquer comme à acheter' : 'Marquer comme acheté'}>
          <Ionicons name={row.bought ? 'checkbox' : 'square-outline'} size={24} color={row.bought ? C.saugeDark : C.textLight} />
        </Pressable>
        {row.image ? (
          <Image source={{ uri: row.image }} style={[styles.rowImg, row.bought && { opacity: 0.5 }]} contentFit="cover" cachePolicy="memory-disk" />
        ) : (
          <View style={[styles.rowImg, styles.cardImgEmpty]}><ThemedText style={{ fontSize: 22 }}>{cat.emoji}</ThemedText></View>
        )}
        <Pressable style={styles.rowBody} onPress={toggle}>
          <ThemedText style={[styles.rowTitle, row.bought && styles.rowTitleDone]} numberOfLines={2}>{row.title}</ThemedText>
          <ThemedText style={styles.rowMeta} numberOfLines={1}>
            {cat.label}
            {row.kind === 'item' && row.item.price_label ? ` · ${row.item.price_label}` : ''}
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

  // Groupes dans l'ordre des catégories ; une catégorie masquée depuis garde
  // quand même ses articles visibles dans « Ma liste ».
  const groupByCategory = (rows: ListRow[]) => {
    const keys = [...categories.map((c) => c.key), ...rows.map((r) => r.category)]
      .filter((k, i, all) => all.indexOf(k) === i);
    return keys
      .map((k) => ({ cat: shoppingCategory(k, categories), rows: rows.filter((r) => r.category === k) }))
      .filter((g) => g.rows.length > 0);
  };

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
                ? 'Touchez « Ajouter à ma liste » sous un article de la sélection.'
                : `${bought.length} sur ${total} déjà acheté${bought.length > 1 ? 's' : ''} · cochez ce que vous avez acheté`}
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

      {total === 0 && (
        <Pressable style={styles.primaryBtn} onPress={() => setView('catalogue')}>
          <ThemedText style={styles.primaryTxt}>Voir la sélection</ThemedText>
        </Pressable>
      )}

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

  const tabs: [View_, string][] = [
    ['catalogue', 'Sélection'],
    ['favoris', `Favoris${favorites.length ? ` · ${favorites.length}` : ''}`],
    ['liste', `Ma liste${missing.length ? ` · ${missing.length}` : ''}`],
  ];

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {header}

      <View style={styles.segment}>
        {tabs.map(([k, label]) => (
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
          {view === 'catalogue' ? catalogue : view === 'favoris' ? favoris : myList}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photoCount: { position: 'absolute', right: 10, bottom: 10, backgroundColor: 'rgba(52,54,48,0.65)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  photoCountTxt: { color: '#fff', fontSize: 12, fontWeight: '600' },
  moreBtn: { alignItems: 'center', borderWidth: 1, borderColor: C.saugeDark, borderRadius: 12, paddingVertical: 12 },
  moreBtnTxt: { fontSize: 14, fontWeight: '700', color: C.saugeDark },
  oldPrice: { fontSize: 14, color: C.textMid, textDecorationLine: 'line-through' },
  choices: { fontSize: 13, color: C.textDark },
  more: { fontSize: 13, fontWeight: '700', color: C.saugeDark },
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
  adminBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: C.saugeDark, flexShrink: 0 },
  adminBtnTxt: { color: '#fff', fontSize: 13, fontWeight: '700' },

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
    backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden',
    shadowColor: C.shadow, shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  cardImg: { width: '100%', aspectRatio: 4 / 3, backgroundColor: C.saugePale },
  cardImgEmpty: { alignItems: 'center', justifyContent: 'center' },
  cardImgEmoji: { fontSize: 48 },
  heartBtn: {
    position: 'absolute', top: 12, right: 12, width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3,
  },
  heartBtnOn: { backgroundColor: '#C4566B' },
  cardBody: { padding: 14, gap: 5 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: C.textDark },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  price: { fontSize: 14, fontWeight: '700', color: C.saugeDark },
  host: { fontSize: 12, color: C.textLight, flexShrink: 1 },
  cardDesc: { fontSize: 13, color: C.textMid },
  cardActions: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8 },
  pill: {
    flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    height: 40, paddingHorizontal: 8, borderRadius: 20, backgroundColor: C.saugePale,
  },
  pillWanted: { backgroundColor: C.sauge },
  pillBought: { backgroundColor: C.saugeDark },
  pillTxt: { fontSize: 13, fontWeight: '600', color: C.saugeDark, flexShrink: 1 },
  pillTxtOn: { color: '#fff' },
  linkBtn: { flexDirection: 'row', gap: 5, paddingHorizontal: 16, height: 40, borderRadius: 20, backgroundColor: C.textDark, alignItems: 'center', justifyContent: 'center' },
  linkBtnTxt: { color: '#fff', fontSize: 14, fontWeight: '700' },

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
  rowImg: { width: 52, height: 52, borderRadius: 10, backgroundColor: C.saugePale, flexShrink: 0 },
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

});
