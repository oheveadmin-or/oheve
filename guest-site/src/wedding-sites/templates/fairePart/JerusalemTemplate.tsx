/**
 * « Les portes de Jérusalem » (style `faire-part-jerusalem`), reproduit du PDF
 * OHEVE_Jerusalem_Cartons : la porte bleue, le carton des familles, un carton
 * par événement (henné, houppa, réception…), puis les mariés sous la houppa.
 *
 * Décor et couleurs sont fixes ; le contenu vient du couple (cf. data.ts). Sur
 * le site, la porte s'ouvre au toucher et un carton « réponse » s'ajoute aux
 * pages du PDF. Les cartons grandissent avec le texte : le cadre est en trois
 * morceaux (haut, papier répété, bas). Styles : jerusalem.css, en cqw.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

import type { SiteLanguage, WeddingSite, WeddingTemplateProps } from '../../types';
import { chosenLogo, CoupleLogo } from '../../components/CoupleLogo';
import { defaultInvitationTexts } from '../../data/invitationTexts';
import { prefersReducedMotion } from '../invitationParts';
import { PublicMusicButton, renderOptionalSections, tintMonogram } from '../templateParts';
import { fairePartData, type FairePartData, type ProgramItem } from './data';
import { Anchor, Fit, Hebrew, Names, Rsvp, rsvpIntro, scrollToId } from './parts';
import './jerusalem.css';

const INK = '#1f3b5e';
const PAPER = '#fdeed9';

const FR = {
  openDoor: 'Ouvrir la porte et lire le faire-part',
  hint: 'Touchez la porte pour entrer',
  hintOpen: 'Voir le faire-part',
  verse: '« Je suis à mon bien-aimé, et mon bien-aimé est à moi. »',
  verseSource: 'Cantique des Cantiques · 6, 3',
  invitation: 'Ils seraient très honorés de vous compter parmi eux pour les accompagner sous la houppa.',
  henne: 'Avant la houppa, nous vous invitons à partager la joie de notre henné dans la tradition de nos familles.',
  reception: 'La Réception',
  receptionText: 'À l’issue de la cérémonie, nous vous invitons à porter un premier « Le’haïm » à nos côtés.',
  from: (t: string) => (/^\d/.test(t) ? `À partir de ${t}` : t),
  at: (t: string) => (/^\d/.test(t) ? `À ${t}` : t),
  houppaAt: (t: string) => (/^\d/.test(t) ? `Houppa à ${t}` : t),
  prayers: 'Nous vous confions nos prénoms pour vos téfilot',
  reply: 'Merci de nous répondre',
};
const STR: Record<SiteLanguage, typeof FR> = {
  fr: FR,
  he: {
    openDoor: 'לפתיחת הדלת ולקריאת ההזמנה',
    hint: 'לחצו על הדלת כדי להיכנס',
    hintOpen: 'להזמנה',
    verse: '',
    verseSource: 'שיר השירים ו, ג',
    invitation: 'נשמח ונתכבד לראותכם איתנו תחת החופה.',
    henne: 'לפני החופה, נשמח לחגוג אתכם את שמחת החינה כמסורת משפחותינו.',
    reception: 'קבלת הפנים',
    receptionText: 'בתום החופה נשמח להרים איתכם כוסית ״לחיים״.',
    from: (t) => (/^\d/.test(t) ? `החל מהשעה ${t}` : t),
    at: (t) => (/^\d/.test(t) ? `בשעה ${t}` : t),
    houppaAt: (t) => (/^\d/.test(t) ? `חופה בשעה ${t}` : t),
    prayers: 'נודה לכם אם תזכירו את שמותינו בתפילותיכם',
    reply: 'נשמח לתשובתכם',
  },
  en: {
    openDoor: 'Open the door and read the invitation',
    hint: 'Tap the door to enter',
    hintOpen: 'See the invitation',
    verse: '“I am my beloved’s, and my beloved is mine.”',
    verseSource: 'Song of Songs · 6, 3',
    invitation: 'They would be honoured to have you with them under the chuppah.',
    henne: 'Before the chuppah, please join us to share the joy of our henna, in the tradition of our families.',
    reception: 'The Reception',
    receptionText: 'After the ceremony, please join us to raise a first “L’chaim” together.',
    from: (t) => (/^\d/.test(t) ? `From ${t}` : t),
    at: (t) => (/^\d/.test(t) ? `At ${t}` : t),
    houppaAt: (t) => (/^\d/.test(t) ? `Chuppah at ${t}` : t),
    prayers: 'We entrust our names to your prayers',
    reply: 'Kindly reply',
  },
};

/** Titres du PDF (« Le Henné »), quand le couple garde le nom proposé d'office */
const TITLES: [RegExp, Record<SiteLanguage, string>][] = [
  [/^(le )?henn[ée]$/i, { fr: 'Le Henné', he: 'חינה', en: 'The Henna' }],
  [/^((la )?houppa( (&|et) c[ée]r[ée]monie)?|ceremony|חופה)$/i, { fr: 'La Houppa', he: 'חופה וקידושין', en: 'The Chuppah' }],
  [/^(la )?mairie$/i, { fr: 'La Mairie', he: 'נישואים אזרחיים', en: 'Civil Ceremony' }],
  [/^(le )?brunch$/i, { fr: 'Le Brunch', he: 'בראנץ׳', en: 'The Brunch' }],
  [/^chabbat hatan$/i, { fr: 'Chabbat Hatan', he: 'שבת חתן', en: 'Shabbat Chatan' }],
  [/^sheva berakhot$/i, { fr: 'Sheva Berakhot', he: 'שבע ברכות', en: 'Sheva Brachot' }],
];
const titleOf = (label: string, lang: SiteLanguage) => TITLES.find(([re]) => re.test(label.trim()))?.[1][lang] ?? label;

const HEBREW: Partial<Record<ProgramItem['type'], string>> = {
  henne: 'חינה',
  houppa: 'חופה וקידושין',
  'chabbat-hatan': 'שבת חתן',
  'sheva-berakhot': 'שבע ברכות',
};
const RECEPTION_HE = 'קול ששון וקול שמחה קול חתן וקול כלה';

type Art = 'henne' | 'houppa-objets' | 'reception';
function artOf(e: ProgramItem): Art | null {
  if (e.type === 'henne') return 'henne';
  if (e.type === 'houppa') return 'houppa-objets';
  if (e.type === 'chabbat-hatan' || e.type === 'sheva-berakhot') return 'reception';
  return /soir[ée]e|d[iî]ner|repas|f[êe]te|cocktail|chabbat|r[ée]ception/i.test(e.title) ? 'reception' : null;
}

const bare = (s: string) => s.replace(/[֑-ׇ]/g, '').replace(/\s+/g, ' ').trim();

/* ── Porte ────────────────────────────────────────────────────────────────── */

/**
 * Battants dans l'image de 941 × 1672 : le chambranle (et les fleurs qui le
 * recouvrent) reste en place, seuls les deux vantaux tournent.
 */
const DOOR = { left: 200, right: 747, mid: 471, spring: 528, top: 243, bottom: 1438 };
const pt = (x: number, y: number) => `${((x / 941) * 100).toFixed(2)}% ${((y / 1672) * 100).toFixed(2)}%`;
function doorShape(from: number, to: number): string {
  const cx = (DOOR.left + DOOR.right) / 2;
  const rx = (DOOR.right - DOOR.left) / 2;
  const points = [pt(from, DOOR.bottom)];
  for (let i = 0; i <= 24; i += 1) {
    const x = from + ((to - from) * i) / 24;
    points.push(pt(x, DOOR.spring - (DOOR.spring - DOOR.top) * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2))));
  }
  points.push(pt(to, DOOR.bottom));
  return `polygon(${points.join(',')})`;
}
const OPENING: CSSProperties = { clipPath: doorShape(DOOR.left, DOOR.right) };
const LEAF_L: CSSProperties = { clipPath: doorShape(DOOR.left, DOOR.mid), transformOrigin: pt(DOOR.left, 836) };
const LEAF_R: CSSProperties = { clipPath: doorShape(DOOR.mid, DOOR.right), transformOrigin: pt(DOOR.right, 836) };

function Cover({ d, t, names }: { d: FairePartData; t: typeof FR; names: ReactNode }) {
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const enter = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => scrollToId('fp-invitation'), open || prefersReducedMotion() ? 0 : 1700);
    setOpen(true);
  };
  const date = d.date ? [d.date.getDate(), d.date.getMonth() + 1].map((n) => String(n).padStart(2, '0')).concat(String(d.date.getFullYear())).join('.') : '';
  return (
    <header className={`jr-cover${open ? ' is-open' : ''}`} id="fp-accueil">
      <div className="jr-scene" aria-hidden="true" dir="ltr">
        <div className="jr-door" />
        <div className="jr-opening" style={OPENING}><span className="jr-view" /></div>
        <div className="jr-leaf is-left" style={LEAF_L} />
        <div className="jr-leaf is-right" style={LEAF_R} />
      </div>
      <button type="button" className="jr-knock" aria-label={open ? t.hintOpen : t.openDoor} onClick={enter} />
      <div className="jr-plate">
        <Fit as="h1" line className="jr-names">{names}</Fit>
        {d.city || date ? (
          <p className="jr-where">{d.city ? <span>{d.city}</span> : null}{d.city && date ? <i>•</i> : null}{date ? <span dir="ltr">{date}</span> : null}</p>
        ) : null}
        <p className="jr-hint" aria-hidden="true">{open ? t.hintOpen : t.hint}</p>
      </div>
    </header>
  );
}

/* ── Cartons ──────────────────────────────────────────────────────────────── */

function Card({ id, className = '', children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`jr-card ${className}`} id={id}>
      <span className="jr-orn is-left" aria-hidden="true" /><span className="jr-orn is-right" aria-hidden="true" />
      <div className="jr-body">
        <p className="jr-bsd" lang="he" dir="rtl">בס״ד</p>
        {children}
      </div>
    </section>
  );
}

const Star = () => (
  <div className="jr-star" aria-hidden="true">
    <svg viewBox="0 0 24 27" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="miter"><path d="M12 1.5 22.2 19.5H1.8ZM12 25.5 1.8 7.5H22.2Z" /></svg>
  </div>
);

const ArtImage = ({ name }: { name: Art }) => (
  <img className={`jr-art is-${name}`} src={`/faire-part-jerusalem/${name}.webp`} alt="" loading="lazy" />
);

/** « Esther et Raphaël COHEN » : le nom en capitales passe sous les prénoms, en doré */
function FamilyLine({ line }: { line: string }) {
  const m = /^(.*\p{Ll}\S*)\s+([\p{Lu}'’-]{2,}(?:\s[\p{Lu}'’-]{2,})*)$/u.exec(line);
  if (m) return <p>{m[1]}<b>{m[2]}</b></p>;
  return <p>{/\p{Lu}{2}/u.test(line) && line === line.toUpperCase() ? <b>{line}</b> : line}</p>;
}

function Place({ name: raw, address: given, google, waze }: { name: string; address?: string; google?: string; waze?: string }) {
  // « Maison des Orangers, Quartier de Baka, Jérusalem » : le nom, puis l'adresse dessous
  const cut = given || /^\d/.test(raw) ? -1 : raw.indexOf(',');
  const name = cut > 0 ? raw.slice(0, cut).trim() : raw;
  const address = cut > 0 ? raw.slice(cut + 1).trim() : given;
  if (!name && !address) return null;
  return (
    <div className="jr-place">
      <p className="jr-venue">{name || address}</p>
      {name && address ? <p className="jr-address">{address}</p> : null}
      {google || waze ? (
        <p className="jr-links">
          {google ? <a href={google} target="_blank" rel="noopener noreferrer">Google Maps</a> : null}
          {waze ? <a href={waze} target="_blank" rel="noopener noreferrer">Waze</a> : null}
        </p>
      ) : null}
    </div>
  );
}

function EventHead({ title, he, art }: { title: string; he?: string; art: Art | null }) {
  return (
    <>
      <Fit line className="jr-title">{title}</Fit>
      {he ? <Hebrew className="jr-he">{he}</Hebrew> : null}
      {art ? <ArtImage name={art} /> : <Star />}
    </>
  );
}

/* ── Modèle ───────────────────────────────────────────────────────────────── */

export function JerusalemTemplate({ site }: WeddingTemplateProps) {
  const d = useMemo(() => fairePartData(site, 'jerusalem'), [site]);
  const t = STR[d.lang] ?? FR;
  const c = site.content ?? {};
  const names = <Names names={d.names.length ? d.names : [d.mainLabel]} />;
  const logo = chosenLogo(site);
  const showRsvp = site.sections?.rsvp !== false;

  // Phrase laissée telle quelle : celle du PDF ; vidée par le couple : rien ; réécrite : la sienne
  const defaults = defaultInvitationTexts(site.eventType);
  const phrase = (key: 'invitation' | 'reception', own: string, pdf: string) => {
    if (own) return own;
    const saved = c.invitationTexts?.[key];
    return saved && !saved.fr?.trim() && defaults[key]?.fr ? '' : pdf;
  };
  const invitation = phrase('invitation', d.invitation, t.invitation);
  const receptionText = phrase('reception', d.reception, t.receptionText);

  // « שלומית בת שרה » : prénoms saisis avec ceux des mères → confiés aux téfilot, comme sur le PDF
  const fullHe = [c.brideNameHe?.trim() ?? '', c.groomNameHe?.trim() ?? ''].filter(Boolean);
  const prayers = fullHe.some((n) => /\s(בת|בן)\s/.test(n)) ? fullHe : [];
  const namesHe = prayers.length ? fullHe.map((n) => n.split(/\s(?:בת|בן)\s/)[0]).join(' ו') : d.namesHe;

  // Le jour même, ce qui suit la houppa forme le déroulé de la réception ; le
  // reste (henné, mairie, chabbat…) a son propre carton.
  const mainIndex = d.program.findIndex((e) => e.type === 'houppa');
  const inReception = (e: ProgramItem, i: number) => i !== mainIndex && e.sameDay && e.type !== 'henne' && e.type !== 'mairie' && (i > mainIndex || !e.time);
  const schedule = d.program.filter(inReception);
  const pages = d.program.filter((e, i) => !inReception(e, i));
  const ceremony = d.venues.find((v) => v.title === d.mainLabel);
  const reception = d.venues.find((v) => v !== ceremony);
  const hasReception = d.wedding && !!(receptionText || schedule.length || reception);

  const isDefaultVerse = bare(d.verse) === bare('אני לדודי ודודי לי');
  const dress = c.dressCode?.text?.trim() || d.phrases.dressCode;

  // Rubriques facultatives (hôtels, questions, photos…) : seulement si le couple les a remplies
  const gifts = c.giftRegistry;
  const optional: WeddingSite = useMemo(
    () => ({
      ...site,
      theme: { ...site.theme, primaryColor: INK, textColor: INK },
      sections: {
        ...site.sections,
        hero: false, program: false, location: false, jewishSection: false, rsvp: false, qrCode: false, guestMessage: false, dressCode: false, gallery: false,
        giftRegistry: site.sections?.giftRegistry && !!(gifts && Object.entries(gifts).some(([k, v]) => k !== 'cagnotteLabel' && k !== 'introText' && `${v ?? ''}`.trim())),
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [site],
  );

  const serif = site.theme.fontFamily || "Baskerville, 'Baskervville', Georgia, serif";
  const script = site.theme.scriptFontFamily || "'Snell Roundhand', 'Oheve Anglaise', 'Pinyon Script', cursive";
  const hebrew = "'Frank Ruhl Libre', 'Times New Roman', serif";
  const vars = {
    '--jr-serif': d.rtl ? hebrew : serif,
    '--jr-script': d.rtl ? hebrew : site.theme.titleFontFamily || script,
    '--jr-names': d.rtl ? `${script}, ${hebrew}` : script,
    '--jr-didot': d.rtl ? hebrew : "Didot, 'GFS Didot', 'Bodoni Moda', Georgia, serif",
  } as CSSProperties;

  const replyLink = showRsvp ? <Anchor className="jr-reply" to="fp-rsvp">{t.reply}</Anchor> : null;

  const page = (e: ProgramItem) => {
    if (e.type === 'houppa') {
      // « Accueil à 17 h · Houppa à 17 h 30 » : une précision courte tient sur la ligne de l'heure
      const welcome = e.time && e.description.length <= 22 && !/[.\n]/.test(e.description) ? e.description : '';
      return (
        <Card key={e.id} id="fp-houppa">
          <EventHead title={titleOf(e.title, d.lang)} he={d.wedding && !d.rtl ? HEBREW.houppa : undefined} art={d.wedding ? 'houppa-objets' : null} />
          {d.longDate ? <Fit as="p" line className="jr-date">{d.longDate}</Fit> : null}
          <Hebrew className="jr-he">{d.heDate}</Hebrew>
          {e.description && !welcome ? <p className="jr-note">{e.description}</p> : null}
          {e.time ? <p className="jr-hour is-ink">{welcome ? <>{welcome}{'  ·  '}</> : null}{d.wedding ? t.houppaAt(e.time) : t.at(e.time)}</p> : null}
          {ceremony ? <Place name={ceremony.name} address={ceremony.address} google={ceremony.google} waze={ceremony.waze} /> : <Place name={e.place} google={e.directions} waze={e.waze} />}
          {ceremony?.description?.trim() ? <p className="jr-note">{ceremony.description.trim()}</p> : null}
          {prayers.length || d.phrases.memorial || dress ? <Star /> : null}
          {prayers.length ? (
            <div className="jr-prayers">
              <p className="jr-note">{t.prayers}</p>
              {prayers.map((n) => <Hebrew className="jr-he" key={n}>{n}</Hebrew>)}
            </div>
          ) : null}
          {d.phrases.memorial ? <p className="jr-note">{d.phrases.memorial}</p> : null}
          {dress ? <p className="jr-note is-gold">{dress}</p> : null}
          {hasReception ? null : replyLink}
        </Card>
      );
    }
    const art = artOf(e);
    const text = e.description || (e.type === 'henne' && d.wedding ? t.henne : '');
    return (
      <Card key={e.id}>
        <EventHead title={titleOf(e.title, d.lang)} he={d.rtl ? undefined : HEBREW[e.type]} art={art} />
        {text ? <p className="jr-text">{text}</p> : null}
        {text && art ? <Star /> : null}
        {e.longDate ? <Fit as="p" line className="jr-date">{e.longDate}</Fit> : null}
        {e.time ? <p className="jr-hour">{art ? t.from(e.time) : t.at(e.time)}</p> : null}
        <Place name={e.place} google={e.place || site.content?.jewishEvents?.find((x) => x.id === e.id)?.googleMapsUrl ? e.directions : undefined} waze={e.place ? e.waze : undefined} />
      </Card>
    );
  };

  const receptionCard = hasReception ? (
    <Card key="reception" id="fp-reception">
      <EventHead title={t.reception} he={RECEPTION_HE} art="reception" />
      {receptionText ? <p className="jr-text">{receptionText}</p> : null}
      {reception ? <Place name={reception.name} address={reception.address} google={reception.google} waze={reception.waze} /> : null}
      {reception?.description?.trim() ? <p className="jr-note">{reception.description.trim()}</p> : null}
      {schedule.length ? (
        <>
          <Star />
          <ul className="jr-schedule">
            {schedule.map((e) => (
              <li key={e.id} className={e.time ? undefined : 'no-time'}>
                {e.time ? <><span className="jr-at">{e.time}</span><i aria-hidden="true">·</i></> : null}
                <div>
                  {e.title}
                  {e.place ? <small>{e.directions ? <a href={e.directions} target="_blank" rel="noopener noreferrer">{e.place}</a> : e.place}</small> : null}
                  {e.description ? <small>{e.description}</small> : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {replyLink}
    </Card>
  ) : null;

  return (
    <div className={`jr-root${d.label.length > 24 ? ' has-long-names' : ''}`} dir={d.rtl ? 'rtl' : 'ltr'} lang={d.lang} style={vars}>
      <div className="jr-page">
        <Cover d={d} t={t} names={names} />
        <main>
          <Card id="fp-invitation">
            {logo ? <CoupleLogo svg={tintMonogram(logo, INK, PAPER)} className="jr-logo" style={{ width: `${Math.round(16 + (12 * (Math.min(320, Math.max(96, c.monogramSizePx ?? 190)) - 96)) / 224)}cqw` }} /> : null}
            <Hebrew className="jr-verse">{d.verse}</Hebrew>
            {isDefaultVerse ? (
              <>
                {t.verse ? <p className="jr-translation">{t.verse}</p> : null}
                <p className="jr-source">{t.verseSource}</p>
              </>
            ) : null}
            {d.verse ? <Star /> : null}
            {d.families.length ? (
              <div className={`jr-families${d.families.length === 1 ? ' is-one' : ''}`}>
                {d.families.map((f, i) => <div key={i}>{f.map((l, j) => <FamilyLine line={l} key={j} />)}</div>)}
              </div>
            ) : null}
            {d.thanks ? <p className="jr-text">{d.thanks}</p> : null}
            <Fit as="p" line className="jr-names">{names}</Fit>
            <Hebrew className="jr-he">{namesHe}</Hebrew>
            {invitation ? <p className="jr-note">{invitation}</p> : null}
            {d.own.map((m, i) => <p className="jr-note" key={i}>{m}</p>)}
            {d.longDate ? <p className="jr-day">{d.longDate}</p> : null}
          </Card>

          {/* La réception se lit juste après la houppa, avant les jours suivants */}
          {pages.map((e) => <Fragment key={e.id}>{page(e)}{e.type === 'houppa' ? receptionCard : null}</Fragment>)}

          <Card className="is-optional"><div className="jr-optional">{renderOptionalSections(optional, (() => ({ background: 'transparent', border: 0, boxShadow: 'none', padding: 0 })) as never)}</div></Card>

          {showRsvp ? (
            <Card id="fp-rsvp" className="is-rsvp">
              <Fit className="jr-title is-long">{site.rsvpForm?.title?.trim() || d.S.rsvp}</Fit>
              <p className="jr-note">{rsvpIntro(site, d)}</p>
              <Star />
              <Rsvp site={site} d={d} />
            </Card>
          ) : null}
        </main>
        {d.wedding ? (
          <footer className="jr-closing">
            <div className="jr-scene" aria-hidden="true" />
            <div className="jr-closing-text">
              <p className="jr-bsd" lang="he" dir="rtl">בס״ד</p>
              <Fit as="p" line className="jr-names">{names}</Fit>
              <Hebrew className="jr-he">{namesHe}</Hebrew>
              {d.date ? (
                <p className="jr-digits" dir="ltr">
                  <span>{String(d.date.getDate()).padStart(2, '0')}</span><i>·</i><span>{String(d.date.getMonth() + 1).padStart(2, '0')}</span><i>·</i><span>{d.date.getFullYear()}</span>
                </p>
              ) : null}
            </div>
          </footer>
        ) : null}
      </div>
      <div className="jr-music"><PublicMusicButton site={site} color={PAPER} background={INK} /></div>
    </div>
  );
}
