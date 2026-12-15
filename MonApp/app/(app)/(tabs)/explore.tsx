import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { ThumbImage, thumbUrlFor } from '@/components/thumb-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
  ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Svg, { Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from 'react-native-svg';

import { FeedVideo } from '@/components/feed-video';
import { posterUrlFor, VideoThumbnail } from '@/components/video-thumbnail';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/contexts/auth-context';
import { isTooLong, TOO_LONG_MESSAGE, VIDEO_PICK_OPTIONS } from '@/lib/video-pick';
import { useBoutique } from '@/contexts/boutique-context';
import { API_ENDPOINTS, SHARE_BASE_URL } from '@/constants/config';
import { uploadFile } from '@/services/auth/api';
import { EVENT_TYPES, eventConfig, type EventType } from '@/lib/event-type';
import { categoryDef, categoryLabel, normalizeCategory, PRESTA_CATEGORIES, prestaPhoto, type PrestaCategory } from '@/lib/presta-categories';
import { pruneSeen, rankFeed, recordSeen, type AuthorSeenMap, type SeenMap } from '@/lib/feed-ranking';

const { width: W, height: H } = Dimensions.get('window');

// ── Types ────────────────────────────────────────────────────────────────────

// Mêmes catégories que l'inscription prestataire et l'annuaire client
// (lib/presta-categories) : un reel tombe toujours dans la catégorie du
// prestataire qui l'a publié.
type MainCategory = 'tout' | PrestaCategory;

type SubCategory = 'robes' | 'accessoires' | 'tenue-soiree' | 'salle-mariage' | 'chabat' | 'henne';

type Comment = { id: string; author: string; text: string; time: string };

type ProviderProfile = {
  id: string;
  name: string;
  category: string;
  instagram?: string;
  description: string;
  location?: string;
  postsCount: number;
};

type Post = {
  id: string;
  photoId?: number;
  userId?: number;
  mediaUri?: string;
  mediaType?: 'image' | 'video';
  bgColor: string;
  bgEmoji: string;
  caption: string;
  category: Exclude<MainCategory, 'tout'>;
  subCategory?: SubCategory;
  author: string;
  /** Photo ronde du prestataire = sa photo de couverture (sinon avatar). */
  authorPhoto?: string;
  /** Nom de l'établissement, ville et note du prestataire (cartes Explore). */
  businessName?: string;
  city?: string;
  rating?: number;
  reviewsCount?: number;
  likes: number;
  isLiked: boolean;
  cardH: number;
  providerId?: string;
  comments: Comment[];
  /** Nombre de commentaires renvoyé par le serveur — affiché même quand la
   *  liste complète n'a pas encore été chargée (compteur toujours à jour). */
  commentCount?: number;
  createdAt?: string;
};

/** « à l'instant », « il y a 5 min »… pour que les nouveaux commentaires
 *  se distinguent immédiatement des anciens. */
function formatCommentTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// ── Demo providers ───────────────────────────────────────────────────────────
const DEMO_PROVIDERS: Record<string, ProviderProfile> = {
  p1: {
    id: 'p1', name: 'Sophie R.', category: 'fleuriste', instagram: 'sophie.fleurs',
    description: 'Fleuriste spécialisée en mariage depuis 10 ans. Créations sur mesure pour votre jour J.',
    location: 'Paris, 75', postsCount: 24,
  },
  p2: {
    id: 'p2', name: 'Léa M.', category: 'fleuriste', instagram: 'lea.deco.events',
    description: "Décoratrice d'intérieur & événements. Chaque mariage mérite d'être unique.",
    location: 'Lyon, 69', postsCount: 18,
  },
  p3: {
    id: 'p3', name: 'Tom V.', category: 'photo', instagram: 'tomv.photo',
    description: 'Photographe professionnel spécialisé en golden hour et instants de vie.',
    location: 'Nice, 06', postsCount: 47,
  },
  p4: {
    id: 'p4', name: 'Julie B.', category: 'traiteur', instagram: 'julieb_traiteur',
    description: 'Traiteur gastronomique casher & halal. Menus personnalisés avec produits locaux.',
    location: 'Marseille, 13', postsCount: 31,
  },
  p5: {
    id: 'p5', name: 'Emma D.', category: 'tenues', instagram: 'emmadress_couture',
    description: 'Créatrice de robes de mariée sur mesure. Chaque robe raconte une histoire.',
    location: 'Paris, 75', postsCount: 22,
  },
  p6: {
    id: 'p6', name: 'Marc L.', category: 'musique', instagram: 'marcl.jazz',
    description: 'Jazz quartet pour vos réceptions. Plus de 200 mariages animés.',
    location: 'Paris, 75', postsCount: 15,
  },
  p7: {
    id: 'p7', name: 'Clara N.', category: 'fleuriste', instagram: 'clara.events',
    description: 'Décoration florale et lumineuse. Spécialiste tables d\'honneur.',
    location: 'Bordeaux, 33', postsCount: 29,
  },
  p8: {
    id: 'p8', name: 'Alex P.', category: 'photo', instagram: 'alexp.mariage',
    description: 'Photographie de mariage — naturaliste et poétique.',
    location: 'Toulouse, 31', postsCount: 55,
  },
};

// ── Réels vides — les prestataires publieront leurs réalisations ─────────────
const DEMO: Post[] = [];

// ── Categories ───────────────────────────────────────────────────────────────
type IconName = keyof typeof Ionicons.glyphMap;

// Icônes au trait (pas d'emoji) : rendu homogène sur tous les téléphones.
const CATEGORIES: {
  key: MainCategory; label: string; icon: IconName;
  subcategories?: { key: SubCategory; label: string; icon: IconName }[];
}[] = [
  { key: 'tout', label: 'Tout', icon: 'sparkles-outline' },
  ...PRESTA_CATEGORIES.map((c) => ({ key: c.key as MainCategory, label: c.label, icon: c.icon })),
];

const catDef = (key: MainCategory) => CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[CATEGORIES.length - 1];

// Plus de couleurs vives par catégorie (fuchsia, magenta, bleu…) : badges et
// avatars des reels/publications restent dans la charte, en beige.
const CAT_BEIGE = '#EFE7DA';
const CAT_BEIGE_BORDER = '#E2D8C6';
const CAT_BEIGE_TEXT = '#5c5f57';


const FEED_CACHE_KEY = '@oheve:explore_feed_cache';
const AFFINITY_KEY = '@oheve:cat_affinity';

// ── Algorithme du feed : voir lib/feed-ranking.ts (affinité, engagement, récence,
// « déjà vu », lassitude et diversité des prestataires).
const SEEN_KEY = '@oheve:seen_posts';

// ── Provider Profile Modal ───────────────────────────────────────────────────
function ProviderModal({
  provider,
  posts,
  visible,
  onClose,
  onLike,
  onMessage,
}: {
  provider: ProviderProfile | null;
  posts: Post[];
  visible: boolean;
  onClose: () => void;
  onLike: (id: string) => void;
  onMessage?: (providerId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  if (!provider) return null;

  const providerPosts = posts.filter((p) => p.providerId === provider.id);
  const catColor = CAT_BEIGE;

  const handleInstagram = () => {
    if (provider.instagram) {
      Linking.openURL(`https://instagram.com/${provider.instagram}`).catch(() => {});
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[provStyles.root, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={provStyles.header}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="chevron-down" size={26} color="#343630" />
          </Pressable>
          <ThemedText style={provStyles.headerTitle}>Profil prestataire</ThemedText>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Profile block */}
          <View style={provStyles.profileBlock}>
            <View style={[provStyles.avatar, { backgroundColor: catColor }]}>
              <ThemedText style={provStyles.avatarTxt}>{provider.name[0]}</ThemedText>
            </View>
            <ThemedText style={provStyles.name}>{provider.name}</ThemedText>
            <View style={[provStyles.catBadge, { backgroundColor: catColor, borderColor: CAT_BEIGE_BORDER }]}>
              <ThemedText style={[provStyles.catBadgeTxt, { color: CAT_BEIGE_TEXT }]}>{categoryLabel(provider.category)}</ThemedText>
            </View>
            {provider.location && (
              <View style={provStyles.locationRow}>
                <Ionicons name="location-outline" size={13} color="#9A9C93" />
                <ThemedText style={provStyles.locationTxt}>{provider.location}</ThemedText>
              </View>
            )}
            <ThemedText style={provStyles.desc}>{provider.description}</ThemedText>

            {/* Stats */}
            <View style={provStyles.statsRow}>
              <View style={provStyles.stat}>
                <ThemedText style={provStyles.statNum}>{providerPosts.length}</ThemedText>
                <ThemedText style={provStyles.statLbl}>publications</ThemedText>
              </View>
              <View style={provStyles.statDivider} />
              <View style={provStyles.stat}>
                <ThemedText style={provStyles.statNum}>
                  {providerPosts.reduce((sum, p) => sum + p.likes, 0)}
                </ThemedText>
                <ThemedText style={provStyles.statLbl}>j'aimes</ThemedText>
              </View>
            </View>

            {/* Action buttons */}
            <View style={provStyles.actions}>
              {provider.instagram && (
                <Pressable style={[provStyles.actionBtn, { backgroundColor: '#929B83' }]} onPress={handleInstagram}>
                  <Ionicons name="logo-instagram" size={16} color="#fff" />
                  <ThemedText style={provStyles.actionBtnTxt}>Instagram</ThemedText>
                </Pressable>
              )}
              <Pressable
                style={provStyles.actionBtnOutline}
                onPress={() => { onClose(); onMessage?.(provider.id); }}
              >
                <Ionicons name="chatbubble-outline" size={16} color="#747E68" />
                <ThemedText style={[provStyles.actionBtnOutlineTxt, { color: '#747E68' }]}>Message</ThemedText>
              </Pressable>
            </View>
          </View>

          {/* Publications */}
          {providerPosts.length > 0 && (
            <View style={provStyles.postsSection}>
              <ThemedText style={provStyles.postsSectionTitle}>Publications</ThemedText>
              <View style={provStyles.postsGrid}>
                {providerPosts.map((p) => (
                  <View key={p.id} style={[provStyles.postThumb, { backgroundColor: p.bgColor }]}>
                    {p.mediaUri && p.mediaType === 'image' ? (
                      <ThumbImage source={{ uri: p.mediaUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                    ) : (
                      <Ionicons name={catDef(p.category).icon} size={28} color="#929B83" />
                    )}
                    <View style={provStyles.postThumbOverlay}>
                      <Ionicons name={p.isLiked ? 'heart' : 'heart-outline'} size={11} color="#fff" />
                      <ThemedText style={provStyles.postThumbLike}>{p.likes}</ThemedText>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          <View style={{ height: insets.bottom + 20 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const provStyles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f5f2ed',
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#343630' },
  profileBlock: { alignItems: 'center', paddingHorizontal: 24, paddingTop: 28, paddingBottom: 20, gap: 10 },
  avatar: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  avatarTxt: { color: CAT_BEIGE_TEXT, fontSize: 32, fontFamily: 'OheveSerif-Medium' },
  name: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: '#343630' },
  catBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 99, borderWidth: 1 },
  catBadgeTxt: { fontSize: 12, fontWeight: '700' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locationTxt: { fontSize: 13, color: '#9A9C93' },
  desc: { fontSize: 14, color: '#5c5f57', textAlign: 'center', lineHeight: 21 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 4 },
  stat: { alignItems: 'center', gap: 2 },
  statNum: { fontSize: 20, fontFamily: 'OheveSerif-Medium', color: '#343630' },
  statLbl: { fontSize: 12, color: '#9A9C93' },
  statDivider: { width: 1, height: 28, backgroundColor: '#ece8e0' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 6, width: '100%' },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 11, borderRadius: 12,
  },
  actionBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
  actionBtnOutline: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: '#ece8e0',
  },
  actionBtnOutlineTxt: { fontWeight: '700', fontSize: 14 },
  postsSection: { paddingHorizontal: 16, paddingTop: 8 },
  postsSectionTitle: { fontSize: 16, fontWeight: '700', color: '#343630', marginBottom: 10 },
  postsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  postThumb: {
    width: (W - 40) / 3, height: (W - 40) / 3,
    borderRadius: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  postThumbEmoji: { fontSize: 30 },
  postThumbOverlay: {
    position: 'absolute', bottom: 4, right: 6,
    flexDirection: 'row', alignItems: 'center', gap: 2,
  },
  postThumbLike: { color: '#fff', fontSize: 10, fontWeight: '700' },
});

// ── Comment Sheet ────────────────────────────────────────────────────────────
function CommentSheet({
  post,
  visible,
  onClose,
  onAddComment,
}: {
  post: Post | null;
  visible: boolean;
  onClose: () => void;
  onAddComment: (postId: string, text: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const listRef = useRef<ScrollView>(null);

  const submit = () => {
    if (!post || !text.trim()) return;
    onAddComment(post.id, text.trim());
    setText('');
  };

  const count = post?.commentCount ?? post?.comments.length ?? 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={cmtStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={cmtStyles.sheet}>
          <View style={cmtStyles.handle} />
          <ThemedText style={cmtStyles.title}>
            {count > 0 ? `Commentaires (${count})` : 'Commentaires'}
          </ThemedText>

          <ScrollView
            ref={listRef}
            style={cmtStyles.list}
            showsVerticalScrollIndicator={false}
            // Un nouveau commentaire (le mien ou celui d'un autre client arrivé
            // en direct) fait défiler la liste jusqu'en bas.
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          >
            {post?.comments.length === 0 && (
              <ThemedText style={cmtStyles.empty}>Aucun commentaire. Sois le premier !</ThemedText>
            )}
            {post?.comments.map((c) => (
              <View key={c.id} style={cmtStyles.cmtRow}>
                <View style={cmtStyles.cmtAvatar}>
                  <ThemedText style={cmtStyles.cmtAvatarTxt}>{c.author[0]}</ThemedText>
                </View>
                <View style={cmtStyles.cmtBody}>
                  <View style={cmtStyles.cmtHeader}>
                    <ThemedText style={cmtStyles.cmtAuthor}>{c.author}</ThemedText>
                    <ThemedText style={cmtStyles.cmtTime}>{c.time}</ThemedText>
                  </View>
                  <ThemedText style={cmtStyles.cmtText}>{c.text}</ThemedText>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={[cmtStyles.inputRow, { paddingBottom: insets.bottom + 8 }]}>
            <TextInput
              style={cmtStyles.input}
              value={text}
              onChangeText={setText}
              placeholder="Ajouter un commentaire..."
              placeholderTextColor="#9A9C93"
              returnKeyType="send"
              onSubmitEditing={submit}
            />
            <Pressable
              style={[cmtStyles.sendBtn, !text.trim() && { opacity: 0.4 }]}
              onPress={submit}
              disabled={!text.trim()}
            >
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const cmtStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    maxHeight: H * 0.7, paddingHorizontal: 16, paddingTop: 12,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#ece8e0', alignSelf: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#343630', marginBottom: 12 },
  list: { maxHeight: H * 0.45 },
  empty: { color: '#9A9C93', textAlign: 'center', paddingVertical: 24, fontSize: 14 },
  cmtRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  cmtAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#929B83', alignItems: 'center', justifyContent: 'center' },
  cmtAvatarTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },
  cmtBody: { flex: 1, gap: 2 },
  cmtHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cmtAuthor: { fontSize: 13, fontWeight: '700', color: '#343630' },
  cmtTime: { fontSize: 11, color: '#9A9C93' },
  cmtText: { fontSize: 14, color: '#5c5f57', lineHeight: 20 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f5f2ed' },
  input: {
    flex: 1, height: 42, borderWidth: 1.5, borderColor: '#ece8e0', borderRadius: 21,
    paddingHorizontal: 14, fontSize: 14, color: '#343630', backgroundColor: '#fcfbf9',
  },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#929B83', alignItems: 'center', justifyContent: 'center' },
});

// ── Reel Card ────────────────────────────────────────────────────────────────
function ReelCardBase({
  post,
  reelH,
  isActive,
  onLike,
  onComment,
  onShare,
  onOpenProvider,
}: {
  post: Post;
  reelH: number;
  isActive: boolean;
  onLike: (id: string) => void;
  onComment: (post: Post) => void;
  onShare: (post: Post) => void;
  onOpenProvider: (providerId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const catColor = CAT_BEIGE;

  return (
    <View style={[reelStyles.card, { width: W, height: reelH }]}>
      {post.mediaUri && post.mediaType === 'video' ? (
        <FeedVideo
          uri={post.mediaUri}
          isActive={isActive}
          showSoundToggle
          sharedSound
          // Sous le bouton de fermeture (lui-même sous l'encoche) : avant, le
          // bouton son était caché derrière et impossible à toucher.
          soundToggleTop={insets.top + 64}
          startMuted={false}
          contentFit="auto"
          posterUri={posterUrlFor(post.mediaUri) ?? undefined}
          style={StyleSheet.absoluteFill}
        />
      ) : post.mediaUri ? (
        // Photo HD ; la miniature (déjà en cache depuis la grille) s'affiche
        // tout de suite → plus d'écran noir pendant le chargement au défilement.
        <Image
          source={{ uri: post.mediaUri }}
          placeholder={thumbUrlFor(post.mediaUri) ? { uri: thumbUrlFor(post.mediaUri)! } : undefined}
          placeholderContentFit="cover"
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={120}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: post.bgColor, alignItems: 'center', justifyContent: 'center' }]}>
          <Ionicons name={catDef(post.category).icon} size={80} color="#929B83" />
        </View>
      )}
      {/* Dégradés haut et bas (comme Instagram) : le texte reste lisible sans
          assombrir toute la vidéo (avant : voile noir uniforme à 22 %). */}
      <Svg style={reelStyles.shadeTop} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <SvgLinearGradient id="reelTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity="0.3" />
            <Stop offset="1" stopColor="#000" stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#reelTop)" />
      </Svg>
      <Svg style={reelStyles.shadeBottom} width="100%" height="100%" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <SvgLinearGradient id="reelBot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity="0" />
            <Stop offset="0.45" stopColor="#000" stopOpacity="0.08" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.5" />
          </SvgLinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#reelBot)" />
      </Svg>

      {/* Category badge */}
      <View style={[reelStyles.catBadge, { top: insets.top + 56, backgroundColor: catColor }]}>
        <ThemedText style={reelStyles.catBadgeTxt}>{categoryLabel(post.category)}</ThemedText>
      </View>

      {/* Right actions */}
      <View style={[reelStyles.rightCol, { bottom: REEL_BOTTOM }]}>
        <Pressable style={reelStyles.actionBtn} onPress={() => onLike(post.id)} hitSlop={12}>
          <Ionicons name={post.isLiked ? 'heart' : 'heart-outline'} size={31} color={post.isLiked ? '#f43f5e' : '#fff'} style={reelStyles.iconShadow} />
          <ThemedText style={reelStyles.actionCount}>{post.likes}</ThemedText>
        </Pressable>
        <Pressable style={reelStyles.actionBtn} onPress={() => onComment(post)} hitSlop={12}>
          <Ionicons name="chatbubble-outline" size={27} color="#fff" style={reelStyles.iconShadow} />
          <ThemedText style={reelStyles.actionCount}>
            {(post.commentCount ?? post.comments.length) || 'Commenter'}
          </ThemedText>
        </Pressable>
        <Pressable style={reelStyles.actionBtn} onPress={() => onShare(post)} hitSlop={12}>
          <Ionicons name="paper-plane-outline" size={27} color="#fff" style={reelStyles.iconShadow} />
          <ThemedText style={reelStyles.actionCount}>Partager</ThemedText>
        </Pressable>
      </View>

      {/* Bottom info — author + caption, tappable to open provider */}
      <Pressable
        style={[reelStyles.bottomInfo, { bottom: REEL_BOTTOM }]}
        onPress={() => {
          if (post.userId) router.push(`/(app)/providers/${post.userId}` as never);
          else if (post.providerId) onOpenProvider(post.providerId);
        }}
        hitSlop={8}
      >
        <View style={reelStyles.authorRow}>
          <View style={[reelStyles.avatar, { backgroundColor: catColor }]}>
            {post.authorPhoto ? (
              <ThumbImage source={{ uri: post.authorPhoto }} style={reelStyles.avatarImg} contentFit="cover" />
            ) : (
              <ThemedText style={reelStyles.avatarTxt}>{post.author[0]}</ThemedText>
            )}
          </View>
          <ThemedText style={reelStyles.author} numberOfLines={1}>{post.businessName || post.author}</ThemedText>
          {post.providerId && (
            <View style={reelStyles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={14} color="#929B83" />
            </View>
          )}
        </View>
        <ThemedText style={reelStyles.caption} numberOfLines={2}>{post.caption}</ThemedText>
      </Pressable>
    </View>
  );
}

/**
 * Sans mémo, le moindre changement d'état de l'écran (scroll = nouveau reel
 * actif, like, arrivée d'un commentaire, rafraîchissement du feed) re-rendait
 * TOUTES les cartes montées, vidéos comprises → saccades au défilement.
 * On ne re-rend une carte que si ce qu'elle affiche a réellement changé.
 */
const ReelCard = memo(ReelCardBase, (a, b) =>
  a.post.id === b.post.id &&
  a.isActive === b.isActive &&
  a.reelH === b.reelH &&
  a.post.isLiked === b.post.isLiked &&
  a.post.likes === b.post.likes &&
  a.post.mediaUri === b.post.mediaUri &&
  (a.post.commentCount ?? a.post.comments.length) === (b.post.commentCount ?? b.post.comments.length),
);

// Ombre portée du texte/icônes posés sur la vidéo (lisible sur fond clair,
// identique iOS/Android).
const TXT_SHADOW = {
  textShadowColor: 'rgba(0,0,0,0.55)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 4,
} as const;
const REEL_BOTTOM = 22;

const reelStyles = StyleSheet.create({
  card: { position: 'relative', backgroundColor: '#000', overflow: 'hidden' },
  bigEmoji: { fontSize: 96 },
  shadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 130, width: '100%' },
  shadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 240, width: '100%' },
  iconShadow: TXT_SHADOW,
  catBadge: {
    position: 'absolute', left: 16,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99,
  },
  catBadgeTxt: { color: CAT_BEIGE_TEXT, fontSize: 12, fontWeight: '700' },
  videoBg: { backgroundColor: '#1f2937', alignItems: 'center', justifyContent: 'center' },
  rightCol: { position: 'absolute', right: 16, alignItems: 'center', gap: 20 },
  actionBtn: { alignItems: 'center', gap: 4 },
  actionCount: { color: '#fff', fontSize: 12, fontWeight: '600', ...TXT_SHADOW },
  bottomInfo: { position: 'absolute', left: 16, right: 84, gap: 8 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%' },
  avatarTxt: { color: CAT_BEIGE_TEXT, fontWeight: '700', fontSize: 14 },
  author: { color: '#fff', fontWeight: '700', fontSize: 15, flexShrink: 1, ...TXT_SHADOW },
  verifiedBadge: { backgroundColor: '#fff', borderRadius: 10, padding: 1 },
  caption: { color: '#fff', fontSize: 14, lineHeight: 20, fontWeight: '500', ...TXT_SHADOW },
});

// ── Grid Card ────────────────────────────────────────────────────────────────
// Grille façon Instagram : 2 tuiles par ligne collées (fin liseré), format
// portrait, l'image prend toute la place. Seuls le nom du prestataire et la
// ville apparaissent en petit ; les likes se voient en ouvrant la publication.
// Une vidéo est signalée par une petite icône en haut à droite.
const GRID_GAP = 2;
const CARD_W = (W - GRID_GAP) / 2;
const CARD_H = Math.round(CARD_W * 1.4);

const GridCard = memo(function GridCard({
  post,
  onOpen,
}: {
  post: Post;
  onOpen: (id: string) => void;
}) {
  const title = post.businessName || post.author;
  const isVideo = post.mediaType === 'video';
  return (
    <Pressable style={gridStyles.card} onPress={() => onOpen(post.id)} accessibilityLabel={title}>
      {post.mediaUri && isVideo ? (
        <VideoThumbnail uri={post.mediaUri} iconSize={0} style={StyleSheet.absoluteFill} />
      ) : post.mediaUri ? (
        <ThumbImage source={{ uri: post.mediaUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <View style={[StyleSheet.absoluteFill, gridStyles.placeholder]}>
          <Ionicons name={catDef(post.category).icon} size={40} color="#929B83" />
        </View>
      )}

      {/* Léger dégradé bas, juste assez pour lire le petit texte */}
      <Svg style={gridStyles.shade} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <SvgLinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1f1d18" stopOpacity="0" />
            <Stop offset="0.75" stopColor="#1f1d18" stopOpacity="0" />
            <Stop offset="1" stopColor="#1f1d18" stopOpacity="0.55" />
          </SvgLinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#shade)" />
      </Svg>

      {isVideo && (
        <View style={gridStyles.videoBadge} accessibilityLabel="Vidéo">
          <Ionicons name="play" size={18} color="#fff" style={gridStyles.videoIcon} />
        </View>
      )}

      <View style={gridStyles.bottom}>
        <ThemedText style={gridStyles.title} numberOfLines={1}>{title}</ThemedText>
        {!!post.city && (
          <View style={gridStyles.cityRow}>
            <Ionicons name="location-sharp" size={9} color="rgba(255,255,255,0.85)" />
            <ThemedText style={gridStyles.sub} numberOfLines={1}>{post.city}</ThemedText>
          </View>
        )}
      </View>
    </Pressable>
  );
});

const gridStyles = StyleSheet.create({
  card: {
    width: CARD_W, height: CARD_H, overflow: 'hidden',
    marginBottom: GRID_GAP, backgroundColor: '#EFEBE3',
  },
  placeholder: { backgroundColor: '#F3EFE7', alignItems: 'center', justifyContent: 'center' },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  videoBadge: { position: 'absolute', top: 8, right: 8 },
  videoIcon: { textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  bottom: { position: 'absolute', left: 8, right: 8, bottom: 6 },
  title: {
    color: '#fff', fontSize: 11, fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 },
  },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sub: {
    color: 'rgba(255,255,255,0.88)', fontSize: 10, flexShrink: 1,
    textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 },
  },
});

// ── Post Detail Modal ────────────────────────────────────────────────────────
function PostDetailModal({
  post,
  visible,
  onClose,
  onLike,
  onComment,
  onShare,
  onOpenProvider,
}: {
  post: Post | null;
  visible: boolean;
  onClose: () => void;
  onLike: (id: string) => void;
  onComment: (post: Post) => void;
  onShare: (post: Post) => void;
  onOpenProvider: (providerId: string) => void;
}) {
  if (!post) return null;
  const catColor = CAT_BEIGE;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={detailStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={detailStyles.card}>
          {/* Media */}
          <View style={[detailStyles.media, { backgroundColor: post.bgColor }]}>
            {post.mediaUri && post.mediaType === 'image' ? (
              <Image source={{ uri: post.mediaUri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            ) : post.mediaUri && post.mediaType === 'video' ? (
              <FeedVideo
                uri={post.mediaUri}
                nativeControls
                startMuted={false}
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <Ionicons name={catDef(post.category).icon} size={72} color="#929B83" />
            )}
            <View style={[detailStyles.catChip, { backgroundColor: catColor }]}>
              <ThemedText style={detailStyles.catChipTxt}>{categoryLabel(post.category)}</ThemedText>
            </View>
          </View>

          {/* Body */}
          <View style={detailStyles.body}>
            {/* Author row — tappable to open provider profile */}
            <Pressable
              style={detailStyles.authorRow}
              onPress={() => {
                if (post.userId) {
                  onClose();
                  router.push(`/(app)/providers/${post.userId}` as never);
                } else if (post.providerId) {
                  onClose();
                  onOpenProvider(post.providerId);
                }
              }}
              disabled={!post.userId && !post.providerId}
            >
              <View style={[detailStyles.avatar, { backgroundColor: catColor }]}>
                {post.authorPhoto ? (
                  <ThumbImage source={{ uri: post.authorPhoto }} style={detailStyles.avatarImg} contentFit="cover" />
                ) : (
                  <ThemedText style={detailStyles.avatarTxt}>{post.author[0]}</ThemedText>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={detailStyles.authorName}>{post.author}</ThemedText>
                {(post.userId || post.providerId) && (
                  <ThemedText style={detailStyles.providerHint}>Voir le profil prestataire →</ThemedText>
                )}
              </View>
              {(post.userId || post.providerId) && (
                <Ionicons name="chevron-forward" size={16} color="#9A9C93" />
              )}
            </Pressable>

            <ThemedText style={detailStyles.caption}>{post.caption}</ThemedText>

            {/* Actions row */}
            <View style={detailStyles.actionsRow}>
              <Pressable style={detailStyles.actionBtn} onPress={() => onLike(post.id)}>
                <Ionicons name={post.isLiked ? 'heart' : 'heart-outline'} size={20} color={post.isLiked ? '#f43f5e' : '#5c5f57'} />
                <ThemedText style={detailStyles.actionTxt}>{post.likes} j'aimes</ThemedText>
              </Pressable>
              <Pressable style={detailStyles.actionBtn} onPress={() => { onClose(); onComment(post); }}>
                <Ionicons name="chatbubble-outline" size={18} color="#5c5f57" />
                <ThemedText style={detailStyles.actionTxt}>
                  {post.commentCount ?? post.comments.length} commentaires
                </ThemedText>
              </Pressable>
              <Pressable style={detailStyles.actionBtn} onPress={() => onShare(post)}>
                <Ionicons name="share-social-outline" size={18} color="#5c5f57" />
                <ThemedText style={detailStyles.actionTxt}>Partager</ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const detailStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.5)' },
  card: { width: '100%', maxWidth: 420, borderRadius: 20, overflow: 'hidden', backgroundColor: '#fff' },
  media: { height: 240, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  videoBg: { flex: 1, width: '100%', backgroundColor: '#5c5f57', alignItems: 'center', justifyContent: 'center', gap: 10 },
  videoTxt: { color: '#fff', fontWeight: '700' },
  emoji: { fontSize: 88 },
  catChip: { position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  catChipTxt: { color: CAT_BEIGE_TEXT, fontSize: 11, fontWeight: '700' },
  body: { padding: 14, gap: 10 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImg: { width: '100%', height: '100%' },
  avatarTxt: { color: CAT_BEIGE_TEXT, fontWeight: '700', fontSize: 15 },
  authorName: { fontSize: 14, fontWeight: '700', color: '#343630' },
  providerHint: { fontSize: 11, color: '#929B83', marginTop: 1 },
  caption: { fontSize: 15, fontWeight: '500', color: '#1f2937', lineHeight: 22 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#f5f2ed', paddingTop: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionTxt: { fontSize: 12, color: '#5c5f57', fontWeight: '600' },
});

// ── Create Post Modal (prestataire only) ────────────────────────────────────
function CreatePostModal({
  visible,
  publishing,
  onClose,
  onPublish,
}: {
  visible: boolean;
  publishing: boolean;
  onClose: () => void;
  onPublish: (caption: string, category: Exclude<MainCategory, 'tout'>, subCategory?: SubCategory, mediaUri?: string, mediaType?: 'image' | 'video') => void;
}) {
  const [newCaption, setNewCaption] = useState('');
  const [newCategory, setNewCategory] = useState<Exclude<MainCategory, 'tout'>>('autre');
  const [newSubCategory, setNewSubCategory] = useState<SubCategory | undefined>();
  const [newMediaUri, setNewMediaUri] = useState<string | undefined>();
  const [newMediaType, setNewMediaType] = useState<'image' | 'video' | undefined>();

  // Champs remis à zéro à chaque ouverture — mais conservés si la publication
  // échoue (le modal reste ouvert, l'utilisateur ne perd pas sa saisie).
  useEffect(() => {
    if (visible) {
      setNewCaption('');
      setNewCategory('autre');
      setNewSubCategory(undefined);
      setNewMediaUri(undefined);
      setNewMediaType(undefined);
    }
  }, [visible]);


  const handlePickMedia = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.8,
      // Vidéos jusqu'à 2 min, réencodées en 720p par l'iPhone avant l'envoi.
      ...VIDEO_PICK_OPTIONS,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0] && isTooLong(result.assets[0])) {
      Alert.alert('Vidéo ignorée', TOO_LONG_MESSAGE);
      return;
    }
    if (!result.canceled && result.assets[0]) {
      setNewMediaUri(result.assets[0].uri);
      setNewMediaType(result.assets[0].type === 'video' ? 'video' : 'image');
    }
  };

  const handlePublish = () => {
    // publishing : upload déjà en cours (vidéo = plusieurs secondes) — un 2e tap
    // relançait un envoi complet → publications en double/triple.
    if (!newCaption.trim() || publishing) return;
    onPublish(newCaption.trim(), newCategory, newSubCategory, newMediaUri, newMediaType);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={createStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ width: '100%' }}>
          <ScrollView contentContainerStyle={createStyles.sheet} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={createStyles.handle} />
            <ThemedText style={createStyles.title}>Nouvelle publication</ThemedText>

            {/* Media picker */}
            <Pressable style={createStyles.mediaPicker} onPress={handlePickMedia}>
              {newMediaUri && newMediaType === 'video' ? (
                <VideoThumbnail uri={newMediaUri} iconSize={40} style={{ flex: 1 }} />
              ) : newMediaUri ? (
                <Image source={{ uri: newMediaUri }} style={createStyles.mediaPreview} contentFit="cover" />
              ) : (
                <View style={createStyles.mediaPickerEmpty}>
                  <Ionicons name="images-outline" size={36} color="#a78bfa" />
                  <ThemedText style={createStyles.mediaPickerTxt}>Ajouter une photo ou vidéo</ThemedText>
                  <ThemedText style={createStyles.mediaPickerSub}>Appuie pour choisir depuis ta galerie</ThemedText>
                </View>
              )}
            </Pressable>

            {/* Caption */}
            <ThemedText style={createStyles.fieldLabel}>Description</ThemedText>
            <TextInput
              style={createStyles.captionInput}
              value={newCaption}
              onChangeText={setNewCaption}
              placeholder="Décris ton offre, ton inspiration..."
              placeholderTextColor="#9A9C93"
              multiline
              numberOfLines={3}
            />

            {/* Pas de choix de catégorie ici : la publication est rangée
                automatiquement dans la catégorie du profil prestataire. */}
            <ThemedText style={createStyles.fieldLabel}>
              Ta publication apparaîtra dans ta catégorie de prestataire.
            </ThemedText>

            <View style={createStyles.actions}>
              <Pressable style={createStyles.btnCancel} onPress={onClose}>
                <ThemedText style={createStyles.btnCancelTxt}>Annuler</ThemedText>
              </Pressable>
              <Pressable
                style={[createStyles.btnPublish, (!newCaption.trim() || publishing) && { opacity: 0.4 }]}
                onPress={handlePublish}
                disabled={!newCaption.trim() || publishing}
              >
                {publishing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="send-outline" size={16} color="#fff" />
                )}
                <ThemedText style={createStyles.btnPublishTxt}>
                  {publishing ? 'Envoi en cours…' : 'Publier'}
                </ThemedText>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const createStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 40, gap: 0,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#ece8e0', alignSelf: 'center', marginBottom: 14 },
  title: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: '#343630', marginBottom: 16 },
  mediaPicker: { height: 180, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: '#f5f2ed', borderStyle: 'dashed', marginBottom: 16 },
  mediaPickerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#faf8ff', gap: 6 },
  mediaPickerTxt: { fontSize: 15, fontWeight: '700', color: '#929B83' },
  mediaPickerSub: { fontSize: 12, color: '#a78bfa' },
  mediaPreview: { width: '100%', height: '100%' },
  mediaPreviewVideoBg: { flex: 1, backgroundColor: '#5c5f57', alignItems: 'center', justifyContent: 'center', gap: 8 },
  mediaPreviewVideoTxt: { color: '#fff', fontWeight: '700' },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: '#5c5f57', marginBottom: 8 },
  captionInput: {
    borderWidth: 1.5, borderColor: '#ece8e0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 15, color: '#343630', backgroundColor: '#fcfbf9',
    textAlignVertical: 'top', minHeight: 90, marginBottom: 14,
  },
  chipRow: { flexDirection: 'row', gap: 8, paddingBottom: 16 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 9,
    borderRadius: 99, borderWidth: 1.5, borderColor: '#ece8e0', backgroundColor: '#fcfbf9',
  },
  chipEmoji: { fontSize: 14 },
  chipLbl: { fontSize: 12, fontWeight: '600', color: '#5c5f57' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btnCancel: { flex: 1, borderWidth: 1.5, borderColor: '#ece8e0', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnCancelTxt: { color: '#5c5f57', fontWeight: '700', fontSize: 15 },
  btnPublish: {
    flex: 1, backgroundColor: '#929B83', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', gap: 6,
  },
  btnPublishTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },
});

// ── Main Screen ──────────────────────────────────────────────────────────────
export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isPrestataire = user?.role === 'prestataire' || user?.role === 'admin';
  // ── Fête affichée dans les reels (Mariage, Bar Mitsva, Brit Mila…) ────────
  // Un particulier démarre sur SA fête ; il peut ensuite en choisir une autre
  // ou « Toutes ». Prestataires et admins voient toutes les fêtes par défaut.
  const accountEvent: EventType | 'all' | null = !user
    ? null
    : user.role !== 'client'
      ? 'all'
      : user.event_type && (EVENT_TYPES as string[]).includes(user.event_type)
        ? (user.event_type as EventType)
        : 'mariage';
  // Fête choisie à la main (null = celle du compte, connue dès qu'il est chargé).
  const [pickedEvent, setPickedEvent] = useState<EventType | 'all' | null>(null);
  const eventFilter: EventType | 'all' = pickedEvent ?? accountEvent ?? 'all';
  const pickEvent = useCallback((e: EventType | 'all') => setPickedEvent(e), []);
  const feedUrl = `${API_ENDPOINTS.prestataireFeed}?event_type=${eventFilter}`;
  // Réponse arrivée en retard pour une autre fête → ignorée (sinon elle
  // écraserait les reels de la fête choisie entre-temps).
  const feedUrlRef = useRef(feedUrl);
  feedUrlRef.current = feedUrl;
  const { reels: boutiqueReels, toggleReelLike, recordReelView } = useBoutique();
  const [posts, setPosts] = useState<Post[]>(DEMO);
  // Tant que le fil n'est pas arrivé, on n'affiche JAMAIS « Aucune réalisation »
  // (le client croyait l'app vide à chaque ouverture) : chargement, puis
  // contenu, ou message d'erreur avec « Réessayer ».
  const [feedStatus, setFeedStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const feedRetryRef = useRef(0);
  const feedRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Dernière version de loadFeed (pour les nouvelles tentatives différées).
  const loadFeedRef = useRef<() => void>(() => {});
  useEffect(() => () => { if (feedRetryTimer.current) clearTimeout(feedRetryTimer.current); }, []);
  const [category, setCategory] = useState<MainCategory>('tout');
  const [search, setSearch] = useState('');
  const [subCategory, setSubCategory] = useState<SubCategory | null>(null);
  const [mode, setMode] = useState<'grid' | 'reels'>('grid');

  const [createModal, setCreateModal] = useState(false);
  const [publishing, setPublishing] = useState(false);
  // Verrou synchrone anti double-tap : l'état React est asynchrone, deux taps
  // rapprochés sur « Publier » passaient tous les deux → publication en double.
  const publishingRef = useRef(false);
  const [openedPostId, setOpenedPostId] = useState<string | null>(null);

  // ── Affinité par catégorie (algo du feed) ─────────────────────────────────
  const affinityRef = useRef<Record<string, number>>({});
  useEffect(() => {
    AsyncStorage.getItem(AFFINITY_KEY)
      .then((raw) => {
        if (!raw) return;
        try { affinityRef.current = JSON.parse(raw) as Record<string, number>; } catch { /* ignore */ }
      })
      .catch(() => {});
  }, []);
  // ── Posts déjà vus (algo du feed) : ce qui a été regardé descend dans le fil ──
  const seenRef = useRef<{ seen: SeenMap; authorSeen: AuthorSeenMap }>({ seen: {}, authorSeen: {} });
  const seenSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const v = JSON.parse(raw) as { seen?: SeenMap; authorSeen?: AuthorSeenMap };
          seenRef.current = { seen: v.seen ?? {}, authorSeen: v.authorSeen ?? {} };
          pruneSeen(seenRef.current.seen, seenRef.current.authorSeen);
        } catch { /* ignore */ }
      })
      .catch(() => {});
    return () => { if (seenSaveTimer.current) clearTimeout(seenSaveTimer.current); };
  }, []);
  const markSeen = useCallback((post: Post | undefined) => {
    if (!post || !post.id.startsWith('feed-')) return;
    recordSeen(seenRef.current.seen, seenRef.current.authorSeen, post);
    // Écriture groupée (on fait défiler vite les reels).
    if (seenSaveTimer.current) clearTimeout(seenSaveTimer.current);
    seenSaveTimer.current = setTimeout(() => {
      pruneSeen(seenRef.current.seen, seenRef.current.authorSeen);
      AsyncStorage.setItem(SEEN_KEY, JSON.stringify(seenRef.current)).catch(() => {});
    }, 1500);
  }, []);
  const bumpAffinity = useCallback((cat: string, weight: number) => {
    const a = affinityRef.current;
    a[cat] = (a[cat] ?? 0) + weight;
    AsyncStorage.setItem(AFFINITY_KEY, JSON.stringify(a)).catch(() => {});
  }, []);
  const [commentPost, setCommentPost] = useState<Post | null>(null);
  const [commentVisible, setCommentVisible] = useState(false);
  const [providerModal, setProviderModal] = useState<string | null>(null);

  const viewRef = useRef<FlatList>(null);
  // Reel actuellement visible : seule sa vidéo joue (les autres sont en pause).
  // Mémorisé avec les filtres du moment : s'ils changent, la liste repart du
  // premier reel (voir activeReelId plus bas).
  const [activeReel, setActiveReel] = useState<{ key: string; id: string } | null>(null);
  // Onglet quitté (Accueil, Profil…) : la vidéo et son son s'arrêtent.
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(useCallback(() => {
    setIsFocused(true);
    return () => setIsFocused(false);
  }, []));
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 });
  const onViewableItemsChanged = useRef((info: { viewableItems: ViewToken[] }) => {
    // Le reel actif est calculé au défilement (onReelsScroll), pas ici : la
    // visibilité n'est connue qu'en fin d'animation et passe parfois par une
    // liste vide, ce qui relançait brièvement le 1er reel.
    info.viewableItems.forEach(({ item }) => {
      const post = item as Post;
      if (post?.id?.startsWith('boutique-')) {
        recordReelView(post.id.replace('boutique-', ''));
      }
    });
  });


  // ── Applique les feedPosts en fusionnant avec l'état existant et met en cache ─
  const applyFeedPosts = useCallback((feedPosts: Post[]) => {
    setPosts((prev) => {
      const existingComments = new Map(
        prev.filter((p) => p.id.startsWith('feed-')).map((p) => [p.id, p.comments])
      );
      const withoutFeed = prev.filter((post) => !post.id.startsWith('feed-'));
      const merged = feedPosts.map((p) => {
        const comments = existingComments.get(p.id) ?? [];
        return {
          ...p,
          comments,
          // Le serveur fait foi, mais on ne redescend jamais sous le nombre de
          // commentaires déjà affichés (le mien vient peut-être d'être posté).
          commentCount: Math.max(p.commentCount ?? 0, comments.length),
        };
      });
      // Mettre à jour le cache (sans les commentaires locaux)
      AsyncStorage.setItem(FEED_CACHE_KEY, JSON.stringify(feedPosts)).catch(() => {});
      return [...merged, ...withoutFeed];
    });
  }, []);

  // ── Charger le cache au démarrage pour que les réels ne disparaissent pas ──
  useEffect(() => {
    AsyncStorage.getItem(FEED_CACHE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const cached = JSON.parse(raw) as Post[];
          if (Array.isArray(cached) && cached.length > 0) {
            setFeedStatus('ready');
            setPosts((prev) => {
              const withoutFeed = prev.filter((p) => !p.id.startsWith('feed-'));
              return [...cached, ...withoutFeed];
            });
          }
        } catch { /* ignore */ }
      })
      .catch(() => {});
  }, []);

  // ── Fetch portfolio photos de tous les prestataires (rechargé à chaque focus) ─
  const loadFeed = useCallback(() => {
    const headers: Record<string, string> = {};
    if (user?.accessToken) headers['Authorization'] = `Bearer ${user.accessToken}`;
    // Compte pas encore chargé : on attend de connaître sa fête.
    if (!accountEvent) return;
    const url = feedUrl;
    // Délai max : à l'ouverture le réseau n'est parfois pas encore prêt et une
    // requête bloquée laissait le fil vide indéfiniment.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const failed = () => {
      if (feedUrlRef.current !== url) return;
      setFeedStatus((st) => (st === 'ready' ? st : 'error'));
      // Nouvelle tentative automatique (3 max, espacées), sans action du client.
      if (feedRetryRef.current < 3) {
        feedRetryRef.current += 1;
        if (feedRetryTimer.current) clearTimeout(feedRetryTimer.current);
        feedRetryTimer.current = setTimeout(() => loadFeedRef.current(), 2000 * feedRetryRef.current);
      }
    };
    fetch(url, { headers, signal: ctrl.signal })
      .then((r) => r.json())
      .then((json) => {
        clearTimeout(timer);
        if (!json?.success || !Array.isArray(json.data)) { failed(); return; }
        if (feedUrlRef.current !== url) return;
        feedRetryRef.current = 0;
        setFeedStatus('ready');
        const feedPosts: Post[] = json.data.map((p: {
          id: number; url: string; is_cover: boolean; created_at: string;
          user_id: number; business_name: string; category: string; prenom: string; nom: string;
          like_count: number; comment_count: number; liked_by_me: boolean; caption?: string | null;
          media_type?: string; location_city?: string | null; rating?: number | null; reviews_count?: number | null;
          cover_url?: string | null; avatar_url?: string | null;
        }) => ({
          id: `feed-${p.id}`,
          photoId: p.id,
          userId: p.user_id,
          mediaUri: p.url,
          mediaType: (p.media_type === 'video' ? 'video' : 'image') as 'image' | 'video',
          // Priorité à la description saisie par le prestataire lors de l'ajout ;
          // à défaut, on affiche le nom de l'établissement.
          caption: (p.caption && p.caption.trim()) || p.business_name || [p.prenom, p.nom].filter(Boolean).join(' '),
          category: normalizeCategory(p.category),
          author: `${p.prenom} ${p.nom ? p.nom[0] + '.' : ''}`.trim(),
          authorPhoto: prestaPhoto(p) ?? undefined,
          businessName: p.business_name || undefined,
          city: p.location_city || undefined,
          rating: p.rating != null ? Number(p.rating) : undefined,
          reviewsCount: p.reviews_count ?? undefined,
          likes: p.like_count ?? 0,
          isLiked: p.liked_by_me ?? false,
          cardH: 200,
          comments: [],
          commentCount: p.comment_count ?? 0,
          createdAt: p.created_at,
          bgColor: '#F5EFE8',
          bgEmoji: categoryDef(p.category).emoji,
        }));
        applyFeedPosts(rankFeed(feedPosts, {
          affinity: affinityRef.current,
          seen: seenRef.current.seen,
          authorSeen: seenRef.current.authorSeen,
        }));
      })
      .catch(() => { clearTimeout(timer); failed(); });
  }, [user?.accessToken, applyFeedPosts, feedUrl, accountEvent]);
  useEffect(() => { loadFeedRef.current = loadFeed; }, [loadFeed]);
  const retryFeed = useCallback(() => {
    feedRetryRef.current = 0;
    setFeedStatus('loading');
    loadFeedRef.current();
  }, []);

  // ── Rafraîchissement live des compteurs (j'aime + commentaires) ───────────
  // On ne recharge PAS tout le feed (ça réordonnerait les reels sous le doigt) :
  // on ne fait que remettre à jour les compteurs des posts déjà affichés, pour
  // qu'un like ou un commentaire d'un autre client apparaisse quasi en direct.
  const pendingLikesRef = useRef<Set<string>>(new Set());
  const refreshCounters = useCallback(() => {
    const headers: Record<string, string> = {};
    if (user?.accessToken) headers['Authorization'] = `Bearer ${user.accessToken}`;
    if (!accountEvent) return;
    fetch(feedUrl, { headers })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.success || !Array.isArray(json.data)) return;
        const byId = new Map<number, { like_count: number; comment_count: number; liked_by_me: boolean }>(
          json.data.map((p: { id: number; like_count: number; comment_count: number; liked_by_me: boolean }) =>
            [p.id, p]),
        );
        setPosts((prev) => prev.map((p) => {
          if (!p.photoId) return p;
          const row = byId.get(p.photoId);
          if (!row) return p;
          // Un like en cours d'envoi garde sa valeur optimiste.
          const likePending = pendingLikesRef.current.has(p.id);
          const nextLikes = likePending ? p.likes : (row.like_count ?? 0);
          const nextLiked = likePending ? p.isLiked : (row.liked_by_me ?? false);
          const nextCount = Math.max(row.comment_count ?? 0, p.comments.length);
          if (nextLikes === p.likes && nextLiked === p.isLiked && nextCount === (p.commentCount ?? 0)) {
            return p;
          }
          return { ...p, likes: nextLikes, isLiked: nextLiked, commentCount: nextCount };
        }));
      })
      .catch(() => {});
  }, [user?.accessToken, feedUrl, accountEvent]);

  useFocusEffect(useCallback(() => {
    loadFeed();
  }, [loadFeed]));

  // ── Sync boutique reels into explore feed ────────────────────────────────
  useEffect(() => {
    setPosts((prev) => {
      // remove stale boutique posts then re-add current ones
      const withoutBoutique = prev.filter((p) => !p.id.startsWith('boutique-'));
      const boutiquePosts: Post[] = boutiqueReels.map((r) => ({
        id: `boutique-${r.id}`,
        bgColor: '#F5EFE8',
        bgEmoji: '🎬',
        caption: r.title,
        category: 'tenues' as Exclude<MainCategory, 'tout'>,
        author: 'Boutique',
        likes: r.likes,
        isLiked: r.likedByMe,
        cardH: 200,
        comments: [],
      }));
      return [...boutiquePosts, ...withoutBoutique];
    });
  }, [boutiqueReels]);

  // ── Filtering ─────────────────────────────────────────────────────────────
  const selectedCatDef = CATEGORIES.find((c) => c.key === category);

  // Recherche insensible aux accents et à la casse (nom, ville, description…).
  const norm = (v?: string) => (v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = norm(search.trim());

  const filteredRef = useRef<Post[]>([]);
  const filtered = posts.filter((p) => {
    if (category !== 'tout') {
      if (p.category !== category) return false;
      if (subCategory && p.subCategory !== subCategory) return false;
    }
    if (query) {
      const hay = norm([p.businessName, p.author, p.city, p.caption, catDef(p.category).label].join(' '));
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const filterKey = `${eventFilter}|${category}|${subCategory ?? ''}|${search}`;
  const activeReelId = activeReel && activeReel.key === filterKey ? activeReel.id : filtered[0]?.id ?? null;
  // Lu par le gestionnaire de défilement (stable, hors rendu).
  useEffect(() => {
    filteredRef.current = filtered;
  });
  const openedPost = posts.find((p) => p.id === openedPostId) ?? null;

  // Aperçus des vidéos téléchargés à l'avance : en reels, chaque vidéo
  // s'affiche instantanément (image) puis démarre, comme sur Instagram.
  const posterKey = posts.filter((p) => p.mediaType === 'video').slice(0, 40).map((p) => p.mediaUri).join('|');
  useEffect(() => {
    const urls = posterKey.split('|').map((u) => (u ? posterUrlFor(u) : null)).filter((u): u is string => !!u);
    if (urls.length) Image.prefetch(urls, 'memory-disk').catch(() => {});
  }, [posterKey]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  // Lu par les gestionnaires ci-dessous : sans ça ils changeaient à chaque
  // mise à jour des posts et toutes les tuiles/reels se redessinaient.
  const postsRef = useRef(posts);
  useEffect(() => {
    postsRef.current = posts;
  });
  const handleLike = useCallback((id: string) => {
    // Optimiste : on ajuste aussi le compteur (le serveur renvoie un compteur
    // qui inclut déjà notre like — ne jamais additionner les deux).
    // Les reels boutique sont ajustés par leur contexte : on ne touche que isLiked.
    const isBoutique = id.startsWith('boutique-');
    const likedPost = postsRef.current.find((p) => p.id === id);
    if (likedPost && !likedPost.isLiked) bumpAffinity(likedPost.category, 3);
    setPosts((prev) => prev.map((p) => (
      p.id === id
        ? {
            ...p,
            isLiked: !p.isLiked,
            likes: isBoutique ? p.likes : Math.max(0, p.likes + (p.isLiked ? -1 : 1)),
          }
        : p
    )));
    if (id.startsWith('boutique-')) {
      toggleReelLike(id.replace('boutique-', ''));
    } else if (id.startsWith('feed-') && user?.accessToken) {
      const post = posts.find((p) => p.id === id);
      if (post?.photoId) {
        // Le rafraîchissement périodique ne doit pas écraser l'affichage
        // optimiste tant que le serveur n'a pas répondu.
        pendingLikesRef.current.add(id);
        fetch(API_ENDPOINTS.photoLike(post.photoId), {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.accessToken}` },
        })
          .then((r) => r.json())
          .then((json) => {
            if (json?.success) {
              setPosts((prev) => prev.map((p) =>
                p.id === id ? { ...p, isLiked: json.data.liked, likes: json.data.like_count } : p
              ));
            }
          })
          .catch(() => {})
          .finally(() => { pendingLikesRef.current.delete(id); });
      }
    }
  }, [toggleReelLike, user?.accessToken, bumpAffinity]);

  const handleOpenPost = useCallback((id: string) => {
    setOpenedPostId(id);
    const post = postsRef.current.find((p) => p.id === id);
    if (post) bumpAffinity(post.category, 1);
    markSeen(post);
  }, [bumpAffinity, markSeen]);

  // Applique la liste serveur à un post, en gardant les commentaires optimistes
  // (envoyés à l'instant, pas encore confirmés) pour ne rien faire clignoter.
  const applyComments = useCallback((postId: string, backendComments: Comment[]) => {
    const backendTexts = new Set(backendComments.map((c) => c.text));
    const merge = (existing: Comment[]) => [
      ...backendComments,
      ...existing.filter((c) => c.id.startsWith('c') && !backendTexts.has(c.text)),
    ];
    // Rien de neuf → on ne recrée pas l'état (pas de re-rendu inutile toutes
    // les 3 secondes pendant que la feuille est ouverte).
    const unchanged = (a: Comment[], b: Comment[]) =>
      a.length === b.length && a.every((c, i) => c.id === b[i].id && c.text === b[i].text);
    setPosts((prev) => prev.map((p) => {
      if (p.id !== postId) return p;
      const comments = merge(p.comments);
      if (unchanged(comments, p.comments) && p.commentCount === comments.length) return p;
      return { ...p, comments, commentCount: comments.length };
    }));
    setCommentPost((prev) => {
      if (prev?.id !== postId) return prev;
      const comments = merge(prev.comments);
      if (unchanged(comments, prev.comments) && prev.commentCount === comments.length) return prev;
      return { ...prev, comments, commentCount: comments.length };
    });
  }, []);

  // Recharge les commentaires d'un post depuis le serveur.
  const fetchComments = useCallback((postId: string, photoId?: number) => {
    if (!postId.startsWith('feed-') || !photoId || !user?.accessToken) return;
    fetch(API_ENDPOINTS.photoComments(photoId), {
      headers: { Authorization: `Bearer ${user.accessToken}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.success || !Array.isArray(json.data)) return;
        const backendComments: Comment[] = json.data.map((c: {
          id: number; text: string; created_at: string; prenom: string; nom: string;
        }) => ({
          id: `bc${c.id}`,
          author: `${c.prenom} ${c.nom ? c.nom[0] + '.' : ''}`.trim(),
          text: c.text,
          time: formatCommentTime(c.created_at),
        }));
        applyComments(postId, backendComments);
      })
      .catch(() => {});
  }, [user?.accessToken, applyComments]);

  const handleOpenComment = useCallback((post: Post) => {
    setCommentPost(post);
    setCommentVisible(true);
    fetchComments(post.id, post.photoId);
  }, [fetchComments]);

  // ── Commentaires en direct pendant que la feuille est ouverte ─────────────
  // Un commentaire posté par un autre client apparaît sans rien fermer.
  const openCommentRef = useRef<{ id: string; photoId?: number } | null>(null);
  useEffect(() => {
    openCommentRef.current = commentPost ? { id: commentPost.id, photoId: commentPost.photoId } : null;
  }, [commentPost?.id, commentPost?.photoId]);

  useEffect(() => {
    if (!commentVisible) return;
    const tick = () => {
      const open = openCommentRef.current;
      if (open) fetchComments(open.id, open.photoId);
    };
    const timer = setInterval(tick, 3000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') tick(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [commentVisible, fetchComments]);

  const handleAddComment = useCallback((postId: string, text: string) => {
    const newComment = { id: `c${Date.now()}`, author: user?.prenom || 'Moi', text, time: "à l'instant" };
    const addLocal = (p: Post) => {
      const comments = [...p.comments, newComment];
      return { ...p, comments, commentCount: comments.length };
    };
    setPosts((prev) => prev.map((p) => (p.id === postId ? addLocal(p) : p)));
    setCommentPost((prev) => (prev?.id === postId ? addLocal(prev) : prev));
    // Persist to backend for feed posts
    if (postId.startsWith('feed-') && user?.accessToken) {
      const post = posts.find((p) => p.id === postId);
      if (post?.photoId) {
        const photoId = post.photoId;
        fetch(API_ENDPOINTS.photoComments(photoId), {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        })
          // Dès la confirmation du serveur, on recharge la liste : le
          // commentaire optimiste est remplacé par sa version définitive et
          // les commentaires arrivés entre-temps s'affichent aussi.
          .then(() => fetchComments(postId, photoId))
          .catch(() => {});
      }
    }
    const commented = posts.find((p) => p.id === postId);
    if (commented) bumpAffinity(commented.category, 2);
  }, [user, posts, bumpAffinity, fetchComments]);

  const handleShare = useCallback(async (post: Post) => {
    bumpAffinity(post.category, 2);
    // Vrai lien de partage : page publique du post (ouvre l'app si installée,
    // propose le téléchargement sinon). Seuls les posts du feed ont un photoId.
    const url = post.photoId ? `${SHARE_BASE_URL}/p/${post.photoId}` : undefined;
    try {
      await Share.share({
        message: url
          ? `${post.caption} — à découvrir sur Oheve 💍\n${url}`
          : `${post.caption} — Découvrez cette inspiration mariage ! 💍`,
        ...(url ? { url } : {}),
        title: post.caption,
      });
    } catch {}
  }, [bumpAffinity]);

  const handleOpenProvider = useCallback((providerId: string) => {
    setProviderModal(providerId);
  }, []);


  // Publication réelle : la photo part sur le serveur (portfolio du prestataire)
  // avec sa description → visible par tous dans l'Explore/reels et persistante.
  // (Avant : post uniquement local, perdu au rechargement.)
  const handlePublish = useCallback(async (
    caption: string,
    _cat: Exclude<MainCategory, 'tout'>,
    _subCat?: SubCategory,
    mediaUri?: string,
    _mediaType?: 'image' | 'video'
  ) => {
    if (!user?.accessToken) return;
    if (!mediaUri) {
      Alert.alert('Photo ou vidéo requise', 'Ajoutez une photo ou une vidéo pour publier votre réalisation.');
      return;
    }
    // Un seul envoi à la fois : sans ce verrou, taper plusieurs fois « Publier »
    // pendant l'upload (long pour une vidéo) créait des publications en double.
    if (publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    try {
      const res = await uploadFile(
        `${API_ENDPOINTS.prestataires}/me/photos`,
        user.accessToken,
        mediaUri,
        'photo',
        caption.trim() ? { caption: caption.trim() } : undefined,
      );
      if (!res?.success) {
        Alert.alert('Publication impossible', res?.message ?? 'Vérifiez votre connexion et réessayez.');
        return;
      }
      setCreateModal(false);
      loadFeed();
    } catch {
      Alert.alert('Publication impossible', 'Vérifiez votre connexion et réessayez.');
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  }, [user, loadFeed]);

  const handleCategoryChange = (key: MainCategory) => {
    setCategory(key);
    setSubCategory(null);
  };

  // ── Hauteur d'un reel = hauteur RÉELLE de la zone des reels ───────────────
  // Avant : hauteur de la fenêtre (H), alors que la zone est plus courte (barre
  // d'onglets en dessous, barre système Android). Sur Android, le défilement
  // page par page avance d'une hauteur de zone → chaque reel se décalait un peu
  // plus que le précédent (bout du reel suivant visible, texte coupé en bas).
  const [reelH, setReelH] = useState(0);
  const reelsOpen = mode === 'reels';
  // Reel réellement affiché à l'écran → compté comme « vu » (il descendra dans le fil).
  useEffect(() => {
    if (!reelsOpen || !isFocused || !activeReelId) return;
    markSeen(postsRef.current.find((p) => p.id === activeReelId));
  }, [reelsOpen, isFocused, activeReelId, markSeen]);
  // Compteurs (j'aime/commentaires) rafraîchis seulement quand ils sont À
  // L'ÉCRAN (reels ou publication ouverte) : la grille ne les affiche pas.
  // Avant : tout le fil (≈150 posts) retéléchargé toutes les 8 s même sur la
  // grille → saccades sur Android à chaque rafraîchissement.
  const countersVisible = isFocused && (reelsOpen || openedPostId != null);
  useEffect(() => {
    if (!countersVisible) return;
    const timer = setInterval(refreshCounters, 10000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshCounters();
    });
    return () => { clearInterval(timer); sub.remove(); };
  }, [countersVisible, refreshCounters]);
  // Android : les reels ne sont montés que pendant qu'on les regarde. Montés
  // cachés derrière la grille, leurs 3 lecteurs vidéo (ExoPlayer) tournaient
  // en permanence et rendaient la grille lente. iOS garde le préchargement.
  const mountReels = Platform.OS !== 'android' || reelsOpen;
  const renderGridItem = useCallback(
    ({ item }: { item: Post }) => <GridCard post={item} onOpen={handleOpenPost} />,
    [handleOpenPost],
  );
  // Index du reel affiché, calculé PENDANT le glissement (dès qu'il est à
  // moitié à l'écran) : la vidéo démarre sans attendre la fin de l'animation.
  const onReelsScroll = useCallback((e: { nativeEvent: { contentOffset: { y: number } } }) => {
    if (!reelH) return;
    const idx = Math.max(0, Math.round(e.nativeEvent.contentOffset.y / reelH));
    const p = filteredRef.current[idx];
    if (!p) return;
    setActiveReel((cur) => (cur && cur.key === filterKey && cur.id === p.id ? cur : { key: filterKey, id: p.id }));
  }, [reelH, filterKey]);
  const onReelsMomentumEnd = onReelsScroll;

  // renderItem stable : recréé à chaque rendu, il annulait le mémo des cartes.
  const renderReel = useCallback(
    ({ item }: { item: Post }) => (
      <ReelCard
        post={item}
        reelH={reelH}
        isActive={reelsOpen && isFocused && item.id === activeReelId}
        onLike={handleLike}
        onComment={handleOpenComment}
        onShare={handleShare}
        onOpenProvider={handleOpenProvider}
      />
    ),
    [reelH, reelsOpen, activeReelId, isFocused, handleLike, handleOpenComment, handleShare, handleOpenProvider],
  );

  // Rangée « Toutes les fêtes · Mariage · Bar Mitsva… » (grille ET reels)
  // La fête du compte passe en premier : sélectionnée d'office, elle doit se voir.
  const orderedEvents = accountEvent && accountEvent !== 'all'
    ? [accountEvent, ...EVENT_TYPES.filter((t) => t !== accountEvent)]
    : EVENT_TYPES;
  const eventOptions: { key: EventType | 'all'; label: string; emoji: string }[] = [
    ...orderedEvents.map((t) => ({ key: t, label: eventConfig(t).label, emoji: eventConfig(t).emoji })),
    { key: 'all', label: 'Toutes les fêtes', emoji: '✨' },
  ];
  if (!accountEvent || accountEvent === 'all') eventOptions.unshift(eventOptions.pop()!);
  const renderEventChips = (dark: boolean) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.eventRow}
      style={styles.eventScroll}
    >
      {eventOptions.map((o) => {
        const on = eventFilter === o.key;
        return (
          <Pressable
            key={o.key}
            testID={`reels-event-${o.key}`}
            style={[styles.eventChip, dark && styles.eventChipDark, on && (dark ? styles.eventChipDarkOn : styles.eventChipOn)]}
            onPress={() => pickEvent(o.key)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <ThemedText style={styles.eventChipEmoji}>{o.emoji}</ThemedText>
            <ThemedText
              style={[styles.eventChipLbl, dark && styles.eventChipLblDark, on && (dark ? styles.eventChipLblDarkOn : styles.eventChipLblOn)]}
              numberOfLines={1}
            >
              {o.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <ThemedText style={styles.overline}>Découvrir</ThemedText>
          <ThemedText style={styles.title}>Explore</ThemedText>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            style={styles.roundBtn}
            onPress={() => setMode('reels')}
            hitSlop={8}
            accessibilityLabel="Voir en mode reels"
          >
            <Ionicons name="play-outline" size={20} color="#343630" />
          </Pressable>
          {isPrestataire && (
            <Pressable
              style={[styles.roundBtn, styles.roundBtnFilled]}
              onPress={() => setCreateModal(true)}
              hitSlop={8}
              accessibilityLabel="Publier une réalisation"
            >
              <Ionicons name="add" size={22} color="#fff" />
            </Pressable>
          )}
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={19} color="#8A8C83" />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher un prestataire, une salle, un lieu…"
          placeholderTextColor="#9A9C93"
          returnKeyType="search"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Effacer la recherche">
            <Ionicons name="close-circle" size={18} color="#B5B6AE" />
          </Pressable>
        )}
      </View>

      {/* Fête : Mariage, Bar Mitsva, Brit Mila, Coupe de cheveux… */}
      {renderEventChips(false)}

      {/* Category filters */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}
        style={styles.filtersScroll}
      >
        {CATEGORIES.map((c) => {
          const on = category === c.key;
          return (
            <Pressable key={c.key} style={styles.filterItem} onPress={() => handleCategoryChange(c.key)} hitSlop={4}>
              <View style={[styles.filterCircle, on && styles.filterCircleOn]}>
                <Ionicons name={c.icon} size={22} color={on ? '#fff' : '#5c5f57'} />
              </View>
              <ThemedText style={[styles.filterLabel, on && styles.filterLabelOn]} numberOfLines={1}>
                {c.label}
              </ThemedText>
              <View style={[styles.filterUnderline, on && styles.filterUnderlineOn]} />
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Subcategory filters */}
      {selectedCatDef?.subcategories && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.subFiltersRow}
          style={styles.subFiltersScroll}
        >
          <Pressable
            style={[styles.subChip, !subCategory && styles.subChipOn]}
            onPress={() => setSubCategory(null)}
            hitSlop={6}
          >
            <ThemedText style={[styles.subChipLbl, !subCategory && styles.subChipLblOn]}>Tout</ThemedText>
          </Pressable>
          {selectedCatDef.subcategories.map((sc) => (
            <Pressable
              key={sc.key}
              style={[styles.subChip, subCategory === sc.key && styles.subChipOn]}
              onPress={() => setSubCategory(sc.key as SubCategory)}
              hitSlop={6}
            >
              <Ionicons name={sc.icon} size={13} color={subCategory === sc.key ? '#747E68' : '#5c5f57'} />
              <ThemedText style={[styles.subChipLbl, subCategory === sc.key && styles.subChipLblOn]}>
                {sc.label}
              </ThemedText>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Grid mode */}
      {mode === 'grid' && (
        // Liste virtualisée : seules les tuiles proches de l'écran existent
        // (avant : TOUTES les photos/vidéos montées d'un coup dans un
        // ScrollView → mémoire saturée et défilement saccadé sur Android).
        <FlatList
          data={filtered}
          keyExtractor={(p) => p.id}
          renderItem={renderGridItem}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={[styles.gridContent, { paddingBottom: insets.bottom + 90 }]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={6}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          getItemLayout={(_, index) => {
            const row = Math.floor(index / 2);
            return { length: CARD_H + GRID_GAP, offset: (CARD_H + GRID_GAP) * row, index };
          }}
          ListEmptyComponent={
            !query && feedStatus === 'loading' ? (
              <View style={styles.emptyWrap}>
                <ActivityIndicator size="large" color="#929B83" />
                <ThemedText style={styles.emptySub}>Chargement des réalisations…</ThemedText>
              </View>
            ) : !query && feedStatus === 'error' ? (
              <View style={styles.emptyWrap}>
                <Ionicons name="cloud-offline-outline" size={44} color="#929B83" />
                <ThemedText style={styles.emptyTitle}>Connexion difficile</ThemedText>
                <ThemedText style={styles.emptySub}>{"Les réalisations n'ont pas pu être chargées."}</ThemedText>
                <Pressable style={styles.emptyBtn} onPress={retryFeed}>
                  <ThemedText style={styles.emptyBtnTxt}>Réessayer</ThemedText>
                </Pressable>
              </View>
            ) :
            <View style={styles.emptyWrap}>
              <Ionicons name={query ? 'search-outline' : 'sparkles-outline'} size={44} color="#929B83" />
              <ThemedText style={styles.emptyTitle}>
                {query ? 'Aucun résultat' : "Aucune réalisation pour l'instant"}
              </ThemedText>
              <ThemedText style={styles.emptySub}>
                {isPrestataire
                  ? 'Partagez vos plus belles réalisations pour inspirer les futurs mariés !'
                  : 'Les prestataires publieront bientôt leurs plus belles réalisations.'}
              </ThemedText>
              {isPrestataire && (
                <Pressable style={styles.emptyBtn} onPress={() => setCreateModal(true)}>
                  <ThemedText style={styles.emptyBtnTxt}>+ Publier ma première réalisation</ThemedText>
                </Pressable>
              )}
            </View>
          }
        />
      )}

      {/* Reels — monté dès l'ouverture d'Explore mais invisible tant qu'on est
          sur la grille : les premières vidéos sont déjà chargées (début mis en
          tampon + cache disque) quand on touche « Reels » → démarrage instantané. */}
      {reelsOpen && <StatusBar style="light" />}
      <View
        style={[StyleSheet.absoluteFill, reelsOpen ? styles.reelsLayerOn : styles.reelsLayerOff]}
        pointerEvents={reelsOpen ? 'auto' : 'none'}
        importantForAccessibility={reelsOpen ? 'auto' : 'no-hide-descendants'}
        accessibilityElementsHidden={!reelsOpen}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0 && Math.abs(h - reelH) > 0.5) setReelH(h);
        }}
      >
        {reelH > 0 && mountReels && (
          <FlatList
            // Filtres changés (catégorie, recherche) : liste neuve, repart du début.
            key={filterKey}
            // Android (reels remontés à chaque ouverture) : on revient sur le
            // reel où l'on s'était arrêté, sinon la vidéo active ne serait
            // plus celle affichée.
            initialScrollIndex={Math.max(0, filtered.findIndex((p) => p.id === activeReelId))}
            ref={viewRef}
            data={filtered}
            keyExtractor={(p) => p.id}
            renderItem={renderReel}
            pagingEnabled
            // iOS : snapToInterval = même hauteur que la zone, cohérent avec pagingEnabled.
            // Android : pagingEnabled seul (les deux ensemble se contredisent).
            snapToInterval={Platform.OS === 'ios' ? reelH : undefined}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            showsVerticalScrollIndicator={false}
            onScroll={onReelsScroll}
            onMomentumScrollEnd={onReelsMomentumEnd}
            scrollEventThrottle={32}
            // Le reel visible + 2 avant/après sont montés : les 2 suivants ont
            // déjà leur début de vidéo en tampon quand on y arrive. Les voisins
            // ne gardent que 2 s de tampon pour ne pas voler la bande passante.
            initialNumToRender={3}
            maxToRenderPerBatch={2}
            windowSize={5}
            // Android : ne pas détacher les vidéos voisines (sinon elles
            // repartent de zéro → écran noir en arrivant dessus).
            removeClippedSubviews={false}
            getItemLayout={(_, index) => ({ length: reelH, offset: reelH * index, index })}
            viewabilityConfig={viewabilityConfig.current}
            onViewableItemsChanged={onViewableItemsChanged.current}
            ListEmptyComponent={
              feedStatus !== 'ready' ? (
              <View style={[styles.emptyWrap, { height: reelH, backgroundColor: '#111' }]}>
                {feedStatus === 'loading' ? (
                  <ActivityIndicator size="large" color="#fff" />
                ) : (
                  <>
                    <ThemedText style={[styles.emptyTitle, { color: '#fff' }]}>Connexion difficile</ThemedText>
                    <Pressable style={styles.emptyBtn} onPress={retryFeed}>
                      <ThemedText style={styles.emptyBtnTxt}>Réessayer</ThemedText>
                    </Pressable>
                  </>
                )}
              </View>
              ) :
              <View style={[styles.emptyWrap, { height: reelH, backgroundColor: '#111' }]}>
                <Ionicons name="sparkles-outline" size={44} color="#fff" />
                <ThemedText style={[styles.emptyTitle, { color: '#fff' }]}>Aucune réalisation pour l'instant</ThemedText>
                <ThemedText style={[styles.emptySub, { color: 'rgba(255,255,255,0.65)', textAlign: 'center' }]}>
                  {isPrestataire
                    ? 'Publiez vos réalisations pour inspirer les mariés.'
                    : 'Les prestataires partageront bientôt leurs travaux.'}
                </ThemedText>
                {isPrestataire && (
                  <Pressable style={[styles.emptyBtn, { marginTop: 16 }]} onPress={() => { setMode('grid'); setCreateModal(true); }}>
                    <ThemedText style={styles.emptyBtnTxt}>+ Publier</ThemedText>
                  </Pressable>
                )}
              </View>
            }
          />
        )}
        {/* Choix de la fête, en haut des reels */}
        <View style={[styles.reelsEventBar, { top: insets.top + 10 }]} pointerEvents="box-none">
          {renderEventChips(true)}
        </View>
        {/* Close reels overlay button */}
        <Pressable
          style={[styles.reelsCloseBtn, { top: insets.top + 12 }]}
          onPress={() => setMode('grid')}
          hitSlop={12}
          accessibilityLabel="Fermer les reels"
        >
          <Ionicons name="chevron-down" size={22} color="#fff" />
        </Pressable>
      </View>

      {/* Modals */}
      <PostDetailModal
        post={openedPost}
        visible={!!openedPost}
        onClose={() => setOpenedPostId(null)}
        onLike={handleLike}
        onComment={handleOpenComment}
        onShare={handleShare}
        onOpenProvider={handleOpenProvider}
      />

      <CommentSheet
        post={commentPost}
        visible={commentVisible}
        onClose={() => setCommentVisible(false)}
        onAddComment={handleAddComment}
      />

      <ProviderModal
        provider={providerModal ? (DEMO_PROVIDERS[providerModal] ?? null) : null}
        posts={posts}
        visible={!!providerModal}
        onClose={() => setProviderModal(null)}
        onLike={handleLike}
        onMessage={(id) => router.push(`/(app)/messages/${id}` as never)}
      />

      {isPrestataire && (
        <CreatePostModal
          visible={createModal}
          publishing={publishing}
          onClose={() => setCreateModal(false)}
          onPublish={handlePublish}
        />
      )}
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FBF9F4' },

  header: {
    flexDirection: 'row', alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10,
  },
  overline: { fontSize: 12, color: '#8A8C83', fontWeight: '500', letterSpacing: 2.4, textTransform: 'uppercase' },
  title: { fontSize: 40, lineHeight: 48, fontFamily: 'OheveSerif-Medium', color: '#25261F', letterSpacing: -0.8 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6 },
  roundBtn: {
    width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FBF9F4', borderWidth: 1, borderColor: '#E6E1D6',
  },
  roundBtnFilled: { backgroundColor: '#747E68', borderColor: '#747E68' },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: 16, marginBottom: 14, paddingHorizontal: 16, height: 46,
    borderRadius: 23, backgroundColor: '#F1EDE5',
  },
  searchInput: { flex: 1, fontSize: 14, color: '#343630', paddingVertical: 0 },

  // flexGrow:0 → la rangée se dimensionne à son contenu (puces + emojis) sans
  // s'étirer verticalement. Un maxHeight fixe rognait les emojis/labels selon
  // la police du téléphone.
  filtersScroll: { flexGrow: 0, flexShrink: 0 },
  filtersRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingBottom: 10 },
  filterItem: { alignItems: 'center', minWidth: 64, paddingHorizontal: 4 },
  filterCircle: {
    width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F1EDE5',
  },
  filterCircleOn: { backgroundColor: '#747E68' },
  filterLabel: { marginTop: 6, fontSize: 11, color: '#5c5f57', paddingHorizontal: 3 },
  filterLabelOn: { color: '#25261F', fontWeight: '600' },
  filterUnderline: { marginTop: 5, width: 22, height: 2, borderRadius: 1, backgroundColor: 'transparent' },
  filterUnderlineOn: { backgroundColor: '#747E68' },

  subFiltersScroll: { flexGrow: 0 },
  subFiltersRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  subChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 99, borderWidth: 1, borderColor: '#ece8e0', backgroundColor: '#fcfbf9',
  },
  subChipOn: { backgroundColor: '#f5f2ed', borderColor: '#929B83' },
  subChipLbl: { fontSize: 11, fontWeight: '600', color: '#5c5f57' },
  subChipLblOn: { color: '#929B83' },

  gridContent: { paddingTop: 4 },
  gridRow: { justifyContent: 'space-between' },

  emptyWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#343630' },
  emptySub: { fontSize: 14, color: '#9A9C93', textAlign: 'center', paddingHorizontal: 30 },
  emptyBtn: { marginTop: 8, backgroundColor: '#929B83', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  emptyBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },

  reelsLayerOn: { zIndex: 10, opacity: 1, backgroundColor: '#000' },
  // Hors écran plutôt que démonté : les lecteurs restent prêts.
  reelsLayerOff: { zIndex: -1, opacity: 0, transform: [{ translateX: 10000 }] },
  eventScroll: { flexGrow: 0, flexShrink: 0 },
  eventRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 10 },
  eventChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 6, paddingHorizontal: 11, borderRadius: 999,
    borderWidth: 1, borderColor: '#E4E0D8', backgroundColor: '#fff',
  },
  eventChipOn: { backgroundColor: '#747E68', borderColor: '#747E68' },
  eventChipDark: { backgroundColor: 'rgba(0,0,0,0.38)', borderColor: 'rgba(255,255,255,0.25)' },
  eventChipDarkOn: { backgroundColor: '#fff', borderColor: '#fff' },
  eventChipEmoji: { fontSize: 13 },
  eventChipLbl: { fontSize: 12, fontWeight: '600', color: '#5c5f57' },
  eventChipLblOn: { color: '#fff' },
  eventChipLblDark: { color: '#fff' },
  eventChipLblDarkOn: { color: '#343630' },
  // Laisse la place au bouton « fermer » à droite
  reelsEventBar: { position: 'absolute', left: 0, right: 60, zIndex: 20 },
  reelsCloseBtn: {
    position: 'absolute', right: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 20, padding: 8,
    zIndex: 20,
  },
});
