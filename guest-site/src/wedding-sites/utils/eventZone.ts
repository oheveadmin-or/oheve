/**
 * Fuseau horaire du lieu de la fête, d'après la ville (puis l'adresse) : le compte à
 * rebours est ainsi le même pour un invité à Paris ou à Jérusalem. Le site n'enregistre
 * pas de fuseau : ville inconnue = '' (on garde alors l'heure de l'appareil).
 */
const ISRAEL = /\b(israel|jerusalem|yerushalayim|tel[ -]?aviv|jaffa|yafo|netanya|natanya|ashdod|ashkelon|haifa|raanana|ra'anana|herzl?iya|herzeliya|eilat|tiberiade|tverya|tiberias|safed|tsfat|beer ?sheva|beersheba|bne[i]? ?brak|bnei ?brak|petah ?tikva|rishon|rehovot|modiin|beit ?shemesh|bet ?shemesh|holon|bat ?yam|ramat ?gan|givatayim|hadera|cesaree|caesarea|kfar ?saba|hod ?hasharon|nahariya|akko|efrat|maale ?adoumim|ramat ?hasharon|yavne|lod|ramla|afula|givat ?shmuel|yokneam|zichron)\b/;
const ISRAEL_HE = /ישראל|ירושלים|תל[ -]אביב|יפו|נתניה|אשדוד|אשקלון|חיפה|רעננה|הרצליה|אילת|טבריה|צפת|באר[ -]שבע|בני[ -]ברק|פתח[ -]תקו|ראשון[ -]לציון|רחובות|מודיעין|בית[ -]שמש|חולון|בת[ -]ים|רמת[ -]גן|גבעתיים|חדרה|קיסריה|כפר[ -]סבא|הוד[ -]השרון|נהריה|עכו|אפרת|יבנה|רמלה|עפולה|קריית/;
const FRANCE = /\b(france|paris|marseille|lyon|nice|toulouse|strasbourg|bordeaux|lille|montpellier|nantes|cannes|antibes|juan[ -]les[ -]pins|grenoble|metz|nancy|rouen|reims|villeurbanne|deauville|aix[ -]en[ -]provence|neuilly|levallois|boulogne[ -]billancourt|sarcelles|creteil|vincennes|saint[ -]mande|charenton|saint[ -]maur|montreuil|bagnolet|pantin|aubervilliers|villiers|garges|epinay|enghien|le raincy|les lilas|courbevoie|puteaux|versailles|issy|clichy|saint[ -]ouen|saint[ -]denis|noisy|gagny|livry|bondy|maisons[ -]alfort|joinville|nogent|antony|sceaux|massy|fontenay|asnieres|colombes)\b/;
const FRANCE_HE = /צרפת|פריז|פריס|מרסיי|ליון|שטרסבורג/;

export function eventZone(city: string, address = ''): string {
  for (const place of [city, address]) {
    const plain = place.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();
    if (ISRAEL.test(plain) || ISRAEL_HE.test(place)) return 'Asia/Jerusalem';
    if (FRANCE.test(plain) || FRANCE_HE.test(place)) return 'Europe/Paris';
  }
  return '';
}

/** « 2027-06-27T09:30:00 » à l'heure du lieu → instant réel (ISO, UTC) ; inchangé sans fuseau */
export function atEventTime(local: string, zone: string): string {
  const wall = Date.parse(`${local}Z`);
  if (!zone || Number.isNaN(wall)) return local;
  try {
    const clock = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const offset = (at: number) => {
      const p = Object.fromEntries(clock.formatToParts(at).map((x) => [x.type, Number(x.value)]));
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
    };
    // Deux passes : la première peut tomber de l'autre côté d'un changement d'heure
    const guess = wall - offset(wall);
    return new Date(wall - offset(guess)).toISOString();
  } catch {
    return local;
  }
}
