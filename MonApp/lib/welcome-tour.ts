/**
 * Guide de bienvenue (4 écrans « projecteur ») — état et cibles.
 *
 * - Les éléments à éclairer (bouton +, onglet Explore, barre « Demande à
 *   Oheve ») s'enregistrent avec tourTargetRef(id) ; le guide mesure leur
 *   position à l'écran au moment de chaque étape.
 * - « Déjà vu » est mémorisé sur le COMPTE (serveur, has_seen_tour) pour ne
 *   pas revoir le guide sur un autre téléphone, avec une copie locale par
 *   compte pour ne pas le relancer si le réseau ne répond pas.
 * - « Revoir le guide » (Profil) : requestWelcomeTour().
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { View } from 'react-native';

import { API_ENDPOINTS } from '@/constants/config';
import { request } from '@/services/auth/api';

export type TourTargetId = 'plus' | 'explore' | 'ask';
export type TourRect = { x: number; y: number; width: number; height: number };

const targets = new Map<TourTargetId, View>();

/** À passer en `ref` de la View à éclairer. */
export function tourTargetRef(id: TourTargetId) {
  return (node: View | null) => {
    if (node) targets.set(id, node);
    else targets.delete(id);
  };
}

/**
 * Position de la cible dans la fenêtre (null si elle n'est pas affichée).
 * ⚠️ measureInWindow peut ne JAMAIS rappeler (vue démontée ou pas encore
 * posée). Sans délai maximum, le guide restait une couche invisible au-dessus
 * de l'Accueil : plus moyen de faire défiler ni de toucher quoi que ce soit.
 */
export function measureTourTarget(id: TourTargetId, timeoutMs = 600): Promise<TourRect | null> {
  const node = targets.get(id);
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    try {
      node.measureInWindow((x, y, width, height) => {
        clearTimeout(timer);
        resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
      });
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

// ── « Déjà vu » ──────────────────────────────────────────────────────────────

const localKey = (userId: number | string) => `oheve_tour_seen_${userId}`;

/** true si le guide doit s'afficher pour ce compte. */
export async function shouldShowWelcomeTour(userId: number | string, token: string): Promise<boolean> {
  if ((await AsyncStorage.getItem(localKey(userId)).catch(() => null)) === '1') return false;
  const res = await request(API_ENDPOINTS.aiTour, { headers: { Authorization: `Bearer ${token}` } });
  if (!res?.success) return false; // réseau / serveur indisponible : on n'impose rien
  const seen = (res.data as { seen?: boolean } | undefined)?.seen === true;
  if (seen) await AsyncStorage.setItem(localKey(userId), '1').catch(() => {});
  return !seen;
}

export async function markWelcomeTourSeen(userId: number | string, token: string, seen = true): Promise<void> {
  if (seen) await AsyncStorage.setItem(localKey(userId), '1').catch(() => {});
  else await AsyncStorage.removeItem(localKey(userId)).catch(() => {});
  await request(API_ENDPOINTS.aiTour, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ seen }),
  });
}

// ── « Revoir le guide » ─────────────────────────────────────────────────────

type Listener = () => void;
const listeners = new Set<Listener>();
let pendingRequest = false;

/** Relance le guide (l'Accueil l'affiche dès qu'il est à l'écran). */
export function requestWelcomeTour(): void {
  pendingRequest = true;
  listeners.forEach((l) => l());
}

/** L'Accueil s'abonne ; renvoie true si une demande attendait déjà. */
export function subscribeWelcomeTour(l: Listener): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function consumeWelcomeTourRequest(): boolean {
  const p = pendingRequest;
  pendingRequest = false;
  return p;
}
