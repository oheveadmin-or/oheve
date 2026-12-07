/**
 * Bouton « Aide IA » : ouvre l'Assistant Oheve déjà centré sur l'écran en
 * cours (Budget, Invités, Plan de table). Masqué pour les prestataires.
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';

export function AiHelpButton({
  screen,
  compact = false,
  style,
}: {
  screen: 'budget' | 'invites' | 'plan_de_table';
  /** Icône seule (en-têtes déjà chargés de boutons). */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { user } = useAuth();
  if (user?.role !== 'client' && user?.role !== 'admin') return null;
  return (
    <Pressable
      style={({ pressed }) => [compact ? styles.compact : styles.pill, pressed && { opacity: 0.8 }, style]}
      onPress={() => router.push({ pathname: '/(app)/assistant', params: { screen } } as never)}
      hitSlop={8}
      accessibilityLabel="Aide de l'assistant Oheve"
    >
      <Ionicons name="sparkles" size={compact ? 16 : 14} color={C.saugeDark} />
      {!compact && <ThemedText style={styles.txt}>Aide IA</ThemedText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16,
    backgroundColor: C.saugePale, flexShrink: 0,
  },
  compact: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.saugePale,
  },
  txt: { fontSize: 13, fontWeight: '700', color: C.saugeDark },
});
