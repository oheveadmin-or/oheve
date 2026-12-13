import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, TextInput, View, ActivityIndicator,
} from 'react-native';

import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { KeyboardDoneBar, keyboardDoneProps } from '@/components/ui/keyboard-done-bar';
import { useAuth } from '@/contexts/auth-context';
import { API_ENDPOINTS } from '@/constants/config';
import { eventConfig, isWedding } from '@/lib/event-type';

function parseDateMariage(dateStr?: string | null) {
  if (!dateStr) return { day: '', month: '', year: '' };
  // Le backend peut renvoyer "2026-07-17T00:00:00.000Z" : on ne garde que la
  // partie date, sinon le champ Jour affiche "17T00:...".
  const parts = dateStr.slice(0, 10).split('-');
  return { day: parts[2] ?? '', month: parts[1] ?? '', year: parts[0] ?? '' };
}

export default function PersonalInfoScreen() {
  const { user, updateUser } = useAuth();
  const { scrollToDate } = useLocalSearchParams<{ scrollToDate?: string }>();

  const isClient = user?.role === 'client';
  const wedding = isWedding(user?.event_type);
  const ev = eventConfig(user?.event_type);
  const [prenom, setPrenom] = useState(user?.prenom ?? '');
  const [nom, setNom] = useState(user?.nom ?? '');
  const [brideName, setBrideName] = useState(user?.bride_name ?? (wedding ? user?.prenom : '') ?? '');
  const [groomName, setGroomName] = useState(user?.groom_name ?? (wedding ? user?.nom : '') ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const initDate = parseDateMariage(user?.date_mariage);
  const [dateDay, setDateDay] = useState(initDate.day);
  const [dateMonth, setDateMonth] = useState(initDate.month);
  const [dateYear, setDateYear] = useState(initDate.year);
  const monthRef = useRef<TextInput>(null);
  const yearRef = useRef<TextInput>(null);
  const dateDayRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const dateSectionY = useRef<number>(0);

  useEffect(() => {
    if (scrollToDate === '1' && isClient) {
      const timer = setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: dateSectionY.current, animated: true });
        setTimeout(() => dateDayRef.current?.focus(), 300);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [scrollToDate, isClient]);

  const handlePickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission refusée', 'Autorise l\'accès à la galerie dans les réglages');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    setUploadingAvatar(true);
    try {
      const asset = result.assets[0];
      const formData = new FormData();
      formData.append('avatar', {
        uri: asset.uri,
        type: asset.mimeType ?? 'image/jpeg',
        name: `avatar.${asset.uri.split('.').pop() ?? 'jpg'}`,
      } as never);

      const res = await fetch(API_ENDPOINTS.avatar, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user?.accessToken}` },
        body: formData,
      });
      const json = await res.json();
      if (!json.success) {
        Alert.alert('Erreur', json.message ?? 'Erreur upload photo');
        return;
      }
      await updateUser({ avatar_url: json.data.avatar_url });
      Alert.alert('Photo mise à jour', 'Votre photo de profil a été enregistrée');
    } catch {
      Alert.alert('Erreur', 'Impossible de mettre à jour la photo');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async () => {
    if (isClient) {
      // Brit Mila : le prénom du bébé est souvent révélé le jour J.
      if ((!brideName.trim() && !ev.names.firstOptional) || !groomName.trim()) {
        Alert.alert('Champs requis', wedding
          ? 'Les prénoms des deux mariés sont obligatoires'
          : ev.names.firstOptional
            ? 'Le nom de famille est obligatoire'
            : `« ${ev.names.first} » et « ${ev.names.second} » sont obligatoires`);
        return;
      }
    } else if (!prenom.trim() || !nom.trim()) {
      Alert.alert('Champs requis', 'Prénom et nom sont obligatoires');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(API_ENDPOINTS.profile, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.accessToken}`,
        },
        body: JSON.stringify(
          isClient
            ? {
                bride_name: brideName.trim(),
                groom_name: groomName.trim(),
                ...(wedding ? { prenom: brideName.trim(), nom: groomName.trim() } : {}),
                phone: phone.trim() || null,
                date_mariage: (dateDay && dateMonth && dateYear)
                  ? `${dateYear.padStart(4, '0')}-${dateMonth.padStart(2, '0')}-${dateDay.padStart(2, '0')}`
                  : null,
              }
            : {
                nom: nom.trim(),
                prenom: prenom.trim(),
                phone: phone.trim() || null,
              },
        ),
      });
      const json = await res.json();
      if (!json.success) {
        Alert.alert('Erreur', json.message ?? 'Erreur mise à jour');
        return;
      }
      await updateUser({
        nom: json.data.nom,
        prenom: json.data.prenom,
        phone: json.data.phone,
        bride_name: json.data.bride_name,
        groom_name: json.data.groom_name,
        date_mariage: json.data.date_mariage !== undefined
          ? json.data.date_mariage
          : user?.date_mariage,
      });
      Alert.alert('Enregistré', 'Vos informations ont été mises à jour');
    } catch {
      Alert.alert('Erreur', 'Impossible de joindre le serveur');
    } finally {
      setSaving(false);
    }
  };

  const avatarUrl = user?.avatar_url;
  const initials = isClient
    ? `${brideName[0] ?? ''}${groomName[0] ?? ''}`.toUpperCase() || '?'
    : `${user?.prenom?.[0] ?? ''}${user?.nom?.[0] ?? ''}`.toUpperCase() || '?';

  return (
    <ScreenLayout>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView ref={scrollViewRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#929B83" />
          </Pressable>

          <ThemedText style={styles.title}>Informations personnelles</ThemedText>

          {/* Avatar */}
          <View style={styles.avatarSection}>
            <Pressable onPress={handlePickAvatar} style={styles.avatarWrap} disabled={uploadingAvatar}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImg} contentFit="cover" />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <ThemedText style={styles.avatarInitials}>{initials}</ThemedText>
                </View>
              )}
              <View style={styles.cameraBtn}>
                {uploadingAvatar ? (
                  <ActivityIndicator size={14} color="#fff" />
                ) : (
                  <Ionicons name="camera" size={14} color="#fff" />
                )}
              </View>
            </Pressable>
            <ThemedText style={styles.avatarHint}>Appuie pour changer la photo</ThemedText>
          </View>

          {/* Email (lecture seule) */}
          <ThemedText style={styles.label}>Email</ThemedText>
          <View style={styles.inputReadOnly}>
            <Ionicons name="mail-outline" size={16} color="#9A9C93" style={{ marginRight: 8 }} />
            <ThemedText style={styles.inputReadOnlyTxt}>{user?.email ?? '-'}</ThemedText>
            <View style={styles.lockedBadge}>
              <Ionicons name="lock-closed" size={12} color="#9A9C93" />
            </View>
          </View>
          <ThemedText style={styles.hint}>L'email ne peut pas être modifié ici</ThemedText>

          {isClient ? (
            <>
              <ThemedText style={styles.sectionTitle}>{wedding ? 'Les futurs mariés' : ev.label}</ThemedText>
              <ThemedText style={styles.label}>{ev.names.first}</ThemedText>
              <TextInput
                style={styles.input}
                value={brideName}
                onChangeText={setBrideName}
                placeholder={`Ex : ${ev.names.firstPlaceholder}`}
                placeholderTextColor="#9A9C93"
                autoCapitalize="words"
                returnKeyType="next"
              />
              <ThemedText style={styles.label}>{ev.names.second}</ThemedText>
              <TextInput
                style={styles.input}
                value={groomName}
                onChangeText={setGroomName}
                placeholder={`Ex : ${ev.names.secondPlaceholder}`}
                placeholderTextColor="#9A9C93"
                autoCapitalize="words"
                returnKeyType="next"
              />
            </>
          ) : (
            <>
              <ThemedText style={styles.label}>Prénom</ThemedText>
              <TextInput
                style={styles.input}
                value={prenom}
                onChangeText={setPrenom}
                placeholder="Ex: Sophie"
                placeholderTextColor="#9A9C93"
                autoCapitalize="words"
                returnKeyType="next"
              />
              <ThemedText style={styles.label}>Nom</ThemedText>
              <TextInput
                style={styles.input}
                value={nom}
                onChangeText={setNom}
                placeholder="Ex: Martin"
                placeholderTextColor="#9A9C93"
                autoCapitalize="words"
                returnKeyType="next"
              />
            </>
          )}

          {/* Téléphone */}
          <ThemedText style={styles.label}>Téléphone</ThemedText>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="+33 6 12 34 56 78"
            placeholderTextColor="#9A9C93"
            keyboardType="phone-pad"
            returnKeyType="next"
          />

          {isClient && (
            <View onLayout={(e) => { dateSectionY.current = e.nativeEvent.layout.y; }}>
              <ThemedText style={styles.label}>{wedding ? 'Date de mariage 💍' : `Date ${ev.ofThe} ${ev.emoji}`}</ThemedText>
              <View style={styles.dateRow}>
                <View style={styles.dateFieldWrap}>
                  <TextInput
                    ref={dateDayRef}
                    style={styles.dateInput}
                    value={dateDay}
                    onChangeText={(v) => {
                      const clean = v.replace(/\D/g, '').slice(0, 2);
                      setDateDay(clean);
                      if (clean.length === 2) monthRef.current?.focus();
                    }}
                    placeholder="JJ"
                    placeholderTextColor="#9A9C93"
                    keyboardType="number-pad"
                    maxLength={2}
                    textAlign="center"
                    {...keyboardDoneProps}
                  />
                  <ThemedText style={styles.dateLabel}>Jour</ThemedText>
                </View>
                <ThemedText style={styles.dateSep}>/</ThemedText>
                <View style={styles.dateFieldWrap}>
                  <TextInput
                    ref={monthRef}
                    style={styles.dateInput}
                    value={dateMonth}
                    onChangeText={(v) => {
                      const clean = v.replace(/\D/g, '').slice(0, 2);
                      setDateMonth(clean);
                      if (clean.length === 2) yearRef.current?.focus();
                    }}
                    placeholder="MM"
                    placeholderTextColor="#9A9C93"
                    keyboardType="number-pad"
                    maxLength={2}
                    textAlign="center"
                    {...keyboardDoneProps}
                  />
                  <ThemedText style={styles.dateLabel}>Mois</ThemedText>
                </View>
                <ThemedText style={styles.dateSep}>/</ThemedText>
                <View style={[styles.dateFieldWrap, { flex: 2 }]}>
                  <TextInput
                    ref={yearRef}
                    style={styles.dateInput}
                    value={dateYear}
                    onChangeText={(v) => {
                      const clean = v.replace(/\D/g, '').slice(0, 4);
                      setDateYear(clean);
                    }}
                    placeholder="AAAA"
                    placeholderTextColor="#9A9C93"
                    keyboardType="number-pad"
                    maxLength={4}
                    textAlign="center"
                    returnKeyType="done"
                    onSubmitEditing={handleSave}
                    {...keyboardDoneProps}
                  />
                  <ThemedText style={styles.dateLabel}>Année</ThemedText>
                </View>
              </View>
            </View>
          )}

          <Pressable
            style={[styles.btn, saving && styles.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <ThemedText style={styles.btnTxt}>
              {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </ThemedText>
          </Pressable>
        </ScrollView>
        <KeyboardDoneBar />
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 60 },
  backBtn: { marginBottom: 16 },
  title: { fontSize: 26, fontFamily: 'OheveSerif-Medium', color: '#343630', marginBottom: 28 },

  avatarSection: { alignItems: 'center', marginBottom: 32 },
  avatarWrap: { position: 'relative', marginBottom: 8 },
  avatarImg: { width: 90, height: 90, borderRadius: 45 },
  avatarPlaceholder: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: '#f5f2ed', alignItems: 'center', justifyContent: 'center',
  },
  avatarInitials: { fontSize: 32, fontFamily: 'OheveSerif-Medium', color: '#929B83' },
  cameraBtn: {
    position: 'absolute', bottom: 0, right: 0,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#929B83', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
  },
  avatarHint: { fontSize: 12, color: '#9A9C93' },

  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#343630', marginTop: 8, marginBottom: 4 },
  label: { fontSize: 13, fontWeight: '600', color: '#5c5f57', marginBottom: 8, marginTop: 14 },

  inputReadOnly: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#ece8e0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#fcfbf9',
  },
  inputReadOnlyTxt: { flex: 1, fontSize: 15, color: '#5C5F57' },
  lockedBadge: { marginLeft: 8 },
  hint: { fontSize: 11, color: '#9A9C93', marginTop: 4, marginBottom: 4 },

  input: {
    borderWidth: 1.5, borderColor: '#ece8e0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#343630', backgroundColor: '#fcfbf9',
  },

  btn: {
    marginTop: 32, backgroundColor: '#929B83',
    borderRadius: 14, paddingVertical: 15, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  btnTxt: { color: '#fff', fontWeight: '700', fontSize: 16 },

  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateFieldWrap: { flex: 1, alignItems: 'center', gap: 4 },
  dateInput: {
    width: '100%', borderWidth: 1.5, borderColor: '#ece8e0',
    borderRadius: 12, paddingVertical: 12, fontSize: 17,
    fontWeight: '700', color: '#343630', backgroundColor: '#fcfbf9',
  },
  dateLabel: { fontSize: 11, color: '#9A9C93', fontWeight: '500' },
  dateSep: { fontSize: 22, color: '#9A9C93', fontWeight: '300', marginBottom: 18 },
});
