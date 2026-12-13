/* Textes de la page d'accueil (oheve.pages.dev) en français et en anglais.
   Le français reste la langue par défaut ; ?lang=en ou le sélecteur FR | EN passe en anglais. */
import { useEffect, useState } from 'react';

export type Lang = 'fr' | 'en';
export type EventKey = 'mariage' | 'bar_mitsva' | 'bat_mitsva' | 'brit_mila' | 'halake';

export type EventDemo = {
  key: EventKey;
  tab: string;
  emoji: string;
  /** « votre mariage » / « la Bar Mitsva » */
  your: string;
  /** Nom affiché sur les maquettes et l'aperçu du site */
  name: string;
  kicker: string;
  date: string;
  countdown: [string, string, string];
  progress: number;
  budget: string;
  chips: [string, string, string];
  confirmed: string;
  /** Mention en tête du plan de table */
  honorTable: string;
  tables: string;
  places: string;
  builder: string;
  pitch: string;
};

export type EventCard = { key: EventKey; emoji: string; title: string; desc: string; builder: string };
export type Feature = { icon: string; title: string; desc: string };

const STORAGE_KEY = 'ohv-lang';

function initialLang(): Lang {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q === 'en' || q === 'fr') return q;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'fr') return saved;
  } catch {
    /* stockage indisponible : on garde le français */
  }
  return 'fr';
}

/** Langue de la page d'accueil, mémorisée pour la visite suivante. */
export function useHomeLang(): [Lang, (l: Lang) => void] {
  const [lang, setLang] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang;
    try { window.localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
    // Garde ?lang= cohérent avec le choix (lien partageable, bannière cookies)
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('lang') && url.searchParams.get('lang') !== lang) {
        url.searchParams.set('lang', lang);
        window.history.replaceState(window.history.state, '', url.toString());
      }
    } catch { /* ignore */ }
    window.dispatchEvent(new Event('ohv-lang'));
  }, [lang]);
  return [lang, setLang];
}

const FR = {
  storeOn: 'Télécharger sur',
  waDefault: 'Nous écrire sur WhatsApp',
  instaDefault: 'Suivre @ohevewedding',
  langLabel: 'Langue',
  screen: {
    days: 'JOURS', hours: 'H', min: 'MIN', organisation: 'Organisation', todo: 'To-do list', budget: 'Budget',
    weather: 'Météo du jour J', weatherValue: '24° soleil',
    guests: 'Invités', present: 'Présent', pending: 'En attente', guestsFoot: 'Import Excel · Lien RSVP par groupe',
    seating: 'Plan de table', models: '6 modèles', seatingFoot: "Panneaux d'accueil & marque-places exportables",
  },
  nav: { presentation: 'Présentation', contact: 'Contact' },
  hero: {
    badge: 'Application iPhone · Fêtes juives',
    titleEnd: 'dans une seule app.',
    sub: "Mariage, Bar Mitsva, Bat Mitsva, Brit Mila ou Halaké : Oheve réunit votre to-do list, votre budget, vos invités, votre plan de table, votre site d'invitation et votre annuaire de prestataires. Pensée pour les fêtes juives, ouverte à tous.",
    pickEvent: 'Choisir un événement',
    chips: ['Gratuit', 'iPhone & iPad', '5 événements', 'RSVP en ligne', 'Plan de table PDF'],
    waQuestion: 'Une question ? WhatsApp',
    discoverApp: "Découvrir l'application",
    note: 'Téléchargement gratuit · Connexion avec Apple, Google ou email',
    scroll: 'Découvrir',
  },
  manifest: {
    kicker: 'Notre réponse',
    title: 'Une seule application',
    lead: 'Oheve réunit tout ce dont vous avez besoin pour préparer les plus beaux jours de votre famille : mariage, Bar Mitsva, Bat Mitsva, Brit Mila ou Halaké (coupe de cheveux).',
    stack: ['To-do list & rappels', 'Budget & acomptes', 'Invités, RSVP & plan de table', "Site d'invitation", 'Prestataires sélectionnés'],
    noMore: 'Fini',
    strike1: 'les tableaux Excel',
    strike2: 'les notes dispersées',
    and: 'et',
    strike3: 'les informations perdues entre plusieurs applications',
    glance: "Vous voyez d'un coup d'œil où en est votre fête.",
    quote: '« Toute la fête. Une seule application. Une préparation sans stress. »',
    imgAlt: 'Escalier de pierre menant à une arche',
  },
  app: {
    kicker: "L'application",
    title: "Toute l'organisation, au même endroit",
    sub: 'De la première to-do au plan de table imprimé, chaque étape se suit depuis votre téléphone.',
    switchLabel: "Voir l'application pour un événement",
    phoneHome: 'Accueil',
    phoneGuests: 'Invités & RSVP',
    phoneSeating: 'Plan de table',
  },
  events: {
    kicker: 'Une app, quatre fêtes',
    title: 'Chaque événement a sa propre organisation',
    sub: "Choisissez votre événement à l'inscription : to-do, budget, prestataires et site s'adaptent tout seuls.",
    create: 'Créer le site →',
  },
  features: {
    kicker: 'Fonctionnalités',
    title: 'Ce que fait Oheve pour vous',
    sub: "Six mois d'organisation tiennent dans votre poche — sans tableur, sans papier perdu.",
  },
  site: {
    kicker: "Inclus dans l'app",
    title: "Votre site d'invitation, en quelques minutes",
    sub: "Thèmes élégants, faire-part numérique, versets hébraïques, musique et galerie photos. Les phrases du faire-part s'adaptent à l'événement et les réponses de vos invités remontent automatiquement dans l'application.",
    switchLabel: 'Aperçu du site pour un événement',
    countdown: ['J', 'H', 'M'] as [string, string, string],
    tryBuilder: 'Essayer le créateur de site',
  },
  insta: {
    title1: 'Inspirations, coulisses',
    title2: 'et vraies fêtes.',
    text1: "Nouveaux thèmes, idées de décoration et nouveautés de l'app : tout est publié sur notre compte",
  },
  contact: {
    kicker: 'Parlons-en',
    title: 'Prestataire, futur marié ou parent\u00a0?',
    sub: "Découvrez la vision d'Oheve en quelques minutes, ou écrivez-nous directement : on vous répond sur WhatsApp.",
    presKicker: 'Présentation interactive',
    presTitle1: 'Oheve, le projet',
    presTitle2: 'et sa vision à 5 ans',
    presText: 'Problématique, solution, fonctionnalités et ce que nous apportons aux prestataires.',
    presCta: 'Voir la présentation',
    waTitle: 'Écrivez-nous sur WhatsApp',
    waText: "Une question sur l'app, un partenariat prestataire, une aide pour votre site\u00a0: une vraie personne vous répond.",
    qrAlt: 'QR code WhatsApp Oheve',
    qrHint: 'Scannez avec votre téléphone',
    waStart: 'Démarrer la discussion',
  },
  cta: {
    title1: 'Prêt à organiser',
    title2: 'votre prochaine fête ?',
    text: 'Téléchargez Oheve gratuitement et créez votre mariage, Bar Mitsva, Bat Mitsva, Brit Mila ou Halaké en quelques minutes.',
    follow: 'Nous suivre',
  },
  footer: { presentation: 'Présentation', privacy: 'Confidentialité', terms: 'CGU', support: 'Support' },
  floatAria: 'Nous écrire sur WhatsApp',
  floatLabel: 'Une question ?',
  marquee: ['Houppa', 'Henné', 'Mise des téfilines', 'Bat Mitsva', 'Brit Mila', 'RSVP en ligne', 'Plan de table', 'Budget', 'Faire-part animé', 'Chabbat Hatan', 'Séouda', 'Prestataires'],
  eventDemos: [
    {
      key: 'mariage', tab: 'Mariage', emoji: '💍', your: 'votre mariage',
      name: 'Yaakov & Léa', kicker: '', date: '17 JUIN 2027 · PARIS',
      countdown: ['264', '11', '42'], progress: 68, budget: '14 200 €',
      chips: ['Houppa', 'Henné', 'Chabbat Hatan'], confirmed: '184 confirmés',
      honorTable: 'MARIÉS', tables: '12 tables', places: '184 places',
      builder: '/wedding/build',
      pitch: 'Houppa, henné, chabbat hatan, sheva berakhot : chaque événement a ses invités et ses réponses.',
    },
    {
      key: 'bar_mitsva', tab: 'Bar Mitsva', emoji: '📜', your: 'la Bar Mitsva',
      name: 'Nathan', kicker: 'BAR MITSVA', date: '12 MARS 2027 · PARIS',
      countdown: ['127', '06', '18'], progress: 54, budget: '9 800 €',
      chips: ['Téfilines', 'Chabbat', 'Soirée'], confirmed: '126 confirmés',
      honorTable: 'NATHAN & FAMILLE', tables: '9 tables', places: '126 places',
      builder: '/bar-mitsva/build',
      pitch: 'Mise des téfilines, paracha, Chabbat et soirée : une to-do déjà prête, de la drasha aux bonbons.',
    },
    {
      key: 'bat_mitsva', tab: 'Bat Mitsva', emoji: '🕯️', your: 'la Bat Mitsva',
      name: 'Rachel', kicker: 'BAT MITSVA', date: '4 MAI 2027 · NICE',
      countdown: ['180', '09', '05'], progress: 61, budget: '8 500 €',
      chips: ['Cérémonie', 'Chabbat', 'Soirée'], confirmed: '110 confirmés',
      honorTable: 'RACHEL & FAMILLE', tables: '8 tables', places: '110 places',
      builder: '/bat-mitsva/build',
      pitch: 'Projet de Bat Mitsva, cérémonie, robes et soirée : tout se prépare au même endroit.',
    },
    {
      key: 'brit_mila', tab: 'Brit Mila', emoji: '✡️', your: 'la Brit Mila',
      name: 'Famille Attias', kicker: 'BRIT MILA', date: '8 JANV. 2027 · LYON',
      countdown: ['6', '14', '30'], progress: 80, budget: '2 400 €',
      chips: ['Veille', 'Brit Mila', 'Séouda'], confirmed: '72 confirmés',
      honorTable: 'FAMILLE ATTIAS', tables: '6 tables', places: '72 places',
      builder: '/brit-mila/build',
      pitch: 'Huit jours pour tout organiser : mohel, séouda et invitations partent en quelques minutes.',
    },
    {
      key: 'halake', tab: 'Coupe de cheveux', emoji: '✂️', your: 'la Halaké',
      name: 'Eliahou', kicker: 'HALAKÉ', date: '23 MAI 2027 · PARIS',
      countdown: ['58', '04', '12'], progress: 47, budget: '3 100 €',
      chips: ['1re mèche', 'Péot', 'Réception'], confirmed: '64 confirmés',
      honorTable: 'ELIAHOU & FAMILLE', tables: '6 tables', places: '64 places',
      builder: '/halake/build',
      pitch: 'Première coupe de cheveux à 3 ans : coiffeur, proches qui coupent une mèche, réception et invitations.',
    },
  ] as EventDemo[],
  eventCards: [
    { key: 'mariage', emoji: '💍', title: 'Mariage', builder: '/wedding/build', desc: 'Houppa, henné, mairie, chabbat hatan, sheva berakhot. To-do complète, budget par poste et plan de table.' },
    { key: 'bar_mitsva', emoji: '📜', title: 'Bar Mitsva', builder: '/bar-mitsva/build', desc: 'Paracha, drasha, téfilines, Chabbat et soirée. Les prestataires utiles déjà présélectionnés.' },
    { key: 'bat_mitsva', emoji: '🕯️', title: 'Bat Mitsva', builder: '/bat-mitsva/build', desc: 'Projet de Bat Mitsva, cérémonie, tenues et soirée. Une organisation pensée pour elle.' },
    { key: 'brit_mila', emoji: '✡️', title: 'Brit Mila', builder: '/brit-mila/build', desc: 'Mohel, veille, séouda : huit jours pour tout préparer, invitations envoyées en quelques minutes.' },
    { key: 'halake', emoji: '✂️', title: 'Coupe de cheveux', builder: '/halake/build', desc: 'Halaké des 3 ans : coiffeur, première mèche, réception et faire-part digital en quelques minutes.' },
  ] as EventCard[],
  featureList: [
    { icon: '✅', title: 'To-do list & rappels', desc: "Toutes les tâches de votre événement, déjà prêtes et classées par catégorie. Vous cochez, l'app vous rappelle le reste." },
    { icon: '💰', title: 'Budget maîtrisé', desc: 'Budget détaillé par poste, acomptes et paiements suivis, reste à payer calculé en temps réel.' },
    { icon: '💌', title: 'Invités & RSVP', desc: "Import Excel de votre liste, liens d'invitation par groupe et réponses séparées pour chaque moment de la fête." },
    { icon: '🪑', title: 'Plan de table', desc: "Placez vos invités table par table, puis exportez en PDF : plan, panneaux d'accueil et marque-places." },
    { icon: '🌿', title: "Site d'invitation", desc: 'Un site élégant à partager avec vos invités : thèmes premium, faire-part numérique animé et galerie photos.' },
    { icon: '✡️', title: 'Pensée pour les fêtes juives', desc: 'Événements traditionnels, versets hébraïques, hébreu de droite à gauche, rabbins, mohels et professeurs.' },
    { icon: '🤝', title: 'Annuaire de prestataires', desc: "Traiteurs, photographes, DJ, salles : portfolios, avis et messagerie intégrée pour comparer sans quitter l'app." },
    { icon: '☀️', title: 'Le jour J', desc: "Planning de la journée, calendrier partagé et météo du grand jour, pour n'avoir plus qu'à profiter." },
  ] as Feature[],
};

export type HomeTexts = typeof FR;

const EN: HomeTexts = {
  storeOn: 'Download on the',
  waDefault: 'Message us on WhatsApp',
  instaDefault: 'Follow @ohevewedding',
  langLabel: 'Language',
  screen: {
    days: 'DAYS', hours: 'H', min: 'MIN', organisation: 'Planning', todo: 'To-do list', budget: 'Budget',
    weather: 'Big-day weather', weatherValue: '24° sunny',
    guests: 'Guests', present: 'Attending', pending: 'Pending', guestsFoot: 'Excel import · RSVP link per group',
    seating: 'Seating plan', models: '6 templates', seatingFoot: 'Exportable welcome signs & place cards',
  },
  nav: { presentation: 'Presentation', contact: 'Contact' },
  hero: {
    badge: 'iPhone app · Jewish celebrations',
    titleEnd: 'all in one app.',
    sub: 'Wedding, Bar Mitzvah, Bat Mitzvah, Brit Milah or Upsherin: Oheve brings together your to-do list, budget, guests, seating plan, invitation website and vendor directory. Designed for Jewish celebrations, open to everyone.',
    pickEvent: 'Choose an event',
    chips: ['Free', 'iPhone & iPad', '5 events', 'Online RSVP', 'PDF seating plan'],
    waQuestion: 'A question? WhatsApp',
    discoverApp: 'Discover the app',
    note: 'Free download · Sign in with Apple, Google or email',
    scroll: 'Discover',
  },
  manifest: {
    kicker: 'Our answer',
    title: 'One single app',
    lead: "Oheve brings together everything you need to prepare your family's most beautiful days: wedding, Bar Mitzvah, Bat Mitzvah, Brit Milah or Upsherin (first haircut).",
    stack: ['To-do list & reminders', 'Budget & deposits', 'Guests, RSVP & seating plan', 'Invitation website', 'Selected vendors'],
    noMore: 'No more',
    strike1: 'Excel spreadsheets',
    strike2: 'scattered notes',
    and: 'and',
    strike3: 'information lost across several apps',
    glance: 'You can see at a glance where your celebration stands.',
    quote: '“The whole celebration. One single app. Stress-free planning.”',
    imgAlt: 'Stone staircase leading to an arch',
  },
  app: {
    kicker: 'The app',
    title: 'All your planning, in one place',
    sub: 'From the first to-do to the printed seating plan, every step is tracked from your phone.',
    switchLabel: 'See the app for an event',
    phoneHome: 'Home',
    phoneGuests: 'Guests & RSVP',
    phoneSeating: 'Seating plan',
  },
  events: {
    kicker: 'One app, every celebration',
    title: 'Each event has its own planning',
    sub: 'Choose your event when you sign up: to-do list, budget, vendors and website adapt automatically.',
    create: 'Create the website →',
  },
  features: {
    kicker: 'Features',
    title: 'What Oheve does for you',
    sub: 'Six months of planning fit in your pocket — no spreadsheets, no lost paperwork.',
  },
  site: {
    kicker: 'Included in the app',
    title: 'Your invitation website, in minutes',
    sub: "Elegant themes, digital invitations, Hebrew verses, music and photo gallery. The invitation wording adapts to the event and your guests' answers flow straight into the app.",
    switchLabel: 'Website preview for an event',
    countdown: ['D', 'H', 'M'],
    tryBuilder: 'Try the website builder',
  },
  insta: {
    title1: 'Inspiration, behind the scenes',
    title2: 'and real celebrations.',
    text1: 'New themes, decoration ideas and app updates: everything is posted on our account',
  },
  contact: {
    kicker: "Let's talk",
    title: 'Vendor, bride, groom or parent?',
    sub: "Discover Oheve's vision in a few minutes, or write to us directly: we answer on WhatsApp.",
    presKicker: 'Interactive presentation',
    presTitle1: 'Oheve, the project',
    presTitle2: 'and its 5-year vision',
    presText: 'The problem, the solution, the features and what we bring to vendors.',
    presCta: 'See the presentation',
    waTitle: 'Message us on WhatsApp',
    waText: 'A question about the app, a vendor partnership, help with your website: a real person answers you.',
    qrAlt: 'Oheve WhatsApp QR code',
    qrHint: 'Scan with your phone',
    waStart: 'Start the conversation',
  },
  cta: {
    title1: 'Ready to plan',
    title2: 'your next celebration?',
    text: 'Download Oheve for free and set up your wedding, Bar Mitzvah, Bat Mitzvah, Brit Milah or Upsherin in minutes.',
    follow: 'Follow us',
  },
  footer: { presentation: 'Presentation', privacy: 'Privacy', terms: 'Terms', support: 'Support' },
  floatAria: 'Message us on WhatsApp',
  floatLabel: 'A question?',
  marquee: ['Chuppah', 'Henna', 'Tefillin', 'Bat Mitzvah', 'Brit Milah', 'Online RSVP', 'Seating plan', 'Budget', 'Animated invitations', 'Shabbat Chatan', 'Seudah', 'Vendors'],
  eventDemos: [
    {
      key: 'mariage', tab: 'Wedding', emoji: '💍', your: 'your wedding',
      name: 'Yaakov & Léa', kicker: '', date: 'JUNE 17, 2027 · PARIS',
      countdown: ['264', '11', '42'], progress: 68, budget: '€14,200',
      chips: ['Chuppah', 'Henna', 'Shabbat Chatan'], confirmed: '184 confirmed',
      honorTable: 'BRIDE & GROOM', tables: '12 tables', places: '184 seats',
      builder: '/wedding/build',
      pitch: 'Chuppah, henna, Shabbat Chatan, Sheva Brachot: every event has its own guests and answers.',
    },
    {
      key: 'bar_mitsva', tab: 'Bar Mitzvah', emoji: '📜', your: 'the Bar Mitzvah',
      name: 'Nathan', kicker: 'BAR MITZVAH', date: 'MARCH 12, 2027 · PARIS',
      countdown: ['127', '06', '18'], progress: 54, budget: '€9,800',
      chips: ['Tefillin', 'Shabbat', 'Party'], confirmed: '126 confirmed',
      honorTable: 'NATHAN & FAMILY', tables: '9 tables', places: '126 seats',
      builder: '/bar-mitsva/build',
      pitch: 'Tefillin, parasha, Shabbat and party: a ready-made to-do list, from the drasha to the candy.',
    },
    {
      key: 'bat_mitsva', tab: 'Bat Mitzvah', emoji: '🕯️', your: 'the Bat Mitzvah',
      name: 'Rachel', kicker: 'BAT MITZVAH', date: 'MAY 4, 2027 · NICE',
      countdown: ['180', '09', '05'], progress: 61, budget: '€8,500',
      chips: ['Ceremony', 'Shabbat', 'Party'], confirmed: '110 confirmed',
      honorTable: 'RACHEL & FAMILY', tables: '8 tables', places: '110 seats',
      builder: '/bat-mitsva/build',
      pitch: 'Bat Mitzvah project, ceremony, dresses and party: everything is prepared in one place.',
    },
    {
      key: 'brit_mila', tab: 'Brit Milah', emoji: '✡️', your: 'the Brit Milah',
      name: 'The Attias Family', kicker: 'BRIT MILAH', date: 'JAN. 8, 2027 · LYON',
      countdown: ['6', '14', '30'], progress: 80, budget: '€2,400',
      chips: ['Eve', 'Brit Milah', 'Seudah'], confirmed: '72 confirmed',
      honorTable: 'ATTIAS FAMILY', tables: '6 tables', places: '72 seats',
      builder: '/brit-mila/build',
      pitch: 'Eight days to organize everything: mohel, seudah and invitations sent in minutes.',
    },
    {
      key: 'halake', tab: 'First haircut', emoji: '✂️', your: 'the Upsherin',
      name: 'Eliahou', kicker: 'UPSHERIN', date: 'MAY 23, 2027 · PARIS',
      countdown: ['58', '04', '12'], progress: 47, budget: '€3,100',
      chips: ['First lock', 'Payot', 'Reception'], confirmed: '64 confirmed',
      honorTable: 'ELIAHOU & FAMILY', tables: '6 tables', places: '64 seats',
      builder: '/halake/build',
      pitch: 'First haircut at age 3: hairdresser, loved ones cutting a lock, reception and invitations.',
    },
  ],
  eventCards: [
    { key: 'mariage', emoji: '💍', title: 'Wedding', builder: '/wedding/build', desc: 'Chuppah, henna, civil ceremony, Shabbat Chatan, Sheva Brachot. Complete to-do list, budget by category and seating plan.' },
    { key: 'bar_mitsva', emoji: '📜', title: 'Bar Mitzvah', builder: '/bar-mitsva/build', desc: 'Parasha, drasha, tefillin, Shabbat and party. The right vendors already preselected.' },
    { key: 'bat_mitsva', emoji: '🕯️', title: 'Bat Mitzvah', builder: '/bat-mitsva/build', desc: 'Bat Mitzvah project, ceremony, outfits and party. Planning designed for her.' },
    { key: 'brit_mila', emoji: '✡️', title: 'Brit Milah', builder: '/brit-mila/build', desc: 'Mohel, eve, seudah: eight days to prepare everything, invitations sent in minutes.' },
    { key: 'halake', emoji: '✂️', title: 'First haircut', builder: '/halake/build', desc: 'Upsherin at age 3: hairdresser, first lock, reception and digital invitations in minutes.' },
  ],
  featureList: [
    { icon: '✅', title: 'To-do list & reminders', desc: 'Every task for your event, ready and sorted by category. You check them off, the app reminds you of the rest.' },
    { icon: '💰', title: 'Budget under control', desc: 'Detailed budget by category, deposits and payments tracked, remaining balance calculated in real time.' },
    { icon: '💌', title: 'Guests & RSVP', desc: 'Excel import of your list, invitation links per group and separate answers for each moment of the celebration.' },
    { icon: '🪑', title: 'Seating plan', desc: 'Seat your guests table by table, then export to PDF: plan, welcome signs and place cards.' },
    { icon: '🌿', title: 'Invitation website', desc: 'An elegant website to share with your guests: premium themes, animated digital invitation and photo gallery.' },
    { icon: '✡️', title: 'Designed for Jewish celebrations', desc: 'Traditional events, Hebrew verses, right-to-left Hebrew, rabbis, mohels and teachers.' },
    { icon: '🤝', title: 'Vendor directory', desc: 'Caterers, photographers, DJs, venues: portfolios, reviews and built-in messaging to compare without leaving the app.' },
    { icon: '☀️', title: 'The big day', desc: 'Day-of schedule, shared calendar and big-day weather, so all you have left to do is enjoy.' },
  ],
};

export const HOME_TEXTS: Record<Lang, HomeTexts> = { fr: FR, en: EN };
