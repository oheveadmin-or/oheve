import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { askCoverInFeed } from '@/lib/ask-cover-in-feed';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView,
  Platform, Pressable, ScrollView, StyleSheet, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClaimSheet, type ClaimMatch } from '@/components/prestataire/claim-sheet';
import { EventTypesPicker } from '@/components/prestataire/event-types-picker';
import { ThemedText } from '@/components/themed-text';
import type { EventType, WeddingService } from '@/lib/event-type';
import { API_ENDPOINTS } from '@/constants/config';
import { useAuth } from '@/contexts/auth-context';
import { trialLabel, usePrestaOffer } from '@/lib/presta-offer';
import { prestatairesApi, uploadFile } from '@/services/auth/api';
import { PRESTA_CATEGORIES } from '@/lib/presta-categories';

// Taxonomie unifiée avec profile-edit.tsx et le répertoire côté client.
const CATEGORIES = PRESTA_CATEGORIES.map((c) => ({ key: c.key, label: c.label, icon: c.emoji }));

type SetupForm = {
  business_name: string;
  category: string;
  city: string;
  phone: string;
  /** Email affiché sur la fiche (prérempli avec celui du compte). */
  contact_email: string;
  description: string;
  price_range: string;
  instagram: string;
  website: string;
  /** URI locale de la photo choisie — uploadée APRÈS la création du profil
   *  (le serveur refuse l'upload tant que la fiche n'existe pas). */
  cover_local_uri?: string;
  /** Couverture aussi publiée dans les reels (demandé au choix de la photo). */
  cover_in_feed?: boolean;
};

export default function PrestataireSetup() {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const offer = usePrestaOffer();

  const [form, setForm] = useState<SetupForm>({
    business_name: '',
    category: '',
    city: '',
    phone: '',
    contact_email: user?.email && !/@identifiant\.oheve$/i.test(user.email) ? user.email : '',
    description: '',
    price_range: '',
    instagram: '',
    website: '',
    cover_local_uri: undefined,
  });
  const [loading, setLoading] = useState(false);
  // Événements couverts : mariage pré-coché, le prestataire ajoute les autres.
  const [eventTypes, setEventTypes] = useState<EventType[]>(['mariage']);
  // Pour le mariage : mariage / after / fiançailles (la fiche dit exactement quoi).
  const [weddingServices, setWeddingServices] = useState<WeddingService[]>(['mariage']);

  const set = useCallback(
    (key: keyof SetupForm) => (value: string) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    []
  );

  const canSubmit = form.business_name.trim() && form.category && form.city.trim();

  const pickCover = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission requise', "Autorisez l'accès à votre galerie dans les Réglages.");
      return;
    }
    let result: ImagePicker.ImagePickerResult;
    try {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
    } catch {
      Alert.alert('Photo illisible', "Cette photo n'a pas pu être lue (image iCloud non téléchargée ?). Choisissez-en une autre.");
      return;
    }
    if (result.canceled || !result.assets[0]) return;
    // Simple aperçu local — l'upload se fait à la validation, une fois la fiche créée.
    const uri = result.assets[0].uri;
    const inFeed = await askCoverInFeed();
    if (inFeed === null) return;
    setForm((prev) => ({ ...prev, cover_local_uri: uri, cover_in_feed: inFeed }));
  };

  // Fiche déjà créée par l'équipe qui lui ressemble (cf. ClaimSheet).
  const [claim, setClaim] = useState<ClaimMatch | null>(null);
  const [claimChecked, setClaimChecked] = useState(false);

  const submit = async () => {
    if (!canSubmit || !user?.accessToken) return;
    if (!claimChecked) {
      setLoading(true);
      const res = await prestatairesApi.claimCheck(user.accessToken, {
        business_name: form.business_name.trim(),
        city: form.city.trim(),
        phone: form.phone.trim() || undefined,
      }).catch(() => null);
      setLoading(false);
      // Vérification impossible (réseau…) : on n'empêche pas l'inscription.
      if (res?.success && res.data?.match) { setClaim(res.data.match); return; }
    }
    await saveProfile();
  };

  const saveProfile = async () => {
    if (!canSubmit || !user?.accessToken) return;
    setLoading(true);
    try {
      const res = await prestatairesApi.upsertProfile(user.accessToken, {
        business_name: form.business_name.trim(),
        category: form.category,
        location_city: form.city.trim(),
        phone: form.phone.trim() || undefined,
        description: form.description.trim() || undefined,
        price_range: form.price_range.trim() || undefined,
        instagram_url: form.instagram.trim() || undefined,
        website_url: form.website.trim() || undefined,
        event_types: eventTypes,
        ...(eventTypes.includes('mariage') ? { wedding_services: weddingServices } : {}),
        contact_email: form.contact_email.trim(),
      });
      if (!res.success) {
        Alert.alert('Erreur', res.message ?? 'Impossible de sauvegarder le profil');
        return;
      }
      // Fiche créée : on peut maintenant uploader la photo de couverture.
      // Best effort — en cas d'échec, la photo pourra être ajoutée depuis le profil.
      if (form.cover_local_uri) {
        await uploadFile(
          `${API_ENDPOINTS.prestataires}/me/photos`,
          user.accessToken,
          form.cover_local_uri,
          'photo',
          { asCover: 'true', inFeed: String(form.cover_in_feed ?? false) },
        ).catch(() => {});
      }
      // Étape suivante : « Avez-vous plusieurs établissements ? », puis l'abonnement.
      router.replace('/(app)/prestataire/establishments-setup' as never);
    } catch {
      Alert.alert('Erreur', 'Une erreur est survenue');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    {claim && user?.accessToken ? (
      <ClaimSheet
        match={claim}
        accessToken={user.accessToken}
        myEmail={user.email}
        typed={{ business_name: form.business_name.trim(), city: form.city.trim(), phone: form.phone.trim() || undefined }}
        onNotMe={() => { setClaim(null); setClaimChecked(true); saveProfile(); }}
        onDone={async () => {
          setClaim(null);
          // Son compte vide a été supprimé côté serveur : on efface la session.
          await signOut();
          router.replace('/(auth)/login');
        }}
      />
    ) : null}
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <ThemedText style={styles.stepBadge}>Étape 1 sur 3</ThemedText>
        <ThemedText style={styles.title}>Votre profil prestataire</ThemedText>
        <ThemedText style={styles.sub}>Ces informations seront visibles par vos futurs clients</ThemedText>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        {/* Photo de couverture */}
        <ThemedText style={styles.label}>Photo de couverture</ThemedText>
        <Pressable style={styles.coverWrap} onPress={pickCover}>
          {form.cover_local_uri ? (
            <Image source={{ uri: form.cover_local_uri }} style={styles.coverImage} contentFit="cover" />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Ionicons name="camera-outline" size={32} color="#929b83" />
              <ThemedText style={styles.coverPlaceholderText}>Ajouter une photo de couverture</ThemedText>
            </View>
          )}
          <View style={styles.coverEditBadge}>
            <Ionicons name="camera" size={14} color="#fff" />
          </View>
        </Pressable>

        {/* Business name */}
        <ThemedText style={styles.label}>Nom de votre entreprise *</ThemedText>
        <TextInput
          style={styles.input}
          value={form.business_name}
          onChangeText={set('business_name')}
          placeholder="Ex: Photos & Émotions"
          placeholderTextColor="#9a9c93"
          autoCapitalize="words"
        />

        {/* Category */}
        <ThemedText style={styles.label}>Catégorie *</ThemedText>
        <View style={styles.catGrid}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.key}
              style={[styles.catCard, form.category === c.key && styles.catCardOn]}
              onPress={() => setForm((prev) => ({ ...prev, category: c.key }))}
            >
              <ThemedText style={styles.catIcon}>{c.icon}</ThemedText>
              <ThemedText style={[styles.catLabel, form.category === c.key && styles.catLabelOn]}>
                {c.label}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {/* Événements couverts */}
        <ThemedText style={styles.label}>Événements que vous faites *</ThemedText>
        <ThemedText style={styles.hint}>Vous n&apos;apparaîtrez qu&apos;auprès des familles qui organisent ces événements.</ThemedText>
        <EventTypesPicker
          value={eventTypes}
          onChange={setEventTypes}
          weddingServices={weddingServices}
          onWeddingServicesChange={setWeddingServices}
        />

        {/* City */}
        <ThemedText style={styles.label}>Ville principale *</ThemedText>
        <TextInput
          style={styles.input}
          value={form.city}
          onChangeText={set('city')}
          placeholder="Ex: Paris"
          placeholderTextColor="#9a9c93"
          autoCapitalize="words"
        />

        {/* Phone */}
        <ThemedText style={styles.label}>Téléphone</ThemedText>
        <TextInput
          style={styles.input}
          value={form.phone}
          onChangeText={set('phone')}
          placeholder="+33 6 00 00 00 00"
          placeholderTextColor="#9a9c93"
          keyboardType="phone-pad"
        />

        <ThemedText style={styles.label}>Email de contact</ThemedText>
        <TextInput
          style={styles.input}
          value={form.contact_email}
          onChangeText={set('contact_email')}
          placeholder="contact@exemple.fr"
          placeholderTextColor="#9a9c93"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
        />
        <ThemedText style={styles.hint}>Affiché sur votre fiche et dans l&apos;export PDF.</ThemedText>

        {/* Description */}
        <ThemedText style={styles.label}>Description</ThemedText>
        <TextInput
          style={[styles.input, styles.inputMulti]}
          value={form.description}
          onChangeText={set('description')}
          placeholder="Décrivez votre activité, votre style, vos services…"
          placeholderTextColor="#9a9c93"
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        {/* Fourchette de prix */}
        <ThemedText style={styles.label}>Fourchette de prix</ThemedText>
        <TextInput
          style={styles.input}
          value={form.price_range}
          onChangeText={set('price_range')}
          placeholder="Ex : 1 500 € – 4 000 €"
          placeholderTextColor="#9a9c93"
        />

        {/* Réseaux sociaux */}
        <ThemedText style={styles.label}>Instagram</ThemedText>
        <View style={styles.socialRow}>
          <View style={[styles.socialIcon, { backgroundColor: '#fce7f3' }]}>
            <Ionicons name="logo-instagram" size={18} color="#ec4899" />
          </View>
          <TextInput
            style={[styles.input, styles.socialInput]}
            value={form.instagram}
            onChangeText={set('instagram')}
            placeholder="@votre_compte"
            placeholderTextColor="#9a9c93"
            autoCapitalize="none"
          />
        </View>

        <ThemedText style={styles.label}>Site web</ThemedText>
        <View style={styles.socialRow}>
          <View style={[styles.socialIcon, { backgroundColor: '#eff6ff' }]}>
            <Ionicons name="globe-outline" size={18} color="#3b82f6" />
          </View>
          <TextInput
            style={[styles.input, styles.socialInput]}
            value={form.website}
            onChangeText={set('website')}
            placeholder="https://votre-site.fr"
            placeholderTextColor="#9a9c93"
            autoCapitalize="none"
            keyboardType="url"
          />
        </View>

        <Pressable
          style={[styles.btn, !canSubmit && styles.btnOff]}
          onPress={submit}
          disabled={!canSubmit || loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <ThemedText style={styles.btnTxt}>Continuer</ThemedText>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </>
          )}
        </Pressable>
        <ThemedText style={styles.nextStepHint}>
          Étapes suivantes : vos autres profils (si vous en avez), puis activation de votre espace ({trialLabel(offer)})
        </ThemedText>
      </ScrollView>
    </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8 },
  stepBadge: {
    alignSelf: 'flex-start', fontSize: 11, fontWeight: '800', color: '#929B83',
    letterSpacing: 1, marginBottom: 8, textTransform: 'uppercase',
  },
  title: { fontSize: 26, fontFamily: 'OheveSerif-Medium', color: '#343630', marginBottom: 6 },
  sub: { fontSize: 14, color: '#5c5f57', lineHeight: 20 },
  content: { padding: 24, gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: '#5c5f57', marginBottom: 6, marginTop: 10 },
  hint: { fontSize: 12, color: '#9a9c93', marginTop: -2, marginBottom: 8 },
  input: {
    borderWidth: 1.5, borderColor: '#ece8e0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
    color: '#343630', backgroundColor: '#fcfbf9',
  },
  inputMulti: { height: 100, paddingTop: 12 },

  coverWrap: {
    height: 160, borderRadius: 16, overflow: 'hidden', backgroundColor: '#f5f2ed',
  },
  coverImage: { width: '100%', height: '100%' },
  coverPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  coverPlaceholderText: { fontSize: 13, color: '#9a9c93', fontWeight: '500' },
  coverEditBadge: {
    position: 'absolute', bottom: 10, right: 10, width: 32, height: 32,
    borderRadius: 16, backgroundColor: '#929B83',
    alignItems: 'center', justifyContent: 'center',
  },

  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catCard: {
    width: '22%', aspectRatio: 1, borderRadius: 14, borderWidth: 1.5,
    borderColor: '#ece8e0', alignItems: 'center', justifyContent: 'center',
    gap: 4, backgroundColor: '#fcfbf9',
  },
  catCardOn: { borderColor: '#929B83', backgroundColor: '#f5f2ed' },
  catIcon: { fontSize: 22 },
  catLabel: { fontSize: 9, fontWeight: '600', color: '#5c5f57', textAlign: 'center' },
  catLabelOn: { color: '#929B83' },

  socialRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  socialIcon: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  socialInput: { flex: 1 },

  btn: {
    marginTop: 24, backgroundColor: '#929B83', borderRadius: 14,
    paddingVertical: 15, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8,
  },
  btnOff: { opacity: 0.4 },
  btnTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  nextStepHint: { marginTop: 10, textAlign: 'center', fontSize: 12, color: '#9a9c93' },
});
