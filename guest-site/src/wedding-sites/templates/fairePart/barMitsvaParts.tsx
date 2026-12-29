/**
 * Morceaux communs aux faire-part de Bar Mitsva « La Harpe de David », « Le 770 » et « La Flamme »,
 * ceux de la Coupe de cheveux (« Le Soleil »…), de la Brit Mila (« Petit roi de la savane », « Au clair de la lune ») et celui de Bat Mitsva « Le Papillon » :
 * textes des trois langues, réponse enregistrée par Oheve, agenda, horaires et lieux,
 * musique, ouverture et réglages du builder. Styles : harpe.css.
 */
import type { CSSProperties, FormEvent, ReactNode, RefObject } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { createDefaultRSVPForm, type RSVPAnswer, type RSVPForm } from '@guest/rsvp/types';
import { rsvpStrings } from '@guest/rsvp/rsvpI18n';
import { validateDraftAnswer } from '@guest/rsvp/rsvpSchema';
import { submitRSVPAnswer } from '@guest/rsvp/rsvpService';
import type { BilingualText, InvitationTexts, SiteLanguage, WeddingSite } from '../../types';
import { defaultInvitationTexts } from '../../data/invitationTexts';
import { chosenFont } from '../../utils/chosenFonts';
import { orderRsvpEventsByProgram, parseEventDate, parseEventTime, weddingYear } from '../../utils/eventOrder';
import { mainEventLabel } from '../../utils/eventType';
import { prefersReducedMotion } from '../invitationParts';
import { renderOptionalSections } from '../templateParts';
import type { FairePartData, ProgramItem } from './data';
import { playLullaby, wakeAudio, type Tune } from './harpeSound';
import { scrollToId } from './parts';

export const deFr = (n: string) => (/^[aeiouyhâàéèêëîïôöûüœ]/i.test(n) ? `d’${n}` : `de ${n}`);

const FR = {
  locale: 'fr-FR',
  my: (ev: string) => `Ma ${ev}`,
  years: 'ans',
  lure: 'Faites glisser le carton bleu',
  forGuest: (n: string) => `Pour ${n}`,
  open: (n: string, ev: string) => `Faites glisser le carton bleu ou touchez-le pour ouvrir la ${ev}${n ? ` ${deFr(n)}` : ''}.`,
  letter: (n: string) => (n ? `Le faire-part ${deFr(n)}` : 'Le faire-part'),
  help: 'Avec l’aide d’Hachem',
  withParents: 'Avec mes parents,',
  family: (n: string) => (/^famille\b/i.test(n) ? n : `Famille ${n}`),
  down: 'Découvrir la journée',
  nav: ['Les horaires', 'La harpe', 'Répondre'],
  navLabel: 'Sommaire de l’invitation',
  area: 'Voir le quartier',
  agenda: 'Ajouter à l’agenda',
  harp: (n: string) => (n ? `La harpe ${deFr(n)}` : 'La harpe'),
  harpText: 'Jouez quelques notes pour mes treize ans. Faites glisser le doigt sur les cordes ou pincez-les une à une.',
  strings: 'Les treize cordes',
  string: (k: number, n: string) => `Corde ${k} · ${n}`,
  play: 'À vous de jouer\u00a0!',
  listen: 'Réécouter',
  stop: 'Arrêter',
  erase: 'Recommencer',
  save: 'Garder ma mélodie',
  file: 'Ma-melodie',
  listenMusic: 'Écouter la musique',
  pauseMusic: 'Mettre en pause',
  reply: 'Un mot pour moi',
  replyBy: 'Merci de me répondre dès que possible.',
  who: 'Prénom et nom',
  whoPh: 'Votre nom',
  whoMissing: 'Précisez votre prénom et votre nom.',
  coming: 'Serez-vous de la fête\u00a0?',
  yes: 'Avec joie\u00a0!',
  no: 'Je serai absent(e)',
  attend: 'Je participerai',
  both: (a: string, b: string) => `${a} et ${b.replace(/^L(?=(?:a|e|es) |['’])/, 'l')}`,
  only: (a: string) => `${a} uniquement`,
  pick: 'Choisissez au moins un moment.',
  choose: 'Dites-nous si vous serez là.',
  pax: 'Nombre de personnes, vous compris',
  less: 'Retirer une personne',
  more: 'Ajouter une personne',
  message: 'Votre message',
  optional: '(facultatif)',
  dear: (n: string) => (n ? `Cher ${n}` : 'Bonjour'),
  send: 'Envoyer ma réponse',
  sending: 'Envoi…',
  sent: 'Votre réponse est enregistrée.',
  thanks: (ev: string, day: string) => `Merci pour ton invitation à ta ${ev}${day ? ` du ${day}` : ''}\u00a0!`,
  attending: (n: number, what: string) => `${n === 1 ? 'Je serai là' : `Nous serons ${n}`}${what ? ` (${what})` : ''}.`,
  absent: 'Je ne pourrai malheureusement pas être de la fête.',
  copy: 'Copier',
  copied: 'Message copié',
  copyFailed: 'La copie n’a pas marché. Appuyez longuement sur le message pour le copier.',
  edit: 'Modifier',
  remove: 'Retirer',
  whatsapp: (n: string) => (n ? `Écrire à ${n} sur WhatsApp` : 'Écrire sur WhatsApp'),
  error: 'Votre réponse n’a pas pu être envoyée. Réessayez dans un instant.',
  joy: 'בשמחות',
  close: 'Refermer l’invitation',
};
export type HarpeStrings = typeof FR;

export const STR: Record<SiteLanguage, HarpeStrings> = {
  fr: FR,
  he: {
    locale: 'he-IL',
    my: (ev) => (ev === 'בר מצווה' ? 'בר המצווה שלי' : `ה${ev} שלי`),
    years: 'שנים',
    lure: 'הזיזו את הכרטיס הכחול',
    forGuest: (n) => `לכבוד ${n}`,
    open: (n, ev) => `הזיזו את הכרטיס הכחול או לחצו עליו כדי לפתוח את ההזמנה ל${ev}${n ? ` של ${n}` : ''}.`,
    letter: (n) => (n ? `ההזמנה של ${n}` : 'ההזמנה'),
    help: 'בעזרת השם',
    withParents: 'יחד עם הוריי,',
    family: (n) => `משפחת ${n}`,
    down: 'לפרטי היום',
    nav: ['לוח הזמנים', 'הנבל', 'אישור הגעה'],
    navLabel: 'תוכן ההזמנה',
    area: 'לצפייה במפה',
    agenda: 'הוספה ליומן',
    harp: (n) => (n ? `הנבל של ${n}` : 'הנבל'),
    harpText: 'נגנו כמה צלילים לכבוד גיל שלוש־עשרה. העבירו אצבע על המיתרים או פרטו עליהם אחד אחד.',
    strings: 'שלושה־עשר המיתרים',
    string: (k, n) => `מיתר ${k} · ${n}`,
    play: 'תורכם לנגן!',
    listen: 'לשמוע שוב',
    stop: 'עצירה',
    erase: 'מהתחלה',
    save: 'לשמור את המנגינה שלי',
    file: 'melody',
    listenMusic: 'הפעלת המוזיקה',
    pauseMusic: 'השתקת המוזיקה',
    reply: 'מילה בשבילי',
    replyBy: 'אשמח לתשובתכם בהקדם.',
    who: 'שם פרטי ושם משפחה',
    whoPh: 'השם שלכם',
    whoMissing: 'נא לכתוב שם פרטי ושם משפחה.',
    coming: 'תגיעו לשמחה?',
    yes: 'בשמחה!',
    no: 'לא אוכל להגיע',
    attend: 'אשתתף',
    both: (a, b) => `${a} וגם ${b}`,
    only: (a) => `${a} בלבד`,
    pick: 'בחרו לפחות אירוע אחד.',
    choose: 'ספרו לנו אם תגיעו.',
    pax: 'מספר המשתתפים, כולל אתכם',
    less: 'פחות משתתף',
    more: 'עוד משתתף',
    message: 'ההודעה שלכם',
    optional: '(לא חובה)',
    dear: (n) => (n ? `${n} היקר` : 'שלום'),
    send: 'שליחת התשובה',
    sending: 'שולח…',
    sent: 'התשובה נשמרה.',
    thanks: (ev, day) => `תודה על ההזמנה ל${ev}${day ? ` ב־${day}` : ''}!`,
    attending: (n, what) => `${n === 1 ? 'אגיע' : `נגיע ${n} אנשים`}${what ? ` (${what})` : ''}.`,
    absent: 'לצערי לא אוכל להגיע.',
    copy: 'העתקה',
    copied: 'הועתק',
    copyFailed: 'ההעתקה לא הצליחה. לחצו לחיצה ארוכה על ההודעה כדי להעתיק.',
    edit: 'שינוי',
    remove: 'הסרה',
    whatsapp: (n) => (n ? `לכתוב ל${n} ב־WhatsApp` : 'WhatsApp'),
    error: 'לא הצלחנו לשלוח את התשובה. נסו שוב בעוד רגע.',
    joy: 'בשמחות',
    close: 'לסגור את ההזמנה',
  },
  en: {
    locale: 'en-GB',
    my: (ev) => `My ${ev}`,
    years: 'years',
    lure: 'Slide the blue card',
    forGuest: (n) => `For ${n}`,
    open: (n, ev) => `Slide the blue card or tap it to open ${n ? `${n}’s` : 'the'} ${ev} invitation.`,
    letter: (n) => (n ? `${n}’s invitation` : 'The invitation'),
    help: 'With the help of Hashem',
    withParents: 'Together with my parents,',
    family: (n) => `The ${n} family`,
    down: 'See the day',
    nav: ['Schedule', 'The harp', 'Reply'],
    navLabel: 'Invitation contents',
    area: 'See the area',
    agenda: 'Add to calendar',
    harp: (n) => (n ? `${n}’s harp` : 'The harp'),
    harpText: 'Play a few notes for my thirteen years. Slide a finger across the strings or pluck them one by one.',
    strings: 'The thirteen strings',
    string: (k, n) => `String ${k} · ${n}`,
    play: 'Your turn to play!',
    listen: 'Listen again',
    stop: 'Stop',
    erase: 'Start over',
    save: 'Keep my melody',
    file: 'My-melody',
    listenMusic: 'Play the music',
    pauseMusic: 'Pause the music',
    reply: 'A word for me',
    replyBy: 'Please reply as soon as you can.',
    who: 'First and last name',
    whoPh: 'Your name',
    whoMissing: 'Please enter your first and last name.',
    coming: 'Will you join the party?',
    yes: 'With joy!',
    no: 'I can’t make it',
    attend: 'I will attend',
    both: (a, b) => `${a} and ${b}`,
    only: (a) => `${a} only`,
    pick: 'Choose at least one event.',
    choose: 'Let us know if you can come.',
    pax: 'Number of guests, including you',
    less: 'Remove a guest',
    more: 'Add a guest',
    message: 'Your message',
    optional: '(optional)',
    dear: (n) => (n ? `Dear ${n}` : 'Hello'),
    send: 'Send my reply',
    sending: 'Sending…',
    sent: 'Your reply has been saved.',
    thanks: (ev, day) => `Thank you for inviting me to your ${ev}${day ? ` on ${day}` : ''}!`,
    attending: (n, what) => `${n === 1 ? 'I will be there' : `There will be ${n} of us`}${what ? ` (${what})` : ''}.`,
    absent: 'Sadly, I can’t make it.',
    copy: 'Copy',
    copied: 'Message copied',
    copyFailed: 'Copying didn’t work. Press and hold the message to copy it.',
    edit: 'Edit',
    remove: 'Remove',
    whatsapp: (n) => (n ? `Write to ${n} on WhatsApp` : 'Write on WhatsApp'),
    error: 'Your reply could not be sent. Please try again in a moment.',
    joy: 'בשמחות',
    close: 'Close the invitation',
  },
};

export const pad = (n: number) => String(n).padStart(2, '0');
/** Numéro local → international : 05x = mobile israélien, les autres = France */
const whatsapp = (phone: string) =>
  `https://wa.me/${phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=5\d{8}$)/, '972').replace(/^0(?=\d{9}$)/, '33')}`;
export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** Presse-papiers, sinon l'ancienne méthode (navigateurs intégrés aux applis) */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const back = document.activeElement as HTMLElement | null;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.append(area);
    area.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch { /* refusé */ }
    area.remove();
    back?.focus({ preventScroll: true });
    return done;
  }
}
/**
 * Menu : défile jusqu'à la rubrique et y place aussi le clavier et le lecteur d'écran.
 * L'adresse suit (#rubrique) : « retour » ramène où l'invité était, sans quitter l'invitation.
 */
export const goTo = (id: string) => () => {
  if (window.location.hash !== `#${id}`) window.history.pushState(window.history.state, '', `#${id}`);
  scrollToId(id);
  document.getElementById(id)?.focus({ preventScroll: true });
  return false;
};
/**
 * Titre calligraphié, mesuré et centré sur son encre : les boucles d'une anglaise
 * dépassent de la chasse des lettres, un centrage ordinaire le pousse à droite.
 * Trop long : il se réduit sur une ligne, puis passe à la ligne entre les mots,
 * puis se réduit encore (`fixed` : sans jamais dépasser la hauteur de sa boîte).
 * `label` : le nom tel qu'on le dit, quand il est écrit en capitales.
 */
export function Lettering({ as: Tag = 'h2', className, fixed = false, translatable = false, label, children }: { as?: 'h1' | 'h2' | 'p' | 'span'; className: string; fixed?: boolean; /** Titre ordinaire (« Votre réponse ») : le navigateur peut le traduire, pas les noms */ translatable?: boolean; label?: string; children: string }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const el = box?.firstElementChild as HTMLElement | null;
    const pen = document.createElement('canvas').getContext('2d');
    if (!box || !el || !pen) return;
    let width = 0;
    const fit = () => {
      const room = box.clientWidth;
      if (!room) return;
      width = room;
      el.style.cssText = '';
      const css = getComputedStyle(el);
      const base = parseFloat(css.fontSize);
      pen.font = `${css.fontStyle} ${css.fontWeight} 100px ${css.fontFamily}`;
      const ink = (text: string) => {
        const m = pen.measureText(text);
        return { left: m.actualBoundingBoxLeft / 100, right: m.actualBoundingBoxRight / 100, advance: m.width / 100 };
      };
      const all = ink(children);
      let k = Math.min(1, room / ((all.left + all.right) * base));
      let shift = (all.advance - all.right + all.left) / 2;
      if (k < 0.62 && /[\s-]/.test(children)) {
        // Plusieurs lignes : le mot le plus long doit tenir entier
        const longest = Math.max(...children.split(/(?<=-)|\s+/).map((w) => { const m = ink(w); return m.left + m.right; }));
        k = Math.min(0.8, (0.94 * room) / (longest * base));
        el.style.whiteSpace = 'normal';
        shift = 0;
      }
      el.style.fontSize = `${base * k}px`;
      if (fixed) for (let n = 0; n < 24 && el.offsetHeight > box.clientHeight + 1; n += 1) { k *= 0.94; el.style.fontSize = `${base * k}px`; }
      el.style.setProperty('--ink-x', Math.max(-0.4, Math.min(0.4, shift || 0)).toFixed(3));
    };
    fit();
    const ro = new ResizeObserver(() => { if (Math.abs(box.clientWidth - width) > 0.5) fit(); });
    ro.observe(box);
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      ro.disconnect();
    };
  });
  const inside = <Tag className="hp-ink" aria-label={label}>{children}</Tag>;
  // Dans un bouton, seules des balises <span> sont permises
  return Tag === 'span'
    ? <span ref={ref} className={`hp-lettering ${className}`} translate={translatable ? undefined : 'no'}>{inside}</span>
    : <div ref={ref as RefObject<HTMLDivElement>} className={`hp-lettering ${className}`} translate={translatable ? undefined : 'no'}>{inside}</div>;
}

/* ── Petits textes ───────────────────────────────────────────────────────── */

/** Ligne unique de la carte : un texte long se réduit au lieu d'en sortir (`em` = largeur moyenne d'une lettre) */
export const oneLine = (text: string, size: number, room: number, em: number): CSSProperties => ({ fontSize: `${Math.min(size, room / (text.length * em)).toFixed(2)}cqw` });

/** Met « Bar Mitsva » en italique dans la phrase, comme sur la maquette */
export function withItalic(text: string, word: string): ReactNode {
  const i = text.lastIndexOf(word);
  if (!word || i < 0) return text;
  const end = /^[.!]/.test(text.slice(i + word.length)) ? i + word.length + 1 : i + word.length;
  return <>{text.slice(0, i)}<i>{text.slice(i, end)}</i>{text.slice(end)}</>;
}

/** « Paris XVIe », « 16e » : le « e » en exposant, comme sur la maquette */
export function ordinals(text: string): ReactNode {
  return text.split(/(?<=\b(?:[IVX]+|\d+))(e|er)\b/).map((x, i) => (i % 2 ? <sup key={i}>{x}</sup> : x));
}

/* ── Agenda : un rendez-vous par événement du programme ───────────────────── */

export function calendarHref(site: WeddingSite, d: FairePartData, label: string, name: string): string {
  const year = weddingYear(site.date);
  const mainDay = parseEventDate(site.date?.slice(0, 10));
  if (!mainDay) return '';
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const raw = new Map((site.content?.jewishEvents ?? []).map((e) => [e.id, e]));
  const stamp = (x: Date) => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const events = d.program.flatMap((e) => {
    const key = parseEventDate(raw.get(e.id)?.date, year) ?? mainDay;
    const min = parseEventTime(e.time);
    const day = new Date(Math.floor(key / 10000), Math.floor((key % 10000) / 100) - 1, key % 100);
    const start = new Date(day.getTime());
    start.setMinutes(min ?? 0);
    // Une soirée dure plus longtemps qu'un office
    const end = new Date(start.getTime() + ((min ?? 0) >= 17 * 60 ? 5 : 2) * 3600_000);
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    const place = e.place || (d.venues[0] ? [d.venues[0].name, d.venues[0].address].filter(Boolean).join(', ') : d.city);
    return [
      'BEGIN:VEVENT', `UID:${e.id}-${site.id}@oheve`, `DTSTAMP:${now}`,
      ...(min === null
        ? [`DTSTART;VALUE=DATE:${stamp(day).slice(0, 8)}`, `DTEND;VALUE=DATE:${stamp(next).slice(0, 8)}`]
        : [`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`]),
      `SUMMARY:${esc([label, name, e.title === label ? '' : e.title].filter(Boolean).join(' · '))}`,
      ...(place ? [`LOCATION:${esc(place)}`] : []),
      'END:VEVENT',
    ];
  });
  if (!events.length) return '';
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OHEVE//FR', ...events, 'END:VCALENDAR', ''].join('\r\n'))}`;
}

type Moment = { id: string; time: string; day: string; title: string; place: string; address: string; texts: string[]; google?: string; waze?: string };

/** « Synagogue Ohel David, 12 rue Breteuil, Marseille » → nom du lieu + adresse */
function splitPlace(place: string): [string, string] {
  const i = place.indexOf(',');
  return i < 0 ? [place.trim(), ''] : [place.slice(0, i).trim(), place.slice(i + 1).trim()];
}

export function moments(d: FairePartData, site: WeddingSite): Moment[] {
  const { ceremony, others } = { ceremony: site.content?.venue?.name?.trim() || site.content?.venue?.address?.trim() || site.venue?.trim() ? d.venues[0] : undefined, others: d.venues.slice(1) };
  const mainOwnPlace = (site.content?.jewishEvents ?? []).find((e) => e.enabled && e.type === 'houppa')?.place?.trim() ?? '';
  let venueShown = !ceremony;
  const list: Moment[] = d.program.map((e: ProgramItem) => {
    let [place, address] = splitPlace(e.place);
    const texts = [e.description];
    // L'événement principal a lieu à l'endroit saisi dans « Les lieux »
    if (e.type === 'houppa' && ceremony && (!mainOwnPlace || (ceremony.name && mainOwnPlace.toLowerCase().includes(ceremony.name.toLowerCase())))) {
      place = ceremony.name || ceremony.address;
      address = ceremony.name ? ceremony.address : '';
      if (ceremony.description?.trim() && ceremony.description.trim() !== e.description) texts.push(ceremony.description.trim());
      venueShown = true;
    }
    return { id: e.id, time: e.time, day: e.day, title: e.title, place, address, texts: texts.filter(Boolean), google: e.directions ?? ceremony?.google, waze: e.waze ?? ceremony?.waze };
  });
  const extra = (venueShown || !ceremony ? others : [ceremony, ...others]).map((v, i): Moment => ({ id: `lieu-${i}`, time: '', day: '', title: v.title, place: v.name || v.address, address: v.name ? v.address : '', texts: [v.description?.trim() ?? ''].filter(Boolean), google: v.google, waze: v.waze }));
  // La réception suit l'événement principal, avant un brunch du lendemain
  const at = d.program.findIndex((e) => e.type === 'houppa');
  list.splice(at < 0 ? list.length : at + 1, 0, ...extra);
  return list;
}

/* ── La réponse, enregistrée par Oheve ────────────────────────────────────── */

/** `pledge` : phrase ajoutée par le modèle à la réponse (« Une bonne action · … » du 770) ; `pledgeLabel` : ce que le formulaire en montre ; `onUnpledge` : l'invité le retire */
/** Réponse commencée : gardée dans cet onglet seulement, effacée une fois envoyée */
interface Draft { who: string; email: string; phone: string; words: string; coming: boolean | null; skipped: string[]; count: number; diet: string[]; otherDiet: string; drink: string }
const draftKey = (slug: string) => `oheve-rsvp-draft-${slug}`;
function readDraft(slug: string): Partial<Draft> {
  try {
    return (JSON.parse(window.sessionStorage.getItem(draftKey(slug)) ?? '{}') as Partial<Draft> | null) ?? {};
  } catch {
    return {};
  }
}
function saveDraft(slug: string, draft: Draft | null) {
  try {
    if (draft) window.sessionStorage.setItem(draftKey(slug), JSON.stringify(draft));
    else window.sessionStorage.removeItem(draftKey(slug));
  } catch { /* stockage refusé : le formulaire marche sans */ }
}

export function Reply({ site, d, t, name, event, pledge = '', pledgeLabel = pledge, onUnpledge, onSent, askComing = false }: { site: WeddingSite; d: FairePartData; t: HarpeStrings; name: string; event: string; pledge?: string; pledgeLabel?: string; onUnpledge?: () => void; onSent?: () => void; /** Ni « oui » ni « non » coché d'avance */ askComing?: boolean }) {
  const base = rsvpStrings(d.lang);
  const [fallback] = useState(() => createDefaultRSVPForm(site.id, mainEventLabel(site.eventType, d.lang)));
  const raw = site.rsvpForm ?? fallback;
  // Formulaire par défaut : l'email n'est pas demandé (comme les autres faire-part)
  const isDefault = raw.activeFields.length === 3 && ['firstname', 'lastname', 'email'].every((f) => raw.activeFields.includes(f as never));
  const cfg: RSVPForm = isDefault ? { ...raw, activeFields: raw.activeFields.filter((f) => f !== 'email') } : raw;
  const events = orderRsvpEventsByProgram(cfg.events, site.content?.jewishEvents, weddingYear(site.date)).filter((e) => e.enabled && (e.askAttendance || e.askGuestCount));
  const has = (f: RSVPForm['activeFields'][number]) => cfg.activeFields.includes(f);
  const settings = cfg.settings;
  const diets = has('dietaryRestrictions') && settings?.enableDietaryOptions ? settings.dietaryOptions ?? [] : [];
  const dietOther = has('dietaryRestrictions') && (settings?.showDietaryOther || !diets.length);
  const drinks = settings?.showDrinkPreference ? settings.drinkOptions ?? [] : [];

  const [saved] = useState(() => readDraft(site.slug));
  const [who, setWho] = useState(saved.who ?? '');
  const [email, setEmail] = useState(saved.email ?? '');
  const [phone, setPhone] = useState(saved.phone ?? '');
  const [words, setWords] = useState(saved.words ?? '');
  const [coming, setComing] = useState<boolean | null>(saved.coming ?? (askComing ? null : true));
  const [skipped, setSkipped] = useState<string[]>(saved.skipped ?? []);
  const [count, setCount] = useState(saved.count ?? 1);
  const [diet, setDiet] = useState<string[]>(saved.diet ?? []);
  const [otherDiet, setOtherDiet] = useState(saved.otherDiet ?? '');
  const [drink, setDrink] = useState(saved.drink ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const focusError = useRef(false);
  useEffect(() => {
    if (!focusError.current) return;
    focusError.current = false;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);
  useEffect(() => {
    if (state !== 'done') return;
    doneRef.current?.focus({ preventScroll: true });
    doneRef.current?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [state]);

  // Un geste choisi après l'envoi : le formulaire revient, pour renvoyer la réponse avec lui
  useEffect(() => {
    if (pledge) setState((s) => (s === 'done' ? 'idle' : s));
  }, [pledge]);

  const started = state !== 'done' && [who, email, phone, words, otherDiet].some((x) => x.trim());
  useEffect(() => {
    saveDraft(site.slug, started ? { who, email, phone, words, coming, skipped, count, diet, otherDiet, drink } : null);
  }, [site.slug, started, who, email, phone, words, coming, skipped, count, diet, otherDiet, drink]);
  // Fermer l'onglet effacerait la réponse commencée : le navigateur demande confirmation
  useEffect(() => {
    if (!started) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [started]);

  const attended = coming ? events.filter((e) => !skipped.includes(e.id)) : [];
  const counted = attended.filter((e) => e.askGuestCount);
  // Un seul nombre pour toute la réponse, sans dépasser la limite d'un des moments choisis
  const max = Math.min(18, ...counted.map((e) => e.maxGuests ?? 18));
  const n = Math.min(count, max);

  /** Champ corrigé : son message disparaît tout de suite */
  const clear = (k: string) => setErrors((all) => (all[k] ? { ...all, [k]: '' } : all));
  const errId = (k: string) => `hp-err-${k}`;
  const err = (k: string) => (errors[k] ? <span className="hp-error" id={errId(k)} role="alert">{errors[k]}</span> : null);
  const invalid = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': errId(k) } : {});

  const summary = [
    `${t.dear(name)},`,
    t.thanks(event, d.date ? d.date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : ''),
    coming ? t.attending(counted.length ? n : 1, events.length > 1 ? attended.map((e) => e.label).join(', ') : '') : t.absent,
    ...(pledge ? ['', pledge] : []),
    ...(words.trim() ? ['', words.trim()] : []),
    '',
    d.lang === 'he' ? 'מזל טוב!' : d.lang === 'en' ? 'Mazal Tov!' : 'Mazal Tov\u00a0!',
    who.trim(),
  ].join('\n');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (state !== 'idle') return;
    const parts = who.trim().split(/\s+/);
    const draft: RSVPAnswer = {
      firstname: parts[0] ?? '',
      lastname: parts.slice(1).join(' '),
      email: email.trim(),
      phone: phone.trim(),
      dietarySelections: diet,
      dietaryOther: otherDiet.trim(),
      dietaryRestrictions: [...diet, otherDiet.trim()].filter(Boolean).join(', '),
      drinkPreference: drink,
      events: Object.fromEntries(events.map((ev) => {
        const attending = attended.includes(ev);
        return [ev.id, attending && ev.askGuestCount ? { attending, guestCount: n } : { attending }];
      })),
      message: [words.trim(), pledge].filter(Boolean).join('\n\n'),
    };
    // Présent / absent est demandé une fois pour tous les moments : même règle à la vérification
    const rules = { ...cfg, events: events.map((ev) => ({ ...ev, askAttendance: true })) };
    const next: Record<string, string> = {};
    for (const i of validateDraftAnswer(rules, draft, { required: base.validationRequired, email: base.validationEmail, guestCount: base.validationGuestCount, maxGuestCount: base.validationMaxGuests })) {
      if (i.field === 'firstname' || i.field === 'lastname') next.who = t.whoMissing;
      else next[i.field.replace(/:.*/, '')] = i.message;
    }
    if (coming && events.length && !attended.length) next.event = t.pick;
    if (coming === null && events.length) next.coming = t.choose;
    focusError.current = Object.keys(next).length > 0;
    setErrors(next);
    if (Object.keys(next).length) return;
    setState('sending');
    try {
      await submitRSVPAnswer(site.slug, cfg.id, draft);
      setState('done');
      onSent?.();
    } catch {
      setErrors({ _: t.error });
      setState('idle');
    }
  }

  const contacts = (site.content?.contacts ?? []).filter((c) => c.phone?.replace(/\D/g, '').length >= 8);

  if (state === 'done') {
    return (
      <div className="hp-done" ref={doneRef} tabIndex={-1} role="status">
        <p className="hp-sent">{t.sent}{cfg.thankYouText?.trim() ? <><br />{cfg.thankYouText.trim()}</> : null}</p>
        <p className="hp-summary">{summary}</p>
        {contacts.map((c) => (
          <a key={c.id} className="hp-submit" target="_blank" rel="noopener noreferrer" href={`${whatsapp(c.phone)}?text=${encodeURIComponent(summary)}`}>{t.whatsapp(c.name.trim())}</a>
        ))}
        <div className="hp-row">
          <button type="button" onClick={() => { void copyText(summary).then((ok) => setCopied(ok ? 'yes' : 'no')); }}>{copied === 'yes' ? t.copied : t.copy}</button>
          <button type="button" onClick={() => { setCopied(''); setState('idle'); }}>{t.edit}</button>
        </div>
        {copied === 'no' ? <p className="hp-error">{t.copyFailed}</p> : null}
      </div>
    );
  }

  const both = events.length === 2;
  return (
    <form ref={formRef} className="hp-form" onSubmit={submit} noValidate>
      {has('firstname') || has('lastname') ? (
        <div className="hp-field">
          <label htmlFor="hp-who">{t.who}</label>
          <input id="hp-who" name="name" autoComplete="name" maxLength={80} placeholder={t.whoPh} value={who} onChange={(e) => { setWho(e.target.value); clear('who'); }} {...invalid('who')} />
          {err('who')}
        </div>
      ) : null}
      {has('email') ? (
        <div className="hp-field">
          <label htmlFor="hp-email">{base.fieldEmail}</label>
          <input id="hp-email" type="email" name="email" dir="ltr" autoComplete="email" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); clear('email'); }} {...invalid('email')} />
          {err('email')}
        </div>
      ) : null}
      {has('phone') ? (
        <div className="hp-field">
          <label htmlFor="hp-phone">{base.fieldPhone}</label>
          <input id="hp-phone" type="tel" name="phone" dir="ltr" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); clear('phone'); }} {...invalid('phone')} />
          {err('phone')}
        </div>
      ) : null}
      {events.length ? (
        <fieldset>
          <legend>{t.coming}</legend>
          <div className="hp-radios">
            <label><input type="radio" name="hp-coming" checked={coming === true} onChange={() => { setComing(true); clear('coming'); }} {...invalid('coming')} /><span>{t.yes}</span></label>
            <label><input type="radio" name="hp-coming" checked={coming === false} onChange={() => { setComing(false); clear('coming'); }} /><span>{t.no}</span></label>
          </div>
          {err('coming')}
        </fieldset>
      ) : null}
      {coming && both ? (
        <div className="hp-field">
          <label htmlFor="hp-attend">{t.attend}</label>
          <select id="hp-attend" name="attendance" autoComplete="off" value={skipped[0] ?? ''} onChange={(e) => setSkipped(e.target.value ? [e.target.value] : [])}>
            <option value="">{t.both(events[0].label, events[1].label)}</option>
            <option value={events[1].id}>{t.only(events[0].label)}</option>
            <option value={events[0].id}>{t.only(events[1].label)}</option>
          </select>
        </div>
      ) : null}
      {coming && events.length > 2 ? (
        <fieldset>
          <legend>{t.attend}</legend>
          <div className="hp-checks">
            {events.map((ev) => (
              <label key={ev.id}>
                <input type="checkbox" name="events" checked={!skipped.includes(ev.id)} onChange={() => { setSkipped((p) => (p.includes(ev.id) ? p.filter((x) => x !== ev.id) : [...p, ev.id])); clear('event'); }} {...invalid('event')} />
                <span>{ev.label}</span>
              </label>
            ))}
          </div>
          {err('event')}
        </fieldset>
      ) : null}
      {coming && counted.length ? (
        <div className="hp-field">
          <span id="hp-pax">{t.pax}</span>
          <div className="hp-steps" role="group" aria-labelledby="hp-pax">
            <button type="button" aria-label={t.less} disabled={n <= 1} onClick={() => setCount(Math.max(1, n - 1))}>−</button>
            <output aria-live="polite">{n}</output>
            <button type="button" aria-label={t.more} disabled={n >= max} onClick={() => setCount(Math.min(max, n + 1))}>+</button>
          </div>
        </div>
      ) : null}
      {coming && diets.length ? (
        <fieldset>
          <legend>{base.fieldDietary}</legend>
          <div className="hp-checks">
            {diets.map((o) => (
              <label key={o}><input type="checkbox" name="diet" checked={diet.includes(o)} onChange={() => setDiet((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]))} /><span>{o}</span></label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {coming && dietOther ? (
        <div className="hp-field">
          <label htmlFor="hp-diet">{diets.length ? base.dietaryOtherLabel : base.fieldDietary} <i>{t.optional}</i></label>
          <input id="hp-diet" name="diet-other" autoComplete="off" maxLength={200} value={otherDiet} onChange={(e) => setOtherDiet(e.target.value)} />
        </div>
      ) : null}
      {coming && drinks.length ? (
        <fieldset>
          <legend>{base.drinkLabel} <i>{t.optional}</i></legend>
          <div className="hp-checks">
            {drinks.map((o) => (
              <label key={o}><input type="radio" name="hp-drink" checked={drink === o} onChange={() => setDrink(o)} /><span>{o}</span></label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {settings?.showMessage !== false ? <div className="hp-field">
        <label htmlFor="hp-words">{t.message}{has('message') ? null : <> <i>{t.optional}</i></>}</label>
        <textarea id="hp-words" name="message" autoComplete="off" rows={2} maxLength={480} placeholder={`${t.dear(name)}…`} value={words} onChange={(e) => { setWords(e.target.value); clear('message'); }} {...invalid('message')} />
        {err('message')}
      </div> : null}
      {/* Toujours présent : le lecteur d'écran annonce le geste au moment où il est joint */}
      <div role="status">{pledge ? <p className="hp-marked">{pledgeLabel}</p> : null}</div>
      {pledge && onUnpledge ? (
        <button
          type="button"
          className="hp-unpledge"
          aria-label={`${t.remove} · ${pledgeLabel}`}
          onClick={() => {
            onUnpledge();
            // Le bouton disparaît : le clavier passe au suivant
            formRef.current?.querySelector<HTMLElement>('.hp-submit')?.focus({ preventScroll: true });
          }}
        >{t.remove}</button>
      ) : null}
      <button className="hp-submit" type="submit" disabled={state === 'sending'}>{state === 'sending' ? t.sending : t.send}</button>
      {errors._ ? <p className="hp-error" role="alert">{errors._}</p> : null}
      {contacts.length ? (
        <p className="hp-links hp-contacts">
          {contacts.map((c) => <a key={c.id} href={whatsapp(c.phone)} target="_blank" rel="noopener noreferrer">{t.whatsapp(c.name.trim())}</a>)}
        </p>
      ) : null}
    </form>
  );
}

/* ── Bouton musique : la chanson de la famille, sinon la mélodie du modèle ── */

const NoteIcon = () => (
  <svg viewBox="0 0 30 30" aria-hidden="true"><path d="M10 22V8l14-4v15M10 12l14-4" strokeWidth="1.7" fill="none" stroke="currentColor" /><g fill="currentColor"><ellipse cx="6.8" cy="22.2" rx="4.1" ry="3" transform="rotate(-20 6.8 22.2)" /><ellipse cx="20.7" cy="19.3" rx="4" ry="3" transform="rotate(-20 20.7 19.3)" /></g></svg>
);

/** `auto` : la mélodie commence avec l'ouverture (l'invité vient de toucher la couverture) */
export function Lullaby({ t, tune, auto = false }: { t: HarpeStrings; tune?: Tune; auto?: boolean }) {
  const [on, setOn] = useState(auto);
  useEffect(() => {
    if (!on) return;
    const stop = playLullaby(tune);
    const hide = () => { if (document.hidden) setOn(false); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [on, tune]);
  return (
    <button type="button" data-music-toggle aria-pressed={on} aria-label={t.listenMusic} onClick={() => { wakeAudio(); setOn((v) => !v); }}>
      <NoteIcon />
    </button>
  );
}

/* ── Réglages du builder ─────────────────────────────────────────────────── */

const NAME_SCALE = { small: 0.82, medium: 1, large: 1.12, huge: 1.24 } as const;
const TITLE_SCALE = { small: 0.82, medium: 0.91, large: 1, huge: 1.12 } as const;

/** Polices et tailles de l'étape « Style », seulement si la famille en a choisi d'autres */
export function modelVars(site: WeddingSite, rtl: boolean): CSSProperties {
  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const script = chosenFont(site.theme, 'scriptFontFamily');
  const title = chosenFont(site.theme, 'titleFontFamily');
  const plain = chosenFont(site.theme, 'fontFamily');
  return {
    ...(script ? { '--script': script } : {}),
    ...(title ? { '--display': title, '--title': title } : {}),
    ...(plain ? { '--plain': plain } : {}),
    ...(rtl ? { '--plain': hebrew, '--display': hebrew, '--title': hebrew } : {}),
    '--name-k': NAME_SCALE[site.theme.nameSize ?? 'medium'] ?? 1,
    '--title-k': TITLE_SCALE[site.theme.titleSize ?? 'large'] ?? 1,
  } as CSSProperties;
}

/**
 * Phrases du faire-part : exactement celles des cases de l'étape « Textes »
 * (vidée = retirée). `withParents` : mots placés avant les parents.
 */
export function familyWords(site: WeddingSite, d: FairePartData, t: HarpeStrings, withParents: string) {
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const phrase = (k: keyof InvitationTexts) => {
    const v: BilingualText | undefined = c.invitationTexts?.[k];
    return (d.lang === 'he' && v?.he?.trim()) || v?.fr?.trim() || '';
  };
  const thanks = phrase('thanks');
  // « Remercient Hachem… » (phrase commune) se lit après les noms, sans « Avec mes parents »
  const commonVoice = !!thanks && thanks === defaultInvitationTexts(site.eventType).thanks?.fr;
  // Parents non détaillés : le nom de famille saisi à la 1re étape prend leur place
  const surname = c.groomFamilyName?.trim() ?? '';
  const lines = d.families.flat();
  const parents = lines.length || !surname || !name || surname === name || name.includes(surname) ? lines : [t.family(surname)];
  const memorial = phrase('memorial') || c.texts?.memorialText?.trim() || '';
  return {
    thanks,
    commonVoice,
    surname,
    parents,
    parentsIntro: c.texts?.familyText?.trim() || (parents.length && !commonVoice ? withParents : ''),
    welcome: site.welcomeText?.trim() ?? '',
    mainText: site.mainText?.trim() ?? '',
    invitation: phrase('invitation'),
    closing: [phrase('reception'), c.guestMessageText?.trim() ?? '', memorial, phrase('dressCode'), c.dressCode?.text?.trim() ?? ''].filter((x, i, a) => x && a.indexOf(x) === i),
  };
}

/** Rubriques facultatives (hôtels, questions, photos, cadeaux…) : seulement si elles sont remplies */
export function optionalExtras(site: WeddingSite, ink: string, paper: string, cream: string) {
  const gifts = site.content?.giftRegistry;
  const optional: WeddingSite = {
    ...site,
    theme: { ...site.theme, primaryColor: ink, secondaryColor: ink, textColor: ink, cardBackgroundColor: paper, borderColor: ink, buttonColor: ink, buttonTextColor: cream, borderRadius: 2 },
    sections: {
      ...site.sections,
      hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false,
      giftRegistry: !!site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
    },
  };
  return renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never);
}

/** Ouverture intégrée au modèle : fermée, qui s'ouvre, ouverte (et l'aperçu du builder) */
export function useOpening(openingMs: number) {
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  // Le faire-part reste monté quand on referme : la réponse commencée n'est pas perdue
  const [seen, setSeen] = useState(false);
  // Aperçu du builder (cadre iPhone, sans clic) : l'ouverture en haut, le faire-part dessous,
  // pour voir tout ce qu'on remplit. « ▶ Voir l'ouverture » rejoue la vraie (.is-replay).
  const [preview, setPreview] = useState(false);
  const timer = useRef(0);
  useLayoutEffect(() => {
    const scroller = root.current?.closest('.iphone-scroll');
    if (!scroller) return;
    const read = () => setPreview(!scroller.classList.contains('is-replay'));
    read();
    // Une fois l'ouverture rejouée, l'aperçu complet revient
    const watch = new MutationObserver(read);
    watch.observe(scroller, { attributes: true, attributeFilter: ['class'] });
    return () => watch.disconnect();
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const scrollTop = () => { if (!root.current?.closest('.iphone-scroll')) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); };
  const open = () => {
    if (phase !== 'closed' || preview) return;
    setPhase('opening');
    setSeen(true);
    scrollTop();
    timer.current = window.setTimeout(() => {
      setPhase('open');
      root.current?.querySelector<HTMLElement>('#fp-invitation')?.focus({ preventScroll: true });
    }, prefersReducedMotion() ? 0 : openingMs);
  };
  /** Passe la fin de l'ouverture (un toucher pendant l'animation) */
  const finish = () => {
    if (phase !== 'opening') return;
    window.clearTimeout(timer.current);
    setPhase('open');
    root.current?.querySelector<HTMLElement>('#fp-invitation')?.focus({ preventScroll: true });
  };
  const close = () => {
    if (phase === 'opening') return;
    opener.current?.style.removeProperty('--pull');
    setPhase('closed');
    scrollTop();
    window.setTimeout(() => opener.current?.focus({ preventScroll: true }), 0);
  };
  return { root, opener, phase, seen, preview, open, close, finish };
}
