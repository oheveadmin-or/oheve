/**
 * Questionnaire de « Mes démarches » : une question par écran, modifiable à
 * tout moment. Une question n'apparaît que si elle sert au calcul.
 * Chaque question sensible propose « Je ne sais pas » et « Je préfère en parler ».
 */
import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { DateJour } from '@/components/demarches/date-jour';
import { Bouton, Choix, Entete } from '@/components/demarches/ui';
import { ScreenLayout } from '@/components/screen-layout';
import { ThemedText } from '@/components/themed-text';
import { C, RADIUS, SERIF } from '@/constants/OheveTheme';
import { useAuth } from '@/contexts/auth-context';
import { formatDay } from '@/lib/demarches/dates';
import { normaliserPays } from '@/lib/demarches/engine';
import { getDemarchesDoc, updateDemarches } from '@/lib/demarches/store';
import type { DateKind, Lieu, Pays, Personne, Profil, Reponses } from '@/lib/demarches/types';
import { useDemarches } from '@/lib/demarches/use-demarches';
import { isWedding } from '@/lib/event-type';

type Etape = {
  id: string;
  titre: string;
  aide?: string;
  visible: (r: Reponses) => boolean;
  rendu: (r: Reponses, set: (patch: Partial<Reponses>) => void, profil: Profil) => ReactNode;
};

const religieux = (r: Reponses) =>
  r.plan === 'mairie_houppa' || r.plan === 'houppa_mairie_faite' || r.plan === 'rabbinat_israel';
const civil = (r: Reponses) => r.plan === 'mairie_houppa' || r.plan === 'mairie_seule';

const INCERTAIN = [
  { v: 'inconnu', label: 'Je ne sais pas' },
  { v: 'en_parler', label: 'Je préfère en parler au rabbin / à la mairie' },
] as const;

function Options<T extends string>({
  valeur,
  options,
  onChange,
}: {
  valeur?: T;
  options: readonly { v: T; label: string; sous?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: 10 }}>
      {options.map((o) => (
        <Choix key={o.v} label={o.label} sous={o.sous} actif={valeur === o.v} onPress={() => onChange(o.v)} />
      ))}
    </View>
  );
}

function Sous({ children }: { children: ReactNode }) {
  return <ThemedText style={st.sous}>{children}</ThemedText>;
}

/** Pays + ville + date d'un lieu (mairie ou houppa). */
function BlocLieu({
  lieu,
  onChange,
  pays,
  datePrefill,
}: {
  lieu: Lieu;
  onChange: (l: Lieu) => void;
  pays: { v: Pays | 'inconnu'; label: string }[] | null;
  datePrefill?: string | null;
}) {
  const kind: DateKind | undefined = lieu.dateKind ?? (datePrefill ? 'fixee' : undefined);
  const date = lieu.date ?? (kind !== 'inconnue' ? datePrefill ?? undefined : undefined);
  return (
    <View style={{ gap: 12 }}>
      {pays ? (
        <>
          <Sous>Pays</Sous>
          <View style={st.chips}>
            {pays.map((p) => (
              <Pressable
                key={p.v}
                style={[st.chip, lieu.pays === p.v && st.chipActif]}
                onPress={() => onChange({ ...lieu, pays: p.v })}
              >
                <ThemedText style={[st.chipTxt, lieu.pays === p.v && { color: '#fff' }]}>{p.label}</ThemedText>
              </Pressable>
            ))}
          </View>
          {lieu.pays === 'autre' ? (
            <TextInput
              style={st.input}
              placeholder="Quel pays ? (Belgique, Suisse…)"
              placeholderTextColor={C.textLight}
              value={lieu.paysNom ?? ''}
              onChangeText={(t) => onChange({ ...lieu, paysNom: t })}
            />
          ) : null}
        </>
      ) : null}
      <Sous>Ville</Sous>
      <TextInput
        style={st.input}
        placeholder="Ville"
        placeholderTextColor={C.textLight}
        value={lieu.ville ?? ''}
        onChangeText={(t) => onChange({ ...lieu, ville: t })}
      />
      <Sous>La date est…</Sous>
      <View style={st.chips}>
        {(
          [
            ['fixee', 'Fixée'],
            ['approx', 'Approximative'],
            ['inconnue', 'Pas encore connue'],
          ] as const
        ).map(([v, label]) => (
          <Pressable
            key={v}
            style={[st.chip, kind === v && st.chipActif]}
            onPress={() => onChange({ ...lieu, dateKind: v, date: v === 'inconnue' ? undefined : date })}
          >
            <ThemedText style={[st.chipTxt, kind === v && { color: '#fff' }]}>{label}</ThemedText>
          </Pressable>
        ))}
      </View>
      {kind && kind !== 'inconnue' ? (
        <>
          {date ? (
            <ThemedText style={st.dateChoisie}>
              {formatDay(date)}
              {!lieu.date && datePrefill ? '  ·  reprise de votre profil' : ''}
            </ThemedText>
          ) : null}
          <DateJour value={date} onChange={(d) => onChange({ ...lieu, dateKind: kind, date: d })} />
        </>
      ) : null}
    </View>
  );
}

function etapesPersonne(qui: 'hatan' | 'kala', nom: string): Etape[] {
  const get = (r: Reponses): Personne => r[qui] ?? {};
  const setP = (r: Reponses, set: (p: Partial<Reponses>) => void, patch: Partial<Personne>) =>
    set({ [qui]: { ...get(r), ...patch } } as Partial<Reponses>);
  const PAYS: { v: Pays; label: string }[] = [
    { v: 'FR', label: 'France' },
    { v: 'IL', label: 'Israël' },
    { v: 'autre', label: 'Autre' },
  ];
  const ligne = (r: Reponses, set: (p: Partial<Reponses>) => void, champ: 'naissance' | 'residence') => (
    <View style={st.chips}>
      {PAYS.map((p) => (
        <Pressable
          key={p.v}
          style={[st.chip, get(r)[champ] === p.v && st.chipActif]}
          onPress={() => setP(r, set, { [champ]: p.v })}
        >
          <ThemedText style={[st.chipTxt, get(r)[champ] === p.v && { color: '#fff' }]}>{p.label}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
  return [
    {
      id: `${qui}-origine`,
      titre: `D'où vient ${nom} ?`,
      aide: 'Plusieurs nationalités possibles.',
      visible: () => true,
      rendu: (r, set) => {
        const nat = get(r).nationalites ?? [];
        return (
          <View style={{ gap: 12 }}>
            <Sous>Nationalité(s)</Sous>
            <View style={st.chips}>
              {PAYS.map((p) => {
                const actif = nat.includes(p.v);
                return (
                  <Pressable
                    key={p.v}
                    style={[st.chip, actif && st.chipActif]}
                    onPress={() =>
                      setP(r, set, { nationalites: actif ? nat.filter((x) => x !== p.v) : [...nat, p.v] })
                    }
                  >
                    <ThemedText style={[st.chipTxt, actif && { color: '#fff' }]}>{p.label}</ThemedText>
                  </Pressable>
                );
              })}
            </View>
            <Sous>Pays de naissance</Sous>
            {ligne(r, set, 'naissance')}
            <Sous>Pays où {nom} habite</Sous>
            {ligne(r, set, 'residence')}
          </View>
        );
      },
    },
    {
      id: `${qui}-situation`,
      titre: `Situation de ${nom}`,
      visible: () => true,
      rendu: (r, set) => {
        const p = get(r);
        return (
          <View style={{ gap: 10 }}>
            <Options
              valeur={p.situation}
              onChange={(v) => setP(r, set, { situation: v })}
              options={[
                { v: 'celibataire', label: 'Célibataire' },
                { v: 'divorce', label: 'Divorcé(e)' },
                { v: 'veuf', label: 'Veuf ou veuve' },
                ...INCERTAIN,
              ]}
            />
            {p.situation === 'divorce' && civil(r) ? (
              <>
                <Sous>Le divorce civil est-il prononcé ?</Sous>
                <Options
                  valeur={p.divorceCivil}
                  onChange={(v) => setP(r, set, { divorceCivil: v })}
                  options={[{ v: 'oui', label: 'Oui' }, { v: 'non', label: 'Pas encore' }, ...INCERTAIN]}
                />
              </>
            ) : null}
            {p.situation === 'divorce' && religieux(r) ? (
              <>
                <Sous>Le guet a-t-il été obtenu ?</Sous>
                <Options
                  valeur={p.guet}
                  onChange={(v) => setP(r, set, { guet: v })}
                  options={[
                    { v: 'oui', label: 'Oui' },
                    { v: 'en_cours', label: 'En cours' },
                    { v: 'non', label: 'Non' },
                    ...INCERTAIN,
                  ]}
                />
              </>
            ) : null}
          </View>
        );
      },
    },
    {
      id: `${qui}-ketouba`,
      titre: `Avez-vous la ketouba des parents de ${nom} ?`,
      visible: religieux,
      rendu: (r, set) => (
        <Options
          valeur={get(r).ketoubaParents}
          onChange={(v) => setP(r, set, { ketoubaParents: v })}
          options={[
            { v: 'oui', label: 'Oui' },
            { v: 'non', label: 'Non, pas encore' },
            { v: 'introuvable', label: 'Introuvable' },
            { v: 'non_maries_religieusement', label: 'Parents non mariés religieusement' },
            ...INCERTAIN,
          ]}
        />
      ),
    },
    {
      id: `${qui}-a-voir`,
      titre: `Une situation à voir avec le rabbin pour ${nom} ?`,
      aide: 'Conversion, adoption ou autre. Aucun détail n’est demandé : Oheve vous rappellera juste d’en parler tôt.',
      visible: religieux,
      rendu: (r, set) => (
        <Options
          valeur={get(r).aVoirAvecRabbin === undefined ? undefined : get(r).aVoirAvecRabbin ? 'oui' : 'non'}
          onChange={(v) => setP(r, set, { aVoirAvecRabbin: v === 'oui' })}
          options={[
            { v: 'non', label: 'Non' },
            { v: 'oui', label: 'Oui, un point à voir' },
          ]}
        />
      ),
    },
    {
      id: `${qui}-protection`,
      titre: `Une mesure de protection pour ${nom} ?`,
      aide: 'Tutelle ou curatelle. Question facultative : vous pouvez passer.',
      visible: civil,
      rendu: (r, set) => (
        <Options
          valeur={get(r).mesureProtection === undefined ? undefined : get(r).mesureProtection ? 'oui' : 'non'}
          onChange={(v) => setP(r, set, { mesureProtection: v === 'oui' })}
          options={[
            { v: 'non', label: 'Non' },
            { v: 'oui', label: 'Oui' },
          ]}
        />
      ),
    },
  ];
}

export default function Questionnaire() {
  const { user } = useAuth();
  const { profil, ready } = useDemarches();
  const [r, setR] = useState<Reponses>(() => getDemarchesDoc().reponses ?? {});
  const [index, setIndex] = useState(0);
  const charge = useRef(false);

  const paysProfil = normaliserPays(profil.pays);
  const nomHatan = profil.prenomHatan?.trim() || 'le hatan';
  const nomKala = profil.prenomKala?.trim() || 'la kala';

  const toutes: Etape[] = useMemo(
    () => [
      {
        id: 'plan',
        titre: 'Que prévoyez-vous ?',
        visible: () => true,
        rendu: (rr, set) => (
          <Options
            valeur={rr.plan}
            onChange={(v) => set({ plan: v })}
            options={[
              { v: 'mairie_houppa', label: 'Mairie et houppa' },
              { v: 'mairie_seule', label: 'Mairie seulement' },
              { v: 'houppa_mairie_faite', label: 'Houppa, la mairie est déjà faite' },
              { v: 'rabbinat_israel', label: 'Mariage au Rabbinat en Israël' },
              { v: 'inconnu', label: 'Je ne sais pas encore' },
            ]}
          />
        ),
      },
      {
        id: 'mairie',
        titre: 'Où et quand, la mairie ?',
        aide: 'Il n’y a pas de mariage civil en Israël : choisissez « Autre pays » pour un mariage civil hors de France.',
        visible: civil,
        rendu: (rr, set) => (
          <View style={{ gap: 14 }}>
            <BlocLieu
              lieu={{ pays: rr.mairie?.pays ?? (paysProfil === 'FR' ? 'FR' : undefined), ville: rr.mairie?.ville ?? (paysProfil === 'FR' ? profil.ville ?? undefined : undefined), ...rr.mairie }}
              onChange={(l) => set({ mairie: l })}
              pays={[
                { v: 'FR', label: 'France' },
                { v: 'autre', label: 'Autre pays' },
                { v: 'inconnu', label: 'Je ne sais pas' },
              ]}
              datePrefill={rr.plan === 'mairie_seule' ? profil.dateMariage : undefined}
            />
            <Sous>Date de dépôt du dossier (facultatif)</Sous>
            <ThemedText style={st.aide}>
              Sans elle, Oheve l’estime à 2 mois avant la mairie. Elle sert à calculer la validité de l’acte de naissance.
            </ThemedText>
            {rr.depotMairie ? (
              <View style={st.depotRow}>
                <ThemedText style={st.dateChoisie}>{formatDay(rr.depotMairie)}</ThemedText>
                <Pressable onPress={() => set({ depotMairie: undefined })} hitSlop={8}>
                  <ThemedText style={{ color: C.error }}>Effacer</ThemedText>
                </Pressable>
              </View>
            ) : null}
            <DateJour value={rr.depotMairie} onChange={(d) => set({ depotMairie: d })} />
          </View>
        ),
      },
      {
        id: 'houppa',
        titre: 'Où et quand, la houppa ?',
        visible: religieux,
        rendu: (rr, set) => (
          <BlocLieu
            lieu={{ pays: rr.houppa?.pays ?? paysProfil, ville: rr.houppa?.ville ?? profil.ville ?? undefined, ...rr.houppa }}
            onChange={(l) => set({ houppa: l })}
            pays={
              rr.plan === 'rabbinat_israel'
                ? null
                : [
                    { v: 'FR', label: 'France' },
                    { v: 'IL', label: 'Israël' },
                    { v: 'autre', label: 'Autre pays' },
                    { v: 'inconnu', label: 'Je ne sais pas' },
                  ]
            }
            datePrefill={profil.dateMariage}
          />
        ),
      },
      {
        id: 'encadrement',
        titre: 'Qui encadre le mariage juif ?',
        visible: (rr) => religieux(rr) && rr.plan !== 'rabbinat_israel',
        rendu: (rr, set) => (
          <Options
            valeur={rr.encadrement}
            onChange={(v) => set({ encadrement: v })}
            options={[
              { v: 'consistoire', label: 'Le Consistoire' },
              { v: 'autre_communaute', label: 'Une autre communauté ou un rabbin' },
              { v: 'rabbinat', label: 'Le Rabbinat en Israël' },
              { v: 'pas_choisi', label: 'Pas encore choisi' },
              ...INCERTAIN,
            ]}
          />
        ),
      },
      {
        id: 'contrat',
        titre: 'Un contrat de mariage ?',
        visible: civil,
        rendu: (rr, set) => (
          <Options
            valeur={rr.contrat}
            onChange={(v) => set({ contrat: v })}
            options={[
              { v: 'oui', label: 'Oui' },
              { v: 'non', label: 'Non' },
              { v: 'a_decider', label: 'À décider' },
            ]}
          />
        ),
      },
      {
        id: 'enfants',
        titre: 'Avez-vous déjà des enfants ensemble ?',
        visible: civil,
        rendu: (rr, set) => (
          <Options
            valeur={rr.enfantsCommuns}
            onChange={(v) => set({ enfantsCommuns: v })}
            options={[
              { v: 'non', label: 'Non' },
              { v: 'oui', label: 'Oui' },
            ]}
          />
        ),
      },
      ...etapesPersonne('hatan', nomHatan),
      ...etapesPersonne('kala', nomKala),
    ],
    [paysProfil, profil.ville, profil.dateMariage, nomHatan, nomKala],
  );

  // Le document arrive du serveur après l'ouverture : on reprend ses réponses
  // une fois, à la question où le couple s'était arrêté.
  useEffect(() => {
    if (!ready || charge.current) return;
    charge.current = true;
    const doc = getDemarchesDoc();
    const reponses = doc.reponses ?? {};
    setR(reponses);
    if (!doc.questionnaireFini && doc.etapeId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- une seule fois, à l'arrivée du document serveur
      setIndex(Math.max(0, toutes.filter((e) => e.visible(reponses)).findIndex((e) => e.id === doc.etapeId)));
    }
  }, [ready, toutes]);

  const etapes = toutes.filter((e) => e.visible(r));
  const i = Math.min(index, etapes.length - 1);
  const etape = etapes[i];

  if (user && !isWedding(user.event_type)) return <Redirect href={'/(app)/(tabs)' as never} />;

  const set = (patch: Partial<Reponses>) => setR((prev) => ({ ...prev, ...patch }));

  /** Les réponses préremplies (profil) sont enregistrées telles quelles. */
  const enregistrer = (fini: boolean, etapeId?: string) => {
    const rr = { ...r };
    if (civil(rr)) {
      rr.mairie = {
        pays: rr.mairie?.pays ?? (paysProfil === 'FR' ? 'FR' : undefined),
        ...rr.mairie,
      };
    }
    updateDemarches((doc) => ({ ...doc, reponses: rr, questionnaireFini: doc.questionnaireFini || fini, etapeId }));
  };

  /** Retour à la page d'où viennent les questions (to-do ou Mes démarches). */
  const sortir = () => (router.canGoBack() ? router.back() : router.replace('/(app)/demarches' as never));

  /** Quitter en route : on garde les réponses et la question en cours. */
  const garder = () => enregistrer(false, etape.id);

  const suivant = () => {
    if (i >= etapes.length - 1) {
      enregistrer(true);
      sortir();
      return;
    }
    enregistrer(false, etapes[i + 1].id);
    setIndex(i + 1);
  };
  const precedent = () => {
    if (i === 0) {
      garder();
      sortir();
      return;
    }
    enregistrer(false, etapes[i - 1].id);
    setIndex(i - 1);
  };

  return (
    <ScreenLayout edges={['top', 'left', 'right', 'bottom']}>
      <Entete titre="Vos réponses" surtitre={`Question ${i + 1} sur ${etapes.length}`} onBack={precedent} onFermer={garder} />
      <View style={st.barre}>
        <View style={[st.barreFill, { width: `${((i + 1) / etapes.length) * 100}%` }]} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={st.contenu} keyboardShouldPersistTaps="handled">
          <ThemedText style={st.question}>{etape.titre}</ThemedText>
          {etape.aide ? <ThemedText style={st.aide}>{etape.aide}</ThemedText> : null}
          {etape.rendu(r, set, profil)}
        </ScrollView>
        <View style={st.pied}>
          <Pressable onPress={suivant} style={st.passer} hitSlop={8}>
            <ThemedText style={st.passerTxt}>Passer</ThemedText>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Bouton
              label={i >= etapes.length - 1 ? 'Voir mes démarches' : 'Suivant'}
              icone={i >= etapes.length - 1 ? 'checkmark' : 'arrow-forward'}
              onPress={suivant}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}

const st = StyleSheet.create({
  barre: { height: 4, borderRadius: 2, backgroundColor: C.beige, overflow: 'hidden', marginBottom: 8 },
  barreFill: { height: 4, backgroundColor: C.sauge },
  contenu: { paddingVertical: 12, gap: 14, paddingBottom: 40 },
  question: { fontSize: 24, fontFamily: SERIF.medium, color: C.textDark, lineHeight: 31 },
  aide: { fontSize: 13.5, color: C.textMid, lineHeight: 19 },
  sous: { fontSize: 13, color: C.textLight, fontWeight: '600', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    backgroundColor: C.card,
    borderWidth: 1.5,
    borderColor: C.beige,
  },
  chipActif: { backgroundColor: C.saugeDark, borderColor: C.saugeDark },
  chipTxt: { fontSize: 14, color: C.textMid, fontWeight: '600' },
  input: {
    backgroundColor: C.card,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderColor: C.beige,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: C.textDark,
  },
  dateChoisie: { fontSize: 14, color: C.saugeDark, fontWeight: '700' },
  depotRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pied: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  passer: { paddingHorizontal: 8, paddingVertical: 10 },
  passerTxt: { color: C.textLight, fontSize: 15, fontWeight: '600' },
});
