/**
 * Ancien écran « Acte de mariage » (inachevé) : remplacé par « Mes démarches ».
 * La route est gardée pour ne casser aucun ancien lien.
 */
import { Redirect } from 'expo-router';

export default function ActeMariageScreen() {
  return <Redirect href={'/(app)/demarches' as never} />;
}
