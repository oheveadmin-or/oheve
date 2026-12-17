/**
 * « La Harpe de David » (style `faire-part-harpe`), réservé aux Bar Mitsva.
 * Reprend la maquette fournie : un carton bleu à faire glisser découvre le
 * carton rayé, qui devient le faire-part ovale ; puis les horaires, la harpe à
 * treize cordes que l'invité peut jouer, et la réponse sous l'arche.
 *
 * Les dessins (public/faire-part-harpe) ne contiennent aucun texte : tout ce qui
 * est écrit vient du site, et tout ce que la famille remplit dans le builder est
 * affiché (logo, passouk, phrases, programme, lieux, itinéraires, photos…).
 * Styles : harpe.css, en cqw.
 */
import type { CSSProperties, FormEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { createDefaultRSVPForm, type RSVPAnswer, type RSVPForm } from '@guest/rsvp/types';
import { rsvpStrings } from '@guest/rsvp/rsvpI18n';
import { validateDraftAnswer } from '@guest/rsvp/rsvpSchema';
import { submitRSVPAnswer } from '@guest/rsvp/rsvpService';
import type { BilingualText, InvitationTexts, SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { HARPE_WELCOME } from '../../data/harpeTexts';
import { defaultInvitationTexts } from '../../data/invitationTexts';
import { chosenFont } from '../../utils/chosenFonts';
import { orderRsvpEventsByProgram, parseEventDate, parseEventTime, weddingYear } from '../../utils/eventOrder';
import { eventLabel, mainEventLabel } from '../../utils/eventType';
import { prefersReducedMotion } from '../invitationParts';
import { PublicMusicButton, renderOptionalSections, tintMonogram } from '../templateParts';
import { fairePartData, type FairePartData, type ProgramItem } from './data';
import { BEAT, LENGTHS, melodyWav, NOTES_FR, NOTES_HE, playLullaby, pluckSound, wakeAudio } from './harpeSound';
import { Anchor, Hebrew, scrollToId } from './parts';
import './harpe.css';

const ART = '/faire-part-harpe';
const INK = '#0c1e39';
const PAPER = '#fbf5eb';
const CREAM = '#f1ead9';
const NAVY = '#0a1934';
/** Durée de l'ouverture (cf. harpe.css) */
const OPENING_MS = 1680;

const deFr = (n: string) => (/^[aeiouyhâàéèêëîïôöûüœ]/i.test(n) ? `d’${n}` : `de ${n}`);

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
  both: (a: string, b: string) => `${a} et ${b}`,
  only: (a: string) => `${a} uniquement`,
  pick: 'Choisissez au moins un moment.',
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
  whatsapp: (n: string) => (n ? `Écrire à ${n} sur WhatsApp` : 'Écrire sur WhatsApp'),
  error: 'Votre réponse n’a pas pu être envoyée. Réessayez dans un instant.',
  joy: 'בשמחות',
  close: 'Refermer l’invitation',
};
type T = typeof FR;

const STR: Record<SiteLanguage, T> = {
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
    whatsapp: (n) => (n ? `Write to ${n} on WhatsApp` : 'Write on WhatsApp'),
    error: 'Your reply could not be sent. Please try again in a moment.',
    joy: 'בשמחות',
    close: 'Close the invitation',
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
/** Numéro français sans indicatif → +33 */
/** Numéro local → international : 05x = mobile israélien, les autres = France */
const whatsapp = (phone: string) =>
  `https://wa.me/${phone.replace(/\D/g, '').replace(/^00/, '').replace(/^0(?=5\d{8}$)/, '972').replace(/^0(?=\d{9}$)/, '33')}`;
const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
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
/** Menu : défile jusqu'à la rubrique et y place aussi le clavier et le lecteur d'écran */
const goTo = (id: string) => () => {
  scrollToId(id);
  document.getElementById(id)?.focus({ preventScroll: true });
  return false;
};
const Art = ({ name, className = '' }: { name: string; className?: string }) => (
  <img className={`hp-art ${className}`} src={`${ART}/${name}.svg`} alt="" draggable={false} decoding="async" />
);

/**
 * Titre calligraphié, mesuré et centré sur son encre : les boucles d'une anglaise
 * dépassent de la chasse des lettres, un centrage ordinaire le pousse à droite.
 * Trop long : il se réduit sur une ligne, puis passe à la ligne entre les mots,
 * puis se réduit encore (`fixed` : sans jamais dépasser la hauteur de sa boîte).
 */
function Lettering({ as: Tag = 'h2', className, fixed = false, children }: { as?: 'h1' | 'h2' | 'p'; className: string; fixed?: boolean; children: string }) {
  const ref = useRef<HTMLDivElement>(null);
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
      pen.font = `100px ${css.fontFamily}`;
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
  return <div ref={ref} className={`hp-lettering ${className}`} translate="no"><Tag className="hp-ink">{children}</Tag></div>;
}

/* ── Le texte reste dans l'ovale ──────────────────────────────────────────── */

/**
 * Aux proportions de la maquette quand le texte tient ; sinon l'ovale s'allonge
 * (le texte n'est jamais réduit ni coupé). Chaque ligne est limitée à la largeur
 * de l'ovale à sa hauteur : rien ne passe sur les rayures.
 */
function useOval(deps: unknown[]) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const flow = box?.querySelector<HTMLElement>('.hp-flow');
    if (!box || !flow) return;
    let frame = 0;
    let width = 0;
    let height = 0;
    let turns = 0;
    const fit = () => {
      const W = box.clientWidth;
      if (!W) return;
      const rows = [...flow.children] as HTMLElement[];
      rows.forEach((r) => { r.style.maxWidth = ''; });
      for (let turn = 0; turn < 4; turn += 1) {
        const h = flow.offsetHeight;
        const H = Math.max(W * 1.92, h / 0.74);
        box.style.height = `${H}px`;
        const top = 0.13 * H + (0.72 * H - h) / 2;
        rows.forEach((r) => {
          // Les extrémités d'une ligne peuvent frôler l'ovale, pas son milieu
          const inset = Math.min(r.offsetHeight * 0.3, W * 0.03);
          const y1 = (top + r.offsetTop + inset) / H - 0.5;
          const y2 = (top + r.offsetTop + r.offsetHeight - inset) / H - 0.5;
          const n = Math.min(0.98, Math.max(Math.abs(y1), Math.abs(y2)) / 0.432);
          r.style.maxWidth = `${Math.min(0.73 * W, 0.844 * W * Math.sqrt(1 - n * n) - 0.035 * W)}px`;
        });
      }
      width = W;
      height = flow.offsetHeight;
    };
    fit();
    const ro = new ResizeObserver(() => {
      if (frame || (Math.abs(box.clientWidth - width) < 1 && Math.abs(flow.offsetHeight - height) < 1)) return;
      // Un prénom sur plusieurs lignes change de hauteur avec la largeur : on s'arrête vite
      if (Math.abs(box.clientWidth - width) >= 1) turns = 0;
      else if ((turns += 1) > 5) return;
      frame = requestAnimationFrame(() => { frame = 0; fit(); });
    });
    ro.observe(box);
    ro.observe(flow);
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/* ── Agenda : un rendez-vous par événement du programme ───────────────────── */

function calendarHref(site: WeddingSite, d: FairePartData, label: string, name: string): string {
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

/* ── Les horaires ─────────────────────────────────────────────────────────── */

/** « 8 h 30 » → 08<i>h</i>30 comme sur la maquette ; texte libre : tel quel */
function Hour({ time }: { time: string }) {
  const m = /^(\d{1,2})\s*h(?:\s*(\d{2}))?$/.exec(time.trim());
  if (!m) return <>{time}</>;
  return <>{m[1].padStart(2, '0')}<small>h</small>{m[2] ?? '00'}</>;
}

type Moment = { id: string; time: string; day: string; title: string; place: string; address: string; texts: string[]; google?: string; waze?: string };

/** « Synagogue Ohel David, 12 rue Breteuil, Marseille » → nom du lieu + adresse */
function splitPlace(place: string): [string, string] {
  const i = place.indexOf(',');
  return i < 0 ? [place.trim(), ''] : [place.slice(0, i).trim(), place.slice(i + 1).trim()];
}

function moments(d: FairePartData, site: WeddingSite): Moment[] {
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

/* ── La harpe ─────────────────────────────────────────────────────────────── */

function Harp({ t, name, lang, onPlay }: { t: T; name: string; lang: SiteLanguage; onPlay: () => void }) {
  const notes = lang === 'he' ? NOTES_HE : NOTES_FR;
  const [tune, setTune] = useState<number[]>([]);
  const [listening, setListening] = useState(false);
  const [wav, setWav] = useState('');
  const strings = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const last = useRef(-1);
  const timers = useRef<number[]>([]);

  const wake = () => { onPlay(); wakeAudio(); };
  const strike = (k: number) => {
    const key = strings.current?.children[k] as HTMLElement | undefined;
    if (key) {
      key.classList.remove('is-ringing');
      void key.offsetWidth;
      key.classList.add('is-ringing');
    }
    pluckSound(k);
  };
  const stop = () => {
    timers.current.forEach((x) => window.clearTimeout(x));
    timers.current = [];
    setListening(false);
  };
  const pluck = (k: number) => {
    stop();
    strike(k);
    setTune((p) => (p.length >= 13 ? [k] : [...p, k]));
  };
  const glide = (e: ReactPointerEvent) => {
    const r = strings.current?.getBoundingClientRect();
    if (!r) return;
    const k = Math.min(12, Math.max(0, Math.floor((13 * (e.clientX - r.left)) / r.width)));
    if (k === last.current) return;
    const step = Math.sign(k - last.current);
    if (last.current !== -1) for (let l = last.current + step; l !== k; l += step) pluck(l);
    last.current = k;
    pluck(k);
  };
  const release = (e: ReactPointerEvent) => { if (pointer.current === e.pointerId) pointer.current = null; };

  // Le fichier se prépare une fois que l'invité a fini de jouer
  useEffect(() => {
    if (!tune.length) return;
    let url = '';
    const id = window.setTimeout(() => { url = URL.createObjectURL(melodyWav(tune)); setWav(url); }, 140);
    return () => {
      window.clearTimeout(id);
      setWav('');
      if (url) URL.revokeObjectURL(url);
    };
  }, [tune]);
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      timers.current.forEach((x) => window.clearTimeout(x));
    };
  }, []);

  const listen = () => {
    if (timers.current.length) { stop(); return; }
    wake();
    setListening(true);
    timers.current = tune.map((k, i) => window.setTimeout(() => strike(k), i * BEAT * 1000));
    timers.current.push(window.setTimeout(stop, tune.length * BEAT * 1000 + 580));
  };

  return (
    <>
      <div className="hp-harp" dir="ltr">
        <div
          className="hp-strings"
          role="group"
          aria-label={t.strings}
          ref={strings}
          onPointerDown={(e) => {
            if (pointer.current !== null) return;
            wake();
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current = e.pointerId;
            last.current = -1;
            glide(e);
          }}
          onPointerMove={(e) => { if (e.pointerId === pointer.current) glide(e); }}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {LENGTHS.map((len, k) => (
            <button
              key={k}
              type="button"
              aria-label={t.string(k + 1, notes[k])}
              style={{ height: `${len}%` }}
              // Au clavier seulement : au doigt et à la souris, c'est le glissé qui joue
              onClick={(e) => { if (e.detail === 0) { wake(); pluck(k); } }}
            />
          ))}
        </div>
        <Art name="harpe" className="hp-wood" />
      </div>
      <p className="hp-notes" aria-live="polite">{tune.length ? tune.map((k) => notes[k]).join(' · ') : t.play}</p>
      {tune.length ? (
        <div className="hp-player">
          <div className="hp-row">
            <button type="button" onClick={listen}>{listening ? t.stop : t.listen}</button>
            <button type="button" onClick={() => { stop(); setTune([]); }}>{t.erase}</button>
          </div>
          <a className="hp-choice" href={wav || undefined} download={`${name ? `${name}-` : ''}${t.file}.wav`.replace(/\s+/g, '-')}>{t.save}</a>
        </div>
      ) : null}
    </>
  );
}

/* ── La réponse, enregistrée par Oheve ────────────────────────────────────── */

function Reply({ site, d, t, name, event }: { site: WeddingSite; d: FairePartData; t: T; name: string; event: string }) {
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

  const [who, setWho] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [words, setWords] = useState('');
  const [coming, setComing] = useState(true);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [count, setCount] = useState(1);
  const [diet, setDiet] = useState<string[]>([]);
  const [otherDiet, setOtherDiet] = useState('');
  const [drink, setDrink] = useState('');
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

  const attended = coming ? events.filter((e) => !skipped.includes(e.id)) : [];
  const counted = attended.filter((e) => e.askGuestCount);
  // Un seul nombre pour toute la réponse, sans dépasser la limite d'un des moments choisis
  const max = Math.min(18, ...counted.map((e) => e.maxGuests ?? 18));
  const n = Math.min(count, max);

  const errId = (k: string) => `hp-err-${k}`;
  const err = (k: string) => (errors[k] ? <span className="hp-error" id={errId(k)} role="alert">{errors[k]}</span> : null);
  const invalid = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': errId(k) } : {});

  const summary = [
    `${t.dear(name)},`,
    t.thanks(event, d.date ? d.date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : ''),
    coming ? t.attending(counted.length ? n : 1, events.length > 1 ? attended.map((e) => e.label).join(', ') : '') : t.absent,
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
      message: words.trim(),
    };
    // Présent / absent est demandé une fois pour tous les moments : même règle à la vérification
    const rules = { ...cfg, events: events.map((ev) => ({ ...ev, askAttendance: true })) };
    const next: Record<string, string> = {};
    for (const i of validateDraftAnswer(rules, draft, { required: base.validationRequired, email: base.validationEmail, guestCount: base.validationGuestCount, maxGuestCount: base.validationMaxGuests })) {
      if (i.field === 'firstname' || i.field === 'lastname') next.who = t.whoMissing;
      else next[i.field.replace(/:.*/, '')] = i.message;
    }
    if (coming && events.length && !attended.length) next.event = t.pick;
    focusError.current = Object.keys(next).length > 0;
    setErrors(next);
    if (Object.keys(next).length) return;
    setState('sending');
    try {
      await submitRSVPAnswer(site.slug, cfg.id, draft);
      setState('done');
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
          <input id="hp-who" name="name" autoComplete="name" maxLength={80} placeholder={t.whoPh} value={who} onChange={(e) => setWho(e.target.value)} {...invalid('who')} />
          {err('who')}
        </div>
      ) : null}
      {has('email') ? (
        <div className="hp-field">
          <label htmlFor="hp-email">{base.fieldEmail}</label>
          <input id="hp-email" type="email" name="email" dir="ltr" autoComplete="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} {...invalid('email')} />
          {err('email')}
        </div>
      ) : null}
      {has('phone') ? (
        <div className="hp-field">
          <label htmlFor="hp-phone">{base.fieldPhone}</label>
          <input id="hp-phone" type="tel" name="phone" dir="ltr" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} {...invalid('phone')} />
          {err('phone')}
        </div>
      ) : null}
      {events.length ? (
        <fieldset>
          <legend>{t.coming}</legend>
          <div className="hp-radios">
            <label><input type="radio" name="hp-coming" checked={coming} onChange={() => setComing(true)} /><span>{t.yes}</span></label>
            <label><input type="radio" name="hp-coming" checked={!coming} onChange={() => setComing(false)} /><span>{t.no}</span></label>
          </div>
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
                <input type="checkbox" name="events" checked={!skipped.includes(ev.id)} onChange={() => setSkipped((p) => (p.includes(ev.id) ? p.filter((x) => x !== ev.id) : [...p, ev.id]))} {...invalid('event')} />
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
        <textarea id="hp-words" name="message" rows={2} maxLength={480} placeholder={`${t.dear(name)}…`} value={words} onChange={(e) => setWords(e.target.value)} {...invalid('message')} />
        {err('message')}
      </div> : null}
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

/* ── Bouton musique : la chanson de la famille, sinon la mélodie d'accueil ── */

const NoteIcon = () => (
  <svg viewBox="0 0 30 30" aria-hidden="true"><path d="M10 22V8l14-4v15M10 12l14-4" strokeWidth="1.7" fill="none" stroke="currentColor" /><g fill="currentColor"><ellipse cx="6.8" cy="22.2" rx="4.1" ry="3" transform="rotate(-20 6.8 22.2)" /><ellipse cx="20.7" cy="19.3" rx="4" ry="3" transform="rotate(-20 20.7 19.3)" /></g></svg>
);

function Lullaby({ t }: { t: T }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const stop = playLullaby();
    const hide = () => { if (document.hidden) setOn(false); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [on]);
  return (
    <button type="button" data-music-toggle aria-pressed={on} aria-label={on ? t.pauseMusic : t.listenMusic} onClick={() => { wakeAudio(); setOn((v) => !v); }}>
      <NoteIcon />
    </button>
  );
}

/* ── Le modèle ────────────────────────────────────────────────────────────── */

const NAME_SCALE = { small: 0.82, medium: 1, large: 1.12, huge: 1.24 } as const;
const TITLE_SCALE = { small: 0.82, medium: 0.91, large: 1, huge: 1.12 } as const;

export function HarpeTemplate({ site, guestName }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'harpe'), [site]);
  const t = STR[d.lang] ?? FR;
  const c = site.content ?? {};
  const name = d.names[0] ?? '';
  const event = eventLabel(site.eventType, d.lang);
  const kicker = t.my(event);
  const shownName = name || event;
  // Lien au nom d'un invité : « Pour Famille Cohen » sous les cartons
  const guest = guestName?.trim() ? t.forGuest(guestName.trim()) : '';
  const signature = !site.hideSignature;

  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed');
  // Le faire-part reste monté quand on referme : la réponse commencée n'est pas perdue
  const [seen, setSeen] = useState(false);
  // Aperçu du builder (cadre iPhone, sans clic) : les cartons en haut, le faire-part dessous,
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

  const letter = useOval([site, d.lang, preview || seen]);

  const scrollTop = () => { if (!root.current?.closest('.iphone-scroll')) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); };
  const open = () => {
    if (phase !== 'closed' || preview) return;
    setPhase('opening');
    setSeen(true);
    scrollTop();
    timer.current = window.setTimeout(() => {
      setPhase('open');
      letter.current?.focus({ preventScroll: true });
    }, prefersReducedMotion() ? 0 : OPENING_MS);
  };
  const close = () => {
    if (phase === 'opening') return;
    opener.current?.style.removeProperty('--pull');
    setPhase('closed');
    scrollTop();
    window.setTimeout(() => opener.current?.focus({ preventScroll: true }), 0);
  };

  // Le carton bleu suit le doigt ; relâché assez loin, il s'envole
  const drag = useRef<{ x: number; diff: number } | null>(null);
  const pull = (px: number | null) => {
    if (px === null) opener.current?.style.removeProperty('--pull');
    else opener.current?.style.setProperty('--pull', `${px}px`);
  };

  // Toucher la harpe met la musique en pause
  const hush = () => {
    const btn = root.current?.querySelector<HTMLElement>('[data-music-toggle]');
    if (btn?.getAttribute('aria-pressed') === 'true') btn.click();
  };

  const date = d.date;
  const digits = date ? [pad(date.getDate()), pad(date.getMonth() + 1), pad(date.getFullYear() % 100)] : [];
  const weekday = date ? capitalize(date.toLocaleDateString(t.locale, { weekday: 'long' })) : '';
  const dayText = date ? date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  // Phrases : exactement celles des cases de l'étape « Textes » (vidée = retirée)
  const phrase = (k: keyof InvitationTexts) => {
    const v: BilingualText | undefined = c.invitationTexts?.[k];
    return (d.lang === 'he' && v?.he?.trim()) || v?.fr?.trim() || '';
  };
  const thanks = phrase('thanks');
  const common = defaultInvitationTexts(site.eventType);
  // « Remercient Hachem… » (phrase commune) se lit après les noms, sans « Avec mes parents »
  const commonVoice = !!thanks && thanks === common.thanks?.fr;
  // Parents non détaillés : le nom de famille saisi à la 1re étape prend leur place
  const surname = c.groomFamilyName?.trim() ?? '';
  const lines = d.families.flat();
  const parents = lines.length || !surname || !name || surname === name || name.includes(surname) ? lines : [t.family(surname)];
  const familyText = c.texts?.familyText?.trim() ?? '';
  const parentsIntro = familyText || (parents.length && !commonVoice ? t.withParents : '');
  const welcome = site.welcomeText?.trim() ?? '';
  const mainText = site.mainText?.trim() ?? '';
  const invitation = phrase('invitation');
  const memorial = phrase('memorial') || c.texts?.memorialText?.trim() || '';
  const closing = [phrase('reception'), c.guestMessageText?.trim() ?? '', memorial, phrase('dressCode'), c.dressCode?.text?.trim() ?? ''].filter((x, i, a) => x && a.indexOf(x) === i);

  const logo = chosenLogo(site);
  const logoScale = (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96) / 224;
  const list = useMemo(() => moments(d, site), [d, site]);
  const [venue] = d.venues;
  const area = venue?.google || (d.city ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.city)}` : '');
  const agenda = useMemo(() => calendarHref(site, d, event, [name, name.includes(surname) ? '' : surname].filter(Boolean).join(' ')), [site, d, event, name, surname]);
  const showRsvp = site.sections?.rsvp !== false;

  // Rubriques facultatives (hôtels, questions, photos, cadeaux…) : seulement si elles sont remplies
  const gifts = c.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: INK, secondaryColor: INK, textColor: INK, cardBackgroundColor: PAPER, borderColor: INK, buttonColor: INK, buttonTextColor: '#fff8e9', borderRadius: 2 },
      sections: {
        ...site.sections,
        hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false,
        giftRegistry: !!site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
      },
    }),
    [site, gifts],
  );
  const extras = renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never);

  // Polices de l'étape « Style », seulement si la famille en a choisi d'autres
  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const script = chosenFont(site.theme, 'scriptFontFamily');
  const title = chosenFont(site.theme, 'titleFontFamily');
  const plain = chosenFont(site.theme, 'fontFamily');
  const vars = {
    ...(script ? { '--script': script } : {}),
    ...(title ? { '--display': title, '--title': title } : {}),
    ...(plain ? { '--plain': plain } : {}),
    ...(d.rtl ? { '--plain': hebrew, '--display': hebrew, '--title': hebrew } : {}),
    '--name-k': NAME_SCALE[site.theme.nameSize ?? 'medium'] ?? 1,
    '--title-k': TITLE_SCALE[site.theme.titleSize ?? 'large'] ?? 1,
  } as CSSProperties;

  const showCover = preview || phase !== 'open';
  const line = (text: string, className: string): ReactNode => <p className={className}>{text}</p>;

  return (
    <div ref={root} className={`hp-root is-${preview ? 'preview' : phase}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="hp-wall" aria-hidden="true" />
      <div className="hp-sound">
        {c.musicUrl?.trim() ? <PublicMusicButton site={site} color={INK} background="#fff8e9" className="hp-song" /> : preview ? null : <Lullaby t={t} />}
      </div>

      {showCover ? (
        <div className="hp-outer" id="fp-accueil">
          <button
            ref={opener}
            type="button"
            className="hp-open"
            dir="ltr"
            aria-label={[guest && `${guest}.`, t.open(name, event)].filter(Boolean).join(' ')}
            onClick={open}
            onPointerDown={(e) => { if (phase === 'closed' && !preview) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, diff: 0 }; } }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              drag.current.diff = Math.max(-158, Math.min(0, e.clientX - drag.current.x));
              pull(drag.current.diff);
            }}
            onPointerUp={() => {
              const far = (drag.current?.diff ?? 0) < -19;
              drag.current = null;
              if (far) open();
              else pull(null);
            }}
            onPointerCancel={() => { drag.current = null; pull(null); }}
          >
            <span className="hp-layer hp-striped">
              <Art name="carton-raye" className="hp-sha" />
              <span className="hp-thirteen">13</span>
              <span className="hp-caps hp-years">{t.years}</span>
            </span>
            <span className="hp-layer hp-slate">
              <Art name="carton-bleu" className="hp-sha" />
              <span className="hp-caps hp-pre">{kicker}</span>
              <Lettering as="p" fixed className="hp-cover-name">{shownName}</Lettering>
              {d.namesHe ? <span className="hp-he" lang="he" dir="rtl">{d.namesHe}</span> : null}
              {logo ? (
                <span className={`hp-cover-logo${logo.startsWith('data:') ? ' is-image' : ''}`}><CoupleLogo svg={tintMonogram(logo, CREAM, NAVY)} style={{ width: `${(20 + 7 * logoScale).toFixed(1)}cqw`, aspectRatio: '1' }} /></span>
              ) : (
                <Art name="lyre" />
              )}
              {digits.length ? <span className="hp-date">{digits.join('.')}</span> : null}
              {d.city ? <span className="hp-caps hp-town">{d.city}</span> : null}
            </span>
            <Art name="grain" className="hp-film" />
            <span className="hp-hint"><bdi>{t.lure}</bdi></span>
            {guest ? <Lettering as="p" fixed className="hp-guest">{guest}</Lettering> : null}
          </button>
        </div>
      ) : null}

      {preview || seen ? (
        <main className="hp-main" hidden={!preview && phase === 'closed'}>
          <section className="hp-letter" id="fp-invitation" ref={letter} tabIndex={-1} aria-label={t.letter(name)}>
            <Art name="ovale" />
            <div className="hp-inside">
              <div className="hp-flow">
                <span className="hp-he" lang="he" dir="rtl">בס״ד</span>
                {line(t.help, 'hp-caps')}
                {d.verse ? <Hebrew className="hp-he hp-verse">{d.verse}</Hebrew> : null}
                {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="hp-logo" style={{ width: `${(19 + 11 * logoScale).toFixed(1)}cqw` }} /> : null}
                <Lettering as="h1" className="hp-name">{shownName}</Lettering>
                {d.namesHe ? <Hebrew className="hp-he">{d.namesHe}</Hebrew> : null}
                {line(kicker, 'hp-caps hp-what')}
                {welcome === HARPE_WELCOME && d.lang === 'fr' ? (
                  <p>Treize ans, treize cordes,<br />et une mélodie à écrire<br /><i>avec vous.</i></p>
                ) : welcome ? line(welcome, 'hp-text') : null}
                {mainText ? line(mainText, 'hp-text') : null}
                {parentsIntro || parents.length || thanks ? (
                  <p className="hp-text">
                    {parentsIntro ? <span className="hp-line">{parentsIntro}</span> : null}
                    {parents.map((p, i) => <span className="hp-line" key={i}><i>{p}{i === parents.length - 1 && thanks && !commonVoice ? ',' : ''}</i></span>)}
                    {thanks ? <span className="hp-line">{parents.length || parentsIntro ? thanks : capitalize(thanks)}</span> : null}
                  </p>
                ) : null}
                {invitation ? line(invitation, 'hp-text') : null}
                {date ? <p className="hp-when"><i>{weekday}</i><br />{dayText}</p> : null}
                {d.heDate ? <Hebrew className="hp-he">{d.heDate}</Hebrew> : null}
                {d.city || d.time ? line([d.city, d.time].filter(Boolean).join(' · '), 'hp-caps') : null}
              </div>
            </div>
            <Art name="grain" className="hp-film" />
            <Anchor className="hp-down" to="hp-party" onClick={goTo('hp-party')}><span aria-hidden="true">⌄</span><span className="hp-sr">{t.down}</span></Anchor>
          </section>

          <nav className="hp-nav" aria-label={t.navLabel}>
            <Anchor to="hp-party" onClick={goTo('hp-party')}>{t.nav[0]}</Anchor>
            <Anchor to="hp-music" onClick={goTo('hp-music')}>{t.nav[1]}</Anchor>
            {showRsvp ? <Anchor to="hp-reply" onClick={goTo('hp-reply')}>{t.nav[2]}</Anchor> : null}
          </nav>

          <section className="hp-party" id="hp-party" tabIndex={-1} aria-label={t.nav[0]}>
            <header>
              {d.city ? <p className="hp-caps">{d.city}</p> : null}
              {digits.length ? (
                <h2><span className="hp-sr">{weekday} {dayText}</span><bdi className="hp-digits" dir="ltr" aria-hidden="true">{digits[0]}<span>✧</span>{digits[1]}<span>✧</span>{digits[2]}</bdi></h2>
              ) : <h2>{event}</h2>}
            </header>
            {list.length ? (
              <div className={`hp-times${list.length === 1 ? ' is-one' : ''}`}>
                {list.map((e) => (
                  <article key={e.id}>
                    {e.day ? <p className="hp-caps hp-day">{e.day}</p> : null}
                    {e.time ? <p className="hp-hour" dir={/\d/.test(e.time) ? 'ltr' : undefined}><Hour time={e.time} /></p> : null}
                    <h3><bdi>{e.title}</bdi>{e.place ? <><br /><i><bdi>{e.place}</bdi></i></> : null}</h3>
                    {e.address ? <p className="hp-address" dir="auto">{e.address}</p> : null}
                    {e.texts.map((x, i) => <p key={i} dir="auto">{x}</p>)}
                    {e.google || e.waze ? (
                      <p className="hp-links">
                        {e.google ? <a href={e.google} target="_blank" rel="noopener noreferrer" aria-label={`Google Maps · ${e.title}`}>Maps</a> : null}
                        {e.waze ? <a href={e.waze} target="_blank" rel="noopener noreferrer" aria-label={`Waze · ${e.title}`}>Waze</a> : null}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : null}
            {d.venuePhoto ? <div className="hp-photo"><img src={d.venuePhoto} alt={venue?.name ?? ''} loading="lazy" /></div> : null}
            {area || agenda ? (
              <div className="hp-row">
                {area ? <a href={area} target="_blank" rel="noopener noreferrer">{t.area}</a> : null}
                {agenda ? <a href={agenda} download={`${event}${name ? `-${name}` : ''}.ics`.replace(/\s+/g, '-')}>{t.agenda}</a> : null}
              </div>
            ) : null}
            {closing.length ? (
              <div className="hp-closing">
                {closing.map((x, i) => <p key={i}>{x}</p>)}
              </div>
            ) : null}
          </section>

          <section className="hp-music" id="hp-music" tabIndex={-1} aria-label={t.nav[1]}>
            <Lettering className="hp-harp-title">{t.harp(name)}</Lettering>
            <p className="hp-intro">{t.harpText}</p>
            <Harp t={t} name={name} lang={d.lang} onPlay={hush} />
          </section>

          {/* Vide, ce bloc ne s'affiche pas (cf. :has dans harpe.css) */}
          <section className="hp-optional"><div className="hp-extras">{extras}</div></section>

          {showRsvp ? (
            <section className="hp-reply" id="hp-reply" tabIndex={-1} aria-label={t.nav[2]}>
              <div className="hp-rpaper" id="fp-rsvp">
                <Lettering className="hp-reply-title">{site.rsvpForm?.title?.trim() || t.reply}</Lettering>
                <p className="hp-by">{site.rsvpForm?.introText?.trim() || t.replyBy}</p>
                <Reply site={site} d={d} t={t} name={name} event={event} />
              </div>
            </section>
          ) : null}

          <footer className="hp-footer">
            <span lang="he" dir="rtl">{t.joy}</span>
            <Lettering as="p" className="hp-autograph">{shownName}</Lettering>
            <button type="button" onClick={close}>{t.close}</button>
            {signature ? <p className="hp-caps" translate="no">OHEVE</p> : null}
          </footer>
        </main>
      ) : null}
    </div>
  );
}
