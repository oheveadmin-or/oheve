/**
 * Point d'entrée unique pour dire « voici le compte connecté » aux données de
 * planification (to-do, budget, prestataires épinglés).
 *
 * Pourquoi : ces données vivent en mémoire et dans le téléphone. Sans remise à
 * zéro au changement de compte, la to-do et le budget d'un mariage passaient
 * dans le compte Bar Mitsva ouvert ensuite sur le même téléphone.
 */
import { resetBudgetStore, setBudgetEvent } from './budget-store';
import { effacerCopiesPdf } from './demarches/copies-pdf';
import { resetDemarchesStore } from './demarches/store';
import { clearScopeCache, configurePlanningSync, type PlanningScope } from './planning-sync';
import { resetHomeProviders } from './providers-store';
import { resetTodoStore, setTodoEvent } from './todo-store';

type AccountLike = {
  id: number;
  accessToken?: string;
  event_type?: string | null;
  needed_providers?: string[] | null;
};

let _activeId: number | null = null;

export function activateAccount(user: AccountLike): void {
  configurePlanningSync(user.accessToken ?? null, user.id);
  if (_activeId !== user.id) {
    _activeId = user.id;
    resetTodoStore();
    resetBudgetStore();
    resetHomeProviders();
    resetDemarchesStore();
  }
  setTodoEvent(user.event_type);
  setBudgetEvent(user.event_type, user.needed_providers);
}

export function isActiveAccount(id?: number | null): boolean {
  return id != null && _activeId === id;
}

/** Déconnexion : plus rien du compte précédent ne reste en mémoire. */
export function deactivateAccount(): void {
  if (_activeId === null) return;
  _activeId = null;
  configurePlanningSync(null, null);
  effacerCopiesPdf();
  resetTodoStore();
  resetBudgetStore();
  resetHomeProviders();
  resetDemarchesStore();
}

/**
 * Compte supprimé : on efface aussi ses caches de planification sur ce
 * téléphone (dont « Mes démarches », données sensibles). Le serveur, lui,
 * supprime tout en cascade (wedding_planning ON DELETE CASCADE).
 */
export async function forgetAccountOnDevice(userId?: number | null): Promise<void> {
  if (userId == null) return;
  const scopes: PlanningScope[] = ['todo', 'budget', 'providers', 'seating', 'demarches'];
  resetDemarchesStore();
  await Promise.all([effacerCopiesPdf(), ...scopes.map((s) => clearScopeCache(s, userId))]);
}
