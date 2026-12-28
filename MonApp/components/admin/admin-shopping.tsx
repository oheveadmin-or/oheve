import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Switch, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ShoppingImport } from '@/components/admin/admin-shopping-import';
import { ThemedText } from '@/components/themed-text';
import { showActionSheet } from '@/components/ui/action-sheet';
import { C } from '@/constants/OheveTheme';
import {
  linkHost, SHOPPING_CATEGORIES, shoppingCategory,
  type ShoppingCategory, type ShoppingCategoryInfo, type ShoppingItem,
} from '@/lib/shopping';
import { shoppingApi } from '@/services/auth/api';

// ── Admin → Shopping mariage ──────────────────────────────────────────────────
// Catalogue d'articles proposés aux mariés : lien, photo, prix, catégorie.
// En haut : les catégories (ajout, nom, emoji, ordre, masquage) et combien
// d'articles chacune contient (pour voir ce qu'il manque). Les catégories
// visibles apparaissent telles quelles chez les mariés.
// Sur chaque article : combien de couples l'ont mis dans leur liste / acheté.

const MIN_PER_CATEGORY = 3;
const PAGE = 40;

function notify(title: string, message?: string) {
  if (Platform.OS === 'web') { window.alert(message ? `${title}\n\n${message}` : title); return; }
  Alert.alert(title, message);
}

type Draft = {
  id?: number;
  category: ShoppingCategory;
  title: string;
  url: string;
  price_label: string;
  old_price_label: string;
  description: string;
  image_url: string | null;
  is_active: boolean;
};

const emptyDraft = (category: ShoppingCategory): Draft => ({
  category, title: '', url: '', price_label: '', old_price_label: '', description: '', image_url: null, is_active: true,
});

export function AdminShopping({ token }: { token: string }) {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | ShoppingCategory>('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cats, setCats] = useState<ShoppingCategoryInfo[]>(SHOPPING_CATEGORIES);
  const [catDraft, setCatDraft] = useState<CatDraft | null>(null);
  const [importing, setImporting] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const load = useCallback(async () => {
    const [res, catRes] = await Promise.all([shoppingApi.adminList(token), shoppingApi.adminCategories(token)]);
    if (res?.success && Array.isArray(res.data)) { setItems(res.data); setError(null); }
    else setError(res?.message ?? 'Chargement impossible');
    if (catRes?.success && Array.isArray(catRes.data)) setCats(catRes.data);
    setLoading(false);
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const activeCount = (cat: ShoppingCategory) => items.filter((i) => i.category === cat && i.is_active).length;
  const shown = items.filter((i) => filter === 'all' || i.category === filter);

  // ── Catégories ──────────────────────────────────────────────────────────────
  const moveCategory = async (key: string, dir: -1 | 1) => {
    const order = cats.map((c) => c.key);
    const i = order.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    // Ordre affiché tout de suite, puis enregistré (10, 20, 30…).
    setCats((prev) => order.map((k, n) => ({ ...prev.find((c) => c.key === k)!, sort_order: (n + 1) * 10 })));
    const results = await Promise.all(order.map((k, n) => {
      const cur = cats.find((c) => c.key === k);
      return cur?.sort_order === (n + 1) * 10 ? Promise.resolve({ success: true }) : shoppingApi.adminUpdateCategory(token, k, { sort_order: (n + 1) * 10 });
    }));
    if (results.some((r) => !r?.success)) notify('Erreur', 'Le nouvel ordre n\'a pas pu être enregistré.');
    load();
  };

  const toggleCategory = async (c: ShoppingCategoryInfo) => {
    const res = await shoppingApi.adminUpdateCategory(token, c.key, { is_active: c.is_active === false });
    if (!res?.success) notify('Erreur', res?.message ?? 'Action impossible');
    load();
  };

  const removeCategory = (c: ShoppingCategoryInfo) => {
    if ((c.item_count ?? 0) > 0) {
      notify('Catégorie non vide', `« ${c.label} » contient ${c.item_count} article${(c.item_count ?? 0) > 1 ? 's' : ''}. Déplacez-les dans une autre catégorie ou supprimez-les d'abord, ou bien masquez la catégorie.`);
      return;
    }
    const doIt = async () => {
      const res = await shoppingApi.adminDeleteCategory(token, c.key);
      if (!res?.success) notify('Erreur', res?.message ?? 'Suppression impossible');
      if (filter === c.key) setFilter('all');
      load();
    };
    if (Platform.OS === 'web') { if (window.confirm(`Supprimer la catégorie « ${c.label} » ?`)) doIt(); return; }
    Alert.alert(`Supprimer « ${c.label} » ?`, 'Elle disparaîtra de l\'appli des mariés.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: doIt },
    ]);
  };

  const openCategoryActions = (c: ShoppingCategoryInfo, index: number) => {
    showActionSheet(`${c.emoji} ${c.label}`, undefined, [
      { text: 'Modifier', onPress: () => setCatDraft({ key: c.key, label: c.label, emoji: c.emoji, hint: c.hint }) },
      ...(index > 0 ? [{ text: 'Monter', onPress: () => moveCategory(c.key, -1) }] : []),
      ...(index < cats.length - 1 ? [{ text: 'Descendre', onPress: () => moveCategory(c.key, 1) }] : []),
      { text: c.is_active === false ? 'Rendre visible aux mariés' : 'Masquer aux mariés', onPress: () => toggleCategory(c) },
      { text: 'Supprimer', style: 'destructive' as const, onPress: () => removeCategory(c) },
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  const toggleActive = async (item: ShoppingItem) => {
    const res = await shoppingApi.adminUpdate(token, item.id, { is_active: !item.is_active });
    if (!res?.success) notify('Erreur', res?.message ?? 'Action impossible');
    load();
  };

  const remove = (item: ShoppingItem) => {
    const doIt = async () => {
      const res = await shoppingApi.adminDelete(token, item.id);
      if (!res?.success) notify('Erreur', res?.message ?? 'Suppression impossible');
      load();
    };
    if (Platform.OS === 'web') { if (window.confirm(`Supprimer « ${item.title} » ?`)) doIt(); return; }
    Alert.alert(`Supprimer « ${item.title} » ?`, 'Il disparaîtra aussi des listes des mariés. Pour le retirer temporairement, utilisez plutôt « Masquer ».', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: doIt },
    ]);
  };

  const openActions = (item: ShoppingItem) => {
    showActionSheet(item.title, undefined, [
      { text: 'Modifier', onPress: () => setDraft({
        id: item.id, category: item.category, title: item.title, url: item.url, price_label: item.price_label, old_price_label: item.old_price_label ?? '',
        description: item.description, image_url: item.image_url, is_active: item.is_active,
      }) },
      { text: item.is_active ? 'Masquer aux mariés' : 'Rendre visible', onPress: () => toggleActive(item) },
      { text: 'Supprimer', style: 'destructive', onPress: () => remove(item) },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  if (loading) return <ActivityIndicator color={C.sauge} style={{ marginTop: 40 }} />;

  return (
    <View style={{ gap: 12 }}>
      {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}

      {/* Catégories : visibles chez les mariés, avec ce qu'il manque encore */}
      <View style={styles.coverCard}>
        <ThemedText style={styles.coverTitle}>Catégories</ThemedText>
        <ThemedText style={styles.meta}>Affichées dans cet ordre chez les mariés. Touchez ⋯ pour modifier, déplacer ou masquer.</ThemedText>
        {cats.map((c, index) => {
          const n = activeCount(c.key);
          const low = n < MIN_PER_CATEGORY;
          const off = c.is_active === false;
          return (
            <View key={c.key} style={[styles.coverRow, off && { opacity: 0.5 }]}>
              <Pressable style={{ flex: 1, minWidth: 0 }} onPress={() => setFilter(c.key)}>
                <ThemedText style={styles.coverLabel} numberOfLines={1}>{c.emoji} {c.label}{off ? ' · masquée' : ''}</ThemedText>
              </Pressable>
              <View style={[styles.coverBadge, low ? styles.coverBadgeLow : styles.coverBadgeOk]}>
                <ThemedText style={[styles.coverBadgeTxt, low && { color: '#9a4a4a' }]}>
                  {n === 0 ? 'Vide' : `${n} article${n > 1 ? 's' : ''}`}{low && n > 0 ? ' · à compléter' : ''}
                </ThemedText>
              </View>
              <Pressable onPress={() => openCategoryActions(c, index)} hitSlop={10} accessibilityLabel={`Options de la catégorie ${c.label}`}>
                <Ionicons name="ellipsis-horizontal" size={20} color={C.textMid} />
              </Pressable>
            </View>
          );
        })}
        <Pressable style={styles.addCatBtn} onPress={() => setCatDraft({ label: '', emoji: '', hint: '' })}>
          <Ionicons name="add" size={18} color={C.saugeDark} />
          <ThemedText style={styles.addCatTxt}>Nouvelle catégorie</ThemedText>
        </Pressable>
      </View>

      <Pressable style={styles.createBtn} onPress={() => setImporting(true)}>
        <Ionicons name="link" size={18} color="#fff" />
        <ThemedText style={styles.createTxt}>Importer depuis des liens</ThemedText>
      </Pressable>
      <Pressable style={[styles.secondaryBtn, styles.manualBtn]} onPress={() => setDraft(emptyDraft(filter === 'all' ? (cats[0]?.key ?? 'evjf') : filter))}>
        <Ionicons name="add-circle-outline" size={18} color={C.saugeDark} />
        <ThemedText style={styles.secondaryTxt}>Ajouter un article à la main</ThemedText>
      </Pressable>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Pressable style={[styles.chip, filter === 'all' && styles.chipOn]} onPress={() => setFilter('all')}>
          <ThemedText style={[styles.chipTxt, filter === 'all' && styles.chipTxtOn]}>Tout · {items.length}</ThemedText>
        </Pressable>
        {cats.map((c) => (
          <Pressable key={c.key} style={[styles.chip, filter === c.key && styles.chipOn]} onPress={() => setFilter(c.key)}>
            <ThemedText style={[styles.chipTxt, filter === c.key && styles.chipTxtOn]}>{c.emoji} {c.label}</ThemedText>
          </Pressable>
        ))}
      </ScrollView>

      {shown.length === 0 ? (
        <ThemedText style={styles.empty}>Aucun article ici pour l&apos;instant.</ThemedText>
      ) : shown.slice(0, limit).map((item) => {
        const cat = shoppingCategory(item.category, cats);
        return (
          <Pressable key={item.id} style={[styles.card, !item.is_active && { opacity: 0.55 }]} onPress={() => openActions(item)}>
            {item.image_url
              ? <Image source={{ uri: item.image_url }} style={styles.thumb} contentFit="cover" />
              : <View style={[styles.thumb, styles.thumbEmpty]}><ThemedText style={{ fontSize: 24 }}>{cat.emoji}</ThemedText></View>}
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <ThemedText style={styles.title} numberOfLines={2}>{item.title}</ThemedText>
              <ThemedText style={styles.meta} numberOfLines={1}>
                {cat.label}{item.price_label ? ` · ${item.price_label}` : ''}{item.url ? ` · ${linkHost(item.url)}` : ' · sans lien'}
              </ThemedText>
              <View style={styles.statsRow}>
                {!item.is_active && <ThemedText style={styles.hidden}>Masqué</ThemedText>}
                <ThemedText style={styles.stat}>♥ {item.favorite_count ?? 0} favoris</ThemedText>
                <ThemedText style={styles.stat}>+ {item.wanted_count ?? 0} en liste</ThemedText>
                <ThemedText style={styles.stat}>✓ {item.bought_count ?? 0} achetés</ThemedText>
              </View>
            </View>
            <Ionicons name="ellipsis-vertical" size={18} color={C.textLight} />
          </Pressable>
        );
      })}

      {shown.length > limit && (
        <Pressable style={[styles.secondaryBtn, styles.manualBtn]} onPress={() => setLimit((n) => n + PAGE)}>
          <ThemedText style={styles.secondaryTxt}>Afficher plus ({shown.length - limit})</ThemedText>
        </Pressable>
      )}

      <ShoppingImport token={token} cats={cats} visible={importing} onClose={() => { setImporting(false); load(); }} />

      <CategoryEditor
        token={token}
        draft={catDraft}
        onClose={() => setCatDraft(null)}
        onSaved={() => { setCatDraft(null); load(); }}
      />

      <ItemEditor
        token={token}
        cats={cats}
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={() => { setDraft(null); load(); }}
      />
    </View>
  );
}

// ── Fenêtre d'ajout / modification ────────────────────────────────────────────
function ItemEditor({ token, cats, draft, onClose, onSaved }: {
  token: string;
  cats: ShoppingCategoryInfo[];
  draft: Draft | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<Draft | null>(draft);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [lastDraft, setLastDraft] = useState<Draft | null>(draft);

  // Nouvelle ouverture → on repart du brouillon reçu.
  if (draft !== lastDraft) { setLastDraft(draft); setD(draft); }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((cur) => (cur ? { ...cur, [k]: v } : cur));

  const pickPhoto = async () => {
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { notify('Permission requise', "Autorisez l'accès à votre galerie dans les Réglages."); return; }
    }
    let uri: string | undefined;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (result.canceled) return;
      uri = result.assets[0]?.uri;
    } catch {
      notify('Photo illisible', "Cette photo n'a pas pu être lue. Choisissez-en une autre.");
      return;
    }
    if (!uri) return;
    setUploading(true);
    const res = await shoppingApi.adminUploadImage(token, uri);
    setUploading(false);
    const url = (res?.data as { url?: string } | undefined)?.url;
    if (res?.success && url) set('image_url', url);
    else notify('Envoi impossible', res?.message ?? 'Réessayez.');
  };

  const save = async () => {
    if (!d || saving) return;
    if (!d.title.trim()) { notify('Nom manquant', 'Donnez un nom à l\'article.'); return; }
    setSaving(true);
    const body = {
      category: d.category, title: d.title.trim(), url: d.url.trim(), price_label: d.price_label.trim(), old_price_label: d.old_price_label.trim(),
      description: d.description.trim(), image_url: d.image_url, is_active: d.is_active,
    };
    const res = d.id ? await shoppingApi.adminUpdate(token, d.id, body) : await shoppingApi.adminCreate(token, body);
    setSaving(false);
    if (res?.success) onSaved();
    else notify('Enregistrement impossible', res?.message ?? 'Réessayez.');
  };

  return (
    <Modal visible={!!draft} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 12, maxHeight: '92%' }]}>
            <View style={styles.sheetHead}>
              <ThemedText style={styles.sheetTitle}>{d?.id ? 'Modifier l\'article' : 'Nouvel article'}</ThemedText>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fermer">
                <Ionicons name="close" size={24} color={C.textMid} />
              </Pressable>
            </View>
            {d && (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
                <ThemedText style={styles.label}>Catégorie</ThemedText>
                <View style={styles.wrap}>
                  {cats.map((c) => (
                    <Pressable key={c.key} style={[styles.chip, d.category === c.key && styles.chipOn]} onPress={() => set('category', c.key)}>
                      <ThemedText style={[styles.chipTxt, d.category === c.key && styles.chipTxtOn]}>{c.emoji} {c.label}{c.is_active === false ? ' (masquée)' : ''}</ThemedText>
                    </Pressable>
                  ))}
                </View>

                <ThemedText style={styles.label}>Nom de l&apos;article *</ThemedText>
                <TextInput style={styles.input} value={d.title} onChangeText={(v) => set('title', v)} maxLength={160}
                  placeholder="Ex. Voile cathédrale brodé" placeholderTextColor={C.textLight} />

                <ThemedText style={styles.label}>Lien pour l&apos;acheter</ThemedText>
                <TextInput style={styles.input} value={d.url} onChangeText={(v) => set('url', v)} autoCapitalize="none"
                  autoCorrect={false} keyboardType="url" placeholder="https://…" placeholderTextColor={C.textLight} />

                <ThemedText style={styles.label}>Prix (texte libre)</ThemedText>
                <TextInput style={styles.input} value={d.price_label} onChangeText={(v) => set('price_label', v)} maxLength={60}
                  placeholder="Ex. 49 € · à partir de 20 €" placeholderTextColor={C.textLight} />

                <ThemedText style={styles.label}>Ancien prix (barré, facultatif)</ThemedText>
                <TextInput style={styles.input} value={d.old_price_label} onChangeText={(v) => set('old_price_label', v)} maxLength={60}
                  placeholder="Ex. 79 €" placeholderTextColor={C.textLight} />

                <ThemedText style={styles.label}>Description</ThemedText>
                <TextInput style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]} value={d.description}
                  onChangeText={(v) => set('description', v)} multiline maxLength={5000}
                  placeholder="Pourquoi on l'aime, tailles, conseils…" placeholderTextColor={C.textLight} />

                <ThemedText style={styles.label}>Photo</ThemedText>
                <View style={styles.photoRow}>
                  {d.image_url
                    ? <Image source={{ uri: d.image_url }} style={styles.photo} contentFit="cover" />
                    : <View style={[styles.photo, styles.thumbEmpty]}><ThemedText style={{ fontSize: 28 }}>{shoppingCategory(d.category, cats).emoji}</ThemedText></View>}
                  <View style={{ flex: 1, gap: 8 }}>
                    <Pressable style={styles.secondaryBtn} onPress={pickPhoto} disabled={uploading}>
                      {uploading ? <ActivityIndicator color={C.saugeDark} /> : (
                        <ThemedText style={styles.secondaryTxt}>{d.image_url ? 'Changer la photo' : 'Choisir une photo'}</ThemedText>
                      )}
                    </Pressable>
                    {d.image_url ? (
                      <Pressable onPress={() => set('image_url', null)}>
                        <ThemedText style={styles.removeTxt}>Retirer la photo</ThemedText>
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.switchLabel}>Visible par les mariés</ThemedText>
                    <ThemedText style={styles.meta}>Désactivez pour préparer l&apos;article sans le publier.</ThemedText>
                  </View>
                  <Switch value={d.is_active} onValueChange={(v) => set('is_active', v)} trackColor={{ true: C.sauge, false: C.taupe }} />
                </View>

                <Pressable style={[styles.createBtn, { marginTop: 16 }, saving && { opacity: 0.6 }]} onPress={save} disabled={saving || uploading}>
                  {saving ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.createTxt}>{d.id ? 'Enregistrer' : 'Publier l\'article'}</ThemedText>}
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Fenêtre d'ajout / modification d'une catégorie ────────────────────────────
type CatDraft = { key?: string; label: string; emoji: string; hint: string };

function CategoryEditor({ token, draft, onClose, onSaved }: {
  token: string;
  draft: CatDraft | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [d, setD] = useState<CatDraft | null>(draft);
  const [lastDraft, setLastDraft] = useState<CatDraft | null>(draft);
  const [saving, setSaving] = useState(false);
  if (draft !== lastDraft) { setLastDraft(draft); setD(draft); }

  const set = <K extends keyof CatDraft>(k: K, v: CatDraft[K]) => setD((cur) => (cur ? { ...cur, [k]: v } : cur));

  const save = async () => {
    if (!d || saving) return;
    if (!d.label.trim()) { notify('Nom manquant', 'Donnez un nom à la catégorie.'); return; }
    setSaving(true);
    const body = { label: d.label.trim(), emoji: d.emoji.trim() || '🛍️', hint: d.hint.trim() };
    const res = d.key ? await shoppingApi.adminUpdateCategory(token, d.key, body) : await shoppingApi.adminCreateCategory(token, body);
    setSaving(false);
    if (res?.success) onSaved();
    else notify('Enregistrement impossible', res?.message ?? 'Réessayez.');
  };

  return (
    <Modal visible={!!draft} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 12, maxHeight: '92%' }]}>
            <View style={styles.sheetHead}>
              <ThemedText style={styles.sheetTitle}>{d?.key ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</ThemedText>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Fermer">
                <Ionicons name="close" size={24} color={C.textMid} />
              </Pressable>
            </View>
            {d && (
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 }}>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ width: 76 }}>
                    <ThemedText style={styles.label}>Emoji</ThemedText>
                    <TextInput style={[styles.input, { textAlign: 'center', fontSize: 22 }]} value={d.emoji}
                      onChangeText={(v) => set('emoji', v)} maxLength={8} placeholder="🛍️" placeholderTextColor={C.textLight} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.label}>Nom *</ThemedText>
                    <TextInput style={styles.input} value={d.label} onChangeText={(v) => set('label', v)} maxLength={40}
                      placeholder="Ex. Chabbat Hatan" placeholderTextColor={C.textLight} autoFocus={!d.key} />
                  </View>
                </View>

                <ThemedText style={styles.label}>Phrase affichée sous le titre</ThemedText>
                <TextInput style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]} value={d.hint}
                  onChangeText={(v) => set('hint', v)} multiline maxLength={160}
                  placeholder="Ex. Tenues, cadeaux et déco pour le Chabbat" placeholderTextColor={C.textLight} />

                <Pressable style={[styles.createBtn, { marginTop: 16 }, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
                  {saving ? <ActivityIndicator color="#fff" /> : <ThemedText style={styles.createTxt}>{d.key ? 'Enregistrer' : 'Créer la catégorie'}</ThemedText>}
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  error: { color: '#9a4a4a', fontSize: 13 },
  coverCard: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 8 },
  coverTitle: { fontSize: 15, fontWeight: '700', color: C.textDark, marginBottom: 2 },
  coverRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  coverLabel: { fontSize: 14, color: C.textDark },
  addCatBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4,
    borderWidth: 1, borderStyle: 'dashed', borderColor: C.sauge, borderRadius: 12, paddingVertical: 10,
  },
  addCatTxt: { color: C.saugeDark, fontWeight: '700', fontSize: 14 },
  coverBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  coverBadgeOk: { backgroundColor: C.saugePale },
  coverBadgeLow: { backgroundColor: '#F5E8E8' },
  coverBadgeTxt: { fontSize: 12, fontWeight: '600', color: C.saugeDark },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#4a5240', paddingVertical: 13, borderRadius: 12,
  },
  createTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.taupe },
  chipOn: { backgroundColor: '#4a5240', borderColor: '#4a5240' },
  chipTxt: { fontSize: 13, fontWeight: '600', color: C.textMid },
  chipTxtOn: { color: '#fff' },
  empty: { textAlign: 'center', color: C.textLight, marginTop: 24 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, padding: 10 },
  thumb: { width: 64, height: 64, borderRadius: 10, backgroundColor: C.saugePale },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: C.textDark },
  meta: { fontSize: 12, color: C.textLight },
  statsRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 2 },
  stat: { fontSize: 12, color: C.saugeDark, fontWeight: '600' },
  hidden: { fontSize: 12, color: '#9a4a4a', fontWeight: '700' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(52,54,48,0.4)' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 14 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheetTitle: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark },
  label: { fontSize: 13, fontWeight: '600', color: C.textMid, marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: C.taupe, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: C.textDark, backgroundColor: C.ivoire },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photo: { width: 96, height: 96, borderRadius: 12, backgroundColor: C.saugePale },
  secondaryBtn: { borderWidth: 1, borderColor: C.saugeDark, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
  manualBtn: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  secondaryTxt: { color: C.saugeDark, fontWeight: '700', fontSize: 14 },
  removeTxt: { color: '#9a4a4a', fontSize: 13, textAlign: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 },
  switchLabel: { fontSize: 15, fontWeight: '600', color: C.textDark },
});
