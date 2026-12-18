import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';

type Strings = Record<string, string>;
interface Doctor { slug: string; name: string; role: string; photo: string }
interface Service { slug: string; name: string; doctors: string[] }
interface Props {
  t: Strings;
  doctors: Doctor[];
  services: Service[];
  whatsappNumber: string;
  phoneHref: string;
  phoneSub: string;
  instagramUrl: string;
  emblemSrc: string;
  idPrefix?: string;
  /** Book page: a phone beside the form shows the WhatsApp message as it is being written. */
  live?: boolean;
  icons: { whatsapp: string; instagram: string; phone: string; arrow: string; check: string; x: string; chevron: string };
}

type Field = 'firstName' | 'lastName' | 'dob' | 'phone';

// Glyphs for the WhatsApp phone only (iOS WhatsApp: outline header icons, a filled paper plane to send).
const WA_UI = {
  video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" /><rect x="2" y="6" width="14" height="12" rx="2" />',
  plus: '<path d="M5 12h14" /><path d="M12 5v14" />',
  sticker: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z" /><path d="M14 3v4a2 2 0 0 0 2 2h4" /><path d="M8 13h.01" /><path d="M16 13h.01" /><path d="M10 16s.8 1 2 1c1.3 0 2-1 2-1" />',
  send: '<path d="M1.101 21.757 23.8 12.028 1.101 2.3l.011 7.912 13.623 1.816-13.623 1.817-.011 7.912z" />',
};

const Svg = ({ html, filled = false }: { html: string; filled?: boolean }) =>
  filled
    ? <svg className="mm-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
    : <svg className="mm-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;

/** A phone number as typed: a Kyrgyz number (9 local digits, +996 or a leading 0 dropped) or an international one (+ and 8–15 digits). */
function parsePhone(v: string): { ok: boolean; intl: boolean; text: string } {
  const raw = v.trim();
  const digits = raw.replace(/\D/g, '');
  const intl = /^(\+|00)/.test(raw) && !/^(\+|00)996/.test(raw.replace(/\s/g, ''));
  if (intl) {
    const d = raw.startsWith('00') ? digits.slice(2) : digits;
    // keep the spacing the person typed, which is how numbers are usually read in that country
    const typed = raw.replace(/^00/, '+').replace(/[^\d+\s()-]/g, '').replace(/\s+/g, ' ').trim();
    return { ok: d.length >= 8 && d.length <= 15, intl, text: typed.startsWith('+') ? typed : `+${d}` };
  }
  let d = digits;
  if (d.length === 12 && d.startsWith('996')) d = d.slice(3);
  if (d.length === 10 && d.startsWith('0')) d = d.slice(1);
  return { ok: d.length === 9, intl, text: `+996 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`.trim() };
}

const fmtDate = (iso: string) => iso.split('-').reverse().join('.');

export default function BookingForm({ t, doctors, services, whatsappNumber, phoneHref, phoneSub, instagramUrl, emblemSrc, idPrefix = 'bk', live = false, icons }: Props) {
  const [who, setWho] = useState('adult');
  const [values, setValues] = useState({ firstName: '', lastName: '', dob: '', phone: '', doctor: '', reason: '' });
  const [service, setService] = useState<Service | null>(null);
  const [coupon, setCoupon] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sent, setSent] = useState<{ text: string; url: string; time: string } | null>(null);
  const id = (n: string) => `${idPrefix}-${n}`;
  const WA = <Svg html={icons.whatsapp} filled />;
  const ARROW = <Svg html={icons.arrow} />;

  // Preselect a doctor or service from the link (?doctor=… / ?service=…)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const d = q.get('doctor');
    if (d && doctors.some((x) => x.slug === d)) setValues((v) => ({ ...v, doctor: d }));
    const found = services.find((x) => x.slug === q.get('service'));
    if (found) setService(found);
    // The lab coupon torn off on the home page (link ?coupon=… or remembered for this visit)
    let c = q.get('coupon');
    try { if (c) sessionStorage.setItem('mm-coupon', c); else c = sessionStorage.getItem('mm-coupon'); } catch { /* storage blocked */ }
    if (c && /^[A-Z]{2}-\d{4}$/.test(c)) setCoupon(c);
  }, [doctors, services]);
  const dropCoupon = () => { setCoupon(null); try { sessionStorage.removeItem('mm-coupon'); } catch { /* storage blocked */ } };

  const set = (k: keyof typeof values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k as Field]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const oldest = useMemo(() => `${new Date().getFullYear() - 120}-01-01`, []);
  const phone = parsePhone(values.phone);
  const doc = doctors.find((d) => d.slug === values.doctor);
  const forLabel = who === 'child' ? t.child : who === 'pregnancy' ? t.pregnancy : t.adult;

  // The doctors who provide the chosen service come first in the list
  const forService = service ? doctors.filter((d) => service.doctors.includes(d.slug)) : [];
  const others = doctors.filter((d) => !forService.includes(d));

  function validate() {
    const e: Partial<Record<Field, string>> = {};
    if (!values.firstName.trim()) e.firstName = t.errFirstName;
    if (!values.lastName.trim()) e.lastName = t.errLastName;
    if (!values.dob || values.dob > today || values.dob < oldest) e.dob = t.errDob;
    if (!phone.ok) e.phone = t.errPhone;
    return e;
  }

  /** The message lines; `draft` marks what is still empty, for the live preview. */
  const lines = (draft: boolean): { k: string; v: string; empty?: boolean }[] => {
    const name = `${values.firstName.trim()} ${values.lastName.trim()}`.trim();
    const rows = [
      { k: t.msgFor, v: forLabel },
      { k: t.msgName, v: name || (draft ? '…' : ''), empty: !name },
      { k: t.msgDob, v: values.dob ? fmtDate(values.dob) : draft ? '…' : '', empty: !values.dob },
      { k: t.msgPhone, v: values.phone.trim() ? phone.text : draft ? '…' : '', empty: !values.phone.trim() },
      { k: t.msgDoctor, v: doc ? doc.name : t.anyDoctor },
    ];
    if (service) rows.push({ k: t.msgService, v: service.name });
    if (coupon) rows.push({ k: t.msgCoupon, v: `${t.couponValue} (${coupon})` });
    if (values.reason.trim()) rows.push({ k: t.msgReason, v: values.reason.trim() });
    return rows;
  };
  const messageText = () => [t.msgTitle, ...lines(false).map((r) => `${r.k}: ${r.v}`)].join('\n');

  function onSubmit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    const first = (Object.keys(e) as Field[])[0];
    if (first) { document.getElementById(id(first))?.focus(); return; }
    const text = messageText();
    const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;
    setSent({ text, url, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
    try { window.open(url, '_blank', 'noopener'); } catch { /* the button below still works */ }
    // The confirmation is shorter than the form: bring it into view
    setTimeout(() => document.getElementById(id('top'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  const reset = () => { setSent(null); setValues({ firstName: '', lastName: '', dob: '', phone: '', doctor: '', reason: '' }); setErrors({}); };
  const err = (f: Field) => errors[f];
  const fieldCls = (f: Field) => `mm-field${err(f) ? ' is-invalid' : ''}`;
  const describe = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(' ') || undefined;
  const hasErrors = Object.values(errors).some(Boolean);

  const alternatives = (
    <>
      <div className="mm-booking__or">{t.or}</div>
      <div className="mm-social">
        {phoneHref && (
          <a className="mm-social__link" href={phoneHref}>
            <span className="mm-social__tile mm-social__tile--phone"><Svg html={icons.phone} /></span>
            <span className="mm-social__main"><span className="mm-social__name">{t.callName}</span><span className="mm-social__sub">{phoneSub}</span></span>{ARROW}
          </a>
        )}
        {instagramUrl && (
          <a className="mm-social__link" href={instagramUrl} target="_blank" rel="noopener">
            <span className="mm-social__tile mm-social__tile--instagram"><Svg html={icons.instagram} filled /></span>
            <span className="mm-social__main"><span className="mm-social__name">{t.igName}</span><span className="mm-social__sub">{t.igSub}</span></span>{ARROW}
          </a>
        )}
      </div>
    </>
  );

  // ---------- After sending ----------
  let main: ReactNode;
  if (sent && !live) {
    main = (
      <div className="mm-msg" role="status">
        <div className="mm-msg__to">
          <span className="mm-msg__avatar"><img src={emblemSrc} alt="" /></span>
          <div><p className="mm-msg__who">{t.reception}</p><p className="mm-msg__status">{t.waStatus}</p></div>
        </div>
        <p className="mm-msg__bubble">{sent.text}<span className="mm-msg__meta">{sent.time} ✓✓</span></p>
        <p className="mm-msg__hint">{t.successHint}</p>
        <a className="mm-btn mm-btn--whatsapp mm-btn--block" href={sent.url} target="_blank" rel="noopener">{WA}{t.openAgain}</a>
        <button className="mm-btn mm-btn--link" style={{ alignSelf: 'center' }} type="button" onClick={reset}>{t.newRequest}</button>
      </div>
    );
  } else if (sent && live) {
    main = (
      <div className="mm-booking mm-booking--done" role="status">
        <span className="mm-booking__tick" aria-hidden="true"><Svg html={icons.check} /></span>
        <h2 className="title-3">{t.successTitle}</h2>
        <p className="mm-booking__sub">{t.successHint}</p>
        <a className="mm-btn mm-btn--whatsapp mm-btn--lg mm-btn--block" href={sent.url} target="_blank" rel="noopener">{WA}{t.openAgain}</a>
        <button className="mm-btn mm-btn--link" style={{ alignSelf: 'center' }} type="button" onClick={reset}>{t.newRequest}</button>
        {alternatives}
      </div>
    );
  } else {
    main = (
      <form className="mm-booking" onSubmit={onSubmit} noValidate>
        <div className="mm-booking__head">
          <p className="mm-notice mm-notice--live">{t.live}</p>
          <h2 className="title-3">{t.title}</h2>
          <p className="mm-booking__sub">{t.sub}</p>
          {service && (
            <span className="mm-badge mm-service-chip">
              {t.msgService}: {service.name}
              <button type="button" className="mm-service-chip__x" onClick={() => setService(null)} aria-label={`${t.clear}: ${service.name}`}><Svg html={icons.x} /></button>
            </span>
          )}
          {coupon && (
            <div className="mm-applied" role="status">
              <span className="mm-applied__pct" aria-hidden="true">−30%</span>
              <span className="mm-applied__text"><strong>{t.couponApplied}</strong><small>{t.couponValue} · {coupon}</small></span>
              <button type="button" className="mm-service-chip__x mm-applied__x" onClick={dropCoupon} aria-label={`${t.clear}: ${t.msgCoupon}`}><Svg html={icons.x} /></button>
            </div>
          )}
        </div>

        <fieldset className="mm-field mm-field--set">
          <legend className="mm-field__label">{t.who}</legend>
          <div className="mm-segmented">
            {(['adult', 'child', 'pregnancy'] as const).map((w) => (
              <label key={w}><input type="radio" name="who" value={w} checked={who === w} onChange={() => setWho(w)} /><span>{t[w]}</span></label>
            ))}
          </div>
        </fieldset>

        <div className="mm-row">
          <div className={fieldCls('firstName')}>
            <label className="mm-field__label" htmlFor={id('firstName')}>{t.firstName}</label>
            <input className="mm-input" id={id('firstName')} name="firstName" autoComplete="given-name" value={values.firstName} onChange={set('firstName')} aria-invalid={!!err('firstName')} aria-describedby={describe(err('firstName') && id('firstName-err'))} />
            <p className="mm-field__error" id={id('firstName-err')}>{err('firstName')}</p>
          </div>
          <div className={fieldCls('lastName')}>
            <label className="mm-field__label" htmlFor={id('lastName')}>{t.lastName}</label>
            <input className="mm-input" id={id('lastName')} name="lastName" autoComplete="family-name" value={values.lastName} onChange={set('lastName')} aria-invalid={!!err('lastName')} aria-describedby={describe(err('lastName') && id('lastName-err'))} />
            <p className="mm-field__error" id={id('lastName-err')}>{err('lastName')}</p>
          </div>
        </div>

        <div className="mm-row">
          <div className={fieldCls('dob')}>
            <label className="mm-field__label" htmlFor={id('dob')}>{t.dob}</label>
            <input className="mm-input" id={id('dob')} name="dob" type="date" min={oldest} max={today} autoComplete="bday" value={values.dob} onChange={set('dob')} aria-invalid={!!err('dob')} aria-describedby={describe(who === 'child' && id('dob-hint'), err('dob') && id('dob-err'))} />
            {who === 'child' && <p className="mm-field__hint" id={id('dob-hint')}>{t.dobHint}</p>}
            <p className="mm-field__error" id={id('dob-err')}>{err('dob')}</p>
          </div>
          <div className={fieldCls('phone')}>
            <label className="mm-field__label" htmlFor={id('phone')}>{t.phone}</label>
            <div className={`mm-phone${phone.intl ? ' is-intl' : ''}`}>
              <span className="mm-phone__prefix" aria-hidden={phone.intl}>+996</span>
              <input className="mm-input" id={id('phone')} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="555 123 456" value={values.phone} onChange={set('phone')} aria-invalid={!!err('phone')} aria-describedby={describe(id('phone-hint'), err('phone') && id('phone-err'))} />
            </div>
            <p className="mm-field__hint" id={id('phone-hint')}>{t.phoneHint}</p>
            <p className="mm-field__error" id={id('phone-err')}>{err('phone')}</p>
          </div>
        </div>

        <div className="mm-field">
          <label className="mm-field__label" htmlFor={id('doctor')}>{t.doctor} <span className="mm-field__opt">{t.optional}</span></label>
          <select className="mm-select" id={id('doctor')} name="doctor" value={values.doctor} onChange={set('doctor')}>
            <option value="">{t.anyDoctor}</option>
            {forService.length > 0 ? (
              <>
                <optgroup label={service!.name}>{forService.map((d) => <option key={d.slug} value={d.slug}>{d.name} · {d.role}</option>)}</optgroup>
                {others.length > 0 && <optgroup label={t.otherDoctors}>{others.map((d) => <option key={d.slug} value={d.slug}>{d.name} · {d.role}</option>)}</optgroup>}
              </>
            ) : doctors.map((d) => <option key={d.slug} value={d.slug}>{d.name} · {d.role}</option>)}
          </select>
        </div>

        <div className="mm-field">
          <label className="mm-field__label" htmlFor={id('reason')}>{t.reason} <span className="mm-field__opt">{t.optional}</span></label>
          <textarea className="mm-input" id={id('reason')} name="reason" placeholder={t.reasonPh} value={values.reason} onChange={set('reason')} />
        </div>

        {hasErrors && <p className="mm-notice mm-notice--error" role="alert">{t.summary}</p>}
        <button className="mm-btn mm-btn--whatsapp mm-btn--lg mm-btn--block" type="submit">{WA}{t.submit}</button>
        {phoneHref && (
          <p className="mm-booking__call">
            {t.callPrefer} <a href={phoneHref}><Svg html={icons.phone} />{phoneSub}</a>
          </p>
        )}
        <p className="mm-booking__call mm-booking__chat">
          <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener"><Svg html={icons.whatsapp} filled />{t.chatPrefer}</a>
        </p>
        <p className="mm-booking__note">{t.note}</p>
        {alternatives}
      </form>
    );
  }

  const anchor = <div id={id('top')} style={{ scrollMarginTop: 96 }} />;
  if (!live) return <div className="mm-booking-wrap">{anchor}{main}</div>;

  // ---------- Book page: the form beside a phone that shows the message being written ----------
  const rows = lines(true);
  return (
    <div className="mm-bookarea mm-bookarea--live">
      <div>{anchor}{main}</div>
      <aside className="mm-wa" aria-label={t.previewLabel}>
        <div className="mm-wa__phone">
          <div className="mm-wa__bar">
            <span className="mm-wa__back" aria-hidden="true"><Svg html={icons.chevron} /></span>
            <span className="mm-wa__avatar"><img src={emblemSrc} alt="" /></span>
            <span className="mm-wa__who"><strong>{t.reception}</strong><small>{sent ? t.typing : t.waStatus}</small></span>
            <span className="mm-wa__calls" aria-hidden="true"><Svg html={WA_UI.video} /><Svg html={icons.phone} /></span>
          </div>
          <div className="mm-wa__chat">
            <p className="mm-wa__day">{t.today}</p>
            <div className={`mm-wa__bubble${sent ? ' is-sent' : ''}`}>
              <p className="mm-wa__title">{t.msgTitle}</p>
              {rows.map((r) => (
                <p key={r.k} className={r.empty ? 'is-empty' : undefined}><span>{r.k}:</span> {r.v}</p>
              ))}
              <span className="mm-wa__meta">{sent ? sent.time : ''}<span className={`mm-wa__ticks${sent ? ' is-read' : ''}`} aria-hidden="true">✓✓</span></span>
            </div>
            {sent && <div className="mm-wa__typing" aria-hidden="true"><i></i><i></i><i></i></div>}
          </div>
          <div className="mm-wa__input" aria-hidden="true">
            <span className="mm-wa__plus"><Svg html={WA_UI.plus} /></span>
            <span className="mm-wa__field">{t.messagePh}<Svg html={WA_UI.sticker} /></span>
            <span className="mm-wa__send"><Svg html={WA_UI.send} filled /></span>
          </div>
        </div>
        <p className="mm-wa__caption">{sent ? t.successHint : t.previewHint}</p>
      </aside>
    </div>
  );
}
