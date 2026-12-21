/**
 * Hook React de « Mes démarches » : document synchronisé + résultat du moteur.
 */
import { useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { isWedding } from '@/lib/event-type';

import { hasPlanningAccount } from '../planning-sync';
import { todayLocal } from './dates';
import { calculer } from './engine';
import {
  getDemarchesDoc,
  isDemarchesLoaded,
  loadDemarches,
  setDemarchesProfil,
  subscribeDemarches,
  updateDemarches,
} from './store';
import type { Profil } from './types';

export function useDemarchesProfil(): Profil {
  const { user } = useAuth();
  return useMemo(
    () => ({
      dateMariage: user?.date_mariage ?? null,
      ville: user?.wedding_city ?? null,
      pays: user?.wedding_country ?? null,
      prenomHatan: user?.groom_name ?? null,
      prenomKala: user?.bride_name ?? null,
    }),
    [user?.date_mariage, user?.wedding_city, user?.wedding_country, user?.groom_name, user?.bride_name],
  );
}

export function useDemarches() {
  const { user } = useAuth();
  const profil = useDemarchesProfil();
  const [doc, setDoc] = useState(getDemarchesDoc());
  const [ready, setReady] = useState(isDemarchesLoaded());
  const actif = Boolean(user) && isWedding(user?.event_type);

  useEffect(() => {
    setDemarchesProfil(profil);
  }, [profil]);

  useEffect(() => {
    // Le compte est activé par le layout parent, dont les effets passent APRÈS
    // ceux de cet écran (ouverture directe, notification au démarrage) : on
    // (re)charge dès que le compte est connu, et après chaque remise à zéro.
    const charger = () => {
      if (!actif || !hasPlanningAccount() || isDemarchesLoaded()) return;
      loadDemarches().then(() => {
        setDoc(getDemarchesDoc());
        setReady(isDemarchesLoaded());
      });
    };
    const unsub = subscribeDemarches(() => {
      setDoc(getDemarchesDoc());
      setReady(isDemarchesLoaded());
      charger();
    });
    charger();
    return unsub;
  }, [actif, user?.id]);

  const aujourdhui = todayLocal();
  const resultat = useMemo(() => calculer(doc, aujourdhui, profil), [doc, aujourdhui, profil]);

  return { doc, ready, resultat, profil, actif, update: updateDemarches };
}
