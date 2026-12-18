import { useState } from 'react';
import { useWS } from '../workspace';
import { Avatar, DeleteButton, Empty, Field, Group, Icon, ImageField, Img, initialsOf, L3, MoveButtons, Segmented, Sheet, TextInput, Toggle, move, personPhoto, useDragSort, LANGS } from '../components';
import { slugify } from '../image';
import { SectionHead } from './common';

export const SPOKEN: [string, string][] = [['ky', 'Кыргызский'], ['ru', 'Русский'], ['en', 'Английский'], ['de', 'Немецкий'], ['fr', 'Французский'], ['zh', 'Китайский'], ['tr', 'Турецкий'], ['ko', 'Корейский'], ['es', 'Испанский'], ['uz', 'Узбекский'], ['kk', 'Казахский'], ['ar', 'Арабский']];
const CODE: Record<string, string> = { ky: 'KG', ru: 'RU', en: 'EN', de: 'DE', fr: 'FR', zh: '中文', tr: 'TR', ko: 'KO', es: 'ES', uz: 'UZ', kk: 'KZ', ar: 'AR' };
// People added in this session get their id from their name until it is published
const fresh = new Set<string>();

export function uniqueSlug(base: string, taken: string[], self?: string) {
  const root = base || 'item';
  let s = root, n = 2;
  while (taken.includes(s) && s !== self) s = `${root}-${n++}`;
  return s;
}

export default function TeamSection() {
  const ws = useWS();
  const people: any[] = ws.draft.team.people ?? [];
  const [edit, setEdit] = useState<string | null>(null);
  const onMove = (a: number, b: number) => ws.update('team', (d) => move(d.people, a, b));
  const drag = useDragSort(onMove);

  const add = () => {
    const slug = uniqueSlug('new-' + Date.now().toString(36), people.map((p) => p.slug));
    fresh.add(slug);
    ws.update('team', (d) => {
      d.people = d.people ?? [];
      d.people.push({ slug, name: '', short: '', photo: '', bookable: true, languages: ['ky', 'ru'], languagesToConfirm: false, countries: [], role: { en: '', ru: '', ky: '' }, bio: { en: '', ru: '', ky: '' }, home: false, leader: false, hidden: false });
    });
    setEdit(slug);
  };

  return (
    <>
      <SectionHead title="Команда" text="Врачи и сотрудники в том порядке, в каком они показаны на сайте. Перетащите карточку, чтобы изменить порядок."
        action={<button type="button" className="adm-btn adm-btn--primary" onClick={add}><Icon name="plus" />Добавить сотрудника</button>} />
      {people.length === 0 && <Empty icon="users" title="Пока никого нет" text="Добавьте первого врача." />}
      <div className="adm-cards">
        {people.map((p, i) => (
          <article key={p.slug} className={`adm-card${p.hidden ? ' is-muted' : ''}`} {...drag(i)} onClick={() => setEdit(p.slug)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setEdit(p.slug)}>
            <div className="adm-card__photo">{personPhoto(p) ? <Img url={personPhoto(p)} /> : <span className="adm-card__init">{initialsOf(p.name || '?')}</span>}</div>
            <div className="adm-card__body">
              <strong>{p.name || 'Без имени'}</strong>
              <span>{p.role?.ru || p.role?.en || '—'}</span>
              <span className="adm-badges">
                {p.home && <i className="adm-badge adm-badge--blue">На главной</i>}
                {p.leader && <i className="adm-badge">Руководство</i>}
                {!p.bookable && <i className="adm-badge">Без онлайн-записи</i>}
                {p.hidden && <i className="adm-badge adm-badge--grey"><Icon name="eye-off" size={12} />Скрыт</i>}
                {!p.photo && <i className="adm-badge adm-badge--warn">Нет фото</i>}
              </span>
            </div>
            <span className="adm-card__grip" aria-hidden="true"><Icon name="grip" /></span>
            <MoveButtons index={i} count={people.length} onMove={onMove} />
          </article>
        ))}
      </div>
      {edit && people.some((p) => p.slug === edit) && <PersonEditor slug={edit} onSlug={setEdit} onClose={() => setEdit(null)} />}
    </>
  );
}

function PersonEditor({ slug, onSlug, onClose }: { slug: string; onSlug: (s: string) => void; onClose: () => void }) {
  const ws = useWS();
  const people: any[] = ws.draft.team.people;
  const p = people.find((x) => x.slug === slug);
  const [lang, setLang] = useState<'ky' | 'ru' | 'en'>('ru');
  if (!p) return null;
  const set = (fn: (x: any) => void) => ws.update('team', (d) => { const x = d.people.find((y: any) => y.slug === slug); if (x) fn(x); });

  const rename = (name: string) => {
    if (fresh.has(slug)) {
      // a new person's id follows the name until it is published, so links read well (/book/?doctor=aigerim-sadykova)
      const next = uniqueSlug(slugify(name) || slug, people.map((x) => x.slug), slug);
      if (next !== slug && next) {
        fresh.delete(slug); fresh.add(next);
        ws.update('team', (d) => { const x = d.people.find((y: any) => y.slug === slug); if (x) { const old = x.name; x.name = name; x.slug = next; if (!x.short || x.short === autoShort(old)) x.short = autoShort(name); } });
        onSlug(next);
        return;
      }
    }
    set((x) => { const old = x.name; x.name = name; if (!x.short || x.short === autoShort(old)) x.short = autoShort(name); });
  };

  const remove = () => {
    ws.update('team', (d) => { d.people = d.people.filter((x: any) => x.slug !== slug); });
    ws.update('services', (d) => { for (const s of d.services ?? []) s.doctors = (s.doctors ?? []).filter((x: string) => x !== slug); });
    ws.update('site', (d) => {
      const h = d.home ?? {};
      if (h.heroFront === slug) h.heroFront = '';
      if (h.heroBack === slug) h.heroBack = '';
      h.heroFaces = (h.heroFaces ?? []).filter((x: string) => x !== slug);
      h.instagramPeople = (h.instagramPeople ?? []).filter((x: string) => x !== slug);
    });
    onClose();
  };

  const t = ws.draft[lang];
  const photo = personPhoto(p);
  return (
    <Sheet title={p.name || 'Новый сотрудник'} subtitle={p.role?.ru} onClose={onClose} wide
      footer={<><DeleteButton what={p.name || 'сотрудника'} onConfirm={remove} /><span style={{ flex: 1 }} /><button type="button" className="adm-btn adm-btn--primary" onClick={onClose}>Готово</button></>}>
      <div className="adm-editor">
        <div className="adm-editor__form">
          <Group title="Фото">
            <Field label="Портрет" hint="Вертикальное фото, лицо в верхней трети, светлый фон." wide>
              <ImageField value={photo} onChange={(u) => set((x) => { x.photo = u.startsWith('/images/team/') ? u.slice('/images/team/'.length) : u; })} folder="team" name={p.name || 'doctor'} shape={{ w: 960, h: 1200 }} />
            </Field>
          </Group>
          <Group title="Имя">
            <Field label="Полное имя" hint="Как на сайте, например «Dr. Aigerim Sadykova». Одно для всех языков."><TextInput value={p.name} onChange={rename} placeholder="Dr. Имя Фамилия" /></Field>
            <Field label="Коротко" hint="Для кнопок «Записаться к …» и подписей."><TextInput value={p.short} onChange={(v) => set((x) => { x.short = v; })} placeholder="Dr. Имя" /></Field>
          </Group>
          <Group title="Страны" footer="Круглые флаги рядом с именем. Коды стран через запятую: KG, CH, US… Пусто — без флагов. Больше двух — третий кружок покажет «+N».">
            <Field label="Коды стран">
              <input className="adm-input" value={(p.countries ?? []).join(', ')} placeholder="KG" onChange={(e) => set((x) => { x.countries = e.target.value.split(/[,\s]+/).map((c: string) => c.trim().toUpperCase()).filter(Boolean); })} />
            </Field>
          </Group>
          <Group title="Специальность"><L3 value={p.role} onChange={(v) => set((x) => { x.role = v; })} placeholder="Педиатрия, семейная медицина" /></Group>
          <Group title="О себе" footer="Одно-два коротких предложения: чем человек помогает пациентам."><L3 multiline value={p.bio} onChange={(v) => set((x) => { x.bio = v; })} /></Group>
          <Group title="Языки приёма">
            <div className="adm-chips">
              {SPOKEN.map(([code, name]) => {
                const on = (p.languages ?? []).includes(code);
                return <button key={code} type="button" className={`adm-chip${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => set((x) => { x.languages = on ? x.languages.filter((l: string) => l !== code) : [...(x.languages ?? []), code]; })}>{CODE[code]} · {name}</button>;
              })}
            </div>
          </Group>
          <Group title="Где показывать">
            <Toggle checked={p.bookable !== false} onChange={(v) => set((x) => { x.bookable = v; })} label="Можно записаться онлайн" hint="Есть в списке врачей в форме записи. Иначе на карточке кнопка «Спросить в WhatsApp»." />
            <Toggle checked={!!p.home} onChange={(v) => set((x) => { x.home = v; })} label="На главной странице" hint="Блок «Врачи, которые говорят на вашем языке» (первые три)." />
            <Toggle checked={!!p.leader} onChange={(v) => set((x) => { x.leader = v; })} label="Руководство клиники" hint="Блок «Кто руководит MercyMed» на странице «О клинике»." />
            <Toggle checked={!!p.hidden} onChange={(v) => set((x) => { x.hidden = v; })} label="Скрыть с сайта" hint="Например, на время отпуска. Данные сохранятся." />
          </Group>
        </div>
        <aside className="adm-editor__preview">
          <div className="adm-preview__bar"><span>Так это выглядит на сайте</span><Segmented value={lang} onChange={setLang} options={LANGS.map(([l, tag]) => ({ value: l, label: tag }))} /></div>
          <article className="mm-profile adm-preview__profile">
            {photo ? <Img url={photo} alt="" /> : <span className="mm-profile__initials"><img src="/images/logo/mercymed-emblem-no-red.svg" alt="" /><b>{initialsOf(p.name || '?')}</b></span>}
            <div className="mm-profile__info">
              <h3 className="mm-profile__name">{p.name || 'Имя'}</h3>
              <p className="mm-profile__role">{p.role?.[lang] || p.role?.ru || p.role?.en}</p>
              <div className="mm-profile__langs">{(p.languages ?? []).map((l: string) => <span key={l}>{CODE[l] ?? l.toUpperCase()}</span>)}</div>
              {(p.bio?.[lang] || p.bio?.ru) && <p className="mm-profile__bio">{p.bio?.[lang] || p.bio?.ru}</p>}
              <div className="mm-profile__actions">
                <span className="mm-btn mm-btn--light">{p.bookable !== false ? `${t.doctorsPage.bookWith} ${p.short || ''}` : t.doctorsPage.askWhatsApp}</span>
                <span className="mm-btn mm-btn--glass mm-btn--icon"><Icon name="whatsapp" size={20} /></span>
              </div>
            </div>
          </article>
          {!p.name && <p className="adm-warn">Без имени сотрудник не появится на сайте.</p>}
        </aside>
      </div>
    </Sheet>
  );
}

const autoShort = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (!parts[0]) return '';
  return /^(dr|др)\.?$/i.test(parts[0]) && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0];
};

export { Avatar };
