/**
 * Moteur de « Mes démarches » : réponses + dates + aujourd'hui → démarches.
 *
 * Pur et sans React. Tout ce qui dépend de la situation du couple vient des
 * règles (`rules.ts`) ; ce fichier ne fait que les évaluer, calculer les dates
 * à rebours et produire alertes, priorités et progression.
 *
 * Le couple garde la main : ses statuts, ses pièces réécrites, ses démarches
 * ajoutées ou retirées sont indexés par identifiant stable (règle + personne),
 * donc un recalcul (date déplacée, réponse changée) ne les écrase jamais.
 */
import { addDays, daysBetween, dayOfWeek, formatDay, isIsoDay } from './dates';
import { QUESTIONS_APPELS, REGLES, type CondCouple, type CondPersonne, type Regle } from './rules';
import {
  SECTION_LABELS,
  type Alerte,
  type DemarchesDoc,
  type Demarche,
  type Lieu,
  type Parcours,
  type Pays,
  type Personne,
  type Profil,
  type QuestionManquante,
  type Qui,
  type Reponses,
  type Resultat,
  type ResumeAssistant,
  type Section,
  type Statut,
} from './types';

/** Statuts qui comptent comme « fait » pour la progression. */
export const STATUTS_FAITS: Statut[] = ['recu', 'depose', 'valide', 'pas_concerne'];

/** Seuil du mode « Urgent » (jours avant la première date). */
export const JOURS_URGENT = 45;

/** Estimation du dépôt mairie quand le couple ne l'a pas saisi (conseil Oheve). */
export const DEPOT_ESTIME_JOURS = 60;

const SECTIONS_ORDRE: Section[] = ['mairie', 'religieux', 'israel', 'apres'];

/** « France », « Israël », « Israel », « ישראל » → code simplifié. */
export function normaliserPays(v?: string | null): Pays | undefined {
  if (!v) return undefined;
  const s = v
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!s) return undefined;
  if (s === 'fr' || s.startsWith('france')) return 'FR';
  if (s === 'il' || s.startsWith('israel') || s === 'ישראל') return 'IL';
  return 'autre';
}

function paysLieu(l: Lieu | undefined, defaut?: Pays): Pays | undefined {
  if (l?.pays && l.pays !== 'inconnu') return l.pays;
  if (l?.pays === 'inconnu') return undefined;
  return defaut;
}

function dateLieu(l: Lieu | undefined, defaut?: string | null): string | undefined {
  if (l?.dateKind === 'inconnue') return undefined;
  if (l?.date && isIsoDay(l.date)) return l.date;
  return defaut && isIsoDay(defaut) ? defaut : undefined;
}

function nationalites(p?: Personne): Pays[] {
  return Array.isArray(p?.nationalites) ? p!.nationalites! : [];
}

export function calculerParcours(r: Reponses, profil: Profil = {}): Parcours {
  const plan = r.plan ?? 'inconnu';
  const paysProfil = normaliserPays(profil.pays);
  const francais = [r.hatan, r.kala].some((p) => nationalites(p).includes('FR'));
  const israelien = [r.hatan, r.kala].some((p) => nationalites(p).includes('IL'));

  const civil = plan === 'mairie_houppa' || plan === 'mairie_seule';
  const religieuxPlan = plan === 'mairie_houppa' || plan === 'houppa_mairie_faite' || plan === 'rabbinat_israel';

  // Il n'existe pas de mariage civil en Israël : une « mairie » hors France est générique.
  const paysMairie = civil ? paysLieu(r.mairie, paysProfil) : undefined;
  const civilFR = civil && paysMairie === 'FR';
  const civilAutre = civil && (paysMairie === 'autre' || paysMairie === 'IL');

  const paysHouppa = plan === 'rabbinat_israel' ? 'IL' : religieuxPlan ? paysLieu(r.houppa, paysProfil) : undefined;
  const encadrement = plan === 'rabbinat_israel' ? 'rabbinat' : r.encadrement;
  const horsRabbinatIL =
    religieuxPlan && paysHouppa === 'IL' && (encadrement === 'consistoire' || encadrement === 'autre_communaute');
  const rabbinatIL = religieuxPlan && paysHouppa === 'IL' && !horsRabbinatIL;
  const religieuxFR = religieuxPlan && paysHouppa === 'FR';
  const religieuxAutre = religieuxPlan && paysHouppa === 'autre';

  // CCAM : un Français qui se marie à l'étranger sans mairie française avant.
  const ccam = francais && ((plan === 'rabbinat_israel' && rabbinatIL) || civilAutre);

  let libelle = 'Parcours à préciser';
  if (plan === 'mairie_seule') libelle = civilFR ? 'Mariage civil en France' : 'Mariage civil à l’étranger';
  else if (plan === 'houppa_mairie_faite')
    libelle = `Houppa${paysHouppa === 'IL' ? ' en Israël' : paysHouppa === 'FR' ? ' en France' : ''}, mairie déjà faite`;
  else if (plan === 'rabbinat_israel') libelle = 'Mariage au Rabbinat en Israël';
  else if (plan === 'mairie_houppa') {
    const m = civilFR ? 'Mairie en France' : 'Mairie à l’étranger';
    const h = paysHouppa === 'IL' ? (rabbinatIL ? 'houppa en Israël (Rabbinat)' : 'houppa en Israël') : paysHouppa === 'FR' ? 'houppa en France' : 'houppa';
    libelle = `${m}, puis ${h}`;
  }

  return {
    civilFR,
    religieuxFR,
    rabbinatIL,
    ccam,
    transcription: ccam,
    effetCivilAvantIsrael: plan === 'mairie_houppa' && civilFR && rabbinatIL,
    horsRabbinatIL,
    civilAutrePays: civilAutre,
    religieuxAutrePays: religieuxAutre,
    mairieFaite: plan === 'houppa_mairie_faite',
    majEtatCivilIL: rabbinatIL && israelien,
    inconnu: plan === 'inconnu',
    libelle,
  };
}

function condCouple(c: CondCouple, p: Parcours, r: Reponses): boolean {
  switch (c) {
    case 'civilFR': return p.civilFR;
    case 'religieuxFR': return p.religieuxFR;
    case 'rabbinatIL': return p.rabbinatIL;
    case 'ccam': return p.ccam;
    case 'transcription': return p.transcription;
    case 'effetCivil': return p.effetCivilAvantIsrael;
    case 'civilAutre': return p.civilAutrePays;
    case 'religieuxAutre': return p.religieuxAutrePays;
    case 'religieux': return p.religieuxFR || p.rabbinatIL || p.religieuxAutrePays || p.horsRabbinatIL;
    case 'mairieFaite': return p.mairieFaite;
    case 'majEtatCivilIL': return p.majEtatCivilIL;
    case 'inconnu': return p.inconnu;
    case 'pasInconnu': return !p.inconnu;
    case 'contratOui': return r.contrat === 'oui';
    case 'contratADecider': return r.contrat === 'a_decider';
    case 'enfants': return r.enfantsCommuns === 'oui';
    case 'encadrementAutre': return r.encadrement === 'autre_communaute';
    default: return false;
  }
}

function condPersonne(c: CondPersonne, p: Personne = {}): boolean {
  const nat = nationalites(p);
  const francais = nat.includes('FR');
  const acteEtranger = !francais && (p.naissance === 'IL' || p.naissance === 'autre');
  const divorce = p.situation === 'divorce';
  switch (c) {
    case 'francais': return francais;
    case 'acteFrancais': return !acteEtranger;
    case 'acteEtranger': return acteEtranger;
    case 'nationaliteEtrangere': return nat.length > 0 && !francais;
    case 'divorce': return divorce;
    case 'divorceGuetManquant': return divorce && p.guet !== 'oui';
    case 'divorceGuetObtenu': return divorce && p.guet === 'oui';
    case 'veuf': return p.situation === 'veuf';
    case 'veufOuAVoir': return p.situation === 'veuf' || p.aVoirAvecRabbin === true;
    case 'protection': return p.mesureProtection === true;
    case 'ketoubaManquante':
      return p.ketoubaParents === 'introuvable' || p.ketoubaParents === 'non' || p.ketoubaParents === 'non_maries_religieusement';
    case 'residentHorsIsrael': return p.residence ? p.residence !== 'IL' : nat.length > 0 && !nat.includes('IL');
    case 'israelien': return nat.includes('IL');
    default: return false;
  }
}

export type Ancres = {
  mairie?: string;
  houppa?: string;
  depot?: string;
  mariage?: string;
  depotEstime: boolean;
  approx: { mairie: boolean; houppa: boolean };
};

export function calculerAncres(r: Reponses, p: Parcours, profil: Profil = {}): Ancres {
  const plan = r.plan ?? 'inconnu';
  // Une seule date dans le profil : c'est la houppa, sauf pour un mariage civil seul.
  const mairie = dateLieu(r.mairie, plan === 'mairie_seule' ? profil.dateMariage : undefined);
  const houppa = plan === 'mairie_seule' ? undefined : dateLieu(r.houppa, profil.dateMariage);
  const depotSaisi = r.depotMairie && isIsoDay(r.depotMairie) ? r.depotMairie : undefined;
  const depot = p.civilFR ? depotSaisi ?? (mairie ? addDays(mairie, -DEPOT_ESTIME_JOURS) : undefined) : undefined;
  const mariage = plan === 'rabbinat_israel' ? houppa : p.civilAutrePays ? mairie : mairie ?? houppa;
  return {
    mairie,
    houppa,
    depot,
    mariage,
    depotEstime: p.civilFR && !depotSaisi,
    approx: {
      mairie: r.mairie?.dateKind === 'approx' || (!r.mairie?.date && Boolean(mairie)),
      houppa: r.houppa?.dateKind === 'approx',
    },
  };
}

function prenomDe(qui: Qui, profil: Profil): string {
  if (qui === 'hatan') return profil.prenomHatan?.trim() || 'le hatan';
  if (qui === 'kala') return profil.prenomKala?.trim() || 'la kala';
  return 'vous deux';
}

function demarcheDepuisRegle(
  regle: Regle,
  qui: Qui,
  doc: DemarchesDoc,
  ancres: Ancres,
  aujourdhui: string,
  profil: Profil,
): Demarche | null {
  const id = qui === 'couple' ? regle.id : `${regle.id}:${qui}`;
  const surcharge = doc.surcharges?.[id];
  if (surcharge?.retiree) return null;
  const av = doc.avancement?.[id];
  const statut: Statut = av?.statut ?? 'a_faire';

  const d = regle.delais;
  const ancre = d ? ancres[d.ancre] : undefined;
  const at = (n?: number) => (ancre && n != null ? addDays(ancre, -n) : undefined);
  const aPartirDu = at(d?.debut);
  const idealementAvant = at(d?.ideal);
  const dernierDelai = at(d?.limite);
  const datesEstimees =
    Boolean(d) &&
    ((d!.ancre === 'depot' && ancres.depotEstime) ||
      (d!.ancre === 'mairie' && ancres.approx.mairie) ||
      (d!.ancre === 'houppa' && ancres.approx.houppa));

  let validite: Demarche['validite'] = null;
  if (d?.validiteJours && ancre && av?.emisLe && isIsoDay(av.emisLe)) {
    const jusquAu = addDays(av.emisLe, d.validiteJours);
    validite = { valable: daysBetween(av.emisLe, ancre) <= d.validiteJours, jusquAu };
  }

  const fait = STATUTS_FAITS.includes(statut) && (validite ? validite.valable : true);
  const echeance = dernierDelai ?? idealementAvant;
  const enRetard = !fait && Boolean(echeance) && aujourdhui > echeance!;
  const tropTot = !fait && Boolean(aPartirDu) && aujourdhui < aPartirDu!;

  return {
    id,
    regleId: regle.id,
    section: regle.section,
    qui,
    pourQui: qui === 'couple' ? 'Pour vous deux' : `Pour ${prenomDe(qui, profil)}`,
    titre: regle.titre,
    pourquoi: regle.pourquoi,
    ou: regle.ou,
    autorite: regle.autorite,
    pieces: surcharge?.pieces ?? regle.pieces ?? [],
    erreurs: regle.erreurs ?? [],
    type: regle.type,
    bloquant: Boolean(regle.bloquant),
    sensible: Boolean(regle.sensible),
    priorite: regle.priorite,
    source: regle.source,
    verifieLe: regle.verifieLe,
    aConfirmer: regle.aConfirmer,
    lien: regle.lien,
    todoIds: regle.todoIds ?? [],
    aPartirDu,
    idealementAvant,
    dernierDelai,
    datesEstimees,
    validite,
    titreDiscret: regle.titreDiscret,
    statut,
    fait,
    enRetard,
    tropTot,
    perso: false,
    surchargee: Boolean(surcharge?.pieces),
    note: av?.note,
    emisLe: av?.emisLe,
    calendarEventId: av?.calendarEventId,
    calendarDate: av?.calendarDate,
  };
}

function trierMaintenant(a: Demarche, b: Demarche): number {
  if (a.bloquant !== b.bloquant) return a.bloquant ? -1 : 1;
  if (a.enRetard !== b.enRetard) return a.enRetard ? -1 : 1;
  if (a.priorite !== b.priorite) return a.priorite - b.priorite;
  const ea = a.dernierDelai ?? a.idealementAvant ?? '9999';
  const eb = b.dernierDelai ?? b.idealementAvant ?? '9999';
  return ea.localeCompare(eb);
}

function questionsManquantes(r: Reponses, p: Parcours, ancres: Ancres): QuestionManquante[] {
  const out: QuestionManquante[] = [];
  const plan = r.plan ?? 'inconnu';
  const religieux = plan === 'mairie_houppa' || plan === 'houppa_mairie_faite' || plan === 'rabbinat_israel';
  const civil = plan === 'mairie_houppa' || plan === 'mairie_seule';
  if (plan === 'inconnu') out.push({ id: 'plan', label: 'Ce que vous prévoyez (mairie, houppa, Rabbinat…)' });
  if (civil && !p.civilFR && !p.civilAutrePays) out.push({ id: 'mairie', label: 'Le pays de la mairie' });
  if (civil && !ancres.mairie) out.push({ id: 'mairie', label: 'La date de la mairie' });
  if (religieux && !ancres.houppa) out.push({ id: 'houppa', label: 'La date de la houppa' });
  if (religieux && !p.rabbinatIL && !p.religieuxFR && !p.religieuxAutrePays && !p.horsRabbinatIL)
    out.push({ id: 'houppa', label: 'Le pays de la houppa' });
  if (
    religieux &&
    plan !== 'rabbinat_israel' &&
    (!r.encadrement || r.encadrement === 'inconnu' || r.encadrement === 'pas_choisi')
  )
    out.push({ id: 'encadrement', label: 'Qui encadre le mariage juif' });
  if (p.civilFR && !r.contrat) out.push({ id: 'contrat', label: 'Le contrat de mariage' });
  for (const qui of ['hatan', 'kala'] as const) {
    const per = r[qui] ?? {};
    const nom = qui === 'hatan' ? 'du hatan' : 'de la kala';
    if (nationalites(per).length === 0) out.push({ id: `${qui}-origine`, label: `La nationalité ${nom}` });
    if (!per.situation || per.situation === 'inconnu') out.push({ id: `${qui}-situation`, label: `La situation ${nom}` });
    if (religieux && (!per.ketoubaParents || per.ketoubaParents === 'inconnu'))
      out.push({ id: `${qui}-ketouba`, label: `La ketouba des parents ${nom}` });
  }
  // Dédoublonne par identifiant de question (garde le premier libellé).
  const vus = new Set<string>();
  return out.filter((q) => (vus.has(q.id + q.label) ? false : (vus.add(q.id + q.label), true)));
}

/** Calcul complet. `aujourdhui` en AAAA-MM-JJ (jour local du téléphone). */
export function calculer(doc: DemarchesDoc, aujourdhui: string, profil: Profil = {}): Resultat {
  const r = doc.reponses ?? {};
  const parcours = calculerParcours(r, profil);
  const ancres = calculerAncres(r, parcours, profil);

  const demarches: Demarche[] = [];
  for (const regle of REGLES) {
    if (!regle.si.every((c) => condCouple(c, parcours, r))) continue;
    const quis: Qui[] =
      regle.qui === 'couple'
        ? ['couple']
        : (['hatan', 'kala'] as const).filter((q) => (regle.siPersonne ?? []).every((c) => condPersonne(c, r[q])));
    for (const qui of quis) {
      const d = demarcheDepuisRegle(regle, qui, doc, ancres, aujourdhui, profil);
      if (d) demarches.push(d);
    }
  }

  // Demandes de la mairie / du rabbin : elles passent avant les règles d'Oheve.
  for (const perso of doc.persos ?? []) {
    const av = doc.avancement?.[perso.id];
    const statut: Statut = av?.statut ?? 'a_faire';
    demarches.push({
      id: perso.id,
      regleId: 'perso',
      section: perso.section,
      qui: 'couple',
      pourQui: 'Demandé par votre interlocuteur',
      titre: perso.titre,
      pourquoi: perso.note || 'Ajouté par vous, à la demande de votre mairie, rabbin ou consulat.',
      ou: '',
      autorite: 'couple',
      pieces: perso.pieces ?? [],
      erreurs: [],
      type: 'officiel',
      bloquant: false,
      sensible: true, // texte libre : jamais transmis à l'assistant
      priorite: 20,
      source: '',
      verifieLe: '',
      todoIds: [],
      datesEstimees: false,
      validite: null,
      titreDiscret: 'Mes démarches : à préparer',
      statut,
      fait: STATUTS_FAITS.includes(statut),
      enRetard: false,
      tropTot: false,
      perso: true,
      surchargee: false,
      note: av?.note,
      calendarEventId: av?.calendarEventId,
      calendarDate: av?.calendarDate,
    });
  }

  // ── Alertes ──
  const alertes: Alerte[] = [];
  const prochaine = [ancres.mairie, ancres.houppa].filter((d): d is string => Boolean(d) && d! >= aujourdhui).sort()[0];
  const joursAvant = prochaine ? daysBetween(aujourdhui, prochaine) : null;
  const resteBloquant = demarches.some((d) => !d.fait && d.section !== 'apres');
  const urgent = joursAvant !== null && joursAvant <= JOURS_URGENT && resteBloquant;

  if (parcours.religieuxFR && parcours.civilFR && ancres.mairie && ancres.houppa && ancres.houppa < ancres.mairie) {
    alertes.push({
      id: 'houppa-avant-mairie',
      niveau: 'bloquant',
      titre: 'La houppa est prévue avant la mairie',
      texte: `En France, le mariage civil doit avoir lieu avant la houppa. Mairie le ${formatDay(ancres.mairie)}, houppa le ${formatDay(ancres.houppa)} : parlez-en vite à la mairie et au rabbin.`,
    });
  }
  if (urgent) {
    alertes.push({
      id: 'urgent',
      niveau: 'bloquant',
      titre: `Mode urgent : J-${joursAvant}`,
      texte:
        'Commencez par les étapes bloquantes ci-dessous, puis appelez la mairie ou le rabbin : ils vous diront ce qui reste possible.',
    });
  }
  if (parcours.horsRabbinatIL) {
    alertes.push({
      id: 'hors-rabbinat',
      niveau: 'attention',
      titre: 'Houppa en Israël hors Rabbinat',
      texte: parcours.civilFR
        ? "Elle n'est pas enregistrée par l'État israélien : votre mariage civil en mairie reste votre acte officiel."
        : "Elle n'est pas enregistrée par l'État israélien : il n'y aura pas d'acte israélien à transcrire. Prévoyez un mariage civil ailleurs.",
    });
  }
  if (parcours.civilAutrePays || parcours.religieuxAutrePays) {
    alertes.push({
      id: 'pays-non-detaille',
      niveau: 'info',
      titre: 'Pays non détaillé par Oheve',
      texte: "Pour ce pays, Oheve donne une liste générique. Demandez la liste officielle à l'autorité locale : elle a le dernier mot.",
    });
  }
  for (const d of demarches) {
    if (d.validite && !d.validite.valable && STATUTS_FAITS.includes(d.statut)) {
      alertes.push({
        id: `perime:${d.id}`,
        niveau: 'attention',
        titre: `${d.titre} : sera périmé`,
        texte: `Émis le ${formatDay(d.emisLe)}, il n'est valable que jusqu'au ${formatDay(d.validite.jusquAu)}. Redemandez-le à partir du ${formatDay(d.aPartirDu)}.`,
        demarcheId: d.id,
      });
    }
  }
  const ccam = demarches.find((d) => d.regleId === 'c-ccam');
  if (ccam && !ccam.fait && ancres.mariage && daysBetween(aujourdhui, ancres.mariage) <= 30) {
    alertes.push({
      id: 'ccam-tard',
      niveau: 'attention',
      titre: 'Certificat de capacité à mariage pas encore obtenu',
      texte: "Tout n'est pas perdu : la transcription peut rester possible, avec une audition. Appelez le consulat.",
      demarcheId: ccam.id,
    });
  }
  const religieux = parcours.religieuxFR || parcours.rabbinatIL || parcours.religieuxAutrePays || parcours.horsRabbinatIL;
  if (religieux && ancres.houppa) {
    const jour = dayOfWeek(ancres.houppa);
    alertes.push({
      id: 'calendrier-juif',
      niveau: jour === 6 || jour === 5 ? 'attention' : 'info',
      titre: 'Date à valider avec votre rav',
      texte:
        (jour === 6 ? 'Votre houppa tombe un samedi (Chabbat). ' : jour === 5 ? 'Votre houppa tombe un vendredi (veille de Chabbat). ' : '') +
        "Chabbat, fêtes, Omer, trois semaines : Oheve ne calcule pas le calendrier hébraïque. Faites valider votre date et l'horaire.",
    });
  }

  const manquantes = questionsManquantes(r, parcours, ancres);

  // ── À faire maintenant (3 au maximum) ──
  const candidats = demarches.filter(
    (d) => !d.fait && !d.tropTot && (d.section !== 'apres' || (ancres.mariage ? aujourdhui >= ancres.mariage : false)),
  );
  // Mode urgent : d'abord et seulement les étapes bloquantes (s'il en reste).
  const bloquants = candidats.filter((d) => d.bloquant);
  const maintenant = [...(urgent && bloquants.length ? bloquants : candidats)].sort(trierMaintenant).slice(0, 3);

  const sections = SECTIONS_ORDRE.map((section) => {
    const liste = demarches
      .filter((d) => d.section === section)
      .sort((a, b) => {
        const ea = a.dernierDelai ?? a.idealementAvant ?? '9999';
        const eb = b.dernierDelai ?? b.idealementAvant ?? '9999';
        return ea === eb ? a.priorite - b.priorite : ea.localeCompare(eb);
      });
    return { section, label: SECTION_LABELS[section], demarches: liste, faites: liste.filter((d) => d.fait).length };
  }).filter((s) => s.demarches.length > 0);

  const faites = demarches.filter((d) => d.fait).length;
  return {
    parcours,
    demarches,
    maintenant,
    alertes,
    sections,
    progression: {
      faites,
      total: demarches.length,
      pourcent: demarches.length ? Math.round((faites / demarches.length) * 100) : 0,
    },
    manquantes,
    urgent,
    dates: { mairie: ancres.mairie, houppa: ancres.houppa, depot: ancres.depot, depotEstime: ancres.depotEstime },
  };
}

/**
 * Résumé transmis à l'assistant IA : parcours, étapes en retard, prochaines dates.
 * Jamais de démarche sensible (divorce, guet, situation personnelle), ni de note,
 * ni de réponse au questionnaire.
 */
export function resumePourAssistant(res: Resultat, aujourdhui: string): ResumeAssistant {
  const publiques = res.demarches.filter((d) => !d.sensible && !d.perso && !d.fait);
  // Une même étape pour le hatan et la kala n'apparaît qu'une fois.
  const uniques = (l: string[]) => Array.from(new Set(l)).slice(0, 5);
  const enRetard = uniques(publiques.filter((d) => d.enRetard).map((d) => d.titre));
  const prochaines = uniques(
    publiques
      .filter((d) => !d.enRetard && (d.dernierDelai ?? d.idealementAvant))
      .sort((a, b) => (a.dernierDelai ?? a.idealementAvant)!.localeCompare((b.dernierDelai ?? b.idealementAvant)!))
      .map((d) => `${d.titre} : avant le ${d.dernierDelai ?? d.idealementAvant}`),
  );
  return { parcours: res.parcours.libelle, enRetard, prochaines, calculeLe: aujourdhui };
}

/** Questions prêtes à poser, filtrées selon le parcours. */
export function questionsAppels(res: Resultat, r: Reponses) {
  return QUESTIONS_APPELS.filter((q) => q.siUn.some((c) => condCouple(c, res.parcours, r)));
}

/** Tâche de la to-do → démarche correspondante (première trouvée). */
export function demarchePourTache(res: Resultat, taskId: string): Demarche | undefined {
  return res.demarches.find((d) => d.todoIds.includes(taskId));
}
