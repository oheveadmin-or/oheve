import * as Notifications from 'expo-notifications';
import { router, Stack, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { AdminImpersonationBanner } from '@/components/admin/admin-impersonation-banner';
import { useAuth } from '@/contexts/auth-context';
import { mustPayBeforeAccess } from '@/lib/presta-paywall';
import { messagingApi } from '@/services/auth/api';
import { loadPersistedBudget, syncBudgetTotal, BudgetProvider } from '@/lib/budget-store';
import { configureGuestsSync, loadGuests } from '@/lib/guests-store';
import { configurePlanningSync } from '@/lib/planning-sync';
import { invalidateTodoTasks, loadTodoTasks } from '@/lib/todo-store';
import { invalidateHomeProviders, loadHomeProviders } from '@/lib/providers-store';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    return tokenData.data;
  } catch {
    return null;
  }
}

export default function AppLayout() {
  const { user } = useAuth();
  const pathname = usePathname();
  const locked = mustPayBeforeAccess(user);

  // Compte créé par l'équipe en mode payant : aucun écran de l'espace avant
  // l'abonnement (lien profond, notification, retour arrière…).
  useEffect(() => {
    // CGU / confidentialité restent lisibles : Apple exige que les liens de
    // l'écran d'achat fonctionnent.
    const allowed = ['/prestataire/subscribe', '/cgu', '/privacy-policy'];
    if (locked && !allowed.some((p) => pathname.startsWith(p))) {
      router.replace('/(app)/prestataire/subscribe');
    }
  }, [locked, pathname]);

  const responseListenerRef = useRef<ReturnType<typeof Notifications.addNotificationResponseReceivedListener> | null>(null);

  // ⚠️ Déclaré AVANT les effets de chargement : les effets s'exécutent dans
  // l'ordre de déclaration, et budget/to-do/prestataires doivent connaître le
  // compte avant de lire quoi que ce soit. Sans ça, ils liraient le cache
  // « sans compte » et repartiraient sur des données vides.
  const accountRef = useRef<number | null>(null);
  const budgetLoadedRef = useRef(false);
  useEffect(() => {
    if (!user?.id) return;
    configurePlanningSync(user.accessToken ?? null, user.id);
    if (accountRef.current !== user.id) {
      // Changement de compte sur ce téléphone : on repart des données du
      // nouveau compte au lieu de garder celles du précédent.
      accountRef.current = user.id;
      budgetLoadedRef.current = false;
      invalidateTodoTasks();
      invalidateHomeProviders();
    }
    loadTodoTasks().catch(() => {});
    loadHomeProviders().catch(() => {});
  }, [user?.id, user?.accessToken]);

  useEffect(() => {
    if (!user) return;
    // Coercition : pg numeric arrive en string ("50000.00") → Number sinon les
    // comparaisons/affichages en aval manipulent une chaîne.
    const profileBudget = Number(user.budget_global ?? user.budget_total ?? 0) || 0;
    const applyTotal = () => {
      if (profileBudget <= 0) return;
      syncBudgetTotal(profileBudget);
    };
    if (!budgetLoadedRef.current) {
      // 1er passage : on charge le budget persisté puis on synchronise le total
      budgetLoadedRef.current = true;
      loadPersistedBudget().then(applyTotal);
    } else {
      // Le budget a changé dans le profil → resynchronisation immédiate
      applyTotal();
    }
  }, [user?.id, user?.budget_global, user?.budget_total]);

  // Invités : on configure le compte AVANT que le moindre écran ne charge la
  // liste. Sinon l'accueil lisait le cache « sans compte » (vide) et affichait
  // 0 invité alors que l'écran Invités, lui, avait la bonne liste.
  useEffect(() => {
    if (!user?.id) return;
    configureGuestsSync(user.accessToken ?? null, user.id);
    loadGuests().catch(() => {});
  }, [user?.id, user?.accessToken]);

  useEffect(() => {
    if (!user?.accessToken) return;

    registerForPushNotifications().then((token) => {
      // Compte prestataire ouvert par l'admin : ne pas rattacher le téléphone
      // de l'admin à ce compte (il recevrait ses notifications).
      if (!token || user.adminReturn) return;
      messagingApi.registerPushToken(user.accessToken, token, Platform.OS).catch(() => {});
    });

    responseListenerRef.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const convId = response.notification.request.content.data?.conversationId;
      if (convId) router.push(`/(app)/messages/${convId}` as never);
      else if (response.notification.request.content.data?.type === 'community') router.push('/(app)/community' as never);
    });

    return () => {
      responseListenerRef.current?.remove();
    };
  }, [user?.accessToken]);

  return (
    <BudgetProvider>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="providers" />
      <Stack.Screen name="wedding-card/index" />
      <Stack.Screen name="site-webview" />
      <Stack.Screen name="planning-day" />
      <Stack.Screen name="acte-mariage" />
      <Stack.Screen name="public-site/create" />
      <Stack.Screen name="seating-plan" />
      <Stack.Screen name="assistant" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="messages/[id]" />
      <Stack.Screen name="community" />
      <Stack.Screen name="shopping" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="prestataire/setup" />
      <Stack.Screen name="prestataire/subscribe" />
      <Stack.Screen name="prestataire/manage-subscription" />
      <Stack.Screen name="prestataire/profile-edit" />
      <Stack.Screen name="rabbins" />
    </Stack>
    {user?.adminReturn ? <AdminImpersonationBanner /> : null}
    </BudgetProvider>
  );
}
