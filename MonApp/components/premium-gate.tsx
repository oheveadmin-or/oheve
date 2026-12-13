import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { usePremiumAccess } from '@/hooks/use-premium-access';
import { isWedding, PREMIUM_VALUE_TOTAL, premiumTexts, premiumValueItems } from '@/lib/event-type';
import { usePremiumPrice } from '@/lib/iap';
import { PurchaseLegal } from './purchase-legal';
import { ThemedText } from './themed-text';

type Props = {
  feature: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  children: React.ReactNode;
};

export function PremiumGate({ feature, icon, children }: Props) {
  const { hasPremiumAccess } = usePremiumAccess();
  const insets = useSafeAreaInsets();
  const price = usePremiumPrice();
  const { user } = useAuth();
  const texts = premiumTexts(user?.event_type);

  if (hasPremiumAccess) return <>{children}</>;

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom + 20 }]}>
      {/* Header minimal */}
      <View style={s.header}>
        <Pressable
          // Budget est un onglet : rien derrière → retour à l'Accueil.
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)' as never))}
          hitSlop={12}
          accessibilityLabel="Retour"
        >
          <Ionicons name="arrow-back" size={22} color={C.sauge} />
        </Pressable>
        <ThemedText style={s.headerTitle}>{feature}</ThemedText>
        <View style={{ width: 22 }} />
      </View>

      {/* Contenu bloqué */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Icône verrou */}
        <View style={s.lockWrap}>
          <View style={s.lockBg}>
            <Ionicons name={icon} size={36} color={C.sauge} />
          </View>
          <View style={s.lockBadge}>
            <Ionicons name="lock-closed" size={14} color="#fff" />
          </View>
        </View>

        <ThemedText style={s.title}>Fonctionnalité Premium</ThemedText>
        <ThemedText style={s.subtitle}>
          <ThemedText style={s.featureName}>{feature}</ThemedText>
          {' '}est inclus dans Oheve Premium.{'\n'}Débloquez tout pour {price} paiement unique.
        </ThemedText>

        {/* Ce qui est inclus */}
        <View style={s.includesBox}>
          <ThemedText style={s.includesTitle}>Oheve Premium inclut</ThemedText>
          {[
            `${texts.siteLabel} personnalisé`,
            'Liste des invités illimitée',
            'Plan de table interactif',
            'Faire-part numérique',
            'RSVP intelligent',
            texts.contribution,
            'Budget complet',
            // Shopping : réservé aux mariages, ne pas le promettre aux autres.
            ...(isWedding(user?.event_type) ? ['Shopping mariage : la sélection Oheve'] : []),
            'Et bien plus…',
          ].map((f, i) => (
            <View key={i} style={s.row}>
              <Ionicons name="checkmark-circle" size={15} color={C.sauge} />
              <ThemedText style={s.rowTxt}>{f}</ThemedText>
            </View>
          ))}
        </View>

        {/* Valeur réelle */}
        <View style={s.valueBox}>
          {premiumValueItems(user?.event_type).map((v, i) => (
            <View key={i} style={s.valueRow}>
              <ThemedText style={s.valueLabel}>{v.label}</ThemedText>
              <ThemedText style={s.valuePrice}>{v.price}</ThemedText>
            </View>
          ))}
          <View style={s.valueDivider} />
          <View style={s.valueRow}>
            <ThemedText style={s.totalStrikeLabel}>Total séparé</ThemedText>
            <ThemedText style={s.totalStrike}>{PREMIUM_VALUE_TOTAL}</ThemedText>
          </View>
          <View style={s.valueRow}>
            <ThemedText style={s.todayLabel}>Oheve Premium</ThemedText>
            <ThemedText style={s.todayPrice}>{price}</ThemedText>
          </View>
        </View>

        {/* CTA */}
        <Pressable style={s.cta} onPress={() => router.push('/(app)/premium' as never)}>
          <Ionicons name="heart" size={18} color="#fff" />
          <ThemedText style={s.ctaTxt}>{texts.cta} · {price}</ThemedText>
        </Pressable>

        <View style={s.trustRow}>
          <Ionicons name="shield-checkmark-outline" size={12} color={C.textLight} />
          <ThemedText style={s.trustTxt}>Paiement unique · Sécurisé · Aucun abonnement</ThemedText>
        </View>

        {/* Détail de l'offre + liens légaux (Apple Guideline 3.1.2) */}
        <PurchaseLegal
          productTitle="Oheve Premium"
          duration="Achat unique — accès illimité dans le temps"
          price={`${price} TTC, une seule fois`}
          extra="Aucun abonnement, aucun renouvellement automatique."
        />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#f5f2ed',
  },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: C.textDark },

  content: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 40, gap: 20 },

  lockWrap: { alignSelf: 'center', position: 'relative', marginBottom: 4 },
  lockBg: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: C.saugePale,
    alignItems: 'center', justifyContent: 'center',
  },
  lockBadge: {
    position: 'absolute', bottom: -4, right: -4,
    backgroundColor: C.saugeDark, borderRadius: 99,
    width: 26, height: 26, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
  },

  title: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark, textAlign: 'center' },
  subtitle: { fontSize: 14, color: C.textMid, textAlign: 'center', lineHeight: 22 },
  featureName: { fontWeight: '700', color: C.saugeDark },

  includesBox: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 8 },
  includesTitle: { fontSize: 12, fontWeight: '700', color: C.textLight, letterSpacing: 0.5, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowTxt: { fontSize: 13, color: C.textMid },

  valueBox: { borderWidth: 1.5, borderColor: C.saugePale, borderRadius: 16, padding: 14, gap: 8 },
  valueRow: { flexDirection: 'row', justifyContent: 'space-between' },
  valueLabel: { fontSize: 12, color: C.textMid },
  valuePrice: { fontSize: 12, color: C.textMid },
  valueDivider: { height: 1, backgroundColor: '#ece8e0' },
  totalStrikeLabel: { fontSize: 12, color: C.textLight },
  totalStrike: { fontSize: 12, color: C.textLight, textDecorationLine: 'line-through' },
  todayLabel: { fontSize: 14, fontWeight: '700', color: C.textDark },
  todayPrice: { fontSize: 20, fontFamily: 'OheveSerif-Medium', color: C.saugeDark },

  cta: {
    backgroundColor: C.sauge, borderRadius: 16, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  ctaTxt: { color: '#fff', fontWeight: '800', fontSize: 16 },

  trustRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  trustTxt: { fontSize: 11, color: C.textLight, textAlign: 'center', flexShrink: 1 },
});
