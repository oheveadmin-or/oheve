/**
 * « Mes démarches » — types partagés par le moteur de règles, le store et les écrans.
 *
 * Aucune dépendance React ni Expo ici : le moteur doit rester pur et testable
 * avec `node --test`.
 *
 * Confidentialité : ces réponses (divorce, guet, situation personnelle) sont
 * très sensibles. Elles ne quittent le téléphone que vers le domaine de
 * planification `demarches` du compte (jamais les logs, l'assistant, le
 * calendrier ou les notifications). Aucun numéro de pièce d'identité n'est
 * demandé ni stocké.
 */

/** Réponse « Je ne sais pas » / « Je préfère en parler au rabbin / à la mairie ». */
export type Unsure = 'inconnu' | 'en_parler';

export type Plan =
  | 'mairie_houppa'
  | 'mairie_seule'
  | 'houppa_mairie_faite'
  | 'rabbinat_israel'
  | 'inconnu';

/** Pays simplifié : seuls la France et Israël sont détaillés. */
export type Pays = 'FR' | 'IL' | 'autre';

export type DateKind = 'fixee' | 'approx' | 'inconnue';

export type Lieu = {
  pays?: Pays | 'inconnu';
  /** Nom du pays quand `pays === 'autre'` (Belgique, Suisse…). */
  paysNom?: string;
  ville?: string;
  dateKind?: DateKind;
  /** AAAA-MM-JJ, jour sans heure ni fuseau. */
  date?: string;
};

export type Encadrement = 'consistoire' | 'autre_communaute' | 'rabbinat' | 'pas_choisi' | Unsure;

export type Situation = 'celibataire' | 'divorce' | 'veuf' | Unsure;

export type OuiNon = 'oui' | 'non' | Unsure;

export type KetoubaParents = 'oui' | 'non' | 'introuvable' | 'non_maries_religieusement' | Unsure;

export type Personne = {
  nationalites?: Pays[];
  naissance?: Pays;
  residence?: Pays;
  situation?: Situation;
  /** Divorce civil prononcé (décision définitive). */
  divorceCivil?: OuiNon;
  /** Guet obtenu. */
  guet?: OuiNon | 'en_cours';
  ketoubaParents?: KetoubaParents;
  /** Case unique, sans détail : conversion, adoption, autre. */
  aVoirAvecRabbin?: boolean;
  /** Tutelle ou curatelle (facultatif, discret). */
  mesureProtection?: boolean;
};

export type Reponses = {
  plan?: Plan;
  mairie?: Lieu;
  houppa?: Lieu;
  /** Date de dépôt du dossier en mairie, si le couple la connaît. */
  depotMairie?: string;
  encadrement?: Encadrement;
  contrat?: 'oui' | 'non' | 'a_decider';
  enfantsCommuns?: OuiNon;
  hatan?: Personne;
  kala?: Personne;
};

export type Statut = 'a_faire' | 'demande' | 'recu' | 'depose' | 'valide' | 'pas_concerne';

export const STATUTS: Statut[] = ['a_faire', 'demande', 'recu', 'depose', 'valide', 'pas_concerne'];

export const STATUT_LABELS: Record<Statut, string> = {
  a_faire: 'À faire',
  demande: 'Demandé',
  recu: 'Reçu',
  depose: 'Déposé',
  valide: 'Validé',
  pas_concerne: 'Pas concerné',
};

/** Avancement d'une démarche, saisi par le couple. Clé = identifiant de démarche. */
export type Avancement = {
  statut: Statut;
  /** Date d'émission d'un acte (AAAA-MM-JJ), pour vérifier sa validité au dépôt. */
  emisLe?: string;
  note?: string;
  /** Événement du calendrier Oheve créé à la demande du couple (mis à jour, jamais dupliqué). */
  calendarEventId?: number;
  /** Date poussée dans le calendrier : sert à détecter qu'un recalcul l'a changée. */
  calendarDate?: string;
  updatedAt?: string;
};

export type Section = 'mairie' | 'religieux' | 'israel' | 'apres';

export const SECTION_LABELS: Record<Section, string> = {
  mairie: 'Mairie',
  religieux: 'Mariage juif',
  israel: 'Consulat et Israël',
  apres: 'Après le mariage',
};

/** Ajout ou modification demandé par la mairie / le rabbin : prime sur la règle d'Oheve. */
export type DemandePerso = {
  id: string;
  titre: string;
  section: Section;
  pieces?: string[];
  note?: string;
};

export type Surcharge = {
  /** Pièces réécrites par le couple (remplace la liste d'Oheve). */
  pieces?: string[];
  /** Démarche retirée : « ma mairie ne la demande pas ». */
  retiree?: boolean;
};

/** Format synchronisé dans le domaine de planification `demarches`. */
export type DemarchesDoc = {
  version: 1;
  reponses: Reponses;
  /** Questionnaire terminé au moins une fois. */
  questionnaireFini?: boolean;
  /** Question où le couple s'est arrêté (reprise du questionnaire). */
  etapeId?: string;
  avancement: Record<string, Avancement>;
  persos: DemandePerso[];
  surcharges: Record<string, Surcharge>;
  /** Notes libres des rendez-vous, par autorité. Jamais de numéro de pièce. */
  notesAppels?: Record<string, string>;
  /** Noms vérifiés sur chaque document (écran « Vérification des noms »). */
  nomsVerifies?: Record<string, boolean>;
  /** Dossier à emporter : cases cochées (clé = rdv:piece). */
  dossierCoche?: Record<string, boolean>;
  /**
   * Résumé NON sensible pour l'assistant IA (le serveur ne lit que ce champ) :
   * parcours, intitulés des étapes en retard et prochaines dates.
   */
  resume?: ResumeAssistant;
};

export type ResumeAssistant = {
  parcours: string;
  enRetard: string[];
  prochaines: string[];
  calculeLe: string;
};

export function emptyDoc(): DemarchesDoc {
  return { version: 1, reponses: {}, avancement: {}, persos: [], surcharges: {} };
}

/** Date et lieu tirés du profil : préremplis, jamais redemandés. */
export type Profil = {
  dateMariage?: string | null;
  ville?: string | null;
  pays?: string | null;
  prenomHatan?: string | null;
  prenomKala?: string | null;
};

export type Qui = 'hatan' | 'kala' | 'couple';

export type Autorite = 'mairie' | 'rabbin' | 'rabbinat' | 'consulat' | 'notaire' | 'couple' | 'misrad_hapnim' | 'autorite_locale';

export const AUTORITE_LABELS: Record<Autorite, string> = {
  mairie: 'Mairie',
  rabbin: 'Rabbin / communauté',
  rabbinat: 'Rabbinat (conseil religieux)',
  consulat: 'Consulat de France',
  notaire: 'Notaire',
  couple: 'Vous deux',
  misrad_hapnim: 'Misrad Hapnim',
  autorite_locale: 'Autorité locale',
};

/** officiel = texte de loi / site officiel ; habituel = pratique courante ; conseil = conseil Oheve. */
export type TypeRegle = 'officiel' | 'habituel' | 'conseil';

/** Date de référence d'un calcul à rebours. */
export type Ancre = 'mairie' | 'houppa' | 'depot' | 'mariage';

export type Delais = {
  ancre: Ancre;
  /** « À partir du » : jours avant l'ancre (positif = avant, négatif = après). */
  debut?: number;
  /** « Idéalement avant » : jours avant l'ancre. */
  ideal?: number;
  /** « Dernier délai » : jours avant l'ancre. */
  limite?: number;
  /** Validité d'un acte au jour de l'ancre (ex. 90 jours au dépôt). */
  validiteJours?: number;
};

export type Lien = { route: string; label: string };

export type Demarche = {
  id: string;
  regleId: string;
  section: Section;
  qui: Qui;
  /** « pour Sarah », « pour vous deux » */
  pourQui: string;
  titre: string;
  pourquoi: string;
  ou: string;
  autorite: Autorite;
  pieces: string[];
  erreurs: string[];
  type: TypeRegle;
  bloquant: boolean;
  sensible: boolean;
  priorite: number;
  source: string;
  verifieLe: string;
  aConfirmer?: string;
  lien?: Lien;
  todoIds: string[];
  /** Dates calculées (AAAA-MM-JJ). */
  aPartirDu?: string;
  idealementAvant?: string;
  dernierDelai?: string;
  /** L'ancre est une date approximative ou estimée (dépôt non saisi). */
  datesEstimees: boolean;
  /** Validité d'un acte déjà émis, au jour de l'ancre. */
  validite?: { valable: boolean; jusquAu: string } | null;
  /** Titre neutre pour le calendrier et les notifications (écran verrouillé). */
  titreDiscret: string;
  statut: Statut;
  fait: boolean;
  enRetard: boolean;
  /** Pas encore la peine : l'acte serait périmé au dépôt. */
  tropTot: boolean;
  perso: boolean;
  surchargee: boolean;
  note?: string;
  emisLe?: string;
  calendarEventId?: number;
  calendarDate?: string;
};

export type NiveauAlerte = 'bloquant' | 'attention' | 'info';

export type Alerte = {
  id: string;
  niveau: NiveauAlerte;
  titre: string;
  texte: string;
  demarcheId?: string;
};

export type QuestionManquante = { id: string; label: string };

export type Parcours = {
  civilFR: boolean;
  religieuxFR: boolean;
  rabbinatIL: boolean;
  ccam: boolean;
  transcription: boolean;
  effetCivilAvantIsrael: boolean;
  horsRabbinatIL: boolean;
  /** Mariage civil hors France / Israël : liste générique. */
  civilAutrePays: boolean;
  religieuxAutrePays: boolean;
  mairieFaite: boolean;
  majEtatCivilIL: boolean;
  inconnu: boolean;
  /** Libellé non sensible (sert aussi à l'assistant). */
  libelle: string;
};

export type Resultat = {
  parcours: Parcours;
  demarches: Demarche[];
  maintenant: Demarche[];
  alertes: Alerte[];
  sections: { section: Section; label: string; demarches: Demarche[]; faites: number }[];
  progression: { faites: number; total: number; pourcent: number };
  manquantes: QuestionManquante[];
  urgent: boolean;
  dates: { mairie?: string; houppa?: string; depot?: string; depotEstime: boolean };
};
