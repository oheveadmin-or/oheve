/**
 * « La Libellule » (style `faire-part-libellule`), réservé aux Bat Mitsva.
 * Reprend la maquette fournie (arche verte, orchidées bordeaux,
 * libellule dorée) : on touche la libellule, la carte pivote comme une porte
 * et découvre le carton ivoire, puis le jardin (lieu + déroulé), la piste
 * (« Et si c'était vous le DJ ? ») et la réponse.
 *
 * Les deux illustrations (public/faire-part-libellule) sont sans texte : tout ce
 * qui est écrit vient du site. Le morceau proposé pour la piste est ajouté au
 * message de la réponse, enregistrée comme toutes les réponses du site.
 * Styles : libellule.css, en cqw.
 */
import type { CSSProperties, FormEvent } from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { createDefaultRSVPForm, type RSVPAnswer, type RSVPForm } from '@guest/rsvp/types';
import { rsvpStrings } from '@guest/rsvp/rsvpI18n';
import { validateDraftAnswer } from '@guest/rsvp/rsvpSchema';
import { submitRSVPAnswer } from '@guest/rsvp/rsvpService';
import type { SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { orderRsvpEventsByProgram, weddingYear } from '../../utils/eventOrder';
import { eventLabel, mainEventLabel } from '../../utils/eventType';
import { prefersReducedMotion } from '../invitationParts';
import { PublicMusicButton, renderOptionalSections } from '../templateParts';
import { themePhrase, themePhraseDefault } from '../../data/themeFields';
import { fairePartData, type FairePartData, type ProgramItem } from './data';
import { Anchor, Fit, scrollToId } from './parts';
import './libellule.css';

const FRONT = '/faire-part-libellule/couverture.webp';
const INNER = '/faire-part-libellule/carton.webp';
const TURN_MS = 1680;

const FR = {
  locale: 'fr-FR',
  lure: 'Touchez la libellule',
  open: (n: string, ev: string) => `Touchez la libellule dorée pour ouvrir l’invitation${n ? ` de ${n}` : ''} · ${ev}`,
  letter: (n: string) => (n ? `L’invitation de ${n}` : 'L’invitation'),
  bsd: 'בס״ד',
  help: 'Avec l’aide d’Hachem',
  parents: 'et ses parents,',
  invite: 'ont la joie de vous inviter\nà célébrer sa',
  inviteAlone: 'a la joie de vous inviter\nà célébrer sa',
  down: 'Voir le lieu et la soirée',
  nav: ['Le jardin', 'La piste', 'Répondre'],
  navLabel: 'Navigation de l’invitation',
  directions: 'Voir l’itinéraire',
  agenda: 'Ajouter à l’agenda',
  word: (n: string) => (n ? `Le petit mot de ${n}` : 'Le petit mot'),
  dj: ['Et si c’était vous', 'le DJ ?'],
  djText: 'J’ai déjà choisi ma chanson d’entrée. Pour la suite, je compte sur vous !',
  song: 'Quel morceau vous fera danser ?',
  songPh: 'Titre ou artiste',
  songAdd: 'Ajouter ce titre à ma réponse',
  songIdle: 'Votre choix accompagnera votre réponse.',
  songAdded: 'Titre ajouté à votre réponse.',
  songEmpty: 'Indiquez un titre ou un artiste.',
  songLine: (s: string) => `♪ Sur la piste, j’aimerais entendre « ${s} »`,
  reply: 'Réservation',
  replyBy: 'Merci de me répondre dès que possible.',
  who: 'Prénom et nom',
  whoPh: 'Votre nom',
  whoMissing: 'Précisez votre prénom et votre nom.',
  coming: 'Serez-vous de la fête ?',
  yes: 'Avec joie !',
  no: 'Je serai absent(e)',
  pax: 'Nombre de personnes, vous compris',
  less: 'Retirer une personne',
  more: 'Ajouter une personne',
  message: 'Votre message',
  optional: '(facultatif)',
  dear: (n: string) => (n ? `Ma chère ${n}…` : ''),
  send: 'Envoyer ma réponse',
  sending: 'Envoi…',
  thanks: (n: string) => `Merci${n ? ` ${n}` : ''} !`,
  thanksYes: 'Votre réponse est bien enregistrée. À très bientôt !',
  thanksNo: 'Votre réponse est bien enregistrée. Vous nous manquerez !',
  error: 'Votre réponse n’a pas pu être envoyée. Réessayez dans un instant.',
  edit: 'Modifier ma réponse',
  close: 'Refermer l’invitation',
  joy: 'בשמחות',
};
const STR: Record<SiteLanguage, typeof FR> = {
  fr: FR,
  he: {
    ...FR,
    locale: 'he-IL',
    lure: 'געו בשפירית',
    open: (n) => `געו בשפירית הזהובה כדי לפתוח את ההזמנה${n ? ` של ${n}` : ''}`,
    letter: (n) => (n ? `ההזמנה של ${n}` : 'ההזמנה'),
    help: 'בעזרת השם',
    parents: 'והוריה,',
    invite: 'שמחים להזמינכם\nלחגוג את',
    inviteAlone: 'שמחה להזמינכם\nלחגוג את',
    down: 'למקום ולערב',
    nav: ['הגן', 'רחבת הריקודים', 'אישור הגעה'],
    navLabel: 'ניווט',
    directions: 'הוראות הגעה',
    agenda: 'הוספה ליומן',
    word: (n) => (n ? `מילה קטנה · ${n}` : 'מילה קטנה'),
    dj: ['ואם אתם', 'התקליטנים?'],
    djText: 'את שיר הכניסה כבר בחרתי. להמשך, אני סומכת עליכם!',
    song: 'איזה שיר יוציא אתכם לרקוד?',
    songPh: 'שם השיר או האמן',
    songAdd: 'הוספת השיר לתשובה',
    songIdle: 'הבחירה שלכם תצורף לתשובה.',
    songAdded: 'השיר צורף לתשובה.',
    songEmpty: 'כתבו שם של שיר או אמן.',
    songLine: (s) => `♪ ברחבה הייתי רוצה לשמוע „${s}“`,
    reply: 'אישור הגעה',
    replyBy: 'אשמח לתשובתכם בהקדם.',
    who: 'שם מלא',
    whoPh: 'השם שלכם',
    whoMissing: 'נא לכתוב שם פרטי ושם משפחה.',
    coming: 'תגיעו לשמחה?',
    yes: 'בשמחה!',
    no: 'לא אוכל להגיע',
    pax: 'מספר המשתתפים, כולל אתכם',
    less: 'פחות משתתף',
    more: 'עוד משתתף',
    message: 'ברכה',
    optional: '(לא חובה)',
    dear: (n) => (n ? `${n} היקרה…` : ''),
    send: 'שליחת התשובה',
    sending: 'שולח…',
    thanks: (n) => `תודה${n ? ` ${n}` : ''}!`,
    thanksYes: 'התשובה נשמרה. נתראה בקרוב!',
    thanksNo: 'התשובה נשמרה. נתגעגע!',
    error: 'לא הצלחנו לשלוח את התשובה. נסו שוב בעוד רגע.',
    edit: 'שינוי התשובה',
    close: 'סגירת ההזמנה',
  },
  en: {
    ...FR,
    locale: 'en-GB',
    lure: 'Touch the dragonfly',
    open: (n) => `Touch the golden dragonfly to open ${n ? `${n}’s ` : 'the '}invitation`,
    letter: (n) => (n ? `${n}’s invitation` : 'The invitation'),
    help: 'With the help of Hashem',
    parents: 'and her parents,',
    invite: 'joyfully invite you\nto celebrate her',
    inviteAlone: 'joyfully invites you\nto celebrate her',
    down: 'See the venue and the evening',
    nav: ['The garden', 'The dance floor', 'Reply'],
    navLabel: 'Navigation',
    directions: 'Directions',
    agenda: 'Add to calendar',
    word: (n) => (n ? `A little word from ${n}` : 'A little word'),
    dj: ['What if you were', 'the DJ?'],
    djText: 'I have already chosen my entrance song. For the rest, I’m counting on you!',
    song: 'Which song will get you dancing?',
    songPh: 'Title or artist',
    songAdd: 'Add this song to my reply',
    songIdle: 'Your pick will come with your reply.',
    songAdded: 'Song added to your reply.',
    songEmpty: 'Enter a title or an artist.',
    songLine: (s) => `♪ On the dance floor, I’d love to hear “${s}”`,
    reply: 'Reservation',
    replyBy: 'Kindly reply as soon as you can.',
    who: 'First and last name',
    whoPh: 'Your name',
    whoMissing: 'Please enter your first and last name.',
    coming: 'Will you join the party?',
    yes: 'With joy!',
    no: 'I can’t make it',
    pax: 'Number of guests, including you',
    less: 'One guest less',
    more: 'One guest more',
    message: 'Your message',
    optional: '(optional)',
    dear: (n) => (n ? `Dear ${n}…` : ''),
    send: 'Send my reply',
    sending: 'Sending…',
    thanks: (n) => `Thank you${n ? ` ${n}` : ''}!`,
    thanksYes: 'Your reply has been saved. See you soon!',
    thanksNo: 'Your reply has been saved. We will miss you!',
    error: 'Your reply could not be sent. Please try again in a moment.',
    edit: 'Change my reply',
    close: 'Close the invitation',
  },
};
type T = typeof FR;

/**
 * Le texte du carton se resserre (jamais sous 60 %) s'il déborde de la zone
 * sans fleurs. Mesuré sur le contenu (`.lb-flow`) : on recommence dès qu'il
 * change de taille (polices chargées après coup, prénom ajusté…).
 */
function useFitHeight(deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const flow = box?.firstElementChild as HTMLElement | null;
    if (!box || !flow) return;
    let frame = 0;
    let busy = false;
    const fit = () => {
      busy = true;
      for (let k = 1; k >= 0.6; k -= 0.04) {
        box.style.setProperty('--k', k.toFixed(2));
        if (flow.offsetHeight <= box.clientHeight + 1) break;
      }
      // Les changements faits ici ne relancent pas la mesure
      requestAnimationFrame(() => { busy = false; });
    };
    fit();
    const ro = new ResizeObserver(() => {
      if (busy || frame) return;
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

/** « 17 h 30 » → 17<i>h</i>30 comme sur le modèle ; autres formats : tels quels */
function Hour({ time }: { time: string }) {
  const m = /^(\d{1,2})\s*h\s*(\d{2})?$/.exec(time.trim());
  if (!m) return <>{time}</>;
  return <>{m[1]}<i>h</i>{m[2] ?? '00'}</>;
}

/** « La Serre des Orchidées » → « La Serre » + « des Orchidées » en italique */
function splitVenue(name: string): [string, string] {
  const m = /^(.+?)\s+((?:des|du|de la|de l’|de l'|de|d’|d'|aux|au)\s.+)$/i.exec(name.trim());
  return m && m[1].length > 2 ? [m[1], m[2]] : [name.trim(), ''];
}

/** Fichier .ics de l'événement principal (heure locale, durée 5 h) */
function calendarHref(site: WeddingSite, title: string, place: string): string {
  const day = site.date?.slice(0, 10).replace(/-/g, '');
  if (!day || day.length !== 8) return '';
  const tm = /^(\d{1,2})[:h ]+(\d{2})?/.exec(site.time ?? '');
  const h = tm ? Number(tm[1]) : 18;
  const min = tm?.[2] ?? '00';
  const pad = (n: number) => String(n).padStart(2, '0');
  const start = `${day}T${pad(h)}${min}00`;
  const end = h + 5 < 24 ? `${day}T${pad(h + 5)}${min}00` : `${day}T235900`;
  const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, ' ');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OHEVE//FR', 'BEGIN:VEVENT', `UID:${site.id}-${day}@oheve`, `DTSTAMP:${day}T000000Z`, `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${esc(title)}`, place ? `LOCATION:${esc(place)}` : '', 'END:VEVENT', 'END:VCALENDAR']
    .filter(Boolean)
    .join('\r\n');
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

/* ── La réponse, à la façon du modèle ─────────────────────────────────────── */

function effectiveForm(form: RSVPForm): RSVPForm {
  const isDefault = form.activeFields.length === 3 && ['firstname', 'lastname', 'email'].every((f) => form.activeFields.includes(f as never));
  return isDefault ? { ...form, activeFields: form.activeFields.filter((f) => f !== 'email') } : form;
}

function Reply({ site, d, t, song, name }: { site: WeddingSite; d: FairePartData; t: T; song: string; name: string }) {
  const base = rsvpStrings(d.lang);
  const [fallback] = useState(() => createDefaultRSVPForm(site.id, mainEventLabel(site.eventType)));
  const cfg = effectiveForm(site.rsvpForm ?? fallback);
  const events = orderRsvpEventsByProgram(cfg.events, site.content?.jewishEvents, weddingYear(site.date)).filter((e) => e.enabled && (e.askAttendance || e.askGuestCount));
  const has = (f: RSVPForm['activeFields'][number]) => cfg.activeFields.includes(f);
  const [who, setWho] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [words, setWords] = useState('');
  const [answers, setAnswers] = useState<Record<string, { attending: boolean; count: number }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const formRef = useRef<HTMLFormElement>(null);
  const focusError = useRef(false);
  useEffect(() => {
    if (!focusError.current) return;
    focusError.current = false;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  const get = (id: string) => answers[id] ?? { attending: true, count: 1 };
  const set = (id: string, patch: Partial<{ attending: boolean; count: number }>) => setAnswers((p) => ({ ...p, [id]: { ...get(id), ...patch } }));
  const errId = (k: string) => `lb-err-${k.replace(/[^\w-]/g, '-')}`;
  const invalid = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': errId(k) } : {});
  const err = (k: string) => (errors[k] ? <span className="lb-error" id={errId(k)} role="alert">{errors[k]}</span> : null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (state !== 'idle') return;
    const parts = who.trim().split(/\s+/);
    const firstname = parts[0] ?? '';
    const lastname = parts.slice(1).join(' ');
    const message = [words.trim(), song ? t.songLine(song) : ''].filter(Boolean).join('\n\n');
    const draft: RSVPAnswer = {
      firstname,
      lastname,
      email: email.trim(),
      phone: phone.trim(),
      dietarySelections: [],
      events: Object.fromEntries(events.map((ev) => {
        const a = get(ev.id);
        const attending = ev.askAttendance ? a.attending : true;
        return [ev.id, attending && ev.askGuestCount ? { attending, guestCount: a.count } : { attending }];
      })),
      message,
    };
    const issues = validateDraftAnswer(cfg, draft, { required: base.validationRequired, email: base.validationEmail, guestCount: base.validationGuestCount, maxGuestCount: base.validationMaxGuests });
    const next: Record<string, string> = {};
    for (const i of issues) {
      // Prénom et nom sont saisis dans un seul champ
      const k = i.field === 'firstname' || i.field === 'lastname' ? 'who' : i.field.startsWith('eventCount:') ? i.field.replace('eventCount:', 'event:') : i.field;
      next[k] = k === 'who' ? t.whoMissing : i.message;
    }
    focusError.current = issues.length > 0;
    setErrors(next);
    if (issues.length) return;
    setState('sending');
    try {
      await submitRSVPAnswer(site.slug, cfg.id, draft);
      setState('done');
    } catch {
      setErrors({ _: t.error });
      setState('idle');
    }
  }

  if (state === 'done') {
    const comes = events.some((ev) => !ev.askAttendance || get(ev.id).attending);
    return (
      <div className="lb-done" role="status">
        <p className="lb-done-title">{t.thanks(who.trim().split(/\s+/)[0] ?? '')}</p>
        <p>{comes || !events.length ? t.thanksYes : t.thanksNo}</p>
        {cfg.thankYouText?.trim() ? <p>{cfg.thankYouText.trim()}</p> : null}
        <button type="button" className="lb-link" onClick={() => setState('idle')}>{t.edit}</button>
      </div>
    );
  }

  return (
    <form ref={formRef} className="lb-form" onSubmit={submit} noValidate>
      {has('firstname') || has('lastname') ? (
        <div className="lb-field">
          <label htmlFor="lb-who">{t.who}</label>
          <input id="lb-who" name="name" autoComplete="name" maxLength={80} placeholder={t.whoPh} value={who} onChange={(e) => setWho(e.target.value)} {...invalid('who')} />
          {err('who')}
        </div>
      ) : null}
      {has('email') ? (
        <div className="lb-field">
          <label htmlFor="lb-email">{base.fieldEmail}</label>
          <input id="lb-email" type="email" name="email" dir="ltr" autoComplete="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} {...invalid('email')} />
          {err('email')}
        </div>
      ) : null}
      {has('phone') ? (
        <div className="lb-field">
          <label htmlFor="lb-phone">{base.fieldPhone}</label>
          <input id="lb-phone" type="tel" name="phone" dir="ltr" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} {...invalid('phone')} />
          {err('phone')}
        </div>
      ) : null}
      {events.map((ev) => {
        const a = get(ev.id);
        const max = ev.maxGuests ?? 18;
        return (
          <div className="lb-event" key={ev.id}>
            {ev.askAttendance ? (
              <fieldset>
                <legend>{events.length > 1 ? ev.label : t.coming}</legend>
                <div className="lb-radios">
                  <label><input type="radio" name={`lb-${ev.id}`} checked={a.attending} onChange={() => set(ev.id, { attending: true })} /><span>{t.yes}</span></label>
                  <label><input type="radio" name={`lb-${ev.id}`} checked={!a.attending} onChange={() => set(ev.id, { attending: false })} /><span>{t.no}</span></label>
                </div>
              </fieldset>
            ) : null}
            {ev.askGuestCount && (!ev.askAttendance || a.attending) ? (
              <div className="lb-field">
                <span className="lb-label" id={`lb-pax-${ev.id}`}>{t.pax}</span>
                <div className="lb-steps" role="group" aria-labelledby={`lb-pax-${ev.id}`}>
                  <button type="button" aria-label={t.less} disabled={a.count <= 1} onClick={() => set(ev.id, { count: Math.max(1, a.count - 1) })}>−</button>
                  <output aria-live="polite">{a.count}</output>
                  <button type="button" aria-label={t.more} disabled={a.count >= max} onClick={() => set(ev.id, { count: Math.min(max, a.count + 1) })}>+</button>
                </div>
              </div>
            ) : null}
            {err(`event:${ev.id}`)}
          </div>
        );
      })}
      <div className="lb-field">
        <label htmlFor="lb-words">{t.message}{has('message') ? null : <> <i>{t.optional}</i></>}</label>
        <textarea id="lb-words" name="message" rows={2} maxLength={600} placeholder={t.dear(name)} value={words} onChange={(e) => setWords(e.target.value)} {...invalid('message')} />
        {err('message')}
      </div>
      {song ? <p className="lb-marked">♪ {song}</p> : null}
      <button className="lb-submit" type="submit" disabled={state === 'sending'}>{state === 'sending' ? t.sending : t.send}</button>
      {errors._ ? <p className="lb-error" role="alert">{errors._}</p> : null}
    </form>
  );
}

/* ── Le modèle ────────────────────────────────────────────────────────────── */

function Program({ items }: { items: ProgramItem[] }) {
  if (!items.length) return null;
  return (
    <div className="lb-acts">
      {items.map((e) => (
        <div key={e.id}>
          <span className="lb-hour" dir="ltr">{e.time ? <Hour time={e.time} /> : null}</span>
          <div>
            <h3>{e.title}</h3>
            {e.day ? <p className="lb-day">{e.day}</p> : null}
            {e.description ? <p>{e.description}</p> : null}
            {e.place && e.type !== 'houppa' ? <p>{e.directions ? <a href={e.directions} target="_blank" rel="noopener noreferrer">{e.place}</a> : e.place}</p> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export function LibelluleTemplate({ site }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'escalier'), [site]);
  const t = STR[d.lang] ?? FR;
  const name = d.names[0] ?? '';
  // « Bat Mitsva » comme sur le modèle (pas « Soirée de Bat Mitsva »)
  const event = eventLabel(site.eventType, d.lang) || d.mainLabel;
  const rootRef = useRef<HTMLDivElement>(null);
  // Dans l'aperçu du builder (cadre iPhone, sans clic), la carte reste en haut et le carton suit
  const [preview, setPreview] = useState(false);
  const [open, setOpen] = useState(false);
  const [turning, setTurning] = useState(false);
  const [song, setSong] = useState('');
  const [songInput, setSongInput] = useState('');
  const [songNote, setSongNote] = useState(t.songIdle);
  const [spin, setSpin] = useState(false);
  const songRef = useRef<HTMLInputElement>(null);
  const letterRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    setPreview(!!rootRef.current?.closest('.iphone-scroll'));
  }, []);

  // Le disque tourne quand la musique du site joue (ou qu'un titre est choisi)
  useEffect(() => {
    const btn = rootRef.current?.querySelector('[data-music-toggle]');
    if (!btn) return;
    const sync = () => setSpin((s) => (btn.getAttribute('aria-pressed') === 'true' ? true : s && !!song));
    const mo = new MutationObserver(sync);
    mo.observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
    return () => mo.disconnect();
  }, [song, open]);

  const enter = () => {
    if (open || turning) return;
    setTurning(true);
    setOpen(true);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    window.setTimeout(() => {
      setTurning(false);
      letterRef.current?.focus({ preventScroll: true });
    }, prefersReducedMotion() ? 0 : TURN_MS);
  };
  const close = () => {
    setOpen(false);
    setTurning(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>('.lb-card')?.focus({ preventScroll: true }), 0);
  };

  const addSong = () => {
    const s = songInput.trim();
    if (!s) {
      songRef.current?.focus();
      setSongNote(t.songEmpty);
      return;
    }
    setSong(s);
    setSpin(true);
    setSongNote(t.songAdded);
    scrollToId('fp-rsvp');
  };

  const date = d.date;
  const digits = date ? [date.getDate(), date.getMonth() + 1].map((n) => String(n).padStart(2, '0')).concat(String(date.getFullYear())) : [];
  const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x);
  const weekday = date ? cap(date.toLocaleDateString(t.locale, { weekday: 'long' })) : '';
  const dayText = date ? date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  // Le déroulé du modèle ne répète pas l'événement principal quand d'autres moments sont saisis
  const acts = d.program.some((e) => e.type !== 'houppa') ? d.program.filter((e) => e.type !== 'houppa' || e.description) : d.program;
  const shortDay = date ? date.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
  const parents = d.families.flat();
  // Les 5 phrases du faire-part, à la place que leur donne le modèle (cf. data/themeFields.ts)
  const thanksText = themePhrase(site, 'thanks');
  const modelThanks = thanksText === (themePhraseDefault(site.theme?.style, 'thanks') ?? '').trim();
  const beforeDate = themePhrase(site, 'invitation');
  const receptionText = themePhrase(site, 'reception');
  const memorialText = themePhrase(site, 'memorial');
  const dressText = themePhrase(site, 'dressCode');

  const [venue, ...others] = d.venues;
  const [venueA, venueB] = splitVenue(venue?.name || venue?.address || '');
  const venueSub = venue ? [venue.name ? venue.address : '', d.city && !`${venue.name} ${venue.address}`.toLowerCase().includes(d.city.toLowerCase()) ? d.city : ''].filter(Boolean).join(', ') : d.city;
  const ics = useMemo(() => calendarHref(site, name ? `${event} · ${name}` : event, venue ? [venue.name, venue.address].filter(Boolean).join(', ') : d.city), [site, name, event, venue, d.city]);
  const showRsvp = site.sections?.rsvp !== false;

  // Le carton n'existe qu'une fois la carte ouverte : la mesure repart à ce moment-là
  const inside = useFitHeight([site, d.lang, preview || open]);

  // Rubriques facultatives (hôtels, cadeaux, questions…) : seulement si elles sont remplies
  const gifts = site.content?.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: '#78263a', textColor: '#383819' },
      sections: {
        ...site.sections,
        hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false,
        giftRegistry: site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site],
  );

  const vars = { '--lb-front': `url("${FRONT}")`, '--lb-inner': `url("${INNER}")` } as CSSProperties;
  const showCover = preview || !open || turning;
  const showMain = preview || open;

  return (
    <div className={`lb-root${preview ? ' is-preview' : ''}${open && !preview ? ' is-open' : ''}`} ref={rootRef} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      {preview ? null : <div className="lb-wall" aria-hidden="true" />}

      {showCover ? (
        <div className={`lb-outer${turning && !preview ? ' is-opening' : ''}`} id="fp-accueil">
          <button type="button" className="lb-card" dir="ltr" aria-label={t.open(name, event)} onClick={preview ? undefined : enter} tabIndex={turning ? -1 : undefined}>
            <span className="lb-pre">{event}</span>
            <span className="lb-name-box" translate="no"><Fit as="p" line className="lb-name">{name || event}</Fit></span>
            {d.namesHe ? <span className="lb-he" lang="he" dir="rtl">{d.namesHe}</span> : null}
            {digits.length ? <span className="lb-dat">{digits.join(' · ')}</span> : null}
            {d.city ? <span className="lb-town">{d.city}</span> : null}
            <span className="lb-lure" dir={d.rtl ? 'rtl' : 'ltr'}>{t.lure}</span>
            <span className="lb-spark" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {showMain ? (
        <main className="lb-main">
          <section className="lb-letter" id="fp-invitation" tabIndex={-1} ref={letterRef} aria-label={t.letter(name)}>
            <div className="lb-inside" ref={inside}>
              <div className="lb-flow">
              <p className="lb-he lb-bsd" lang="he" dir="rtl">{t.bsd}</p>
              <p className="lb-caps">{t.help}</p>
              <div className="lb-lettering" translate="no"><Fit as="h1" line className="lb-lettering-name">{name || event}</Fit></div>
              {/* Phrase du modèle : « ont » avec les parents, « a » sans eux ; phrase du client telle quelle */}
              {parents.length ? (
                <p className="lb-text">{t.parents}<br /><i>{parents.join(', ')},</i>{thanksText ? <><br />{modelThanks ? t.invite : thanksText}</> : null}</p>
              ) : thanksText ? (
                <p className="lb-text">{modelThanks ? t.inviteAlone : thanksText}</p>
              ) : null}
              <p className="lb-bat">{event}</p>
              {beforeDate ? <p className="lb-text">{beforeDate}</p> : null}
              {date ? <p className="lb-when"><i>{weekday}</i><br /><span className="lb-datey">{dayText}</span></p> : null}
              {d.heDate ? <p className="lb-he" lang="he" dir="rtl">{d.heDate}</p> : null}
              {d.city || d.time ? <p className="lb-caps">{[d.city, d.time].filter(Boolean).join(' · ')}</p> : null}
              </div>
            </div>
            <Anchor className="lb-down" to="fp-lieu"><span aria-hidden="true">⌄</span><span className="lb-sr">{t.down}</span></Anchor>
          </section>

          <nav className="lb-nav" aria-label={t.navLabel}>
            <Anchor to="fp-lieu">{t.nav[0]}</Anchor>
            <Anchor to="fp-piste">{t.nav[1]}</Anchor>
            {showRsvp ? <Anchor to="fp-rsvp">{t.nav[2]}</Anchor> : null}
          </nav>

          <section className="lb-party" id="fp-lieu">
            <div className="lb-arc">
              <div className="lb-fly" aria-hidden="true" />
              {shortDay ? <p className="lb-caps">{shortDay}</p> : null}
              {venueA ? <h2 className="lb-venue">{venueA}{venueB ? <><br /><i>{venueB}</i></> : null}</h2> : <h2 className="lb-venue">{event}</h2>}
              {venueSub ? <p>{venueSub}</p> : null}
              {venue?.description?.trim() ? <p className="lb-small">{venue.description.trim()}</p> : null}
              {receptionText ? <p className="lb-phrase">{receptionText}</p> : null}
              {venue?.google || ics ? (
                <div className="lb-row">
                  {venue?.google ? <a href={venue.google} target="_blank" rel="noopener noreferrer">{t.directions}</a> : null}
                  {ics ? <a href={ics} download={`${event}${name ? `-${name}` : ''}.ics`}>{t.agenda}</a> : null}
                </div>
              ) : null}
            </div>
            {others.map((v, i) => (
              <div className="lb-other" key={i}>
                <p className="lb-caps">{v.title}</p>
                <p className="lb-other-name">{v.name || v.address}</p>
                {v.name && v.address ? <p>{v.address}</p> : null}
                {v.google ? <p className="lb-row"><a href={v.google} target="_blank" rel="noopener noreferrer">{t.directions}</a></p> : null}
              </div>
            ))}
            <Program items={acts} />
            {memorialText ? <p className="lb-dress lb-memorial">{memorialText}</p> : null}
            {dressText ? <p className="lb-dress">{dressText}</p> : null}
          </section>

          <section className="lb-music" id="fp-piste">
            <p className="lb-caps">{t.word(name)}</p>
            <h2>{t.dj[0]}<br /><i>{t.dj[1]}</i></h2>
            <p className="lb-music-text">{d.own[0] || t.djText}</p>
            <div className={`lb-record${spin ? ' is-spinning' : ''}`} aria-hidden="true"><div /></div>
            <label htmlFor="lb-song">{t.song}</label>
            <div className="lb-req">
              <input
                id="lb-song"
                name="song"
                ref={songRef}
                maxLength={90}
                autoComplete="off"
                placeholder={t.songPh}
                value={songInput}
                onChange={(e) => setSongInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSong();
                  }
                }}
              />
              <button type="button" aria-label={t.songAdd} onClick={addSong}>♪ ＋</button>
            </div>
            <p className="lb-picked" aria-live="polite">{songNote}</p>
          </section>

          <div className="lb-optional">
            <div className="lb-paper">{renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never)}</div>
          </div>

          {showRsvp ? (
            <section className="lb-reply" id="fp-rsvp">
              <div className="lb-rpaper">
                <h2 className="lb-reply-title">{site.rsvpForm?.title?.trim() || t.reply}</h2>
                <p className="lb-by">{site.rsvpForm?.introText?.trim() || t.replyBy}</p>
                <Reply site={site} d={d} t={t} song={song} name={name} />
              </div>
            </section>
          ) : null}

          <footer className="lb-footer">
            <span lang="he" dir="rtl">{t.joy}</span>
            {preview ? null : <button type="button" onClick={close}>{t.close}</button>}
            {site.hideSignature ? null : <p className="lb-caps" translate="no">OHEVE</p>}
          </footer>
        </main>
      ) : null}

      <div className="lb-sound"><PublicMusicButton site={site} color="#383819" background="#fffaf0" /></div>
    </div>
  );
}
