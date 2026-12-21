import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ThumbImage } from '@/components/thumb-image';
import { VideoThumbnail } from '@/components/video-thumbnail';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { GestureHandlerRootView, Swipeable } from 'react-native-gesture-handler';

import { PremiumCard, DonutProgress, SectionHeader } from '@/components/home/premium-elements';
import { PrestataireHome } from '@/components/home/prestataire-home';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { calendarApi, prestatairesApi, type CalendarEvent } from '@/services/auth/api';
import { useAuth } from '@/contexts/auth-context';
import { eventConfig, isWedding } from '@/lib/event-type';
import { categoryLabel, normalizeCategory, prestaPhoto } from '@/lib/presta-categories';
import { getCoupleDisplayName, getCoupleInitials } from '@/lib/couple-utils';
import { placeWithPreposition, weddingPlace } from '@/lib/place-utils';
import { getGuests, loadGuests, subscribeGuests } from '@/lib/guests-store';
import { getTodoTasks, loadTodoTasks, setTodoTasks, subscribeTodo, type TodoTask } from '@/lib/todo-store';
import { API_ENDPOINTS } from '@/constants/config';
import {
  addProviderToHome,
  getHomeProviders,
  loadHomeProviders,
  removeProviderFromHome,
  updateHomeProvider,
  type ProviderContact,
} from '@/lib/providers-store';
import { useHomeDashboardStore } from '@/stores/use-home-dashboard-store';
import { homeSuggestions } from '@/lib/assistant-suggestions';
import { WelcomeTour } from '@/components/welcome-tour';
import {
  consumeWelcomeTourRequest, markWelcomeTourSeen, shouldShowWelcomeTour, subscribeWelcomeTour, tourTargetRef,
} from '@/lib/welcome-tour';
import { MADRICHIM_HATAN, MADRICHOT_KALA, MIKVES } from '@/data/officiants';
import { getTotalSpent, getTotalBudget, subscribeBudget } from '@/lib/budget-store';

type HomeSection =
  | 'venue'
  | 'hero'
  | 'appointments'
  | 'priorities'
  | 'budgetGuests'
  | 'vendors'
  | 'jewishServices'
  | 'providerPhotos'
  | 'suggestions'
  | 'weather'
  | 'countdown';

const HOME_SECTIONS: HomeSection[] = [
  'venue', 'hero', 'appointments', 'priorities', 'budgetGuests', 'vendors', 'jewishServices', 'providerPhotos',
  'suggestions', 'weather', 'countdown',
];

const AnimatedView = Animated.createAnimatedComponent(View);

// Raccourcis « Mariage juif » → l'annuaire s'ouvre directement sur le bon onglet.
const JEWISH_LINKS = [
  { tab: 'kala', emoji: '👰', titre: 'Madrichot Kala', sous: `${MADRICHOT_KALA.length} madrichot en France & Israël` },
  { tab: 'hatan', emoji: '🤵', titre: 'Madrichim Hatan', sous: `${MADRICHIM_HATAN.length} madrichim référencés` },
  { tab: 'mikve', emoji: '💧', titre: 'Mikvés', sous: `${MIKVES.length} mikvés, adresse et itinéraire` },
] as const;

const AnimatedPlaceholder = () => {
  const opacity = useSharedValue(0.45);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.85, { duration: 900 }), -1, true);
  }, [opacity]);
  const placeholderStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <AnimatedView style={[styles.skeletonCard, placeholderStyle]}>
      <View style={styles.skeletonLineLg} />
      <View style={styles.skeletonLineMd} />
      <View style={styles.skeletonLineSm} />
    </AnimatedView>
  );
};

function getWeddingCountdownDays(dateString: string) {
  // Le backend peut renvoyer "2026-07-17" ou "2026-07-17T00:00:00.000Z" :
  // on ne garde que la partie date pour éviter un Invalid Date (J-NaN).
  const dateOnly = dateString.slice(0, 10);
  const now = new Date();
  const target = new Date(`${dateOnly}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diff = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function statusBadgeColor(status: 'reserve' | 'attente' | 'devis') {
  if (status === 'reserve') return C.saugePale;
  if (status === 'attente') return C.warningPale;
  return C.beige;
}

function statusLabel(status: 'reserve' | 'attente' | 'devis') {
  if (status === 'reserve') return 'Réservé';
  if (status === 'attente') return 'En attente';
  return 'Devis reçu';
}

type ProviderPhoto = { id: number; url: string; is_cover: boolean; media_type?: 'image' | 'video'; prestataire_name?: string; prestataire_id?: number };

function weatherCodeToDesc(code: number): string {
  if (code === 0) return 'Ciel dégagé ☀️';
  if (code <= 3) return 'Partiellement nuageux ⛅';
  if (code <= 48) return 'Brumeux 🌫️';
  if (code <= 67) return 'Pluvieux 🌧️';
  if (code <= 77) return 'Neigeux ❄️';
  if (code <= 82) return 'Averses 🌦️';
  if (code <= 99) return 'Orageux ⛈️';
  return 'Variable 🌤️';
}

export default function DashboardScreen() {
  const { user } = useAuth();
  // Mariage, Bar/Bat Mitsva ou Brit Mila : adapte les textes de l'accueil.
  const ev = eventConfig(user?.event_type);
  const weddingEv = isWedding(user?.event_type);

  const coupleName = getCoupleDisplayName(user);
  const coupleInitials = getCoupleInitials(user);
  const countdownDays = useMemo(
    () => user?.date_mariage ? getWeddingCountdownDays(user.date_mariage) : null,
    [user?.date_mariage],
  );
  const [todoCompletion, setTodoCompletion] = useState({ done: 0, total: 0 });
  const [budgetSpent, setBudgetSpent] = useState(0);
  const [budgetStoredTotal, setBudgetStoredTotal] = useState(0);
  const [realPriorityTasks, setRealPriorityTasks] = useState<{ id: string; label: string; deadline: string; done: boolean; level: 'urgent' | 'medium' }[]>([]);
  const [providerPhotos, setProviderPhotos] = useState<ProviderPhoto[]>([]);
  const [venueProvider, setVenueProvider] = useState<{ name: string; photoUrl?: string; id?: number } | null>(null);
  const [weatherData, setWeatherData] = useState<{ temp: number; code: number; desc: string } | null>(null);
  const [upcomingAppointments, setUpcomingAppointments] = useState<CalendarEvent[]>([]);
  const [homeProviders, setHomeProviders] = useState<ProviderContact[]>([]);
  const [guestStats, setGuestStats] = useState({ invitations: 0, people: 0, confirmed: 0 });

  const computeGuestStats = useCallback(() => {
    const gs = getGuests();
    setGuestStats({
      invitations: gs.length,
      people: gs.reduce((s, g) => s + g.guestCount, 0),
      confirmed: gs.filter((g) => g.status === 'confirmed').reduce((s, g) => s + g.guestCount, 0),
    });
  }, []);

  // La synchro du compte est configurée dans (app)/_layout : ici on se contente
  // de lire le store et de rester abonné (il notifie dès que le serveur répond).
  useEffect(() => {
    loadGuests().then(computeGuestStats).catch(() => {});
    return subscribeGuests(computeGuestStats);
  }, [computeGuestStats, user?.id]);

  const loading = useHomeDashboardStore((state) => state.loading);
  const taskDone = useHomeDashboardStore((state) => state.taskDone);
  const toggleTask = useHomeDashboardStore((state) => state.toggleTask);
  const setLoading = useHomeDashboardStore((state) => state.setLoading);
  const savedSuggestionIds = useHomeDashboardStore((state) => state.savedSuggestionIds);
  const toggleSuggestionFavorite = useHomeDashboardStore((state) => state.toggleSuggestionFavorite);

  const headerOffset = useSharedValue(0);
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(headerOffset.value, 24) }],
    opacity: 1 - Math.min(headerOffset.value / 120, 0.22),
  }));

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 900);
    return () => clearTimeout(timer);
  }, [setLoading]);

  // Resync budget après chargement AsyncStorage (résout la course layout↔home)
  useEffect(() => {
    if (!user?.id) return;
    const timer = setTimeout(() => {
      setBudgetSpent(getTotalSpent());
      setBudgetStoredTotal(getTotalBudget());
    }, 200);
    return () => clearTimeout(timer);
  }, [user?.id]);

  // Subscription : mise à jour automatique quand le store change
  useEffect(() => {
    return subscribeBudget(() => {
      setBudgetSpent(getTotalSpent());
      setBudgetStoredTotal(getTotalBudget());
    });
  }, []);

  // Extrait du contexte pour que les dépendances des hooks portent sur le
  // jeton lui-même et non sur l'objet `user` entier (qui change plus souvent).
  const accessToken = user?.accessToken;
  const userId = user?.id;

  const loadAppointments = useCallback(() => {
    if (!user?.accessToken || user.role === 'prestataire') return;
    calendarApi.getUpcoming(user.accessToken)
      .then((res) => { if (res?.success && res.data) setUpcomingAppointments(res.data.upcoming ?? []); })
      .catch(() => {});
  }, [user?.accessToken, user?.role]);

  useEffect(() => { loadAppointments(); }, [loadAppointments]);

  useFocusEffect(useCallback(() => {
    loadAppointments();
    loadHomeProviders().then(async () => {
      // Photos à jour depuis le serveur : la photo de COUVERTURE choisie par
      // chaque prestataire (le cache local peut dater d'avant un changement,
      // ou d'un ajout fait quand il n'avait pas encore de photo).
      try {
        const res = await prestatairesApi.list(accessToken);
        if (res?.success && Array.isArray(res.data)) {
          for (const p of res.data as { user_id: number; cover_url?: string | null; avatar_url?: string | null }[]) {
            const photo = prestaPhoto(p);
            if (photo) updateHomeProvider(String(p.user_id), { coverUrl: photo });
          }
        }
      } catch { /* hors ligne : on garde le cache */ }
      const providers = getHomeProviders();
      setHomeProviders(providers);
      // La carte « Mon mariage sera » montre la salle QUE LE COUPLE A CHOISIE.
      const isVenue = (cat?: string | null) => normalizeCategory(cat) === 'salle';
      let venueFromHome = providers.find((p) => isVenue(p.categorie));
      if (!venueFromHome && accessToken && userId) {
        // Salle déjà PAYÉE dans l'app (avant que le paiement l'ajoute
        // automatiquement à « Mes prestataires ») : c'est le lieu du mariage.
        try {
          const res = await fetch(API_ENDPOINTS.paymentsHistory, { headers: { Authorization: `Bearer ${accessToken}` } });
          const json = await res.json();
          const paid = (Array.isArray(json?.data) ? json.data : []).find((p: {
            client_id: number; status: string; presta_category?: string | null;
          }) => p.client_id === userId && p.status === 'succeeded' && isVenue(p.presta_category));
          if (paid) {
            venueFromHome = {
              id: String(paid.prestataire_id),
              nom: paid.business_name || [paid.presta_prenom, paid.presta_nom].filter(Boolean).join(' ') || 'Ma salle',
              categorie: paid.presta_category ?? 'salle',
              ville: paid.presta_city ?? '',
              note: 0, telephone: '', email: '', adresse: '', instagram: '',
            };
            addProviderToHome(venueFromHome);
            setHomeProviders(getHomeProviders());
          }
        } catch { /* hors ligne : pas de lieu */ }
      }
      if (!venueFromHome) {
        setVenueProvider(null);
        return;
      }
      const venueId = venueFromHome.id ? parseInt(venueFromHome.id, 10) : undefined;
      // Fond de la carte = photo de couverture de la salle.
      setVenueProvider({
        name: venueFromHome.nom,
        photoUrl: venueFromHome.coverUrl ?? venueFromHome.avatarUrl,
        id: venueId,
      });
      if (venueFromHome.coverUrl || !venueId || Number.isNaN(venueId)) return;
      // Salle absente de l'annuaire (masquée…) : on lit sa fiche directement.
      try {
        const profileRes = await prestatairesApi.getById(accessToken, venueId);
        const photoUrl = profileRes?.data ? prestaPhoto(profileRes.data) : null;
        if (photoUrl) {
          setVenueProvider({ name: venueFromHome.nom, photoUrl, id: venueId });
          updateHomeProvider(venueFromHome.id, { coverUrl: photoUrl });
          setHomeProviders(getHomeProviders());
        }
      } catch { /* on garde le cache */ }
    });
  }, [loadAppointments, accessToken, userId]));

  const confirmRemoveProvider = useCallback((p: ProviderContact) => {
    Alert.alert('Retirer ce prestataire', `Retirer ${p.nom} de mes prestataires ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer', style: 'destructive',
        onPress: () => {
          removeProviderFromHome(p.id);
          setHomeProviders(getHomeProviders());
          setVenueProvider((v) => (v?.id !== undefined && String(v.id) === p.id ? null : v));
        },
      },
    ]);
  }, []);

  // Dépend du jeton seulement (pas de l'objet user, recréé à chaque mise à
  // jour du profil) et requêtes en parallèle : avant, 6 appels l'un après
  // l'autre à chaque changement du profil.
  const photosToken = user?.accessToken;
  useEffect(() => {
    if (!photosToken) return;
    let alive = true;
    prestatairesApi.list(photosToken)
      .then(async (res) => {
        if (!res?.success || !Array.isArray(res.data)) return;
        const lists = await Promise.all(res.data.slice(0, 5).map(async (presta: { user_id: number; business_name: string }) => {
          try {
            const photosRes = await prestatairesApi.getPhotos(photosToken, presta.user_id);
            if (photosRes?.success && Array.isArray(photosRes.data)) {
              return photosRes.data.map((p: ProviderPhoto) => ({ ...p, prestataire_name: presta.business_name, prestataire_id: presta.user_id }));
            }
          } catch { /* ignoré */ }
          return [] as ProviderPhoto[];
        }));
        if (alive) setProviderPhotos(lists.flat());
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [photosToken]);

  // Recalcule la progression depuis la liste courante (locale ou serveur).
  const refreshTodoStats = useCallback((tasks: TodoTask[]) => {
    const done = tasks.filter((task) => task.done).length;
    setTodoCompletion({ done, total: tasks.length });
    const undone = tasks.filter((t) => !t.done).slice(0, 3).map((t, i) => ({
      id: t.id,
      label: t.title,
      deadline: t.category,
      done: false,
      level: (i === 0 ? 'urgent' : 'medium') as 'urgent' | 'medium',
    }));
    setRealPriorityTasks(undone);
  }, []);

  // La synchro serveur répond après l'affichage : sans cet abonnement, le
  // pourcentage restait figé sur la valeur locale jusqu'au prochain focus.
  useEffect(() => subscribeTodo(() => refreshTodoStats(getTodoTasks())), [refreshTodoStats]);

  useFocusEffect(
    useCallback(() => {
      setBudgetSpent(getTotalSpent());
      setBudgetStoredTotal(getTotalBudget());
      loadTodoTasks().then(refreshTodoStats);
    }, [refreshTodoStats])
  );

  const heroMotivation = useMemo(() => {
    const done = todoCompletion.done;
    const total = todoCompletion.total;
    const pct = total > 0 ? (done / total) * 100 : 0;
    if (pct >= 80) return 'Vous êtes presque prêts pour le grand jour ✨';
    if (pct >= 40) return 'Excellent rythme, continuez comme ça 🌿';
    if (total === 0) return 'Bienvenue ! Ajoutez vos premières tâches 🎯';
    return 'Vous avancez bien, gardez le cap 🎯';
  }, [todoCompletion]);

  // budget_global arrive parfois en string ("50000.00") depuis pg → coercition
  // en nombre sinon toLocaleString n'a aucun effet et le montant déborde.
  const budgetTotal = budgetStoredTotal > 0 ? budgetStoredTotal : (Number(user?.budget_global ?? 0) || 0);
  const budgetLeft = Math.max(0, budgetTotal - budgetSpent);
  const budgetProgress = budgetTotal > 0 ? Math.min(100, Math.round((budgetSpent / budgetTotal) * 100)) : 0;
  const fmtEuro = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
  const rsvpProgress = 0;

  useEffect(() => {
    const fetchWeather = async () => {
      if (!user?.date_mariage || !user?.wedding_city) return;
      // Open-Meteo ne prévoit qu'à 16 jours : au-delà (ou date passée) la
      // requête échoue en 400 à chaque ouverture de l'accueil → on ne l'envoie pas.
      const dateStr = String(user.date_mariage).slice(0, 10);
      const daysAway = (new Date(`${dateStr}T12:00:00`).getTime() - Date.now()) / 86_400_000;
      if (!(daysAway >= -1 && daysAway <= 15)) return;
      try {
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(user.wedding_city)}&count=1&language=fr&format=json`);
        const geoData = await geoRes.json();
        if (!geoData?.results?.[0]) return;
        const { latitude, longitude } = geoData.results[0];
        const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weathercode,temperature_2m_max&timezone=Europe%2FParis&start_date=${dateStr}&end_date=${dateStr}`);
        const weatherJson = await weatherRes.json();
        const code = weatherJson?.daily?.weathercode?.[0];
        const temp = weatherJson?.daily?.temperature_2m_max?.[0];
        if (code == null || temp == null) return;
        const desc = weatherCodeToDesc(code);
        setWeatherData({ temp: Math.round(temp), code, desc });
      } catch { /* ignoré */ }
    };
    fetchWeather();
  }, [user?.date_mariage, user?.wedding_city]);

  // ── Guide de bienvenue : une seule fois par compte (familles), ou relancé
  // depuis Profil › « Revoir le guide ».
  const isClient = user?.role === 'client';
  const [isFocused, setIsFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setIsFocused(true);
    return () => setIsFocused(false);
  }, []));
  const [tourVisible, setTourVisible] = useState(false);
  const [tourRequests, setTourRequests] = useState(0);
  const tourChecked = useRef(false);
  useEffect(() => subscribeWelcomeTour(() => setTourRequests((n) => n + 1)), []);
  useEffect(() => {
    if (isClient && isFocused && !loading && consumeWelcomeTourRequest()) setTourVisible(true);
  }, [isClient, isFocused, loading, tourRequests]);
  useEffect(() => {
    if (!isClient || loading || !user?.accessToken || user?.id == null || tourChecked.current) return;
    tourChecked.current = true;
    let alive = true;
    // Petit délai : l'Accueil et la barre du bas finissent leur mise en page.
    const t = setTimeout(async () => {
      const show = await shouldShowWelcomeTour(user.id, user.accessToken).catch(() => false);
      if (alive && show) setTourVisible(true);
    }, 700);
    return () => { alive = false; clearTimeout(t); };
  }, [isClient, loading, user?.accessToken, user?.id]);
  const finishTour = useCallback((askFirst: boolean) => {
    setTourVisible(false);
    if (user?.accessToken && user?.id != null) markWelcomeTourSeen(user.id, user.accessToken).catch(() => {});
    // On laisse la modale du guide se fermer avant d'ouvrir l'assistant :
    // ouvrir un écran pendant la fermeture d'une modale iOS peut figer l'écran.
    if (askFirst) setTimeout(() => router.push('/(app)/assistant' as never), 350);
  }, [user?.accessToken, user?.id]);

  if (user?.role === 'prestataire') return <PrestataireHome />;

  const completeTask = (taskId: string) => {
    Haptics.selectionAsync().catch(() => undefined);
    toggleTask(taskId);
    setTodoTasks(getTodoTasks().map((t) => t.id === taskId ? { ...t, done: true } : t));
  };

  const renderSection = (section: HomeSection, index: number) => {
      if (section === 'venue') {
        // « à Marseille », « au Havre », « en Israël » — jamais « au Marseille ».
        const lieuMariage = weddingPlace(user);
        const lieuAvecPreposition = lieuMariage
          ? placeWithPreposition(lieuMariage.label, lieuMariage.kind)
          : null;
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <Pressable
              style={styles.venueCard}
              // Sans salle choisie, la carte ne faisait rien au toucher : elle
              // ouvre maintenant l'annuaire des lieux de réception.
              onPress={() => router.push(
                (venueProvider?.id ? `/(app)/providers/${venueProvider.id}` : '/(app)/providers/categories/salle') as never,
              )}
            >
              {venueProvider?.photoUrl ? (
                <Image source={{ uri: venueProvider.photoUrl }} style={styles.venueBg} contentFit="cover" />
              ) : (
                // Pas de photo : aplat sauge de la charte (avant : fond pâle
                // assombri par le voile noir → gris terne).
                <View style={[styles.venueBg, { backgroundColor: C.sauge, alignItems: 'flex-end', justifyContent: 'flex-start', padding: 18 }]}>
                  <Ionicons name="business-outline" size={30} color="rgba(255,255,255,0.55)" />
                </View>
              )}
              {venueProvider?.photoUrl ? <View style={styles.venueOverlay} /> : null}
              <View style={styles.venueContent}>
                <ThemedText style={styles.venueOverline}>{weddingEv ? 'Mon mariage sera' : `La ${ev.label} aura lieu`}</ThemedText>
                {venueProvider ? (
                  // Salle retenue : son nom, avec la ville du mariage si connue.
                  <ThemedText style={styles.venueTitle} numberOfLines={2}>
                    {venueProvider.name}{lieuAvecPreposition ? ` ${lieuAvecPreposition}` : ''}
                  </ThemedText>
                ) : lieuAvecPreposition ? (
                  <ThemedText style={styles.venueTitle}>{lieuAvecPreposition}</ThemedText>
                ) : (
                  <ThemedText style={styles.venueTitle}>Lieu à définir</ThemedText>
                )}
                {venueProvider && (
                  <View style={styles.venueProviderRow}>
                    <View style={styles.venueProviderBadge}>
                      <Ionicons name="star" size={11} color={C.saugeDark} />
                      <ThemedText style={styles.venueProviderName}>Voir la salle</ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.8)" />
                  </View>
                )}
                {!venueProvider && (
                  <View style={styles.venueProviderRow}>
                    <View style={styles.venueProviderBadge}>
                      <Ionicons name="search" size={11} color="#fff" />
                      <ThemedText style={styles.venueProviderName}>Trouver une salle</ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.8)" />
                  </View>
                )}
              </View>
            </Pressable>
          </AnimatedView>
        );
      }

      if (section === 'hero') {
        const todoPct = todoCompletion.total > 0
          ? Math.round((todoCompletion.done / todoCompletion.total) * 100) : 0;
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard style={styles.heroCard}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1 }}>
                  <ThemedText style={styles.heroCaption}>Progression globale</ThemedText>
                  <ThemedText style={styles.heroValue}>{todoPct}% {ev.ofThe} est {weddingEv ? 'prêt' : 'prête'}</ThemedText>
                  <ThemedText style={styles.heroHint}>{heroMotivation}</ThemedText>
                </View>
                <DonutProgress progress={todoPct} label={`${todoPct}%`} />
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${todoPct}%` }]} />
              </View>
              <View style={styles.heroFooter}>
                <View style={styles.pill}>
                  <Ionicons name="checkmark-circle-outline" size={13} color={C.saugeDark} />
                  <ThemedText style={styles.pillText}>{todoCompletion.done}/{todoCompletion.total} tâches</ThemedText>
                </View>
                {budgetTotal > 0 && (
                  <View style={styles.pill}>
                    <Ionicons name="stats-chart-outline" size={13} color={C.saugeDark} />
                    <ThemedText style={styles.pillText}>Budget {fmtEuro(budgetTotal)}</ThemedText>
                  </View>
                )}
              </View>
            </PremiumCard>
          </AnimatedView>
        );
      }

      if (section === 'appointments') {
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard>
              <SectionHeader
                title="Rendez-vous"
                subtitle="Votre agenda"
                actionLabel="Calendrier"
                onActionPress={() => router.push('/(app)/(tabs)/calendar' as never)}
              />
              {upcomingAppointments.length === 0 ? (
                <View style={styles.emptyPriority}>
                  <Ionicons name="calendar-outline" size={28} color={C.sauge} />
                  <ThemedText style={styles.emptyPriorityTxt}>Vous n'avez aucun rendez-vous planifié.</ThemedText>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {upcomingAppointments.slice(0, 3).map((appt) => {
                    const d = appt.event_date
                      ? new Date(`${String(appt.event_date).slice(0, 10)}T12:00:00`)
                      : null;
                    const valide = d && !Number.isNaN(d.getTime());
                    const heure = appt.event_time ? String(appt.event_time).slice(0, 5) : null;
                    const joursRestants = valide
                      ? Math.round((d.getTime() - new Date().setHours(12, 0, 0, 0)) / 86400000)
                      : null;
                    const quand =
                      joursRestants === 0 ? "Aujourd'hui"
                      : joursRestants === 1 ? 'Demain'
                      : joursRestants != null && joursRestants > 1 ? `Dans ${joursRestants} jours`
                      : 'Date à définir';
                    return (
                      <Pressable
                        key={appt.id}
                        style={styles.apptRow}
                        onPress={() => router.push('/(app)/(tabs)/calendar' as never)}
                      >
                        <View style={styles.apptDate}>
                          <ThemedText style={styles.apptDay}>
                            {valide ? d!.toLocaleDateString('fr-FR', { day: '2-digit' }) : '--'}
                          </ThemedText>
                          <ThemedText style={styles.apptMonth}>
                            {valide ? d!.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') : ''}
                          </ThemedText>
                        </View>
                        <View style={styles.apptBody}>
                          <ThemedText style={styles.apptTitle} numberOfLines={1}>{appt.title}</ThemedText>
                          <View style={styles.apptMetaRow}>
                            <ThemedText style={styles.apptMeta} numberOfLines={1}>{quand}</ThemedText>
                            {heure && (
                              <>
                                <View style={styles.apptDot} />
                                <ThemedText style={styles.apptMeta}>{heure}</ThemedText>
                              </>
                            )}
                          </View>
                        </View>
                        <Ionicons name="chevron-forward" size={14} color={C.textLight} />
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {/* Rangée d'action séparée : dans la rangée vide elle débordait */}
              <Pressable style={styles.siteRow} onPress={() => router.push('/(app)/(tabs)/calendar' as never)}>
                <Ionicons name="add-circle-outline" size={18} color={C.sauge} />
                <ThemedText style={[styles.siteLabel, { color: C.sauge, flex: 1 }]} numberOfLines={1}>
                  Ajouter un rendez-vous
                </ThemedText>
              </Pressable>
            </PremiumCard>
          </AnimatedView>
        );
      }

      if (section === 'priorities') {
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard>
              <SectionHeader title="Prochaines priorités" subtitle="Assistant" actionLabel="Todo" onActionPress={() => router.push('/(app)/(tabs)/todo')} />
              {realPriorityTasks.length === 0 ? (
                <View style={styles.emptyPriority}>
                  <Ionicons name="checkmark-circle-outline" size={28} color={C.sauge} />
                  <ThemedText style={styles.emptyPriorityTxt}>Toutes vos tâches sont terminées !</ThemedText>
                </View>
              ) : null}
              {realPriorityTasks.map((task) => (
                <Swipeable
                  key={task.id}
                  renderRightActions={() => (
                    <Pressable style={styles.swipeDone} onPress={() => completeTask(task.id)}>
                      <Ionicons name="checkmark-circle" size={18} color="#fff" />
                      <ThemedText style={styles.swipeDoneText}>Terminé</ThemedText>
                    </Pressable>
                  )}
                >
                  <View style={[styles.priorityRow, taskDone[task.id] && styles.priorityDone]}>
                    <View style={[styles.priorityLevel, task.level === 'urgent' ? styles.priorityUrgent : styles.priorityMedium]} />
                    <View style={styles.priorityBody}>
                      <ThemedText style={styles.priorityTitle}>{task.label}</ThemedText>
                      <ThemedText style={styles.priorityDeadline}>{task.deadline}</ThemedText>
                    </View>
                    <Pressable style={styles.doneBtn} onPress={() => completeTask(task.id)}>
                      <Ionicons
                        name={taskDone[task.id] ? 'checkmark-circle' : 'ellipse-outline'}
                        size={22}
                        color={C.sauge}
                      />
                    </Pressable>
                  </View>
                </Swipeable>
              ))}
            </PremiumCard>
          </AnimatedView>
        );
      }

      if (section === 'budgetGuests') {
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.row}>
            {/* Les deux cartes partagent la même structure — titre, chiffre clé,
                précision, barre, pied — pour un alignement parfait côte à côte. */}
            <Pressable style={styles.half} onPress={() => router.push('/(app)/(tabs)/budget')}>
              <PremiumCard style={styles.stretch}>
                <SectionHeader title="Budget" subtitle="Vue d'ensemble" />
                <View style={styles.miniBody}>
                  <ThemedText style={styles.miniKpi} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                    {budgetTotal > 0 ? fmtEuro(budgetTotal) : '—'}
                  </ThemedText>
                  <ThemedText style={styles.miniHint} numberOfLines={1}>
                    {budgetTotal > 0 ? `${fmtEuro(budgetLeft)} restants` : 'Définir un budget'}
                  </ThemedText>
                </View>
                <View style={styles.progressTrackLight}>
                  <View style={[styles.progressFillLight, { width: `${budgetProgress}%` }]} />
                </View>
                <View style={styles.miniFooter}>
                  <Ionicons name="wallet-outline" size={13} color={C.sauge} />
                  <ThemedText style={styles.miniFooterTxt} numberOfLines={1}>
                    {budgetProgress}% dépensé
                  </ThemedText>
                </View>
              </PremiumCard>
            </Pressable>

            <Pressable style={styles.half} onPress={() => router.push('/(app)/(tabs)/guests')}>
              <PremiumCard style={styles.stretch}>
                <SectionHeader title="Invités" subtitle="RSVP en direct" />
                <View style={styles.miniBody}>
                  <ThemedText style={styles.miniKpi} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                    {guestStats.people > 0 ? `${guestStats.people} personne${guestStats.people > 1 ? 's' : ''}` : '0 invité'}
                  </ThemedText>
                  <ThemedText style={styles.miniHint} numberOfLines={1}>
                    {guestStats.people > 0
                      ? `${guestStats.confirmed} confirmé${guestStats.confirmed > 1 ? 's' : ''} · ${guestStats.invitations} invitation${guestStats.invitations > 1 ? 's' : ''}`
                      : 'Ajoutez vos premiers invités'}
                  </ThemedText>
                </View>
                <View style={styles.progressTrackLight}>
                  <View style={[styles.progressFillLight, { width: `${guestStats.people > 0 ? Math.round((guestStats.confirmed / guestStats.people) * 100) : 0}%` }]} />
                </View>
                <View style={styles.miniFooter}>
                  <Ionicons name="person-add-outline" size={13} color={C.sauge} />
                  <ThemedText style={styles.miniFooterTxt} numberOfLines={1}>
                    Ajouter un invité
                  </ThemedText>
                </View>
              </PremiumCard>
            </Pressable>
          </AnimatedView>
        );
      }

      if (section === 'vendors') {
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard>
              <SectionHeader
                title="Prestataires"
                subtitle={homeProviders.length > 0 ? `${homeProviders.length} prestataire${homeProviders.length > 1 ? 's' : ''} ajouté${homeProviders.length > 1 ? 's' : ''}` : 'Statut des réservations'}
                actionLabel="Voir tout"
                onActionPress={() => router.push('/(app)/(tabs)/providers')}
              />

              {homeProviders.length === 0 ? (
                <View style={styles.emptyPriority}>
                  <Ionicons name="briefcase-outline" size={28} color={C.sauge} />
                  <ThemedText style={styles.emptyPriorityTxt}>Aucun prestataire ajouté</ThemedText>
                </View>
              ) : (
                <View style={styles.vendorsList}>
                  {homeProviders.slice(0, 4).map((p) => {
                    const photo = p.coverUrl ?? p.avatarUrl;
                    return (
                      <Pressable
                        key={p.id}
                        style={styles.vendorRow}
                        onPress={() => router.push(`/(app)/providers/${p.id}` as never)}
                      >
                        {/* Avatar / photo de couverture */}
                        <View style={styles.vendorAvatar}>
                          {photo ? (
                            <ThumbImage source={{ uri: photo }} style={styles.vendorAvatarImg} contentFit="cover" />
                          ) : (
                            <View style={styles.vendorAvatarFallback}>
                              <ThemedText style={styles.vendorAvatarInitial}>
                                {p.nom.charAt(0).toUpperCase()}
                              </ThemedText>
                            </View>
                          )}
                        </View>
                        <View style={styles.vendorInfo}>
                          <ThemedText style={styles.vendorName} numberOfLines={1}>{p.nom}</ThemedText>
                          <ThemedText style={styles.vendorMeta} numberOfLines={1}>
                            {categoryLabel(p.categorie)}{p.ville ? ` · ${p.ville}` : ''}
                          </ThemedText>
                        </View>
                        {p.note > 0 && (
                          <View style={styles.vendorRating}>
                            <Ionicons name="star" size={11} color="#F5A623" />
                            <ThemedText style={styles.vendorRatingText}>{p.note.toFixed(1)}</ThemedText>
                          </View>
                        )}
                        <Pressable
                          hitSlop={8}
                          style={styles.vendorRemoveBtn}
                          onPress={() => confirmRemoveProvider(p)}
                          accessibilityLabel={`Retirer ${p.nom}`}
                        >
                          <Ionicons name="trash-outline" size={16} color={C.error} />
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <Pressable style={styles.siteRow} onPress={() => router.push('/(app)/(tabs)/providers' as never)}>
                <Ionicons name="add-circle-outline" size={18} color={C.sauge} />
                <ThemedText style={[styles.siteLabel, { color: C.sauge }]}>
                  {homeProviders.length === 0 ? 'Trouver des prestataires' : 'Ajouter un prestataire'}
                </ThemedText>
              </Pressable>
            </PremiumCard>
          </AnimatedView>
        );
      }

      if (section === 'jewishServices') {
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard>
              <SectionHeader
                title={weddingEv ? 'Mariage juif ✡️' : `${ev.label} ✡️`}
                subtitle={weddingEv ? 'Officiants & services religieux' : 'Traiteurs casher & prestataires'}
                actionLabel="Explorer"
                onActionPress={() => router.push('/(app)/providers/categories/juif' as never)}
              />
              <View style={{ gap: 8 }}>
                {/* Mes démarches : papiers de la mairie, du mariage juif, du consulat. */}
                {weddingEv && (
                  <Pressable style={styles.jewishRow} onPress={() => router.push('/(app)/demarches' as never)}>
                    <View style={styles.jewishRowIcon}>
                      <ThemedText style={{ fontSize: 20 }}>📜</ThemedText>
                    </View>
                    <View style={{ flex: 1 }}>
                      <ThemedText style={styles.jewishRowTitle} numberOfLines={1}>Mes démarches</ThemedText>
                      <ThemedText style={styles.jewishRowSub} numberOfLines={1}>Mairie, ketouba, consulat : quels papiers et quand</ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={C.sauge} />
                  </Pressable>
                )}
                {/* Madrichot Kala, Hatan, mikvé : propres au mariage. */}
                {weddingEv && JEWISH_LINKS.map((lien) => (
                  <Pressable
                    key={lien.tab}
                    style={styles.jewishRow}
                    onPress={() => router.push(`/(app)/rabbins?tab=${lien.tab}` as never)}
                  >
                    <View style={styles.jewishRowIcon}>
                      <ThemedText style={{ fontSize: 20 }}>{lien.emoji}</ThemedText>
                    </View>
                    <View style={{ flex: 1 }}>
                      <ThemedText style={styles.jewishRowTitle} numberOfLines={1}>{lien.titre}</ThemedText>
                      <ThemedText style={styles.jewishRowSub} numberOfLines={1}>{lien.sous}</ThemedText>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={C.sauge} />
                  </Pressable>
                ))}

                <Pressable
                  style={styles.jewishRow}
                  onPress={() => router.push('/(app)/providers/categories/juif' as never)}
                >
                  <View style={styles.jewishRowIcon}>
                    <ThemedText style={{ fontSize: 20 }}>🍽️</ThemedText>
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={styles.jewishRowTitle}>Traiteurs casher & Prestataires</ThemedText>
                    <ThemedText style={styles.jewishRowSub}>
                      Traiteurs, DJ, photographes certifiés
                    </ThemedText>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={C.sauge} />
                </Pressable>
              </View>
            </PremiumCard>
          </AnimatedView>
        );
      }

      if (section === 'providerPhotos') {
        if (providerPhotos.length === 0) return null;
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard>
              <SectionHeader
                title="Galerie prestataires"
                subtitle="Photos de leurs réalisations"
                actionLabel="Voir tout"
                onActionPress={() => router.push('/(app)/(tabs)/providers')}
              />
              <FlatList
                data={providerPhotos}
                horizontal
                nestedScrollEnabled
                removeClippedSubviews={false}
                keyExtractor={(item) => `pp-${item.id}`}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10 }}
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.providerPhotoCard}
                    onPress={() => item.prestataire_id && router.push(`/(app)/providers/${item.prestataire_id}` as never)}
                  >
                    {item.media_type === 'video' ? (
                      <VideoThumbnail uri={item.url} iconSize={22} style={styles.providerPhotoImg} />
                    ) : (
                      <ThumbImage source={{ uri: item.url }} style={styles.providerPhotoImg} contentFit="cover" />
                    )}
                    {item.prestataire_name && (
                      <View style={styles.providerPhotoLabel}>
                        <ThemedText style={styles.providerPhotoLabelText} numberOfLines={1}>
                          {item.prestataire_name}
                        </ThemedText>
                      </View>
                    )}
                    {item.is_cover && (
                      <View style={styles.providerPhotoCoverBadge}>
                        <Ionicons name="star" size={10} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                )}
              />
            </PremiumCard>
          </AnimatedView>
        );
      }

      if (section === 'suggestions') {
        // Toute la carte est cliquable et mène directement à l'onglet Explorer.
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <Pressable onPress={() => router.push('/(app)/(tabs)/explore' as never)}>
              <PremiumCard>
                <SectionHeader
                  title="Suggestions"
                  subtitle="Sélection pour vous"
                  actionLabel="Explorer"
                  onActionPress={() => router.push('/(app)/(tabs)/explore' as never)}
                />
                <View style={styles.emptyPriority}>
                  <Ionicons name="compass-outline" size={28} color={C.sauge} />
                  <ThemedText style={styles.emptyPriorityTxt}>
                    Inspirations et prestataires, en vidéo
                  </ThemedText>
                </View>
                <View style={styles.siteRow}>
                  <Ionicons name="play-circle-outline" size={18} color={C.sauge} />
                  <ThemedText style={[styles.siteLabel, { color: C.sauge, flex: 1 }]} numberOfLines={1}>
                    Ouvrir Explorer
                  </ThemedText>
                  <Ionicons name="chevron-forward" size={14} color={C.sauge} />
                </View>
              </PremiumCard>
            </Pressable>
          </AnimatedView>
        );
      }

      if (section === 'weather') {
        if (!user?.date_mariage) return null;
        const weddingCity = user?.wedding_city ?? '';
        return (
          <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
            <PremiumCard style={styles.weatherCard}>
              <SectionHeader title={`Météo ${ev.ofThe}`} subtitle={weddingCity || 'Prévision J-7'} />
              {weatherData ? (
                <>
                  <ThemedText style={styles.weatherTemp}>{weatherData.temp}°C — {weatherData.desc}</ThemedText>
                  <ThemedText style={styles.weatherInfo}>Prévision pour le jour J {placeWithPreposition(weddingCity) ?? 'dans votre ville'}.</ThemedText>
                </>
              ) : (
                <>
                  <ThemedText style={styles.weatherTemp}>Prévision en cours…</ThemedText>
                  <ThemedText style={styles.weatherInfo}>{`Les prévisions météo se précisent à l’approche ${ev.ofThe}.`}</ThemedText>
                </>
              )}
            </PremiumCard>
          </AnimatedView>
        );
      }

      return (
        <AnimatedView entering={FadeInDown.delay(index * 60).springify()} style={styles.sectionWrap}>
          <PremiumCard style={styles.countdownCard}>
            <ThemedText style={styles.countdownOverline}>Compte à rebours</ThemedText>
            {countdownDays != null ? (
              <>
                <ThemedText style={styles.countdownValue}>J-{countdownDays}</ThemedText>
                <ThemedText style={styles.countdownHint}>avant le grand jour {ev.emoji}</ThemedText>
              </>
            ) : (
              <>
                <ThemedText style={styles.countdownValue}>—</ThemedText>
                <Pressable onPress={() => router.push('/(app)/personal-info?scrollToDate=1' as never)}>
                  <ThemedText style={[styles.countdownHint, { color: C.sauge, fontWeight: '600' }]}>
                    Ajouter la date {ev.ofThe} →
                  </ThemedText>
                </Pressable>
              </>
            )}
          </PremiumCard>
        </AnimatedView>
      );
  };

  return (
    <GestureHandlerRootView style={styles.root}>
      <ScreenLayout edges={['top', 'left', 'right']} contentStyle={styles.layout}>
        <AnimatedView style={[styles.header, headerStyle]}>
          <View style={styles.profileCardRow}>
            <Pressable onPress={() => router.push('/(app)/(tabs)/profile' as never)}>
              {user?.avatar_url ? (
                <Image source={{ uri: user.avatar_url }} style={styles.headerAvatar} contentFit="cover" />
              ) : (
                <View style={styles.headerAvatar}>
                  <ThemedText style={styles.headerAvatarTxt}>{coupleInitials}</ThemedText>
                </View>
              )}
            </Pressable>
            <View style={{ flex: 1, gap: 1 }}>
              <ThemedText style={styles.hello}>
                {coupleName ?? 'Oheve'}
              </ThemedText>
              <ThemedText style={styles.coupleSub}>{weddingEv ? 'Votre couple 💍' : user?.groom_name?.trim() ? `Famille ${user.groom_name.trim()} ${ev.emoji}` : `${ev.label} ${ev.emoji}`}</ThemedText>
              <ThemedText style={styles.subHello}>
                {countdownDays != null
                  ? `J-${countdownDays} · ${todoCompletion.done}/${todoCompletion.total} tâches`
                  : `Renseignez la date ${ev.ofThe}`}
              </ThemedText>
            </View>
            <View style={styles.headerActions}>
              <Pressable style={styles.headerIcon} onPress={() => router.push('/(app)/notifications' as never)} hitSlop={8}>
                <Ionicons name="notifications-outline" size={18} color={C.saugeDark} />
              </Pressable>
            </View>
          </View>
        </AnimatedView>

        {/* Assistant Oheve : entrée principale, visible tout de suite comme une barre de recherche */}
        <View style={styles.askWrap}>
          <Pressable
            ref={tourTargetRef('ask')}
            collapsable={false}
            style={({ pressed }) => [styles.askBar, pressed && { opacity: 0.85 }]}
            onPress={() => router.push('/(app)/assistant' as never)}
            accessibilityRole="search"
            accessibilityLabel="Demande à Oheve"
          >
            <Ionicons name="sparkles" size={17} color={C.saugeDark} />
            <ThemedText style={styles.askPlaceholder} numberOfLines={1}>Demande à Oheve…</ThemedText>
          </Pressable>
          <View style={styles.askChips}>
            {homeSuggestions(user).map((q) => (
              <Pressable
                key={q}
                style={({ pressed }) => [styles.askChip, pressed && { opacity: 0.8 }]}
                onPress={() => router.push({ pathname: '/(app)/assistant', params: { q } } as never)}
              >
                <ThemedText style={styles.askChipTxt} numberOfLines={1}>{q}</ThemedText>
              </Pressable>
            ))}
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <AnimatedPlaceholder />
            <AnimatedPlaceholder />
            <AnimatedPlaceholder />
          </View>
        ) : (
          <FlatList
            data={HOME_SECTIONS}
            keyExtractor={(item) => item}
            showsVerticalScrollIndicator={false}
            onScroll={(event) => { headerOffset.value = event.nativeEvent.contentOffset.y; }}
            scrollEventThrottle={16}
            // Android active removeClippedSubviews par défaut : avec les
            // animations d'entrée et les lignes glissables, des cartes pouvaient
            // rester invisibles ou ne plus répondre au toucher. 11 sections
            // seulement : on les garde toutes montées.
            removeClippedSubviews={false}
            initialNumToRender={HOME_SECTIONS.length}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => renderSection(item, index)}
          />
        )}
      </ScreenLayout>
      {isClient && (
        <WelcomeTour visible={tourVisible} user={user} onFinish={finishTour} />
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.ivoire },
  layout: { gap: 6 },
  header: {
    paddingTop: 2, marginBottom: 10,
  },
  profileCardRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  headerAvatar: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center',
  },
  headerAvatarTxt: { color: '#fff', fontWeight: '800', fontSize: 16 },
  hello: { fontSize: 18, fontWeight: '800', color: C.textDark },
  coupleSub: { fontSize: 12, color: C.textLight, marginTop: 1 },
  subHello: { marginTop: 3, fontSize: 12, color: C.textLight },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIcon: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.beige,
  },
  askWrap: { gap: 8, marginBottom: 6 },
  askBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    height: 46, borderRadius: 23, paddingHorizontal: 16,
    backgroundColor: C.card, borderWidth: 1, borderColor: C.taupe,
  },
  askPlaceholder: { flex: 1, fontSize: 15, color: C.textLight },
  askChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  askChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: C.saugePale, maxWidth: '100%' },
  askChipTxt: { fontSize: 13, color: C.saugeDark, fontWeight: '600' },
  loadingWrap: { gap: 12, paddingTop: 8 },
  skeletonCard: {
    borderRadius: RADIUS.lg, backgroundColor: C.beige,
    padding: 18, gap: 10, minHeight: 130,
  },
  skeletonLineLg: { height: 17, width: '58%', borderRadius: 8, backgroundColor: C.taupe },
  skeletonLineMd: { height: 13, width: '75%', borderRadius: 8, backgroundColor: C.taupe },
  skeletonLineSm: { height: 11, width: '44%', borderRadius: 8, backgroundColor: C.taupe },
  listContent: { paddingBottom: 126, gap: 12 },
  sectionWrap: { width: '100%' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  stretch: { minHeight: 190 },
  heroCard: { backgroundColor: C.card, borderColor: C.border },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 14, marginBottom: 14 },
  heroCaption: { fontSize: 12, color: C.textLight },
  heroValue: { marginTop: 6, fontSize: 20, color: C.textDark, fontFamily: 'OheveSerif-Medium', maxWidth: 210 },
  heroHint: { marginTop: 8, fontSize: 13, color: C.textMid },
  progressTrack: { height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: C.saugePale },
  progressFill: { height: '100%', borderRadius: 8, backgroundColor: C.sauge },
  heroFooter: { marginTop: 12, gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  pill: {
    borderRadius: RADIUS.pill, backgroundColor: C.ivoire,
    paddingHorizontal: 10, paddingVertical: 6,
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderColor: C.border,
  },
  pillText: { fontSize: 12, color: C.textMid, fontWeight: '600' },
  swipeDone: {
    marginTop: 6, width: 102, borderRadius: RADIUS.sm,
    backgroundColor: C.sauge, alignItems: 'center',
    justifyContent: 'center', flexDirection: 'row', gap: 4,
  },
  swipeDoneText: { fontSize: 12, color: '#fff', fontWeight: '700' },
  priorityRow: {
    borderWidth: 1, borderColor: C.border, borderRadius: RADIUS.md,
    padding: 12, flexDirection: 'row', alignItems: 'center',
    marginTop: 8, backgroundColor: C.card,
  },
  priorityDone: { opacity: 0.5 },
  priorityLevel: { width: 4, borderRadius: 4, alignSelf: 'stretch', marginRight: 10 },
  priorityUrgent: { backgroundColor: C.error },
  priorityMedium: { backgroundColor: C.warning },
  priorityBody: { flex: 1, gap: 4 },
  priorityTitle: { fontSize: 15, fontWeight: '700', color: C.textDark },
  priorityDeadline: { fontSize: 12, color: C.textLight },
  doneBtn: { paddingHorizontal: 2 },

  // ── Rendez-vous : pastille date + titre + « Dans X jours · 14:30 » ──────────
  apptRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderColor: C.border, borderRadius: RADIUS.md,
    padding: 10, backgroundColor: C.card,
  },
  apptDate: {
    width: 46, paddingVertical: 6, borderRadius: RADIUS.sm,
    backgroundColor: C.saugePale, alignItems: 'center',
  },
  apptDay: { fontSize: 17, fontWeight: '800', color: C.saugeDark },
  apptMonth: { fontSize: 10, fontWeight: '700', color: C.saugeDark, textTransform: 'uppercase' },
  apptBody: { flex: 1, minWidth: 0, gap: 3 },
  apptTitle: { fontSize: 14.5, fontWeight: '700', color: C.textDark },
  apptMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  apptMeta: { fontSize: 12, color: C.textLight },
  apptDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: C.textLight },

  compactRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // flex:1 + minWidth:0 : le montant ne peut plus déborder de la carte
  compactBody: { flex: 1, minWidth: 0, gap: 2 },
  // Corps des demi-cartes : flex:1 pour que les barres de progression des deux
  // cartes tombent à la même hauteur quelle que soit la longueur du texte.
  miniBody: { flex: 1, minWidth: 0, justifyContent: 'center', paddingVertical: 2 },
  miniKpi: { fontSize: 17, fontWeight: '800', color: C.textDark },
  miniHint: { fontSize: 12, color: C.textLight, marginTop: 3, flexShrink: 1 },
  miniFooter: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  miniFooterTxt: { flex: 1, fontSize: 11.5, color: C.textMid, fontWeight: '600' },
  progressTrackLight: {
    marginTop: 10, height: 6, borderRadius: 6,
    backgroundColor: C.saugePale, overflow: 'hidden',
  },
  progressFillLight: { height: '100%', borderRadius: 6, backgroundColor: C.sauge },
  avatarRow: { marginTop: 10, flexDirection: 'row' },
  miniAvatar: {
    width: 24, height: 24, borderRadius: 12,
    marginRight: -6, borderWidth: 2, borderColor: C.card,
    backgroundColor: C.beige, alignItems: 'center', justifyContent: 'center',
  },
  miniAvatarText: { fontSize: 10, color: C.moka, fontWeight: '700' },
  suggestionCard: {
    width: 188, borderWidth: 1, borderColor: C.border,
    borderRadius: RADIUS.lg, backgroundColor: C.card,
    marginRight: 10, overflow: 'hidden',
  },
  suggestionImage: {
    height: 94, backgroundColor: C.beige,
    alignItems: 'center', justifyContent: 'center',
  },
  suggestionEmoji: { fontSize: 38 },
  suggestionBody: { padding: 10, gap: 2 },
  suggestionTitle: { fontSize: 14, fontWeight: '700', color: C.textDark },
  suggestionMeta: { fontSize: 11, color: C.textLight },
  favoriteBtn: {
    position: 'absolute', right: 8, top: 8,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#ffffffcc', alignItems: 'center', justifyContent: 'center',
  },
  weatherCard: { backgroundColor: C.cardAlt },
  weatherTemp: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark },
  weatherInfo: { marginTop: 8, fontSize: 13, color: C.textMid },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  insightText: { flex: 1, fontSize: 13, color: C.textMid, lineHeight: 19 },
  tipCard: { marginTop: 6, borderRadius: RADIUS.md, backgroundColor: C.ivoire, padding: 12 },
  tipTitle: { fontSize: 13, fontWeight: '700', color: C.saugeDark, marginBottom: 4 },
  tipItem: { fontSize: 12, color: C.textMid, lineHeight: 18 },
  checkRow: {
    borderWidth: 1, borderColor: C.border, borderRadius: RADIUS.sm,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8,
    flexDirection: 'row', alignItems: 'center', gap: 9,
  },
  checkLabel: { fontSize: 14, color: C.textDark, fontWeight: '600' },
  checkLabelDone: { color: C.textLight, textDecorationLine: 'line-through' },
  siteRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginTop: 10, paddingTop: 10,
    borderTopWidth: 1, borderTopColor: C.border,
  },
  siteIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: C.saugePale, alignItems: 'center', justifyContent: 'center',
  },
  siteLabel: { fontSize: 14, fontWeight: '600', color: C.textDark },
  siteSub: { fontSize: 11, color: C.textLight },
  jewishRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.card, borderRadius: 12,
    paddingVertical: 10, paddingHorizontal: 12,
  },
  jewishRowIcon: {
    width: 38, height: 38, borderRadius: 10,
    backgroundColor: C.saugePale, alignItems: 'center', justifyContent: 'center',
  },
  jewishRowTitle: { fontSize: 14, fontWeight: '600', color: C.textDark },
  jewishRowSub: { fontSize: 12, color: C.textLight, marginTop: 1 },
  countdownCard: { backgroundColor: C.saugePale, alignItems: 'center', paddingVertical: 28 },
  countdownOverline: { fontSize: 13, color: C.textLight, marginBottom: 6, letterSpacing: 1 },
  countdownValue: { fontSize: 52, fontFamily: 'OheveSerif-Medium', color: C.saugeDark },
  countdownHint: { fontSize: 16, color: C.textMid, marginTop: 6, fontWeight: '600' },
  providerPhotoCard: {
    width: 160, height: 130, borderRadius: RADIUS.lg,
    overflow: 'hidden', backgroundColor: C.beige,
  },
  providerPhotoImg: { width: '100%', height: '100%' },
  providerPhotoLabel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(61,53,48,0.55)',
    paddingHorizontal: 8, paddingVertical: 5,
  },
  providerPhotoLabelText: { fontSize: 11, color: '#fff', fontWeight: '700' },
  providerPhotoCoverBadge: {
    position: 'absolute', top: 7, right: 7,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: C.sauge, alignItems: 'center', justifyContent: 'center',
  },
  vendorRemoveBtn: { padding: 4, marginLeft: 2 },
  venueCard: {
    width: '100%', height: 160, borderRadius: RADIUS.xl,
    overflow: 'hidden', position: 'relative',
  },
  venueBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  venueOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.40)',
  },
  venueContent: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 16, gap: 4,
  },
  venueOverline: { fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: '600', letterSpacing: 0.5 },
  venueTitle: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: '#fff' },
  venueProviderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  venueProviderBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: RADIUS.pill,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  venueProviderName: { fontSize: 12, color: '#fff', fontWeight: '700' },
  jsGroup: { marginBottom: 14 },
  jsGroupHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  jsGroupIcon: { fontSize: 16 },
  jsGroupTitle: { fontSize: 14, fontWeight: '800', color: C.saugeDark, textTransform: 'uppercase', letterSpacing: 0.5 },
  jsRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: C.border, borderRadius: RADIUS.md,
    paddingHorizontal: 12, paddingVertical: 11, marginBottom: 6,
    backgroundColor: C.card,
  },
  jsRowBody: { flex: 1, gap: 2 },
  jsName: { fontSize: 14, fontWeight: '700', color: C.textDark },
  jsDetail: { fontSize: 12, color: C.textLight },
  emptyPriority: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 16, justifyContent: 'center', paddingHorizontal: 4,
  },
  // flexShrink : le texte passe à la ligne au lieu d'être rogné à gauche
  emptyPriorityTxt: { fontSize: 14, color: C.textMid, fontWeight: '600', flexShrink: 1, textAlign: 'center' },

  // Vendors list
  vendorsList: { gap: 2, marginBottom: 4 },
  vendorRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border,
  },
  vendorAvatar: {
    width: 44, height: 44, borderRadius: 22, overflow: 'hidden',
    backgroundColor: C.saugePale,
  },
  vendorAvatarImg: { width: 44, height: 44, borderRadius: 22 },
  vendorAvatarFallback: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: C.saugePale, alignItems: 'center', justifyContent: 'center',
  },
  vendorAvatarInitial: { fontSize: 18, fontWeight: '700', color: C.saugeDark },
  vendorInfo: { flex: 1 },
  vendorName: { fontSize: 14, fontWeight: '700', color: C.textDark },
  vendorMeta: { fontSize: 12, color: C.textLight, marginTop: 1 },
  vendorRating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  vendorRatingText: { fontSize: 12, color: C.textMid, fontWeight: '600' },
});
