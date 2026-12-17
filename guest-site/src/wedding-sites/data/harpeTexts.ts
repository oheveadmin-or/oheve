/**
 * Phrases propres à « La Harpe de David » : l'enfant parle à la première personne.
 * Le builder les met dans les cases de l'étape « Textes » quand on choisit ce
 * modèle : ce qui est écrit dans les cases est exactement ce que voient les invités.
 */
import type { InvitationTexts, WeddingSiteContent } from '../types';
import type { InvitationTextField } from './invitationTexts';
import { defaultInvitationTexts, invitationTextFields } from './invitationTexts';

export const HARPE_STYLE = 'faire-part-harpe';

export const HARPE_WELCOME = 'Treize ans, treize cordes, et une mélodie à écrire avec vous.';
export const HARPE_THANKS = 'je vous invite à ma montée à la Torah, puis à la fête.';

const THANKS_HE = 'אני מזמין אתכם לעלייה שלי לתורה, ואחריה למסיבה.';

/** Cases de l'étape « Textes » pour ce modèle (proposition et emplacement) */
export function harpeTextFields(eventType?: string | null): InvitationTextField[] {
  return invitationTextFields(eventType).map((f) => {
    if (f.key === 'thanks') return { ...f, title: "L'invitation", hint: 'Sous les noms des parents', fr: HARPE_THANKS, he: THANKS_HE };
    if (f.key === 'invitation') return { ...f, title: 'Avant la date', fr: 'Retrouvons-nous le', he: 'ניפגש ביום' };
    if (f.key === 'reception') return { ...f, title: 'Après les horaires', hint: 'Sous les horaires et les lieux' };
    return { ...f, hint: f.key === 'dressCode' ? 'Sous les horaires, le petit mot de la fin' : `${f.hint}, sous les horaires` };
  });
}

type Draft = { content: WeddingSiteContent; welcomeText: string };

/** Passe les phrases jamais modifiées à la voix du modèle (ou les rend au texte commun en le quittant) */
export function swapHarpeTexts(draft: Draft, from: string, to: string, eventType?: string | null): Draft {
  if ((from === HARPE_STYLE) === (to === HARPE_STYLE)) return draft;
  const common = defaultInvitationTexts(eventType);
  const model: InvitationTexts = { ...common, thanks: { fr: HARPE_THANKS, he: '' }, invitation: { fr: '', he: '' } };
  const [before, after] = to === HARPE_STYLE ? [common, model] : [model, common];
  const texts: InvitationTexts = { ...(draft.content.invitationTexts ?? before) };
  for (const k of ['thanks', 'invitation'] as const) {
    const current = texts[k];
    if ((current?.fr ?? '').trim() === (before[k]?.fr ?? '').trim() && !current?.he?.trim()) texts[k] = after[k];
  }
  const welcome = draft.welcomeText.trim();
  return {
    content: { ...draft.content, invitationTexts: texts },
    welcomeText: to === HARPE_STYLE ? welcome || HARPE_WELCOME : welcome === HARPE_WELCOME ? '' : draft.welcomeText,
  };
}
