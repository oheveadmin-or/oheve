/**
 * Ajout d'une démarche au calendrier Oheve, au choix du couple.
 *
 * - Titre neutre (`titreDiscret`) : il s'affiche dans la notification de rappel,
 *   donc sur l'écran verrouillé — jamais « guet » ni « divorce ».
 * - Un recalcul (date déplacée) met à jour l'événement existant au lieu d'en
 *   créer un second.
 */
import { calendarApi } from '@/services/auth/api';

import { updateDemarches } from './store';
import type { Demarche } from './types';

const DESCRIPTION = 'Ouvrez « Mes démarches » dans Oheve pour le détail.';

export function dateCalendrier(d: Demarche): string | undefined {
  return d.dernierDelai ?? d.idealementAvant ?? d.aPartirDu;
}

function memoriser(id: string, calendarEventId: number | undefined, calendarDate: string | undefined) {
  updateDemarches((doc) => ({
    ...doc,
    avancement: {
      ...doc.avancement,
      [id]: { ...doc.avancement[id], statut: doc.avancement[id]?.statut ?? 'a_faire', calendarEventId, calendarDate },
    },
  }));
}

/** Crée l'événement, ou le met à jour s'il existe déjà. Renvoie false en cas d'échec. */
export async function ajouterAuCalendrier(token: string, d: Demarche): Promise<boolean> {
  const date = dateCalendrier(d);
  if (!date) return false;
  if (d.calendarEventId) {
    const res = (await calendarApi.updateEvent(token, d.calendarEventId, { event_date: date, title: d.titreDiscret })) as {
      success?: boolean;
    } | null;
    if (res?.success) {
      memoriser(d.id, d.calendarEventId, date);
      return true;
    }
    // Événement supprimé entre-temps du calendrier : on en recrée un.
  }
  const res = (await calendarApi.createEvent(token, {
    type: 'task',
    title: d.titreDiscret,
    description: DESCRIPTION,
    event_date: date,
  })) as { success?: boolean; data?: { id?: number } } | null;
  if (!res?.success || !res.data?.id) return false;
  memoriser(d.id, res.data.id, date);
  return true;
}

export async function retirerDuCalendrier(token: string, d: Demarche): Promise<void> {
  if (d.calendarEventId) await calendarApi.deleteEvent(token, d.calendarEventId);
  memoriser(d.id, undefined, undefined);
}

/** Après un recalcul : déplace les événements dont la date a changé. */
export async function resynchroniserCalendrier(token: string, demarches: Demarche[]): Promise<void> {
  for (const d of demarches) {
    if (!d.calendarEventId) continue;
    const date = dateCalendrier(d);
    if (date && date !== d.calendarDate) await ajouterAuCalendrier(token, d);
  }
}
