/**
 * Choix d'un jour (AAAA-MM-JJ) en grille mensuelle, sans heure ni fuseau.
 */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { C, RADIUS } from '@/constants/OheveTheme';
import { todayLocal } from '@/lib/demarches/dates';

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const JOURS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function DateJour({ value, onChange }: { value?: string; onChange: (v: string) => void }) {
  const base = value ?? todayLocal();
  const [annee, setAnnee] = useState(Number(base.slice(0, 4)));
  const [mois, setMois] = useState(Number(base.slice(5, 7)) - 1);

  const premier = new Date(Date.UTC(annee, mois, 1)).getUTCDay(); // 0 = dimanche
  const decalage = (premier + 6) % 7; // semaine qui commence le lundi
  const nbJours = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate();
  const cases: (number | null)[] = [...Array(decalage).fill(null), ...Array.from({ length: nbJours }, (_, i) => i + 1)];

  const changer = (delta: number) => {
    const m = mois + delta;
    if (m < 0) {
      setMois(11);
      setAnnee((a) => a - 1);
    } else if (m > 11) {
      setMois(0);
      setAnnee((a) => a + 1);
    } else setMois(m);
  };

  return (
    <View style={st.wrap}>
      <View style={st.nav}>
        <Pressable hitSlop={10} onPress={() => changer(-1)} accessibilityLabel="Mois précédent">
          <Ionicons name="chevron-back" size={20} color={C.saugeDark} />
        </Pressable>
        <ThemedText style={st.mois}>
          {MOIS[mois]} {annee}
        </ThemedText>
        <Pressable hitSlop={10} onPress={() => changer(1)} accessibilityLabel="Mois suivant">
          <Ionicons name="chevron-forward" size={20} color={C.saugeDark} />
        </Pressable>
      </View>
      <View style={st.grille}>
        {JOURS.map((j, i) => (
          <ThemedText key={`j${i}`} style={[st.cell, st.entete]}>
            {j}
          </ThemedText>
        ))}
        {cases.map((d, i) => {
          if (d === null) return <View key={`v${i}`} style={st.cell} />;
          const jour = iso(annee, mois, d);
          const actif = jour === value;
          return (
            <Pressable key={jour} style={[st.cell, actif && st.actif]} onPress={() => onChange(jour)}>
              <ThemedText style={[st.num, actif && { color: '#fff', fontWeight: '700' }]}>{d}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { backgroundColor: C.card, borderRadius: RADIUS.md, padding: 12 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  mois: { fontSize: 15, fontWeight: '700', color: C.textDark },
  grille: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  entete: { fontSize: 12, color: C.textLight, textAlign: 'center', lineHeight: 38 },
  num: { fontSize: 14, color: C.textDark },
  actif: { backgroundColor: C.saugeDark },
});
