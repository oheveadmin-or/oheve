import { useEffect, useRef } from 'react';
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
