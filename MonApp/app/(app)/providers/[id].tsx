import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ThumbImage } from '@/components/thumb-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookingModal } from '@/components/booking-modal';
import { PhotoSwipeViewer } from '@/components/photo-swipe-viewer';
import { PrestaDocumentsList } from '@/components/presta-documents';
import { ThemedText } from '@/components/themed-text';
import { VideoThumbnail } from '@/components/video-thumbnail';
import { PayProviderModal } from '@/components/pay-provider-modal';
import { ThemedView } from '@/components/themed-view';
import { C, RADIUS } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { messagingApi, prestatairesApi } from '@/services/auth/api';
import { ContactPrestataireModal } from '@/components/demandes/contact-modal';
import {
  addProviderToHome,
  getProviderContact,
  isProviderInHome,
  removeProviderFromHome,
  type ProviderContact,
} from '@/lib/providers-store';
import { categoryLabel } from '@/lib/presta-categories';

const SCREEN_WIDTH = Dimensions.get('window').width;
// Portfolio en grille 3 colonnes dans le contenu (padding 20 de chaque côté)
const GALLERY_GAP = 6;
const GALLERY_TILE = Math.floor((Math.min(SCREEN_WIDTH, 700) - 40 - GALLERY_GAP * 2) / 3);
const AnimatedView = Animated.createAnimatedComponent(View);

type Photo = { id: number; url: string; is_cover: boolean; caption?: string | null; media_type?: 'image' | 'video' };

type ApiRow = {
  nom: string;
  categorie: string;
  tel: string;
  email: string;
  prix: string;
  desc: string;
  adresse: string;
  ville: string;
  instagram: string;
  website: string;
};

export default function ProviderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState('');
  const [added, setAdded] = useState(id ? isProviderInHome(id) : false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [apiRow, setApiRow] = useState<ApiRow | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  // Couverture renvoyée par la fiche (secours si la liste des photos échoue)
  const [apiCoverUrl, setApiCoverUrl] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState(false);
  const [bookingModal, setBookingModal] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  // Paiement in-app possible seulement si le prestataire a activé Stripe Connect
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);
  // Partenaire = abonné Oheve : seul un partenaire reçoit message direct,
  // rendez-vous et paiement dans l'app. null = pas encore chargé.
  const [isPartner, setIsPartner] = useState<boolean | null>(null);
  const [contactModal, setContactModal] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  // Actions directes réservées aux comptes mariés (et admin) — pas à un
  // prestataire qui regarde la fiche d'un confrère.
  const isClientViewer = user?.role === 'client' || user?.role === 'admin';

  useEffect(() => {
    if (!id) { setLoadingProfile(false); return; }
    const numId = parseInt(id, 10);
    if (isNaN(numId)) { setLoadingProfile(false); return; }
    const token = user?.accessToken;

    // Enregistre une vue du profil (non comptée si le prestataire consulte le sien)
    if (token) prestatairesApi.recordView(numId, token);

    // Portfolio public : chargé même sans session valide.
    prestatairesApi
      .getPhotos(token, numId)
      .then((res) => { if (res?.success && Array.isArray(res.data)) setPhotos(res.data); })
      .catch(() => {});

    // Toujours interrogé (même si le contact est déjà enregistré localement)
    // pour savoir si le prestataire accepte les paiements via l'app.
    const hasLocalContact = !!getProviderContact(id);
    if (hasLocalContact) setLoadingProfile(false);
    {
      prestatairesApi
        .getById(token, numId)
        .then((res: { success?: boolean; data?: {
          business_name?: string; category?: string; description?: string;
          location_city?: string; price_min?: number; price_max?: number;
          price_range?: string; phone?: string; website_url?: string;
          email?: string; instagram_url?: string; avatar_url?: string;
          cover_url?: string | null; payments_enabled?: boolean; is_partner?: boolean;
        } }) => {
          if (res?.success && res.data) {
            const p = res.data;
            setPaymentsEnabled(!!p.payments_enabled);
            setIsPartner(!!p.is_partner);
            if (p.cover_url) setApiCoverUrl(p.cover_url);
            if (p.avatar_url) setAvatarUrl(p.avatar_url);
            if (hasLocalContact) return;
            const prix = p.price_range?.trim()
              ? p.price_range.trim()
              : p.price_min && p.price_max
                ? `${p.price_min} – ${p.price_max} €`
                : p.price_min ? `À partir de ${p.price_min} €` : 'Sur devis';
            setApiRow({
              nom: p.business_name ?? '',
              categorie: p.category ?? '',
              tel: p.phone?.trim() || '-',
              email: p.email ?? '-',
              prix,
              desc: p.description ?? 'Description à venir.',
              adresse: p.location_city ?? '-',
              ville: p.location_city ?? '-',
              instagram: p.instagram_url ?? '-',
              website: p.website_url?.trim() || '-',
            });
          }
        })
        .catch(() => {})
        .finally(() => setLoadingProfile(false));
    }
  }, [id, user]);

  const coverPhoto = photos.find((p) => p.is_cover) ?? photos[0];
  const coverImage = coverPhoto?.media_type === 'video'
    ? photos.find((p) => p.media_type !== 'video')
    : coverPhoto;
  // Photo de profil ronde = la photo de COUVERTURE choisie par le prestataire
  // (demande 2026-11-08), sinon son avatar de compte.
  const heroUrl = coverImage?.url ?? apiCoverUrl ?? avatarUrl ?? null;
  const profilePhoto = coverImage?.url ?? apiCoverUrl ?? avatarUrl ?? null;
  // Bandeau du haut = carrousel : la couverture d'abord, puis les autres
  // PHOTOS du portfolio, à faire défiler du doigt (comme une annonce).
  const heroSlides = useMemo(() => {
    const images = photos.filter((p) => p.media_type !== 'video');
    const first = coverImage && coverImage.media_type !== 'video' ? coverImage : null;
    return first ? [first, ...images.filter((p) => p.id !== first.id)] : images;
  }, [photos, coverImage]);
  const [heroIndex, setHeroIndex] = useState(0);

  const display = useMemo(() => {
    if (!id) return null;
    const saved = getProviderContact(id);
    if (saved) {
      return {
        nom: saved.nom,
        tel: saved.telephone,
        email: saved.email,
        adresse: saved.adresse,
        ville: saved.ville,
        instagram: saved.instagram,
        website: apiRow?.website ?? '-',
        prix: apiRow?.prix ?? '—',
        desc: `Catégorie : ${categoryLabel(saved.categorie)} • Note : ${saved.note}/5`,
      };
    }
    if (apiRow) {
      return {
        nom: apiRow.nom,
        tel: apiRow.tel,
        email: apiRow.email,
        adresse: apiRow.adresse,
        ville: apiRow.ville,
        instagram: apiRow.instagram,
        website: apiRow.website,
        prix: apiRow.prix,
        desc: apiRow.desc,
      };
    }
    return null;
  }, [id, apiRow]);

  const handleAddToHome = () => {
    if (!id || !display) return;
    const existing = getProviderContact(id);
    // `avatarUrl` était l'avatar du COUPLE connecté : la carte d'accueil
    // affichait donc la photo du compte au lieu de celle de la salle.
    // On enregistre la couverture et l'avatar du PRESTATAIRE, et on les
    // rafraîchit même si le contact était déjà en cache.
    const providerForHome: ProviderContact = {
      ...(existing ?? {
        id,
        nom: display.nom,
        categorie: apiRow?.categorie ?? '',
        ville: display.ville,
        note: 4.5,
        telephone: display.tel,
        email: display.email,
        adresse: display.adresse,
        instagram: display.instagram,
      }),
      // Une vidéo ne s'affiche pas comme image : on garde la première photo.
      coverUrl: coverImage?.url ?? existing?.coverUrl,
      avatarUrl: avatarUrl ?? existing?.avatarUrl,
    };
    addProviderToHome(providerForHome);
    setAdded(true);
  };

  const handleRemoveFromHome = () => {
    if (!id) return;
    Alert.alert(
      'Retirer ce prestataire',
      `Retirer ${display?.nom ?? 'ce prestataire'} de mes prestataires ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Retirer', style: 'destructive',
          onPress: () => { removeProviderFromHome(id); setAdded(false); },
        },
      ],
    );
  };

  const handleMessage = async () => {
    if (!id || startingChat) return;
    if (!user?.accessToken) {
      // Non connecté → connexion, puis retour sur la fiche.
      router.push('/(auth)/login' as never);
      return;
    }
    // 1er contact = formulaire « Contacter ce prestataire » (consentement
    // obligatoire, voir backend/src/demandes). Une fois la demande envoyée,
    // la conversation existe et le bouton ouvre directement la messagerie.
    const existante = (await messagingApi.listConversations(user.accessToken))?.data
      ?.find?.((c: { prestataire_id: number }) => c.prestataire_id === parseInt(id, 10));
    if (!existante) {
      setContactModal(true);
      return;
    }
    setStartingChat(true);
    try {
      const json = await messagingApi.startConversation(user.accessToken, parseInt(id, 10));
      if (json?.success && json.data?.id) {
        router.push(`/(app)/messages/${json.data.id}` as never);
      } else {
        Alert.alert('Message impossible', json?.message ?? 'Vérifiez votre connexion et réessayez.');
      }
    } catch {
      Alert.alert('Message impossible', 'Vérifiez votre connexion et réessayez.');
    }
    setStartingChat(false);
  };

  const handlePay = () => {
    if (!paymentsEnabled) {
      Alert.alert(
        'Paiement bientôt disponible',
        `${display?.nom ?? 'Ce prestataire'} n'a pas encore activé l'encaissement dans l'app. Envoyez-lui un message pour convenir du paiement.`,
      );
      return;
    }
    setPaymentModal(true);
  };

  const telUrl = (raw: string) => {
    const t = raw.replace(/[^\d+]/g, '');
    return t ? `tel:${t}` : null;
  };

  const instagramUrl = (handle: string) => {
    const h = handle.trim().replace(/^@/, '');
    return h ? `https://instagram.com/${h}` : null;
  };

  const websiteUrl = (raw: string) => {
    const w = raw.trim();
    if (!w) return null;
    return /^https?:\/\//i.test(w) ? w : `https://${w}`;
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/(tabs)');
  };

  return (
    <ThemedView style={styles.container}>
      {/* ── Visionneuse plein écran : on glisse pour passer d'une photo à l'autre ── */}
      <PhotoSwipeViewer media={photos} index={viewerIndex} onClose={() => setViewerIndex(null)} />

      {/* ── Header fixe AU-DESSUS du ScrollView ─────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.retourBtn} onPress={goBack} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}>
          <Ionicons name="arrow-back" size={20} color={C.saugeDark} />
          <ThemedText style={styles.retourText}>Retour</ThemedText>
        </Pressable>
        <Pressable
          style={styles.homeButton}
          onPress={() => router.replace('/(app)/(tabs)')}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
        >
          <Ionicons name="home-outline" size={18} color={C.saugeDark} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ── Photo de couverture hero ─────────────────────────────── */}
        {heroUrl ? (
          <View style={styles.heroWrap}>
            {heroSlides.length > 0 ? (
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                onMomentumScrollEnd={(e) => {
                  const w = e.nativeEvent.layoutMeasurement.width || SCREEN_WIDTH;
                  setHeroIndex(Math.round(e.nativeEvent.contentOffset.x / w));
                }}
                // Web : pas d'événement de fin d'inertie → on suit le défilement.
                onScroll={(e) => {
                  const w = e.nativeEvent.layoutMeasurement.width || SCREEN_WIDTH;
                  const i = Math.round(e.nativeEvent.contentOffset.x / w);
                  if (i !== heroIndex) setHeroIndex(i);
                }}
                scrollEventThrottle={64}
                style={StyleSheet.absoluteFill}
              >
                {heroSlides.map((ph) => (
                  <Pressable
                    key={ph.id}
                    style={styles.heroSlide}
                    onPress={() => { const i = photos.indexOf(ph); if (i >= 0) setViewerIndex(i); }}
                    accessibilityLabel="Agrandir la photo"
                  >
                    <Image source={{ uri: ph.url }} style={styles.heroImage} contentFit="cover" />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <Image source={{ uri: heroUrl }} style={styles.heroImage} contentFit="cover" />
            )}
            <View style={styles.heroOverlay} pointerEvents="none" />
            <View style={styles.heroTextWrap} pointerEvents="none">
              {/* Photo de profil du prestataire */}
              {profilePhoto && (
                <ThumbImage source={{ uri: profilePhoto }} style={styles.heroAvatar} contentFit="cover" />
              )}
              <ThemedText style={styles.heroTitle} numberOfLines={2}>{display?.nom ?? '…'}</ThemedText>
              {isPartner && (
                <View style={styles.partnerBadge}>
                  <Ionicons name="checkmark-circle" size={13} color="#fff" />
                  <ThemedText style={styles.partnerBadgeText}>Partenaire Oheve</ThemedText>
                </View>
              )}
              {display?.adresse && display.adresse !== '-' && (
                <View style={styles.heroLocation}>
                  <Ionicons name="location-outline" size={13} color="#ffffffcc" />
                  <ThemedText style={styles.heroLocationText}>{display.adresse}</ThemedText>
                </View>
              )}
            </View>
            {heroSlides.length > 1 ? (
              <View style={styles.heroPhotoCount} pointerEvents="none">
                <Ionicons name="images-outline" size={13} color="#fff" />
                <ThemedText style={styles.heroPhotoCountText}>
                  {Math.min(heroIndex + 1, heroSlides.length)} / {heroSlides.length}
                </ThemedText>
              </View>
            ) : photos.length > 0 && (
              <View style={styles.heroPhotoCount} pointerEvents="none">
                <Ionicons name="images-outline" size={13} color="#fff" />
                <ThemedText style={styles.heroPhotoCountText}>{photos.length}</ThemedText>
              </View>
            )}
            {heroSlides.length > 1 && heroSlides.length <= 10 && (
              <View style={styles.heroDots} pointerEvents="none">
                {heroSlides.map((ph, i) => (
                  <View key={ph.id} style={[styles.heroDot, i === heroIndex && styles.heroDotOn]} />
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.heroPlaceholder}>
            <Ionicons name="business-outline" size={48} color={C.sauge} />
            <ThemedText style={styles.heroTitleDark} numberOfLines={2}>{display?.nom ?? '…'}</ThemedText>
            {isPartner && (
              <View style={[styles.partnerBadge, { alignSelf: 'center' }]}>
                <Ionicons name="checkmark-circle" size={13} color="#fff" />
                <ThemedText style={styles.partnerBadgeText}>Partenaire Oheve</ThemedText>
              </View>
            )}
          </View>
        )}

        <View style={styles.content}>
          {/* ── CTAs ──────────────────────────────────────────────── */}
          {display && (
            <AnimatedView entering={FadeInDown.delay(40).springify()} style={{ gap: 10 }}>
              {/* Message : ouvert à tous les prestataires (un non-partenaire
                  reçoit une « demande », voir backend/src/demandes). */}
              {(isClientViewer || !user) && (
                <Pressable
                  style={[styles.messageBtn, startingChat && { opacity: 0.6 }]}
                  onPress={handleMessage}
                  disabled={startingChat}
                >
                  {startingChat
                    ? <ActivityIndicator color="#fff" />
                    : <Ionicons name="chatbubble-ellipses-outline" size={22} color="#fff" />}
                  <ThemedText style={styles.payBtnText}>Contacter ce prestataire</ThemedText>
                </Pressable>
              )}

              {/* Partenaire : rendez-vous et paiement directement dans l'app */}
              {isClientViewer && isPartner === true && (
                <View style={styles.ctaRow}>
                  <Pressable style={[styles.bookingBtn, { flex: 1 }]} onPress={() => setBookingModal(true)}>
                    <Ionicons name="calendar-outline" size={20} color={C.saugeDark} />
                    <ThemedText style={styles.bookingBtnText} numberOfLines={1}>Rendez-vous</ThemedText>
                  </Pressable>
                  <Pressable
                    style={[styles.bookingBtn, { flex: 1 }, !paymentsEnabled && styles.ctaSoon]}
                    onPress={handlePay}
                  >
                    <Ionicons name="card-outline" size={20} color={C.saugeDark} />
                    <ThemedText style={styles.bookingBtnText} numberOfLines={1}>Payer</ThemedText>
                  </Pressable>
                </View>
              )}

              {/* Non partenaire : ni rendez-vous ni paiement dans l'app */}
              {isClientViewer && isPartner === false && (
                <View style={styles.notPartnerCard}>
                  <View style={styles.notPartnerHead}>
                    <Ionicons name="information-circle-outline" size={18} color={C.textMid} />
                    <ThemedText style={styles.notPartnerTitle}>Prestataire non partenaire</ThemedText>
                  </View>
                  <ThemedText style={styles.notPartnerText}>
                    Ce prestataire n'est pas encore partenaire Oheve : vous pouvez lui écrire, mais la prise
                    de rendez-vous et le paiement dans l'app ne sont pas disponibles.
                  </ThemedText>
                  {display.tel && display.tel !== '-' && telUrl(display.tel) ? (
                    <Pressable
                      style={styles.callBtn}
                      onPress={() => Linking.openURL(telUrl(display.tel)!).catch(() => {})}
                    >
                      <Ionicons name="call-outline" size={18} color={C.saugeDark} />
                      <ThemedText style={styles.bookingBtnText}>Appeler</ThemedText>
                    </Pressable>
                  ) : null}
                </View>
              )}

              <Pressable
                style={[styles.addBtn, added && styles.addBtnDone]}
                onPress={added ? handleRemoveFromHome : handleAddToHome}
              >
                <Ionicons name={added ? 'remove-circle-outline' : 'add-circle'} size={22} color="#fff" />
                <ThemedText style={styles.addBtnText}>
                  {added ? 'Retirer de mes prestataires' : 'Ajouter à mes prestataires'}
                </ThemedText>
              </Pressable>
            </AnimatedView>
          )}
          {/* ── Galerie photos ─────────────────────────────────────── */}
          {photos.length > 0 && (
            <AnimatedView entering={FadeInDown.delay(60).springify()}>
              <ThemedText style={styles.sectionTitle}>
                Portfolio ({photos.length} {photos.length > 1 ? 'publications' : 'publication'})
              </ThemedText>
              {/* Grille façon Instagram : tout le portfolio visible d'un coup */}
              <View style={styles.galleryGrid}>
                {photos.map((item, i) => (
                  <Pressable
                    key={item.id}
                    style={[styles.galleryThumb, item.is_cover && styles.galleryThumbCover]}
                    onPress={() => setViewerIndex(i)}
                  >
                    {item.media_type === 'video' ? (
                      <VideoThumbnail uri={item.url} iconSize={26} style={styles.galleryImage} />
                    ) : (
                      <ThumbImage source={{ uri: item.url }} style={styles.galleryImage} contentFit="cover" />
                    )}
                    {item.is_cover && (
                      <View style={styles.galleryBadge}>
                        <Ionicons name="star" size={10} color="#fff" />
                        <ThemedText style={styles.galleryBadgeText}>Couverture</ThemedText>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>
            </AnimatedView>
          )}

          {/* ── Infos ──────────────────────────────────────────────── */}
          {display ? (
            <AnimatedView entering={FadeInDown.delay(120).springify()} style={styles.infoCard}>
              {display.prix !== '—' && (
                <View style={styles.priceRow}>
                  <Ionicons name="pricetag" size={16} color="#929B83" />
                  <ThemedText style={styles.priceText}>{display.prix}</ThemedText>
                </View>
              )}
              {[
                { icon: 'call-outline', value: display.tel, label: 'Téléphone', url: telUrl(display.tel) },
                { icon: 'mail-outline', value: display.email, label: 'Email', url: `mailto:${display.email}` },
                { icon: 'location-outline', value: `${display.adresse}${display.ville !== display.adresse ? ', ' + display.ville : ''}`, label: 'Adresse', url: null },
              ].filter((row) => row.value && row.value !== '-').map((row) => (
                <View key={row.label} style={styles.infoRow}>
                  <View style={styles.infoIconWrap}>
                    <Ionicons name={row.icon as 'home'} size={15} color="#929B83" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.infoLabel}>{row.label}</ThemedText>
                    {row.url ? (
                      <Pressable onPress={() => Linking.openURL(row.url!).catch(() => {})}>
                        <ThemedText style={styles.infoLink} numberOfLines={2}>{row.value}</ThemedText>
                      </Pressable>
                    ) : (
                      <ThemedText style={styles.infoText}>{row.value}</ThemedText>
                    )}
                  </View>
                </View>
              ))}
              {display.instagram && display.instagram !== '-' && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIconWrap}>
                    <Ionicons name="logo-instagram" size={15} color="#e1306c" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.infoLabel}>Instagram</ThemedText>
                    <Pressable onPress={() => { const url = instagramUrl(display.instagram); if (url) Linking.openURL(url); }}>
                      <ThemedText style={styles.infoLink}>{display.instagram}</ThemedText>
                    </Pressable>
                  </View>
                </View>
              )}
              {display.website && display.website !== '-' && (
                <View style={styles.infoRow}>
                  <View style={styles.infoIconWrap}>
                    <Ionicons name="globe-outline" size={15} color="#3b82f6" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.infoLabel}>Site web</ThemedText>
                    <Pressable onPress={() => { const url = websiteUrl(display.website); if (url) Linking.openURL(url); }}>
                      <ThemedText style={styles.infoLink} numberOfLines={1}>{display.website}</ThemedText>
                    </Pressable>
                  </View>
                </View>
              )}
            </AnimatedView>
          ) : loadingProfile ? (
            <View style={styles.loadingRow}>
              <ThemedText style={styles.loadingText}>Chargement…</ThemedText>
            </View>
          ) : (
            <View style={styles.loadingRow}>
              <ThemedText style={styles.loadingText}>Profil en cours de configuration</ThemedText>
            </View>
          )}

          {/* ── Description ───────────────────────────────────────── */}
          {display?.desc && (
            <AnimatedView entering={FadeInDown.delay(180).springify()}>
              <ThemedText style={styles.sectionTitle}>À propos</ThemedText>
              <View style={styles.descCard}>
                <ThemedText style={styles.descText}>{display.desc}</ThemedText>
              </View>
            </AnimatedView>
          )}

          {/* ── Documents PDF (brochure, menu, tarifs) ─────────────── */}
          {id && !isNaN(parseInt(id, 10)) ? <PrestaDocumentsList userId={parseInt(id, 10)} /> : null}

          {/* ── Notes personnelles ─────────────────────────────────── */}
          <AnimatedView entering={FadeInDown.delay(220).springify()}>
            <ThemedText style={styles.sectionTitle}>Mes notes</ThemedText>
            <TextInput
              style={styles.notesInput}
              placeholder="Vos notes sur ce prestataire..."
              placeholderTextColor="#9A9C93"
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={4}
            />
          </AnimatedView>

        </View>
      </ScrollView>
      {/* ── Modal contribution mariage sécurisée ──────────────── */}
      <PayProviderModal
        visible={paymentModal}
        onClose={() => setPaymentModal(false)}
        providerId={id ?? ''}
        providerName={display?.nom ?? ''}
        providerCategory={apiRow?.categorie}
        defaultPrice={display?.prix}
      />
      {user?.accessToken && id ? (
        <ContactPrestataireModal
          visible={contactModal}
          onClose={() => setContactModal(false)}
          prestataireId={parseInt(id, 10)}
          prestataireNom={display?.nom ?? 'ce prestataire'}
          accessToken={user.accessToken}
        />
      ) : null}
      <BookingModal
        visible={bookingModal && isPartner === true}
        onClose={() => setBookingModal(false)}
        prestataireId={parseInt(id ?? '0', 10)}
        prestataireName={display?.nom ?? ''}
        accessToken={user?.accessToken}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.ivoire },

  // Header fixe (hors ScrollView) — paddingTop dynamique via insets
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: C.ivoire,
    zIndex: 20,
  },
  retourBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingRight: 8 },
  retourText: { color: C.saugeDark, fontSize: 15, fontWeight: '600' },
  homeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.saugePale,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hero
  heroWrap: {
    width: SCREEN_WIDTH,
    height: 280,
    backgroundColor: C.beige,
    overflow: 'hidden',
  },
  heroImage: { width: '100%', height: '100%' },
  heroSlide: { width: SCREEN_WIDTH, height: 280 },
  heroDots: {
    position: 'absolute', top: 12, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'center', gap: 5,
  },
  heroDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  heroDotOn: { backgroundColor: '#fff', width: 16 },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20,10,10,0.38)',
  },
  heroTextWrap: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 60,
  },
  heroAvatar: {
    width: 56, height: 56, borderRadius: 28,
    borderWidth: 2.5, borderColor: '#fff', marginBottom: 10,
    backgroundColor: C.beige,
  },
  heroTitle: { fontSize: 26, fontWeight: '800', color: '#fff', textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  heroTitleDark: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark, textAlign: 'center' },
  heroLocation: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  heroLocationText: { fontSize: 13, color: '#ffffffcc', fontWeight: '500' },
  heroPhotoCount: {
    position: 'absolute',
    bottom: 22,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroPhotoCountText: { fontSize: 12, color: '#fff', fontWeight: '700' },
  heroPlaceholder: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.beige,
    gap: 12,
  },

  // Content
  content: { padding: 20, gap: 20 },

  // Gallery
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: GALLERY_GAP, marginTop: 10 },
  galleryThumb: {
    width: GALLERY_TILE,
    height: GALLERY_TILE * 1.25,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: C.beige,
  },
  galleryThumbCover: { borderWidth: 2.5, borderColor: C.sauge },
  galleryImage: { width: '100%', height: '100%' },
  galleryVideoTile: { backgroundColor: '#5c5f57', alignItems: 'center', justifyContent: 'center' },
  galleryBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: 'rgba(107,113,80,0.8)',
  },
  galleryBadgeText: { fontSize: 9, color: '#fff', fontWeight: '700' },
  galleryCaption: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 6, paddingVertical: 4,
  },

  // Info card
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.saugePale,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 6,
  },
  priceText: { fontSize: 16, fontWeight: '800', color: C.saugeDark },
  infoCard: {
    backgroundColor: C.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 14,
    shadowColor: C.moka,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.saugePale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: { fontSize: 11, color: C.textLight, fontWeight: '600', marginBottom: 2 },
  infoText: { fontSize: 14, color: C.textDark, fontWeight: '500' },
  infoLink: { fontSize: 14, color: C.sauge, fontWeight: '600' },

  loadingRow: { alignItems: 'center', paddingVertical: 20 },
  loadingText: { color: C.textLight, fontSize: 14 },

  // Description
  sectionTitle: { fontSize: 15, fontWeight: '700', color: C.textDark, marginBottom: 10 },
  descCard: {
    backgroundColor: C.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
  },
  descText: { fontSize: 14, color: C.textMid, lineHeight: 22 },

  // Notes
  notesInput: {
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: RADIUS.lg,
    padding: 14,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
    backgroundColor: C.card,
    color: C.textDark,
  },

  // CTA
  partnerBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    marginTop: 6, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 99, backgroundColor: C.sauge,
  },
  partnerBadgeText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  messageBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: C.sauge, padding: 16, borderRadius: RADIUS.lg,
    shadowColor: C.sauge, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  ctaRow: { flexDirection: 'row', gap: 10 },
  ctaSoon: { opacity: 0.55 },
  notPartnerCard: {
    backgroundColor: C.card, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: C.border,
    padding: 16, gap: 8,
  },
  notPartnerHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  notPartnerTitle: { fontSize: 14, fontWeight: '700', color: C.textDark, flex: 1 },
  notPartnerText: { fontSize: 13, color: C.textMid, lineHeight: 19 },
  callBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginTop: 4, paddingVertical: 12, borderRadius: RADIUS.md,
    borderWidth: 1.5, borderColor: C.sauge, backgroundColor: C.saugePale,
  },
  bookingBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: C.saugePale,
    padding: 16,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: C.sauge,
  },
  bookingBtnText: { color: C.saugeDark, fontSize: 16, fontWeight: '700' },
  payBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: C.sauge,
    padding: 16,
    borderRadius: RADIUS.lg,
    shadowColor: C.sauge,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  payBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: C.moka,
    padding: 16,
    borderRadius: RADIUS.lg,
    shadowColor: C.moka,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  addBtnDone: { backgroundColor: C.textLight, shadowColor: C.textLight },
  addBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
