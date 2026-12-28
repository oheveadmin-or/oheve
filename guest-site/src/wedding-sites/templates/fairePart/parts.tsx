/** Morceaux communs aux 4 faire-part Oheve : navigation, décompte, réponse. */
import type { CSSProperties, FormEvent, MouseEvent, ReactNode } from 'react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { createDefaultRSVPForm, type RSVPAnswer, type RSVPForm } from '@guest/rsvp/types';
import { rsvpStrings } from '@guest/rsvp/rsvpI18n';
import { validateDraftAnswer } from '@guest/rsvp/rsvpSchema';
import { submitRSVPAnswer } from '@guest/rsvp/rsvpService';
import type { WeddingSite } from '../../types';
import { orderRsvpEventsByProgram, weddingYear } from '../../utils/eventOrder';
import { isWeddingEvent, mainEventLabel, rsvpMessageLabel } from '../../utils/eventType';
import { prefersReducedMotion, useCountdown } from '../invitationParts';
import type { FairePartData } from './data';

/* ── Ancres (défilement doux, sans toucher à l'URL de l'invité) ───────────── */

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

export function Anchor({ to, className, children, onClick }: { to: string; className?: string; children: ReactNode; onClick?: () => boolean }) {
  return (
    <a
      className={className}
      href={`#${to}`}
      onClick={(e: MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        // `false` : le modèle gère lui-même l'arrivée (porte du jardin…)
        if (onClick?.() === false) return;
        scrollToId(to);
      }}
    >
      {children}
    </a>
  );
}

/* ── Texte qui ne déborde jamais ──────────────────────────────────────────── */

/**
 * Garde la taille de la maquette, et ne la réduit que si les prénoms (ou un mot
 * d'un titre) sont trop longs pour la largeur disponible.
 * `line` : tout sur une ligne ; sous 55 % de la taille, on passe à la ligne.
 */
export function Fit({ as: Tag = 'h2', line = false, className, id, children }: { as?: 'h1' | 'h2' | 'h3' | 'p' | 'span'; line?: boolean; className?: string; id?: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = -1;
    const fit = () => {
      el.style.fontSize = '';
      el.style.overflowWrap = '';
      el.style.whiteSpace = line ? 'nowrap' : '';
      const base = parseFloat(getComputedStyle(el).fontSize);
      for (let k = 1; k > 0.3; k -= 0.04) {
        if (line && k < 0.55 && el.style.whiteSpace === 'nowrap') {
          el.style.whiteSpace = 'normal';
          k = 0.8;
        }
        el.style.fontSize = k === 1 ? '' : `${base * k}px`;
        if (el.scrollWidth <= el.clientWidth + 1) return;
      }
      // Mot démesuré : en dernier recours, on le coupe
      el.style.overflowWrap = 'anywhere';
    };
    fit();
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    ro.observe(el);
    let alive = true;
    document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [children, line]);
  return (
    <Tag ref={ref} id={id} className={className}>
      {children}
    </Tag>
  );
}

export function Names({ names }: { names: string[] }) {
  return (
    <>
      {names.map((n, i) => (
        <Fragment key={i}>
          {i ? <>{' '}<i>&amp;</i>{' '}</> : null}
          {n}
        </Fragment>
      ))}
    </>
  );
}

export function Hebrew({ children, className = 'hebrew' }: { children: string; className?: string }) {
  if (!children) return null;
  return (
    <p className={className} lang="he" dir="rtl">
      {children}
    </p>
  );
}

export function Ornament() {
  return <div className="ornament" aria-hidden="true">❦</div>;
}

/* ── Barre du haut ────────────────────────────────────────────────────────── */

/** `stays` : le modèle affiche les hébergements (section #fp-sejour) */
export function Nav({ d, inner, placeFirst, stays }: { d: FairePartData; inner?: string; placeFirst?: boolean; stays?: boolean }) {
  const links = [
    d.program.length ? { id: 'fp-programme', label: d.S.nav.program } : null,
    d.venues.length ? { id: 'fp-lieu', label: d.S.nav.place } : null,
  ].filter((x): x is { id: string; label: string } => !!x);
  if (placeFirst) links.reverse();
  if (stays && d.stays.any) links.push({ id: 'fp-sejour', label: d.S.nav.stays });
  links.push({ id: 'fp-rsvp', label: d.S.nav.rsvp });
  const content = (
    <>
      <Anchor className="brand" to="fp-accueil">{d.label}</Anchor>
      <div className="nav-links">
        {links.map((l) => (
          <Anchor key={l.id} to={l.id}>{l.label}</Anchor>
        ))}
      </div>
    </>
  );
  return <nav aria-label={d.lang === 'he' ? 'ניווט' : d.lang === 'en' ? 'Navigation' : 'Navigation du faire-part'}>{inner ? <div className={inner}>{content}</div> : content}</nav>;
}

/* ── Compte à rebours ─────────────────────────────────────────────────────── */

export function useShowCountdown(site: WeddingSite): boolean {
  const t = new Date(site.date).getTime();
  return !Number.isNaN(t) && t > Date.now();
}

export function Count({ site, d }: { site: WeddingSite; d: FairePartData }) {
  const c = useCountdown(site.date);
  return (
    <div className="count" role="timer" aria-label={d.S.countdown}>
      {[c.d, c.h, c.m, c.s].map((v, i) => (
        <div key={i}>
          <strong>{String(v).padStart(2, '0')}</strong>
          <span>{d.S.units[i]}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Réponse des invités ──────────────────────────────────────────────────── */

/**
 * Formulaire de la maquette : prénom, nom, puis présent / absent par événement.
 * Le nombre de personnes n'apparaît qu'après « Je serai là ». L'email du
 * formulaire par défaut n'est pas demandé ; dès que le couple personnalise ses
 * champs (email, téléphone, message…), ce qu'il a choisi est affiché.
 */
function effectiveForm(form: RSVPForm): RSVPForm {
  const isDefault = form.activeFields.length === 3 && ['firstname', 'lastname', 'email'].every((f) => form.activeFields.includes(f as never));
  const fields = isDefault ? form.activeFields.filter((f) => f !== 'email') : form.activeFields;
  // Un message d'invité reste facultatif
  return { ...form, activeFields: fields };
}

export function Rsvp({ site, d }: { site: WeddingSite; d: FairePartData }) {
  const { S } = d;
  const base = rsvpStrings(d.lang);
  const messageLabel = isWeddingEvent(site.eventType) ? base.fieldMessage : rsvpMessageLabel(site.eventType, d.lang);
  const [form] = useState(() => ({ fallback: createDefaultRSVPForm(site.id, isWeddingEvent(site.eventType) ? undefined : mainEventLabel(site.eventType)) }));
  const cfg = effectiveForm(site.rsvpForm ?? form.fallback);
  const events = orderRsvpEventsByProgram(cfg.events, site.content?.jewishEvents, weddingYear(site.date)).filter(
    (e) => e.enabled && (e.askAttendance || e.askGuestCount),
  );
  const [draft, setDraft] = useState<RSVPAnswer>({ firstname: '', lastname: '', email: '', phone: '', dietarySelections: [], dietaryOther: '', drinkPreference: '', events: {}, message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');

  // Après un envoi refusé : le curseur va sur le premier champ à corriger
  const formRef = useRef<HTMLFormElement>(null);
  const focusError = useRef(false);
  useEffect(() => {
    if (!focusError.current) return;
    focusError.current = false;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  /** Champ modifié : son message d'erreur disparaît tout de suite */
  const clear = (...keys: string[]) =>
    setErrors((p) => (keys.some((k) => p[k]) ? Object.fromEntries(Object.entries(p).filter(([k]) => !keys.includes(k))) : p));

  const has = (f: RSVPForm['activeFields'][number]) => cfg.activeFields.includes(f);
  const errId = (k: string) => `fp-err-${k.replace(/[^\w-]/g, '-')}`;
  const err = (k: string) => (errors[k] ? <span className="field-error" id={errId(k)} role="alert">{errors[k]}</span> : null);
  /** Relie un champ à son message d'erreur (lu par les lecteurs d'écran) */
  const invalid = (k: string) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': errId(k) } : {});
  const text = (key: 'firstname' | 'lastname' | 'email' | 'phone', label: string, extra: { autoComplete?: string; inputMode?: 'email' | 'tel' } = {}) =>
    has(key) ? (
      <label>
        {label}
        <input type="text" name={key} dir={extra.inputMode ? 'ltr' : undefined} value={draft[key] ?? ''} onChange={(e) => { clear(key); setDraft({ ...draft, [key]: e.target.value }); }} {...extra} {...(extra.inputMode ? { spellCheck: false, autoCapitalize: 'none' } : {})} {...invalid(key)} />
        {err(key)}
      </label>
    ) : null;
  const setEvent = (id: string, patch: { attending?: boolean; guestCount?: number }) => {
    clear(`event:${id}`, `eventCount:${id}`);
    setDraft((p) => {
      const next = { ...(p.events[id] ?? { attending: true }), ...patch };
      if (next.attending === false) delete next.guestCount;
      return { ...p, events: { ...p.events, [id]: next } };
    });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (state !== 'idle') return;
    const issues = validateDraftAnswer(cfg, draft, { required: base.validationRequired, email: base.validationEmail, guestCount: base.validationGuestCount, maxGuestCount: base.validationMaxGuests });
    focusError.current = issues.length > 0;
    setErrors(Object.fromEntries(issues.map((i) => [i.field, i.message])));
    if (issues.length) return;
    setState('sending');
    try {
      await submitRSVPAnswer(site.slug, cfg.id, draft);
      setState('done');
    } catch {
      setErrors({ _: S.error });
      setState('idle');
    }
  }

  const drinks = cfg.settings?.showDrinkPreference ? cfg.settings.drinkOptions ?? [] : [];
  const diets = has('dietaryRestrictions') && cfg.settings?.enableDietaryOptions ? cfg.settings.dietaryOptions ?? [] : [];

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <div className="fields">
        {text('firstname', base.fieldFirstname, { autoComplete: 'given-name' })}
        {text('lastname', base.fieldLastname, { autoComplete: 'family-name' })}
        {text('email', base.fieldEmail, { autoComplete: 'email', inputMode: 'email' })}
        {text('phone', base.fieldPhone, { autoComplete: 'tel', inputMode: 'tel' })}
      </div>
      {events.map((ev) => {
        const a = draft.events[ev.id];
        const yes = !!a && a.attending === true;
        return (
          <fieldset key={ev.id}>
            <legend>{ev.label}</legend>
            {ev.askAttendance ? (
              <div className="choices">
                <label>
                  <input type="radio" name={`fp-${ev.id}`} checked={yes} onChange={() => setEvent(ev.id, { attending: true })} {...invalid(`event:${ev.id}`)} /> {S.yes}
                </label>
                <label>
                  <input type="radio" name={`fp-${ev.id}`} checked={!!a && a.attending === false} onChange={() => setEvent(ev.id, { attending: false })} {...invalid(`event:${ev.id}`)} /> {S.no}
                </label>
              </div>
            ) : null}
            {err(`event:${ev.id}`)}
            {ev.askGuestCount && (!ev.askAttendance || yes) ? (
              <label className="guests">
                {base.guestCountLabel}
                <input
                  type="text"
                  name={`fp-count-${ev.id}`}
                  autoComplete="off"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={base.guestCountPlaceholder}
                  value={a?.guestCount ?? ''}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
                    setEvent(ev.id, { guestCount: Number.isNaN(n) ? undefined : n });
                  }}
                  {...invalid(`eventCount:${ev.id}`)}
                />
                {err(`eventCount:${ev.id}`)}
              </label>
            ) : null}
          </fieldset>
        );
      })}
      {diets.length || (has('dietaryRestrictions') && cfg.settings?.showDietaryOther) ? (
        <fieldset>
          <legend>{base.fieldDietary}</legend>
          <div className="choices">
            {diets.map((o) => {
              const on = (draft.dietarySelections ?? []).includes(o);
              return (
                <label key={o}>
                  <input type="checkbox" checked={on} onChange={() => setDraft((p) => ({ ...p, dietarySelections: on ? (p.dietarySelections ?? []).filter((x) => x !== o) : [...(p.dietarySelections ?? []), o] }))} /> {o}
                </label>
              );
            })}
          </div>
          {cfg.settings?.showDietaryOther ? (
            <label className="guests">
              {base.dietaryOtherLabel}
              <input type="text" name="dietaryOther" autoComplete="off" value={draft.dietaryOther ?? ''} onChange={(e) => setDraft({ ...draft, dietaryOther: e.target.value, dietaryRestrictions: e.target.value })} />
            </label>
          ) : null}
        </fieldset>
      ) : null}
      {drinks.length ? (
        <fieldset>
          <legend>{base.drinkLabel}</legend>
          <div className="choices">
            {drinks.map((o) => (
              <label key={o}>
                <input type="radio" name="fp-drink" checked={draft.drinkPreference === o} onChange={() => setDraft({ ...draft, drinkPreference: o })} /> {o}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      {has('message') && cfg.settings?.showMessage !== false ? (
        <label className="guests">
          {messageLabel}
          <textarea rows={3} name="message" value={draft.message} {...invalid('message')} onChange={(e) => { clear('message'); setDraft({ ...draft, message: e.target.value }); }} />
          {err('message')}
        </label>
      ) : null}
      <div className="form-footer">
        {state === 'done' ? null : (
          <button className="btn" type="submit" disabled={state === 'sending'}>{state === 'sending' ? base.submittingLabel : S.submit}</button>
        )}
        {errors._ ? <p className="hint" role="alert">{errors._}</p> : null}
      </div>
      {state === 'done' ? (
        <p className="result" role="status">
          {S.thanks(draft.firstname.trim())}{' '}
          {events.filter((e) => e.askAttendance).map((e) => `${e.label} · ${draft.events[e.id]?.attending ? S.present : S.absent}.`).join(' ')}
          {cfg.thankYouText?.trim() ? <><br />{cfg.thankYouText.trim()}</> : null}
        </p>
      ) : null}
    </form>
  );
}

export function rsvpIntro(site: WeddingSite, d: FairePartData): string {
  return site.rsvpForm?.introText?.trim() || d.S.rsvpIntro;
}

/** Photo en image de fond (URL échappée) */
export const bg = (url: string): CSSProperties => ({ backgroundImage: `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")` });
