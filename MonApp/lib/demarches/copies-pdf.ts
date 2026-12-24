/**
 * Copies de lecture des PDF de « Mes démarches » sur ce téléphone.
 * Fichier à part : account-data l'utilise à la déconnexion, sans dépendre du
 * contexte de connexion (sinon import circulaire).
 */
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

export const DOSSIER_COPIES = `${FileSystem.cacheDirectory ?? ''}demarches-pdf/`;

/** Efface les copies de lecture gardées sur ce téléphone. */
export async function effacerCopiesPdf(): Promise<void> {
  if (Platform.OS === 'web') return;
  await FileSystem.deleteAsync(DOSSIER_COPIES, { idempotent: true }).catch(() => {});
}
