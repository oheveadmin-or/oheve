/// <reference types="node" />
/**
 * Tests du moteur « Mes démarches » (cas du cahier des charges).
 * Lancer : npm run test:demarches (dans MonApp).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, daysBetween } from '../dates';
import { calculer, normaliserPays, resumePourAssistant } from '../engine';
import { REGLES } from '../rules';
import { emptyDoc, type DemarchesDoc, type Personne, type Reponses } from '../types';

const AUJ = '2027-01-10';
const FR_CELIB: Personne = { nationalites: ['FR'], naissance: 'FR', residence: 'FR', situation: 'celibataire', ketoubaParents: 'oui' };
const IL_CELIB: Personne = { nationalites: ['IL'], naissance: 'IL', residence: 'IL', situation: 'celibataire', ketoubaParents: 'oui' };

function doc(reponses: Reponses, extra: Partial<DemarchesDoc> = {}): DemarchesDoc {
  return { ...emptyDoc(), reponses, ...extra };
}
const ids = (r: ReturnType<typeof calculer>) => r.demarches.map((d) => d.id);
const sections = (r: ReturnType<typeof calculer>) => r.sections.map((s) => s.section);

test('dates : jour sans fuseau', () => {
  assert.equal(addDays('2027-03-31', 1), '2027-04-01');
  assert.equal(addDays('2027-03-28', -1), '2027-03-27'); // changement d'heure
  assert.equal(daysBetween('2027-01-01', '2028-01-01'), 365);
  assert.equal(normaliserPays('Israël'), 'IL');
  assert.equal(normaliserPays('France'), 'FR');
  assert.equal(normaliserPays('Belgique'), 'autre');
});

test('1. deux Français, mairie et houppa à Paris dans 10 mois', () => {
  const mairie = addDays(AUJ, 300);
  const houppa = addDays(AUJ, 303);
  const res = calculer(
    doc({
      plan: 'mairie_houppa',
      mairie: { pays: 'FR', ville: 'Paris', dateKind: 'fixee', date: mairie },
      houppa: { pays: 'FR', ville: 'Paris', dateKind: 'fixee', date: houppa },
      encadrement: 'consistoire',
      contrat: 'non',
      enfantsCommuns: 'non',
      hatan: FR_CELIB,
      kala: FR_CELIB,
    }),
    AUJ,
  );
  assert.deepEqual(sections(res), ['mairie', 'religieux', 'apres']);
  assert.ok(ids(res).includes('fr-naissance:hatan'));
  assert.ok(ids(res).includes('fr-naissance:kala'));
  assert.ok(!ids(res).some((i) => i.startsWith('c-ccam')));
  assert.ok(!ids(res).some((i) => i.startsWith('fr-traduction')));
  // Acte de naissance : à ne pas demander avant (dépôt estimé - 85 j).
  const acte = res.demarches.find((d) => d.id === 'fr-naissance:hatan')!;
  assert.equal(res.dates.depot, addDays(mairie, -60));
  assert.equal(acte.aPartirDu, addDays(res.dates.depot!, -85));
  assert.equal(acte.tropTot, true);
  assert.equal(acte.datesEstimees, true);
  // Le rendez-vous rabbin passe en premier.
  assert.equal(res.maintenant[0].id, 'rel-rdv-rabbin');
  assert.ok(res.maintenant.length <= 3);
  assert.equal(res.urgent, false);
  assert.ok(!res.alertes.some((a) => a.id === 'houppa-avant-mairie'));
  // La preuve du mariage civil ne se demande pas avant la mairie.
  const preuve = res.demarches.find((d) => d.id === 'rel-preuve-civil')!;
  assert.equal(preuve.aPartirDu, mairie);
  assert.ok(!res.maintenant.some((d) => d.id === 'rel-preuve-civil'));
  // Résumé de l'assistant sans doublon hatan / kala.
  const resume = resumePourAssistant(res, AUJ);
  assert.equal(new Set(resume.prochaines).size, resume.prochaines.length);
});

test('2. mairie à Paris, houppa à Jérusalem', () => {
  const res = calculer(
    doc({
      plan: 'mairie_houppa',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 200) },
      houppa: { pays: 'IL', dateKind: 'fixee', date: addDays(AUJ, 230) },
      encadrement: 'rabbinat',
      hatan: FR_CELIB,
      kala: FR_CELIB,
    }),
    AUJ,
  );
  assert.ok(res.parcours.civilFR && res.parcours.rabbinatIL);
  assert.ok(ids(res).includes('il-effet-civil'));
  assert.ok(ids(res).includes('il-ouverture'));
  // Pas de CCAM ni de transcription exigés d'office.
  assert.ok(!ids(res).includes('c-ccam'));
  assert.ok(!ids(res).includes('c-transcription'));
  assert.ok(!ids(res).includes('rel-preuve-civil'));
});

test('3. deux Français au Rabbinat sans mairie avant', () => {
  const res = calculer(
    doc({ plan: 'rabbinat_israel', houppa: { pays: 'IL', dateKind: 'fixee', date: addDays(AUJ, 200) }, hatan: FR_CELIB, kala: FR_CELIB }),
    AUJ,
  );
  assert.ok(ids(res).includes('c-ccam'));
  assert.ok(ids(res).includes('c-transcription'));
  assert.ok(ids(res).includes('il-ouverture'));
  assert.ok(ids(res).includes('il-celibat-etranger:hatan'));
  assert.ok(!sections(res).includes('mairie'));
  const ouverture = res.demarches.find((d) => d.id === 'il-ouverture')!;
  assert.equal(ouverture.aPartirDu, addDays(AUJ, 110));
  assert.equal(ouverture.dernierDelai, addDays(AUJ, 155));
});

test('4. une Française et un Israélien, mariage en Israël', () => {
  const res = calculer(
    doc({ plan: 'rabbinat_israel', houppa: { pays: 'IL', dateKind: 'fixee', date: addDays(AUJ, 150) }, hatan: IL_CELIB, kala: FR_CELIB }),
    AUJ,
  );
  assert.ok(ids(res).includes('c-ccam'));
  assert.ok(ids(res).includes('apres-misrad'));
  assert.ok(ids(res).includes('il-celibat-etranger:kala'));
  assert.ok(!ids(res).includes('il-celibat-etranger:hatan'));
});

test('5. deux Israéliens : aucune démarche française', () => {
  const res = calculer(
    doc({ plan: 'rabbinat_israel', houppa: { pays: 'IL', dateKind: 'fixee', date: addDays(AUJ, 150) }, hatan: IL_CELIB, kala: IL_CELIB }),
    AUJ,
  );
  const francaises = res.demarches.filter((d) => d.autorite === 'consulat' || d.autorite === 'mairie' || d.regleId.startsWith('fr-'));
  assert.deepEqual(francaises, []);
  assert.ok(ids(res).includes('apres-misrad'));
});

test('6. divorcé au civil sans guet : étape bloquante et sensible', () => {
  const res = calculer(
    doc({
      plan: 'mairie_houppa',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 250) },
      houppa: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 252) },
      encadrement: 'consistoire',
      hatan: { ...FR_CELIB, situation: 'divorce', divorceCivil: 'oui', guet: 'non' },
      kala: FR_CELIB,
    }),
    AUJ,
  );
  const guet = res.demarches.find((d) => d.id === 'rel-guet:hatan')!;
  assert.ok(guet.bloquant && guet.sensible);
  assert.ok(!/guet|divorce/i.test(guet.titreDiscret));
  assert.ok(ids(res).includes('fr-divorce:hatan'));
  // Jamais dans le résumé pour l'assistant.
  const resume = resumePourAssistant(res, AUJ);
  assert.ok(!JSON.stringify(resume).match(/guet|divorce|union/i));
});

test('7. ketouba des parents introuvable : remonte en premier', () => {
  const res = calculer(
    doc({
      plan: 'mairie_houppa',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 300) },
      houppa: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 300) },
      encadrement: 'consistoire',
      hatan: FR_CELIB,
      kala: { ...FR_CELIB, ketoubaParents: 'introuvable' },
    }),
    AUJ,
  );
  assert.equal(res.maintenant[0].id, 'rel-ketouba-parents:kala');
});

test('8. conjoint né à l’étranger : traduction et acte de 6 mois', () => {
  const res = calculer(
    doc({
      plan: 'mairie_seule',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 200) },
      hatan: { nationalites: ['autre'], naissance: 'autre', residence: 'FR', situation: 'celibataire' },
      kala: FR_CELIB,
    }),
    AUJ,
  );
  assert.ok(ids(res).includes('fr-traduction:hatan'));
  assert.ok(ids(res).includes('fr-naissance-etranger:hatan'));
  assert.ok(ids(res).includes('fr-coutume:hatan'));
  assert.ok(!ids(res).includes('fr-naissance:hatan'));
  assert.ok(!ids(res).includes('fr-traduction:kala'));
});

test('9. mariage dans 3 semaines, rien de commencé : mode urgent, jamais « trop tard »', () => {
  const res = calculer(
    doc({
      plan: 'mairie_houppa',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 20) },
      houppa: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 21) },
      encadrement: 'consistoire',
      hatan: FR_CELIB,
      kala: FR_CELIB,
    }),
    AUJ,
  );
  assert.equal(res.urgent, true);
  assert.ok(res.alertes.some((a) => a.id === 'urgent' && a.niveau === 'bloquant'));
  assert.ok(res.maintenant.every((d) => d.bloquant));
  const tout = JSON.stringify(res);
  assert.ok(!/trop tard/i.test(tout));
});

test('10. houppa avant la mairie en France : alerte bloquante', () => {
  const res = calculer(
    doc({
      plan: 'mairie_houppa',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 200) },
      houppa: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 190) },
      hatan: FR_CELIB,
      kala: FR_CELIB,
    }),
    AUJ,
  );
  const a = res.alertes.find((x) => x.id === 'houppa-avant-mairie');
  assert.ok(a && a.niveau === 'bloquant');
});

test('11. date repoussée de 6 mois : acte reçu signalé périmé, statut gardé', () => {
  const mairie = addDays(AUJ, 60);
  const r: Reponses = { plan: 'mairie_seule', mairie: { pays: 'FR', dateKind: 'fixee', date: mairie }, hatan: FR_CELIB, kala: FR_CELIB };
  const avancement = { 'fr-naissance:hatan': { statut: 'recu' as const, emisLe: addDays(AUJ, -5) } };
  const avant = calculer(doc(r, { avancement }), AUJ);
  assert.equal(avant.demarches.find((d) => d.id === 'fr-naissance:hatan')!.fait, true);

  const r2: Reponses = { ...r, mairie: { ...r.mairie, date: addDays(mairie, 182) } };
  const apres = calculer(doc(r2, { avancement }), AUJ);
  const acte = apres.demarches.find((d) => d.id === 'fr-naissance:hatan')!;
  assert.equal(acte.statut, 'recu'); // rien n'est perdu
  assert.equal(acte.fait, false); // mais il faudra le redemander
  assert.equal(acte.validite?.valable, false);
  assert.ok(apres.alertes.some((a) => a.id === 'perime:fr-naissance:hatan'));
});

test('12. mairie seulement / couple mixte : aucune démarche religieuse imposée', () => {
  const res = calculer(
    doc({
      plan: 'mairie_seule',
      mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 200) },
      hatan: FR_CELIB,
      kala: { ...FR_CELIB, ketoubaParents: 'non_maries_religieusement' },
    }),
    AUJ,
  );
  assert.deepEqual(sections(res), ['mairie', 'apres']);
  assert.ok(!res.alertes.some((a) => a.id === 'calendrier-juif'));
  assert.ok(!JSON.stringify([res.demarches, res.alertes, res.manquantes]).match(/ketouba|rabbin|guet/i));
});

test('13. pays non pris en charge : liste générique signalée', () => {
  const res = calculer(
    doc({ plan: 'mairie_seule', mairie: { pays: 'autre', paysNom: 'Belgique', dateKind: 'fixee', date: addDays(AUJ, 200) }, hatan: FR_CELIB, kala: FR_CELIB }),
    AUJ,
  );
  assert.ok(ids(res).includes('civil-autre-pays'));
  assert.ok(res.alertes.some((a) => a.id === 'pays-non-detaille'));
  assert.ok(!ids(res).some((i) => i.startsWith('fr-')));
  // Un Français qui se marie à l'étranger : CCAM.
  assert.ok(ids(res).includes('c-ccam'));
});

test('14. tout « Je ne sais pas » : papiers communs + réponses manquantes', () => {
  const res = calculer(
    doc({
      plan: 'inconnu',
      hatan: { situation: 'inconnu', ketoubaParents: 'inconnu' },
      kala: { situation: 'en_parler' },
    }),
    AUJ,
  );
  assert.deepEqual(ids(res).sort(), ['commun-identite:hatan', 'commun-identite:kala', 'commun-naissance:hatan', 'commun-naissance:kala']);
  assert.ok(res.manquantes.some((q) => q.id === 'plan'));
  assert.ok(res.manquantes.some((q) => q.id === 'hatan-situation'));
});

test('date du profil préremplie comme date de houppa (jamais redemandée)', () => {
  const res = calculer(doc({ plan: 'mairie_houppa', mairie: { pays: 'FR' }, encadrement: 'consistoire' }), AUJ, {
    dateMariage: addDays(AUJ, 100),
    pays: 'France',
  });
  assert.equal(res.dates.houppa, addDays(AUJ, 100));
  assert.ok(res.parcours.religieuxFR);
  assert.ok(res.manquantes.some((q) => q.label === 'La date de la mairie'));
});

test('demandes de la mairie et pièces modifiées : jamais écrasées par un recalcul', () => {
  const r: Reponses = { plan: 'mairie_seule', mairie: { pays: 'FR', dateKind: 'fixee', date: addDays(AUJ, 200) }, hatan: FR_CELIB, kala: FR_CELIB };
  const d = doc(r, {
    persos: [{ id: 'perso-1', titre: 'Attestation sur l’honneur', section: 'mairie' }],
    surcharges: { 'fr-domicile:hatan': { pieces: ['Facture de moins de 3 mois'] }, 'fr-temoins': { retiree: true } },
  });
  const res = calculer(d, AUJ);
  assert.ok(ids(res).includes('perso-1'));
  assert.deepEqual(res.demarches.find((x) => x.id === 'fr-domicile:hatan')!.pieces, ['Facture de moins de 3 mois']);
  assert.ok(!ids(res).includes('fr-temoins'));
  // Le texte libre n'est jamais transmis à l'assistant.
  assert.ok(!JSON.stringify(resumePourAssistant(res, AUJ)).includes('honneur'));
});

test('houppa en Israël hors Rabbinat : alerte', () => {
  const res = calculer(
    doc({ plan: 'houppa_mairie_faite', houppa: { pays: 'IL', dateKind: 'fixee', date: addDays(AUJ, 100) }, encadrement: 'autre_communaute', hatan: FR_CELIB, kala: FR_CELIB }),
    AUJ,
  );
  assert.ok(res.alertes.some((a) => a.id === 'hors-rabbinat'));
  assert.ok(!ids(res).includes('il-ouverture'));
  assert.ok(ids(res).includes('rel-preuve-civil-faite'));
});

test('règles complètes et vérifiées depuis moins de 6 mois', () => {
  const vus = new Set<string>();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  for (const r of REGLES) {
    assert.ok(!vus.has(r.id), `identifiant en double : ${r.id}`);
    vus.add(r.id);
    assert.ok(r.source.startsWith('https://'), `source manquante : ${r.id}`);
    assert.ok(r.titreDiscret.startsWith('Mes démarches'), `titre discret : ${r.id}`);
    assert.ok(!/guet|divorc|conversion|veuf|veuve|décès/i.test(r.titreDiscret), `titre discret sensible : ${r.id}`);
    assert.ok(daysBetween(r.verifieLe, aujourdhui) <= 183, `règle à revérifier (plus de 6 mois) : ${r.id}`);
    assert.ok(!/\d+\s?(€|₪|shekel)/i.test(r.pourquoi + (r.pieces ?? []).join(' ')), `montant en dur : ${r.id}`);
  }
});
