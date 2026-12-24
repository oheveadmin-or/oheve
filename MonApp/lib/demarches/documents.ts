/**
 * PDF de « Mes démarches » : liste, ajout, ouverture, suppression.
 *
 * Papiers personnels : stockés en base, lisibles seulement avec le jeton du
 * compte. Aucune adresse publique ; la copie téléchargée pour l'affichage est
 * effacée du téléphone à l'ouverture suivante et à la déconnexion.
 */
import * as FileSystem from 'expo-file-system/legacy';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { API_ENDPOINTS } from '@/constants/config';
import { useAuth } from '@/contexts/auth-context';
import { request, uploadFile } from '@/services/auth/api';

import { DOSSIER_COPIES, effacerCopiesPdf } from './copies-pdf';

export type DocumentPdf = {
  id: number;
  /** Démarche liée, ou null si le PDF a été ajouté sans démarche. */
  demarche_id: string | null;
  title: string;
  size: number;
  created_at: string;
};

type Etat = { userId: number | null; docs: DocumentPdf[]; charge: boolean; erreur: string | null };

const VIDE: Etat = { userId: null, docs: [], charge: false, erreur: null };
let _etat: Etat = VIDE;
const _abonnes = new Set<() => void>();

function poser(etat: Etat): void {
  _etat = etat;
  _abonnes.forEach((fn) => fn());
}

async function charger(userId: number, token: string): Promise<void> {
  if (_etat.userId !== userId) poser({ ...VIDE, userId });
  const r = await request(API_ENDPOINTS.demarcheDocuments, { headers: { Authorization: `Bearer ${token}` } });
  if (_etat.userId !== userId) return; // compte changé entre-temps
  if (r?.success && Array.isArray(r.data)) poser({ userId, docs: r.data, charge: true, erreur: null });
  else poser({ ..._etat, charge: true, erreur: r?.message ?? 'Impossible de charger vos PDF.' });
}

/** Nom de fichier lisible dans la feuille de partage, sans caractère interdit. */
export function nomFichier(titre: string): string {
  const propre = titre.replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  return `${propre || 'Document'}.pdf`;
}

/** Télécharge le PDF avec le jeton ; renvoie une adresse locale, ou null. */
export async function telechargerPdf(token: string, doc: DocumentPdf): Promise<string | null> {
  const url = API_ENDPOINTS.demarcheDocumentFichier(doc.id);
  const headers = { Authorization: `Bearer ${token}` };
  try {
    if (Platform.OS === 'web') {
      const r = await fetch(url, { headers });
      return r.ok ? URL.createObjectURL(await r.blob()) : null;
    }
    await effacerCopiesPdf();
    await FileSystem.makeDirectoryAsync(DOSSIER_COPIES, { intermediates: true });
    const r = await FileSystem.downloadAsync(url, DOSSIER_COPIES + encodeURIComponent(nomFichier(doc.title)), { headers });
    if (r.status === 200) return r.uri;
    await effacerCopiesPdf(); // le corps d'une erreur n'est pas un PDF
    return null;
  } catch {
    return null;
  }
}

export function useDocumentsPdf() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const token = user?.accessToken;
  const [etat, setEtat] = useState(_etat);

  useEffect(() => {
    const sync = () => setEtat(_etat);
    _abonnes.add(sync);
    if (userId != null && token) charger(userId, token);
    return () => {
      _abonnes.delete(sync);
    };
  }, [userId, token]);

  const recharger = useCallback(async () => {
    if (userId != null && token) await charger(userId, token);
  }, [userId, token]);

  const ajouter = useCallback(
    async (uri: string, titre: string, demarcheId?: string) => {
      if (!token) return { success: false, message: 'Reconnectez-vous pour ajouter un PDF.' };
      return uploadFile(API_ENDPOINTS.demarcheDocuments, token, uri, 'document', {
        title: titre,
        ...(demarcheId ? { demarche_id: demarcheId } : {}),
      });
    },
    [token],
  );

  const supprimer = useCallback(
    async (id: number) => {
      if (!token) return { success: false, message: 'Reconnectez-vous.' };
      const r = await request(API_ENDPOINTS.demarcheDocument(id), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r?.success || r?.status === 404) {
        poser({ ..._etat, docs: _etat.docs.filter((d) => d.id !== id) });
        return { success: true };
      }
      return { success: false, message: r?.message as string | undefined };
    },
    [token],
  );

  // Jamais la liste d'un autre compte, même le temps d'un rendu.
  const aMoi = etat.userId === userId && userId != null;
  return {
    token,
    docs: aMoi ? etat.docs : [],
    charge: aMoi && etat.charge,
    erreur: aMoi ? etat.erreur : null,
    recharger,
    ajouter,
    supprimer,
  };
}
