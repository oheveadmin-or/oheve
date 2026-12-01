import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as Updates from 'expo-updates';

/**
 * Mises à jour OTA appliquées sans attendre une 2e ouverture.
 *
 * - Au lancement à froid, app.json (fallbackToCacheTimeout) fait déjà attendre
 *   le natif pour charger la dernière version.
 * - Au retour dans l'app APRÈS UNE VRAIE ABSENCE (≥ 10 min en arrière-plan),
 *   on applique une mise à jour déjà téléchargée, ou on en cherche une.
 *
 * ⚠️ Ouvrir la galerie photo, l'appareil photo, un sélecteur de fichier, Face ID
 * ou la feuille de paiement fait passer l'app en « inactive »/« background »
 * quelques secondes. Avant ce garde-fou, le retour déclenchait reloadAsync() :
 * l'app redémarrait PENDANT l'upload → 0 photo envoyée, et une vérification
 * réseau partait à chaque retour (lenteur). Donc : rien sur un aller-retour court.
 */
const MIN_AWAY_MS = 10 * 60 * 1000;

// Écran affiché pendant l'application d'une mise à jour : fond ivoire + logo,
// comme l'écran de démarrage, au lieu d'un écran noir.
const RELOAD_SCREEN: Updates.ReloadScreenOptions = {
  backgroundColor: '#F3EDE3',
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  image: require('../assets/images/splash-icon.png'),
  imageResizeMode: 'contain',
  fade: true,
};

export function useOtaUpdates() {
  const { isUpdatePending } = Updates.useUpdates();
  const pendingRef = useRef(isUpdatePending);
  pendingRef.current = isUpdatePending;
  const checking = useRef(false);
  const leftAt = useRef<number | null>(null);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    const sub = AppState.addEventListener('change', async (state: AppStateStatus) => {
      if (state === 'background') {
        if (leftAt.current === null) leftAt.current = Date.now();
        return;
      }
      if (state !== 'active') return; // « inactive » : sélecteur, Face ID… on ignore
      const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
      leftAt.current = null;
      if (away < MIN_AWAY_MS) return;

      if (pendingRef.current) {
        // Sans écran de rechargement, Android affichait un écran noir/vide
        // pendant le redémarrage (impression que l'app avait planté).
        Updates.reloadAsync({ reloadScreenOptions: RELOAD_SCREEN }).catch(() => {});
        return;
      }
      if (checking.current) return;
      checking.current = true;
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) await Updates.fetchUpdateAsync(); // appliquée au prochain retour
      } catch {
        // réseau absent : on réessaiera au prochain retour
      } finally {
        checking.current = false;
      }
    });
    return () => sub.remove();
  }, []);
}

/**
 * Porte de démarrage : à l'ouverture à froid, on n'affiche PAS l'app tant que
 * expo-updates est encore en train de chercher / télécharger une mise à jour.
 *
 * Pourquoi : le natif n'attend que fallbackToCacheTimeout (5 s). Si le
 * téléchargement dure plus (1re installation, mise à jour Store, réseau moyen),
 * il lance l'ANCIENNE version embarquée et finit le téléchargement en fond →
 * le client voyait l'ancienne version et devait fermer/rouvrir l'app.
 *
 * Ici : écran de démarrage (même visuel que le splash) pendant la fin du
 * téléchargement, puis redémarrage immédiat sur la nouvelle version, avant que
 * l'utilisateur ait touché quoi que ce soit. Plafond MAX_BOOT_WAIT_MS : jamais
 * d'écran bloqué (pas de réseau, serveur lent → on ouvre l'app quand même).
 */
const MAX_BOOT_WAIT_MS = 20 * 1000;

export type OtaBootState = { ready: boolean; downloading: boolean; progress?: number };

export function useOtaStartupGate(): OtaBootState {
  const u = Updates.useUpdates();
  const [timedOut, setTimedOut] = useState(false);
  const [reloadFailed, setReloadFailed] = useState(false);
  const opened = useRef(false); // une fois l'app ouverte, on ne la bloque plus jamais
  const reloading = useRef(false);

  // Seulement au 1er démarrage du JS : après un reloadAsync on ne recommence pas
  // (évite toute boucle de redémarrage).
  const firstBoot = u.restartCount === 0;
  const canReload = Updates.isEnabled && firstBoot && !reloadFailed;

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), MAX_BOOT_WAIT_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (opened.current || reloading.current || !canReload || !u.isUpdatePending) return;
    reloading.current = true;
    Updates.reloadAsync({ reloadScreenOptions: RELOAD_SCREEN }).catch(() => {
      reloading.current = false;
      setReloadFailed(true);
    });
  }, [u.isUpdatePending, canReload]);

  const busy =
    canReload &&
    (u.isStartupProcedureRunning || u.isChecking || u.isDownloading || u.isUpdatePending);
  if (!busy || timedOut) opened.current = true;

  return {
    ready: opened.current,
    downloading: u.isDownloading || u.isUpdatePending,
    progress: u.downloadProgress,
  };
}
