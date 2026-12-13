/**
 * Point d'entrée unique pour dire « voici le compte connecté » aux données de
 * planification (to-do, budget, prestataires épinglés).
 *
 * Pourquoi : ces données vivent en mémoire et dans le téléphone. Sans remise à
 * zéro au changement de compte, la to-do et le budget d'un mariage passaient
 * dans le compte Bar Mitsva ouvert ensuite sur le même téléphone.
 */
import { resetBudgetStore, setBudgetEvent } from './budget-store';
import { configurePlanningSync } from './planning-sync';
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
  resetTodoStore();
  resetBudgetStore();
  resetHomeProviders();
}
