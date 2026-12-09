/**
 * Guide de bienvenue — 4 écrans, une seule fois après l'onboarding.
 *
 *   1. Bienvenue (plein écran)
 *   2. Le bouton +        ┐ style « projecteur » : l'écran s'assombrit,
 *   3. Explore            │ seul l'élément expliqué reste éclairé, avec
 *   4. L'assistant        ┘ une bulle.
 *
 * « Passer » partout. Les éléments éclairés sont repérés par tourTargetRef()
 * (lib/welcome-tour.ts) ; s'il n'est pas mesurable, la bulle s'affiche au
 * centre sans trou.
 */
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import { eventConfig, isWedding } from '@/lib/event-type';
import { measureTourTarget, type TourRect, type TourTargetId } from '@/lib/welcome-tour';

type TourUser = {
  prenom?: string | null;
  bride_name?: string | null;
  groom_name?: string | null;
  event_type?: string | null;
};

type Props = {
  visible: boolean;
  user: TourUser | null | undefined;
  /** Fin du guide : « Terminer » / « Passer » (askFirst = « Poser ma première question »). */
  onFinish: (askFirst: boolean) => void;
};

const STEPS: { target: TourTargetId; shape: 'circle' | 'pill' | 'rounded' }[] = [
  { target: 'plus', shape: 'circle' },
  { target: 'explore', shape: 'rounded' },
  { target: 'ask', shape: 'pill' },
];

const PAD = 8;
// Voile léger : l'écran de l'appli reste bien visible derrière.
const SHADE = 'rgba(52,54,48,0.5)';

function holePath(r: TourRect, shape: 'circle' | 'pill' | 'rounded', W: number, H: number): { d: string; cx: number; cy: number; rad: number; box: TourRect } {
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  const outer = `M0 0H${W}V${H}H0Z`;
  if (shape === 'circle') {
    const rad = Math.max(r.width, r.height) / 2 + PAD;
    return {
      d: `${outer} M${cx - rad} ${cy} a${rad} ${rad} 0 1 0 ${rad * 2} 0 a${rad} ${rad} 0 1 0 ${-rad * 2} 0Z`,
      cx, cy, rad,
      box: { x: cx - rad, y: cy - rad, width: rad * 2, height: rad * 2 },
    };
  }
  const box = { x: r.x - PAD, y: r.y - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
  const rad = shape === 'pill' ? box.height / 2 : 20;
  const { x, y, width: w, height: h } = box;
  const d = `${outer} M${x + rad} ${y}H${x + w - rad}A${rad} ${rad} 0 0 1 ${x + w} ${y + rad}V${y + h - rad}A${rad} ${rad} 0 0 1 ${x + w - rad} ${y + h}H${x + rad}A${rad} ${rad} 0 0 1 ${x} ${y + h - rad}V${y + rad}A${rad} ${rad} 0 0 1 ${x + rad} ${y}Z`;
  return { d, cx, cy, rad, box };
}

/** Deux anneaux entrelacés (mariage) ou étoile (autres fêtes). */
function WelcomeArt({ wedding }: { wedding: boolean }) {
  return (
    <View style={styles.artCircle}>
      <Svg width={96} height={80} viewBox="0 0 96 80">
        {wedding ? (
          <>
            <Circle cx={36} cy={46} r={24} stroke={C.saugeDark} strokeWidth={5} fill="none" />
            <Circle cx={60} cy={46} r={24} stroke={C.sauge} strokeWidth={5} fill="none" />
            <Path d="M60 8 L66 15 L60 22 L54 15 Z" stroke={C.saugeDark} strokeWidth={3} fill="none" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <Path d="M48 8 L76 56 L20 56 Z" stroke={C.saugeDark} strokeWidth={4} fill="none" strokeLinejoin="round" />
            <Path d="M48 72 L20 24 L76 24 Z" stroke={C.sauge} strokeWidth={4} fill="none" strokeLinejoin="round" />
          </>
        )}
      </Svg>
    </View>
  );
}

export function WelcomeTour({ visible, user, onFinish }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0); // 0 = bienvenue, 1..3 = projecteur
  const [rect, setRect] = useState<TourRect | null>(null);
  const [measured, setMeasured] = useState(false);

  const wedding = isWedding(user?.event_type);
  const ev = eventConfig(user?.event_type);

  useEffect(() => { if (visible) { setStep(0); setRect(null); } }, [visible]);

  // Mesure de l'élément à éclairer à chaque étape (après l'animation de la modale).
  useEffect(() => {
    if (!visible || step === 0) return;
    let alive = true;
    setMeasured(false);
    const t = setTimeout(async () => {
      const r = await measureTourTarget(STEPS[step - 1].target);
      if (alive) { setRect(r); setMeasured(true); }
    }, 120);
    return () => { alive = false; clearTimeout(t); };
  }, [visible, step, W, H]);

  const skip = () => onFinish(false);
  const next = () => setStep((s) => Math.min(s + 1, 3));

  // Guide fermé : AUCUNE modale montée. Une modale iOS gardée montée (même
  // invisible) pouvait laisser une couche qui bloque le défilement de l'Accueil.
  if (!visible) return null;

  // ── Écran 1 : bienvenue ──
  if (step === 0) {
    const bride = user?.bride_name?.trim();
    const groom = user?.groom_name?.trim();
    const names = wedding && bride && groom ? `${bride} & ${groom}` : (wedding ? bride : null) || user?.prenom?.trim() || '';
    return (
      // Toujours la MÊME modale transparente (étapes 1 à 4) : sur iOS, une
      // modale ouverte opaque le reste même si on la passe ensuite en
      // transparent → tout l'écran restait noir derrière le projecteur.
      <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={skip}>
        <View style={[styles.welcome, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
          <Pressable onPress={skip} hitSlop={12} style={styles.skipTop} accessibilityLabel="Passer le guide">
            <ThemedText style={styles.skipTxt}>Passer</ThemedText>
          </Pressable>
          <View style={styles.welcomeBody}>
            <WelcomeArt wedding={wedding} />
            <ThemedText style={styles.welcomeTitle}>
              {names ? `Bienvenue sur Oheve,\n${names}` : 'Bienvenue sur Oheve'}
            </ThemedText>
            <ThemedText style={styles.welcomeSub}>
              {wedding ? 'Votre mariage est prêt à s’organiser.' : `Tout est prêt pour organiser ${ev.withArticle}.`}
              {' '}Faisons un tour rapide de l’appli — 30 secondes, promis.
            </ThemedText>
          </View>
          <Dots active={0} />
          <Pressable style={({ pressed }) => [styles.btnPrimary, styles.welcomeBtn, pressed && { opacity: 0.9 }]} onPress={next}>
            <ThemedText style={styles.btnPrimaryTxt}>Commencer la visite</ThemedText>
          </Pressable>
        </View>
      </Modal>
    );
  }

  // ── Écrans 2 à 4 : projecteur ──
  const cfg = STEPS[step - 1];
  const hole = rect ? holePath(rect, cfg.shape, W, H) : null;
  const last = step === 3;

  const copy = step === 1
    ? { title: 'Le bouton +, votre raccourci', body: 'Ajoutez un invité, une tâche, une dépense ou posez une question à l’assistant, depuis n’importe quel écran.' }
    : step === 2
      ? { title: 'Trouvez vos prestataires', body: wedding
          ? 'Traiteurs cacher, salles, photographes, rabbins… Comparez, enregistrez vos favoris et écrivez-leur directement.'
          : 'Traiteurs cacher, salles, photographes, animateurs… Comparez, enregistrez vos favoris et écrivez-leur directement.' }
      : { title: 'Votre assistant, 24h/24', body: wedding
          ? 'Il connaît votre date, votre budget et vos invités. Demandez-lui un rétroplanning, une idée pour le Chabbat Hatan ou de répartir votre budget.'
          : `Il connaît votre date, votre budget et vos invités. Demandez-lui un rétroplanning, des idées pour ${ev.withArticle} ou de répartir votre budget.` };

  // Bulle au-dessus de la cible si elle est dans la moitié basse, sinon dessous.
  const bubbleW = Math.min(W - 32, 420);
  const bubbleLeft = (W - bubbleW) / 2;
  const below = hole ? hole.box.y + hole.box.height / 2 < H / 2 : false;
  const arrowX = hole ? Math.min(Math.max(hole.cx - bubbleLeft - 9, 24), bubbleW - 42) : 0;
  const bubblePos = !hole
    ? { top: H / 2 - 130 }
    : below
      ? { top: hole.box.y + hole.box.height + 14 }
      : { bottom: H - hole.box.y + 14 };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={skip}>
      <View style={StyleSheet.absoluteFill}>
        {/* Pendant la mesure (quelques ms) : voile simple, jamais d'écran vide. */}
        {!measured && <View style={[StyleSheet.absoluteFill, { backgroundColor: SHADE }]} />}
        {measured && (
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            {hole ? (
              <>
                <Path d={hole.d} fill={SHADE} fillRule="evenodd" />
                {cfg.shape === 'circle' ? (
                  <Circle cx={hole.cx} cy={hole.cy} r={hole.rad + 3} stroke="rgba(255,255,255,0.45)" strokeWidth={6} fill="none" />
                ) : (
                  <Rect
                    x={hole.box.x - 3} y={hole.box.y - 3} width={hole.box.width + 6} height={hole.box.height + 6}
                    rx={hole.rad + 3} stroke="rgba(255,255,255,0.45)" strokeWidth={6} fill="none"
                  />
                )}
              </>
            ) : (
              <Rect x={0} y={0} width={W} height={H} fill={SHADE} />
            )}
          </Svg>
        )}

        {measured && (
          <View style={[styles.bubble, { width: bubbleW, left: bubbleLeft }, bubblePos]}>
            {hole && (
              <View style={[styles.arrow, below ? { top: -8 } : { bottom: -8 }, { left: arrowX }]} />
            )}
            <ThemedText style={styles.stepNum}>{step + 1} / 4</ThemedText>
            <ThemedText style={styles.bubbleTitle}>{copy.title}</ThemedText>
            <ThemedText style={styles.bubbleBody}>{copy.body}</ThemedText>
            {last ? (
              <View style={{ gap: 6, marginTop: 6 }}>
                <Pressable style={({ pressed }) => [styles.btnPrimary, pressed && { opacity: 0.9 }]} onPress={() => onFinish(true)}>
                  <ThemedText style={styles.btnPrimaryTxt}>Poser ma première question</ThemedText>
                </Pressable>
                <Pressable style={styles.btnLink} onPress={() => onFinish(false)}>
                  <ThemedText style={styles.skipTxt}>Terminer la visite</ThemedText>
                </Pressable>
              </View>
            ) : (
              <View style={styles.bubbleBtns}>
                <Pressable onPress={skip} hitSlop={10} accessibilityLabel="Passer le guide">
                  <ThemedText style={styles.skipTxt}>Passer</ThemedText>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.btnPrimary, styles.btnSmall, pressed && { opacity: 0.9 }]} onPress={next}>
                  <ThemedText style={styles.btnPrimaryTxt}>Suivant</ThemedText>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

function Dots({ active }: { active: number }) {
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={[styles.dot, i === active && styles.dotActive]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  welcome: { flex: 1, backgroundColor: C.ivoire, paddingHorizontal: 24 },
  skipTop: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  skipTxt: { fontSize: 15, color: C.textMid },
  welcomeBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  artCircle: { width: 180, height: 180, borderRadius: 90, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  welcomeTitle: { fontSize: 30, fontFamily: 'OheveSerif-Medium', color: C.textDark, textAlign: 'center' },
  welcomeSub: { fontSize: 16, color: C.textMid, textAlign: 'center', lineHeight: 23, maxWidth: 340 },
  welcomeBtn: { alignSelf: 'stretch', marginTop: 18 },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.beige },
  dotActive: { width: 22, backgroundColor: C.saugeDark },

  bubble: {
    position: 'absolute', backgroundColor: '#fff', borderRadius: 22, padding: 20, gap: 6,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 12,
  },
  arrow: { position: 'absolute', width: 18, height: 18, backgroundColor: '#fff', transform: [{ rotate: '45deg' }] },
  stepNum: { fontSize: 13, fontWeight: '700', color: C.saugeDark, letterSpacing: 0.5 },
  bubbleTitle: { fontSize: 21, fontFamily: 'OheveSerif-Medium', color: C.textDark },
  bubbleBody: { fontSize: 15, color: C.textMid, lineHeight: 22 },
  bubbleBtns: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },

  btnPrimary: { minHeight: 48, borderRadius: 24, backgroundColor: C.saugeDark, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  btnSmall: { minHeight: 44 },
  btnPrimaryTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnLink: { alignItems: 'center', paddingVertical: 10 },
});
