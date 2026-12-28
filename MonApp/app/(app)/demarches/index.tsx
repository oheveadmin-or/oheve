/**
 * « Mes démarches » en pleine page (accueil, profil, assistant). Même contenu
 * que le sous-onglet Démarches de la to-do.
 */
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { DemarchesContenu } from '@/components/demarches/accueil';
import { Entete } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { useAuth } from '@/contexts/auth-context';
import { isWedding } from '@/lib/event-type';

export default function DemarchesAccueil() {
  const { user } = useAuth();
  const { tache } = useLocalSearchParams<{ tache?: string }>();
  const tacheOuverte = useCallback(() => router.setParams({ tache: undefined } as never), []);

  // Bar/Bat Mitsva, Brit Mila… : cet écran n'existe pas.
  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  return (
    <ScreenLayout edges={['top', 'left', 'right']}>
      <Entete titre="Mes démarches" surtitre="Papiers du mariage" />
      <DemarchesContenu tache={tache} onTacheOuverte={tacheOuverte} />
    </ScreenLayout>
  );
}
