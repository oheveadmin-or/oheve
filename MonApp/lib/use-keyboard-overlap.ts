/**
 * Hauteur du clavier qui RECOUVRE réellement une vue, mesurée à l'écran.
 *
 * Remplace KeyboardAvoidingView là où son `keyboardVerticalOffset` devinait la
 * hauteur de l'en-tête : sur l'Assistant, il comptait l'en-tête deux fois →
 * un grand vide (~150 pt) entre la barre de saisie et le clavier.
 *
 * Ici : quand le clavier apparaît, on mesure le bas de la vue dans la fenêtre
 * et on renvoie seulement la partie cachée par le clavier (0 si Android a déjà
 * redimensionné la fenêtre). Usage :
 *
 *   const { attach, overlap, open } = useKeyboardOverlap();
 *   <View ref={attach} style={{ flex: 1, paddingBottom: overlap }}>…</View>
 */
import { useEffect, useState } from 'react';
import { Keyboard, Platform, type KeyboardEvent, type View } from 'react-native';

export function useKeyboardOverlap() {
  // Vue mesurée, reçue par son `ref` (état et non useRef : lisible pendant le rendu).
  const [node, attach] = useState<View | null>(null);
  const [overlap, setOverlap] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    // iOS renvoie aussi keyboardWillShow quand la hauteur change (emoji,
    // suggestions) : la mesure est refaite à chaque fois.
    const onShow = (e: KeyboardEvent) => {
      const kbTop = e.endCoordinates.screenY;
      setOpen(true);
      if (!node) return;
      node.measureInWindow((_x, y, _w, h) => {
        const bottom = y + h; // le padding est À L'INTÉRIEUR de la vue : h ne change pas
        setOverlap(Math.max(0, Math.round(bottom - kbTop)));
      });
    };
    const onHide = () => { setOpen(false); setOverlap(0); };

    const a = Keyboard.addListener(showEvt, onShow);
    const b = Keyboard.addListener(hideEvt, onHide);
    return () => { a.remove(); b.remove(); };
  }, [node]);

  return { attach, overlap, open };
}
