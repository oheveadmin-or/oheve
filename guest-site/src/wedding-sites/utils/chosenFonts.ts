/**
 * Polices de l'étape « Style » vraiment choisies par le couple pour un faire-part :
 * une police égale à celle du modèle (ou vide = « Auto ») ne remplace pas le dessin
 * d'origine du faire-part.
 */
import { ALL_STYLE_PRESETS } from '../data/weddingThemes';
import type { WeddingTheme } from '../types';

type FontKey = 'fontFamily' | 'titleFontFamily' | 'scriptFontFamily';

export function chosenFont(theme: WeddingTheme, key: FontKey): string | undefined {
  const value = theme[key]?.trim();
  if (!value) return undefined;
  const preset = ALL_STYLE_PRESETS.find((p) => p.id === theme.style)?.theme;
  return preset && preset[key]?.trim() === value ? undefined : value;
}
