import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { C } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { isWedding, PREMIUM_VALUE_TOTAL, premiumTexts, premiumValueItems } from '@/lib/event-type';
import { usePremiumPrice } from '@/lib/iap';
import { PurchaseLegal } from './purchase-legal';
import { ThemedText } from './themed-text';

type Props = {
  visible: boolean;
  onClose: () => void;
};

const featuresFor = (eventType?: string | null) => [
  `${premiumTexts(eventType).siteLabel} personnalisé`,
  'Faire-part numérique premium',
  ...(isWedding(eventType) ? ['Save the Date en PDF'] : []),
  'RSVP intelligent',
  'Gestion invités illimitée',
  'Plan de table interactif',
  premiumTexts(eventType).contribution,
  'Hébergements & infos pratiques',
  'Galerie photos',
  'QR Code invités',
  isWedding(eventType) ? 'Liste de mariage' : 'Liste de cadeaux',
  premiumTexts(eventType).support,
];

export function PaywallModal({ visible, onClose }: Props) {
  const price = usePremiumPrice();
  const { user } = useAuth();
  const texts = premiumTexts(user?.event_type);
  const handleBuy = () => {
    onClose();
    router.push('/(app)/premium');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
          {/* Badge */}
          <View style={s.badge}>
            <ThemedText style={s.badgeTxt}>OHEVE PREMIUM</ThemedText>
          </View>

          <ThemedText style={s.title}>{texts.headline}</ThemedText>
          <ThemedText style={s.subtitle}>Une seule formule. Aucun abonnement. Aucun coût caché.</ThemedText>

          {/* Features */}
          <View style={s.features}>
            {featuresFor(user?.event_type).map((f, i) => (
              <View key={i} style={s.featureRow}>
                <Ionicons name="checkmark-circle" size={16} color={C.sauge} />
                <ThemedText style={s.featureText}>{f}</ThemedText>
              </View>
            ))}
          </View>

          {/* Valeur réelle */}
          <View style={s.valueBox}>
            <ThemedText style={s.valueTitle}>Valeur réelle</ThemedText>
            {premiumValueItems(user?.event_type).map((v, i) => (
              <View key={i} style={s.valueRow}>
                <ThemedText style={s.valueLabel}>{v.label}</ThemedText>
                <ThemedText style={s.valuePrice}>{v.price}</ThemedText>
              </View>
            ))}
            <View style={s.valueDivider} />
            <View style={s.valueRow}>
              <ThemedText style={s.valueTotalLabel}>Total</ThemedText>
              <ThemedText style={s.valueTotalStrike}>{PREMIUM_VALUE_TOTAL}</ThemedText>
            </View>
            <View style={s.valueRow}>
              <ThemedText style={s.valueTodayLabel}>Aujourd'hui</ThemedText>
              <ThemedText style={s.valueTodayPrice}>{price}</ThemedText>
            </View>
          </View>

          {/* CTA */}
          <Pressable style={s.buyBtn} onPress={handleBuy}>
            <Ionicons name="heart" size={18} color="#fff" />
            <ThemedText style={s.buyBtnTxt}>{texts.cta} — {price}</ThemedText>
          </Pressable>

          <Pressable style={s.cancelBtn} onPress={onClose}>
            <ThemedText style={s.cancelTxt}>Pas maintenant</ThemedText>
          </Pressable>

          <View style={s.secureRow}>
            <Ionicons name="shield-checkmark-outline" size={13} color={C.textLight} />
            <ThemedText style={s.secureTxt}>Paiement unique · Sécurisé · Aucun abonnement</ThemedText>
          </View>

          {/* Détail de l'offre + liens légaux (Apple Guideline 3.1.2) */}
          <PurchaseLegal
            productTitle="Oheve Premium"
            duration="Achat unique — accès illimité dans le temps"
            price={`${price} TTC, une seule fois`}
            extra="Aucun abonnement, aucun renouvellement automatique."
            onNavigate={onClose}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    maxHeight: '92%',
  },
  scroll: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 36, gap: 16 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#ece8e0', alignSelf: 'center', marginBottom: 4, marginTop: 8 },
  badge: { backgroundColor: C.sauge, borderRadius: 99, paddingHorizontal: 16, paddingVertical: 6, alignSelf: 'center' },
  badgeTxt: { color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 1 },
  title: { fontSize: 22, fontFamily: 'OheveSerif-Medium', color: C.textDark, textAlign: 'center', lineHeight: 28 },
  subtitle: { fontSize: 14, color: C.textMid, textAlign: 'center', lineHeight: 20 },
  features: { gap: 10, backgroundColor: C.card, borderRadius: 16, padding: 16 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: { fontSize: 14, color: C.textMid, flex: 1 },
  valueBox: { borderWidth: 1.5, borderColor: C.saugePale, borderRadius: 16, padding: 16, gap: 8 },
  valueTitle: { fontSize: 13, fontWeight: '700', color: C.textLight, marginBottom: 4 },
  valueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  valueLabel: { fontSize: 13, color: C.textMid },
  valuePrice: { fontSize: 13, color: C.textMid },
  valueDivider: { height: 1, backgroundColor: '#ece8e0', marginVertical: 4 },
  valueTotalLabel: { fontSize: 13, color: C.textLight },
  valueTotalStrike: { fontSize: 13, color: C.textLight, textDecorationLine: 'line-through' },
  valueTodayLabel: { fontSize: 15, fontWeight: '700', color: C.textDark },
  valueTodayPrice: { fontSize: 24, fontFamily: 'OheveSerif-Medium', color: C.saugeDark },
  buyBtn: {
    backgroundColor: C.sauge, borderRadius: 16, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buyBtnTxt: { color: '#fff', fontWeight: '800', fontSize: 16 },
  cancelBtn: { alignItems: 'center', paddingVertical: 8 },
  cancelTxt: { fontSize: 14, color: C.textLight },
  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  secureTxt: { fontSize: 11, color: C.textLight, textAlign: 'center', flexShrink: 1 },
});
