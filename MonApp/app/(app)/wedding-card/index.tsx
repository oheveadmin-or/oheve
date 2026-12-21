import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InvitationSender } from '@/components/invitation-sender';
import { PaywallModal } from '@/components/paywall-modal';
import { SaveTheDateModal } from '@/components/save-the-date-modal';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { API_ENDPOINTS } from '@/constants/config';
import { useAuth } from '@/contexts/auth-context';
import { usePremiumAccess } from '@/hooks/use-premium-access';
import { usePremiumPrice } from '@/lib/iap';
import { eventConfig, isWedding, siteNames, sitePublicBase, siteTexts } from '@/lib/event-type';

type MySite = {
  id: string;
  slug: string;
  coupleName: string;
  brideName: string;
  groomName: string;
  date: string;
  city: string;
  /** Clé privée du site : requise dans le lien invités (?k=) */
  accessKey?: string | null;
};

function makeSlug(bride: string, groom: string): string {
  const clean = (s: string) =>
    s.toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const slug = [clean(bride), clean(groom)].filter(Boolean).join('-');
  return slug || 'mariage';
}

export default function SiteMariageScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  // Mariage / Bar Mitsva / Bat Mitsva / Brit Mila : tous les libellés de l'écran en dépendent.
  const wedding = isWedding(user?.event_type);
  const cfg = eventConfig(user?.event_type);
  const texts = siteTexts(user?.event_type);
  // Mariage : prénoms mariée + marié. Autres : prénom de l'enfant + nom de famille
  // (prénom facultatif pour une Brit Mila, souvent révélé le jour J).
  const firstLabel = wedding ? 'Prénom de la mariée' : cfg.names.first;
  const secondLabel = wedding ? 'Prénom du marié' : cfg.names.second;
  const firstPlaceholder = wedding ? 'Ex. Sarah' : `Ex. ${cfg.names.firstPlaceholder === 'Facultatif' ? 'Nathan' : cfg.names.firstPlaceholder}`;
  const secondPlaceholder = wedding ? 'Ex. David' : `Ex. ${cfg.names.secondPlaceholder}`;
  const firstOptional = !!cfg.names.firstOptional && !wedding;

  // Sans Premium : le faire-part se prépare, mais les invités ne peuvent pas
  // l'ouvrir (bloqué serveur) → petit rappel en haut de l'écran.
  const { hasPremiumAccess } = usePremiumAccess();
  const premiumPrice = usePremiumPrice();
  const [mySite, setMySite] = useState<MySite | null>(null);
  const [loading, setLoading] = useState(true);
  // Échec du chargement du site existant (réseau, serveur) : on n'affiche PAS
  // le formulaire de création, sinon le couple croit avoir perdu son lien.
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Mariage : prénoms déjà saisis à l'inscription → pas besoin de les retaper.
  const [brideName, setBrideName] = useState(wedding ? (user?.bride_name?.trim() ?? '') : '');
  const [groomName, setGroomName] = useState(wedding ? (user?.groom_name?.trim() ?? '') : '');
  // L'écran peut être monté avant que le profil soit chargé : on complète dès
  // qu'il arrive, sans jamais écraser ce que le couple a déjà tapé.
  useEffect(() => {
    if (!wedding) return;
    if (user?.bride_name) setBrideName((v) => v || user.bride_name!.trim());
    if (user?.groom_name) setGroomName((v) => v || user.groom_name!.trim());
  }, [wedding, user?.bride_name, user?.groom_name]);
  const [creating, setCreating] = useState(false);
  const [saveTheDateOpen, setSaveTheDateOpen] = useState(false);
  const [saveTheDatePaywall, setSaveTheDatePaywall] = useState(false);
  // Jeton longue durée (30 j) pour la WebView du builder — évite l'expiration
  // « Session expirée » en pleine conception. Fallback : access token.
  const [builderToken, setBuilderToken] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.accessToken) { setLoading(false); return; }
    setLoadError(false);
    fetch(API_ENDPOINTS.mySites, {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
      .then(async (r) => {
        const json = (await r.json().catch(() => null)) as { success: boolean; data?: MySite[] } | null;
        if (!r.ok || !json?.success) { setLoadError(true); return; }
        if (json.data && json.data.length > 0) setMySite(json.data[0]);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));

    fetch(API_ENDPOINTS.weddingBuilderToken, {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { token?: string } | null) => {
        if (json?.token) setBuilderToken(json.token);
      })
      .catch(() => {});
    // reloadKey : bouton « Réessayer ». Pas de dépendance au token lui-même :
    // son renouvellement automatique ne doit pas recharger l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, reloadKey]);

  const builderUrl = mySite
    ? `${sitePublicBase(user?.event_type)}/${mySite.slug}/build?token=${builderToken ?? user?.accessToken ?? ''}`
    : null;

  // Le site est privé : sans ?k=<clé>, la page publique est bloquée serveur.
  const publicUrl = mySite
    ? `${sitePublicBase(user?.event_type)}/${mySite.slug}${mySite.accessKey ? `?k=${mySite.accessKey}` : ''}`
    : null;

  const canCreate = (firstOptional || !!brideName.trim()) && !!groomName.trim();

  async function handleCreate() {
    if (!canCreate) {
      Alert.alert('Champs manquants', wedding ? 'Merci de saisir les deux prénoms.' : 'Merci de remplir les champs demandés.');
      return;
    }
    if (!user?.accessToken) {
      Alert.alert('Erreur', 'Vous devez être connecté.');
      return;
    }
    setCreating(true);
    const baseSlug = makeSlug(brideName.trim(), groomName.trim());
    const coupleName = wedding
      ? `${brideName.trim()} & ${groomName.trim()}`
      : siteNames(user?.event_type, brideName, groomName).title;

    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = attempt === 0 ? baseSlug : `${baseSlug}-${attempt}`;
      try {
        const res = await fetch(API_ENDPOINTS.weddingSites, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.accessToken}`,
          },
          body: JSON.stringify({
            slug,
            coupleName,
            brideName: brideName.trim(),
            groomName: groomName.trim(),
            // Date et ville déjà connues (onboarding) : sans elles, un lien
            // envoyé tout de suite montrait un site sans date (compte à rebours à 0).
            date: user.date_mariage ? String(user.date_mariage).slice(0, 10) : '',
            time: '',
            city: user.wedding_city ?? '',
            venue: '',
            welcomeText: '',
            mainText: '',
            language: 'fr',
            theme: {},
            sections: {},
            content: {},
            rsvpForm: null,
            inviteLinks: [],
          }),
        });
        const json = await res.json() as { success: boolean; data?: MySite; message?: string };
        if (json.success && json.data) {
          setMySite(json.data);
          setCreating(false);
          return;
        }
        // 403 = already has a site (not a slug conflict)
        if (res.status === 403) {
          // Le compte a déjà un site : on l'affiche au lieu d'un message d'erreur
          setCreating(false);
          // Le site existe déjà : on le recharge pour réafficher le lien.
          setLoading(true);
          setReloadKey((k) => k + 1);
          return;
        }
        if (res.status !== 409) {
          Alert.alert('Erreur', json.message ?? 'Impossible de créer le site.');
          setCreating(false);
          return;
        }
        // 409 slug conflict → retry with suffix
      } catch {
        Alert.alert('Erreur', 'Vérifiez votre connexion internet.');
        setCreating(false);
        return;
      }
    }
    Alert.alert('Erreur', 'Ce lien est déjà pris. Essayez avec des prénoms légèrement différents.');
    setCreating(false);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="arrow-back" size={22} color={C.saugeDark} />
          </Pressable>
          <ThemedText style={styles.headerTitle}>{texts.screenTitle}</ThemedText>
          <View style={{ width: 22 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!hasPremiumAccess && !loading && (
            <Pressable
              style={styles.premiumNote}
              onPress={() => router.push('/(app)/premium' as never)}
              accessibilityRole="button"
              accessibilityLabel="Découvrir Oheve Premium"
            >
              <View style={styles.premiumNoteIcon}>
                <Ionicons name="lock-closed" size={14} color="#fff" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <ThemedText style={styles.premiumNoteTitle}>Vous êtes sans Premium</ThemedText>
                <ThemedText style={styles.premiumNoteTxt}>
                  Vous pouvez préparer votre faire-part gratuitement, mais vos invités ne pourront l’ouvrir qu’une fois Oheve Premium activé ({premiumPrice}, paiement unique).
                </ThemedText>
              </View>
              <Ionicons name="chevron-forward" size={16} color={C.saugeDark} />
            </Pressable>
          )}

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={C.sauge} />
            </View>

          ) : loadError && !mySite ? (
            <View style={styles.createCard}>
              <View style={styles.createHero}>
                <View style={styles.iconCircle}>
                  <Ionicons name="cloud-offline-outline" size={28} color={C.sauge} />
                </View>
                <ThemedText style={styles.createTitle}>Impossible de charger votre site</ThemedText>
                <ThemedText style={styles.createSub}>
                  Votre lien n’est pas perdu. Vérifiez votre connexion puis réessayez.
                </ThemedText>
              </View>
              <Pressable
                style={styles.btnFill}
                onPress={() => { setLoading(true); setReloadKey((k) => k + 1); }}
              >
                <Ionicons name="refresh" size={16} color="#fff" />
                <ThemedText style={styles.btnFillTxt}>Réessayer</ThemedText>
              </Pressable>
            </View>

          ) : mySite ? (
            /* ── Site créé : afficher uniquement le lien ── */
            <View style={styles.linkCard}>
              <View style={styles.badgeRow}>
                <Ionicons name="checkmark-circle" size={16} color="#16a34a" />
                <ThemedText style={styles.badgeTxt}>Site créé</ThemedText>
              </View>

              {!wedding && <ThemedText style={styles.eventKicker}>{cfg.label}</ThemedText>}
              <ThemedText style={styles.coupleTitle}>
                {wedding
                  ? (mySite.coupleName || `${mySite.brideName} & ${mySite.groomName}`)
                  : siteNames(user?.event_type, mySite.brideName, mySite.groomName).title}
              </ThemedText>

              {/* Le lien /build contient un jeton de connexion : on ne l'affiche
                  plus et on ne le copie plus (il ne doit jamais être partagé). */}
              <View style={styles.actions}>
                {publicUrl && (
                  <Pressable style={styles.btnOutline} onPress={() => Linking.openURL(publicUrl)}>
                    <Ionicons name="eye-outline" size={16} color={C.sauge} />
                    <ThemedText style={styles.btnOutlineTxt}>Voir le site</ThemedText>
                  </Pressable>
                )}

                <Pressable
                  style={styles.btnFill}
                  onPress={() => builderUrl && Linking.openURL(builderUrl)}
                >
                  <Ionicons name="color-palette-outline" size={16} color="#fff" />
                  <ThemedText style={styles.btnFillTxt}>Personnaliser</ThemedText>
                </Pressable>
              </View>

              {/* Save the Date imprimable : même thème que le site (décor, couleurs, polices) */}
              {wedding && (
                <Pressable style={[styles.btnOutline, styles.saveTheDateBtn]} onPress={() => (hasPremiumAccess ? setSaveTheDateOpen(true) : setSaveTheDatePaywall(true))}>
                  <Ionicons name={hasPremiumAccess ? 'calendar-outline' : 'lock-closed-outline'} size={16} color={C.sauge} />
                  <ThemedText style={styles.btnOutlineTxt}>Save the Date en PDF</ThemedText>
                </Pressable>
              )}
              <SaveTheDateModal visible={saveTheDateOpen} onClose={() => setSaveTheDateOpen(false)} />
              {/* Réservé à Oheve Premium, comme l'export PDF du plan de table */}
              <PaywallModal visible={saveTheDatePaywall} onClose={() => setSaveTheDatePaywall(false)} />

              <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={15} color={C.sauge} />
                <ThemedText style={styles.infoTxt}>
                  « Personnaliser » ouvre l’éditeur : design, événements, liens d’invitation. Ensuite, envoyez votre carte ci-dessous.
                </ThemedText>
              </View>
            </View>
          ) : (
            /* ── Pas encore de site : formulaire de création ── */
            <View style={styles.createCard}>
              <View style={styles.createHero}>
                <View style={styles.iconCircle}>
                  <Ionicons name="link" size={28} color={C.sauge} />
                </View>
                <ThemedText style={styles.createTitle}>Créez votre lien unique</ThemedText>
                <ThemedText style={styles.createSub}>
                  {texts.createSub}
                </ThemedText>
              </View>

              <View style={styles.form}>
                <View style={styles.fieldGroup}>
                  <ThemedText style={styles.fieldLabel}>{firstLabel}{firstOptional ? ' (facultatif)' : ''}</ThemedText>
                  <TextInput
                    style={styles.input}
                    placeholder={firstPlaceholder}
                    placeholderTextColor={C.textLight}
                    value={brideName}
                    onChangeText={setBrideName}
                    autoCapitalize="words"
                    returnKeyType="next"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <ThemedText style={styles.fieldLabel}>{secondLabel}</ThemedText>
                  <TextInput
                    style={styles.input}
                    placeholder={secondPlaceholder}
                    placeholderTextColor={C.textLight}
                    value={groomName}
                    onChangeText={setGroomName}
                    autoCapitalize="words"
                    returnKeyType="done"
                    onSubmitEditing={handleCreate}
                  />
                </View>

                {canCreate && (
                  <View style={styles.slugPreview}>
                    <Ionicons name="link-outline" size={13} color={C.sauge} />
                    <ThemedText style={styles.slugPreviewTxt} numberOfLines={1}>
                      {sitePublicBase(user?.event_type).replace(/^https:\/\//, '')}/{makeSlug(brideName.trim(), groomName.trim())}/build
                    </ThemedText>
                  </View>
                )}

                <Pressable
                  style={[styles.createBtn, (!canCreate || creating) && styles.createBtnDisabled]}
                  onPress={handleCreate}
                  disabled={!canCreate || creating}
                >
                  {creating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="sparkles" size={18} color="#fff" />
                      <ThemedText style={styles.createBtnTxt}>Créer mon lien unique</ThemedText>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          )}

          {!loading && mySite && (
            <InvitationSender
              slug={mySite.slug}
              accessKey={mySite.accessKey}
              coupleName={wedding
                ? (mySite.coupleName || [mySite.brideName, mySite.groomName].filter(Boolean).join(' & '))
                : siteNames(user?.event_type, mySite.brideName, mySite.groomName).title}
              signature={wedding ? undefined : siteNames(user?.event_type, mySite.brideName, mySite.groomName).signature}
            />
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  premiumNote: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.saugePale, borderRadius: 14, padding: 12, marginBottom: 14,
    borderWidth: 1, borderColor: 'rgba(116,126,104,0.25)',
  },
  premiumNoteIcon: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: C.saugeDark,
    alignItems: 'center', justifyContent: 'center',
  },
  premiumNoteTitle: { fontSize: 14, fontWeight: '700', color: C.textDark },
  premiumNoteTxt: { fontSize: 12.5, color: C.textMid, lineHeight: 18, marginTop: 2 },
  root: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: C.saugePale,
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: C.textDark },
  scroll: { padding: 20, paddingBottom: 60 },
  center: { alignItems: 'center', paddingVertical: 60 },

  // ── Link card (site existant) ──────────────────────────────────────
  linkCard: {
    backgroundColor: '#fff',
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: C.sauge + '33',
    padding: 22,
    gap: 14,
  },
  badgeRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#dcfce7', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  badgeTxt: { fontSize: 12, fontWeight: '700', color: '#16a34a' },
  coupleTitle: { fontSize: 24, fontWeight: '800', color: C.textDark },
  eventKicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, textTransform: 'uppercase', color: C.sauge, marginBottom: -4 },
  actions: { flexDirection: 'row', gap: 10 },
  // Pleine largeur sous les deux boutons : pas de flex:1 (la colonne l'étirerait en hauteur)
  saveTheDateBtn: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', marginTop: 10 },
  btnOutline: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1.5, borderColor: C.sauge, borderRadius: RADIUS.sm, paddingVertical: 11,
  },
  btnOutlineTxt: { fontSize: 14, fontWeight: '600', color: C.sauge },
  btnFill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: C.sauge, borderRadius: RADIUS.sm, paddingVertical: 11,
  },
  btnFillTxt: { fontSize: 14, fontWeight: '700', color: '#fff' },
  infoBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: C.saugePale, borderRadius: RADIUS.sm, padding: 12,
  },
  infoTxt: { flex: 1, fontSize: 12, color: C.textMid, lineHeight: 18 },

  // ── Create card (pas encore de site) ──────────────────────────────
  createCard: {
    backgroundColor: '#fff',
    borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: C.saugePale,
    padding: 24,
    gap: 24,
  },
  createHero: { alignItems: 'center', gap: 10 },
  iconCircle: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: C.saugePale,
    alignItems: 'center', justifyContent: 'center',
  },
  createTitle: { fontSize: 22, fontWeight: '800', color: C.textDark, textAlign: 'center' },
  createSub: { fontSize: 14, color: C.textMid, textAlign: 'center', lineHeight: 21 },
  form: { gap: 16 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: C.textDark },
  input: {
    borderWidth: 1.5, borderColor: C.saugePale, borderRadius: RADIUS.sm,
    paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 16, color: C.textDark, backgroundColor: '#fafafa',
  },
  slugPreview: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: C.saugePale, borderRadius: RADIUS.sm, padding: 10,
  },
  slugPreviewTxt: { flex: 1, fontSize: 11, color: C.saugeDark, fontWeight: '600' },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.sauge, borderRadius: RADIUS.md, paddingVertical: 15, marginTop: 4,
  },
  createBtnDisabled: { opacity: 0.45 },
  createBtnTxt: { fontSize: 16, fontWeight: '800', color: '#fff' },
});
