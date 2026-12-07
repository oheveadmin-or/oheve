/**
 * Suggestions de questions pour l'Assistant Oheve (Accueil + écran du chat).
 * Elles changent selon l'événement et l'écran d'où on ouvre l'assistant.
 */
import { eventConfig, isWedding } from './event-type';

const SCREEN_SUGGESTIONS: Record<string, string[]> = {
  budget: ['Mon budget est-il bien réparti ?', 'Où puis-je économiser sans que ça se voie ?', 'Combien prévoir pour le traiteur ?'],
  invites: ["Fais-moi le point sur ma liste d'invités", 'Comment gérer les +1 et les enfants ?', 'Combien inviter avec mon budget ?'],
  plan_de_table: ['Qui n’est pas encore placé ?', 'Comment placer deux familles qui ne s’entendent pas ?', 'Combien de tables me faut-il ?'],
};

export function assistantSuggestions(eventType?: string | null, screen?: string | null): string[] {
  if (screen && SCREEN_SUGGESTIONS[screen]) return SCREEN_SUGGESTIONS[screen];
  if (isWedding(eventType)) {
    return ['Fais-moi un rétroplanning', 'Aide-moi à répartir mon budget', 'Les traiteurs les mieux notés', 'Des idées pour le Henné'];
  }
  const ev = eventConfig(eventType);
  return ['Fais-moi un rétroplanning', 'Aide-moi à répartir mon budget', `Des idées pour ${ev.withArticle}`, 'Trouver un traiteur'];
}


/**
 * 2–3 suggestions pour la barre « Demande à Oheve » de l'Accueil, selon
 * l'avancement : pas de date → rétroplanning d'abord ; pas de budget → budget ;
 * sinon prestataires et idées.
 */
export function homeSuggestions(user?: { event_type?: string | null; date_mariage?: string; budget_global?: number; budget_total?: number } | null): string[] {
  const wedding = isWedding(user?.event_type);
  const out: string[] = [];
  out.push(user?.date_mariage ? 'Mon rétroplanning' : 'Quand fixer la date ?');
  out.push(user?.budget_global || user?.budget_total ? 'Répartir mon budget' : 'Quel budget prévoir ?');
  out.push(wedding ? 'Idées Henné' : `Idées pour ${eventConfig(user?.event_type).withArticle}`);
  return out;
}
