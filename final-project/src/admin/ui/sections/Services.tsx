import { useState } from 'react';
import { useWS } from '../workspace';
import { Avatar, DeleteButton, Empty, Field, Group, Icon, IconPicker, ImageField, Img, L3, MoveButtons, PeoplePicker, Segmented, Select, Sheet, Toggle, move, LANGS } from '../components';
import { slugify } from '../image';
import { SectionHead } from './common';
import { uniqueSlug } from './Team';

const COLORS = [
  { value: 'brand', label: 'Красный', css: '#e2300a' },
  { value: 'dark', label: 'Чёрный', css: '#111113' },
  { value: 'yellow', label: 'Жёлтый', css: '#fcb813' },
  { value: 'orange', label: 'Оранжевый', css: '#f6921e' },
];
const fresh = new Set<string>();
const photoUrl = (p: string) => (!p ? '' : /^(https?:)?\/\//.test(p) || p.startsWith('/') ? p : `/images/${p}`);

export default function ServicesSection() {
  const ws = useWS();
  const d = ws.draft.services;
  const groups: any[] = d.groups ?? [];
  const services: any[] = d.services ?? [];
  const [edit, setEdit] = useState<string | null>(null);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const featured = services.filter((s) => s.featured > 0).sort((a, b) => a.featured - b.featured);

  const add = (group: string) => {
    const slug = uniqueSlug('new-service-' + Date.now().toString(36), services.map((s) => s.slug));
    fresh.add(slug);
    ws.update('services', (x) => {
      x.services = x.services ?? [];
      x.services.push({ slug, group, featured: 0, photo: '', name: { en: '', ru: '', ky: '' }, desc: { en: '', ru: '', ky: '' }, art: { bg: 'brand', main: 'stethoscope', extra: ['heart-pulse'] }, doctors: [], hidden: false });
    });
    setEdit(slug);
  };
  // moving within a group, by swapping with the neighbour of the same group
  const moveIn = (group: string) => (a: number, b: number) => ws.update('services', (x) => {
    const idx = x.services.map((s: any, i: number) => (s.group === group ? i : -1)).filter((i: number) => i >= 0);
    if (b < 0 || b >= idx.length) return;
    move(x.services, idx[a], idx[b]);
  });

  return (
    <>
      <SectionHead title="Услуги" text="Все услуги по группам. Популярные показываются крупными карточками на странице «Услуги», первые три — на главной."
        action={<><button type="button" className="adm-btn" onClick={() => setGroupsOpen(true)}>Группы</button><button type="button" className="adm-btn adm-btn--primary" onClick={() => add(groups[0]?.id ?? 'consultations')}><Icon name="plus" />Добавить услугу</button></>} />

      <Group title="Чаще всего обращаются (крупные карточки)" footer="Порядок популярных меняется стрелками. Чтобы добавить сюда услугу, откройте её и включите «Популярная».">
        {featured.length === 0 && <p className="adm-row adm-row--muted">Нет популярных услуг.</p>}
        {featured.map((s, i) => (
          <div key={s.slug} className="adm-row" onClick={() => setEdit(s.slug)}>
            <span className="adm-row__n">{i + 1}</span><Thumb s={s} /><span className="adm-row__main"><strong>{s.name?.ru || s.name?.en || 'Без названия'}</strong>{i < 3 && <small>Есть на главной</small>}</span>
            <MoveButtons index={i} count={featured.length} onMove={(a, b) => ws.update('services', (x) => {
              const list = x.services.filter((y: any) => y.featured > 0).sort((p: any, q: any) => p.featured - q.featured);
              move(list, a, b);
              list.forEach((y: any, k: number) => { y.featured = k + 1; });
            })} />
          </div>
        ))}
      </Group>

      {groups.map((g) => {
        const list = services.filter((s) => s.group === g.id);
        return (
          <Group key={g.id} title={<>{g.name?.ru || g.id}<button type="button" className="adm-link" onClick={() => add(g.id)}><Icon name="plus" size={14} />Добавить</button></>}>
            {list.length === 0 && <p className="adm-row adm-row--muted">В этой группе пока нет услуг.</p>}
            {list.map((s, i) => (
              <div key={s.slug} className={`adm-row${s.hidden ? ' is-muted' : ''}`} onClick={() => setEdit(s.slug)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setEdit(s.slug)}>
                <Thumb s={s} />
                <span className="adm-row__main"><strong>{s.name?.ru || s.name?.en || 'Без названия'}</strong><small>{s.desc?.ru || s.desc?.en}</small></span>
                <span className="adm-badges">
                  {s.featured > 0 && <i className="adm-badge adm-badge--blue"><Icon name="star" size={11} />Популярная</i>}
                  {s.badge && <i className="adm-badge adm-badge--offer">−30%</i>}
                  {s.hidden && <i className="adm-badge adm-badge--grey">Скрыта</i>}
                </span>
                <span className="adm-row__faces">{(s.doctors ?? []).slice(0, 3).map((slug: string) => { const p = ws.draft.team.people?.find((x: any) => x.slug === slug); return p ? <Avatar key={slug} p={p} size={24} /> : null; })}</span>
                <MoveButtons index={i} count={list.length} onMove={moveIn(g.id)} />
              </div>
            ))}
          </Group>
        );
      })}
      {services.some((s) => !groups.some((g) => g.id === s.group)) && (
        <Group title="Без группы">{services.filter((s) => !groups.some((g) => g.id === s.group)).map((s) => <div key={s.slug} className="adm-row" onClick={() => setEdit(s.slug)}><Thumb s={s} /><span className="adm-row__main"><strong>{s.name?.ru || s.slug}</strong></span></div>)}</Group>
      )}
      {services.length === 0 && <Empty icon="stethoscope" title="Пока нет услуг" />}

      {edit && services.some((s) => s.slug === edit) && <ServiceEditor slug={edit} onSlug={setEdit} onClose={() => setEdit(null)} />}
      {groupsOpen && <GroupsEditor onClose={() => setGroupsOpen(false)} />}
    </>
  );
}

function Thumb({ s }: { s: any }) {
  const color = COLORS.find((c) => c.value === s.art?.bg)?.css ?? '#e2300a';
  return (
    <span className="adm-thumb" style={s.photo ? undefined : { background: color, color: s.art?.bg === 'yellow' || s.art?.bg === 'orange' ? '#1d1d1f' : '#fff' }}>
      {s.photo ? <Img url={photoUrl(s.photo)} /> : <Icon name={s.art?.main || 'stethoscope'} size={20} />}
    </span>
  );
}

function ServiceEditor({ slug, onSlug, onClose }: { slug: string; onSlug: (s: string) => void; onClose: () => void }) {
  const ws = useWS();
  const all: any[] = ws.draft.services.services;
  const s = all.find((x) => x.slug === slug);
  const [lang, setLang] = useState<'ky' | 'ru' | 'en'>('ru');
  const [wantPhoto, setWantPhoto] = useState(!!s?.photo);
  if (!s) return null;
  const set = (fn: (x: any) => void) => ws.update('services', (d) => { const x = d.services.find((y: any) => y.slug === slug); if (x) fn(x); });
  const groups: any[] = ws.draft.services.groups ?? [];
  const people: any[] = (ws.draft.team.people ?? []).filter((p: any) => p.name);
  const style = s.photo || wantPhoto ? 'photo' : 'art';
  const featuredCount = all.filter((x) => x.featured > 0).length;

  const setName = (v: Record<string, string>) => {
    if (fresh.has(slug)) {
      const next = uniqueSlug(slugify(v.en || v.ru || v.ky || '') || slug, all.map((x) => x.slug), slug);
      if (next && next !== slug) {
        fresh.delete(slug); fresh.add(next);
        ws.update('services', (d) => { const x = d.services.find((y: any) => y.slug === slug); if (x) { x.name = v; x.slug = next; } });
        onSlug(next);
        return;
      }
    }
    set((x) => { x.name = v; });
  };

  const t = ws.draft[lang];
  const art = s.art ?? { bg: 'brand', main: 'stethoscope', extra: [] };
  const docs = (s.doctors ?? []).map((d: string) => people.find((p) => p.slug === d)).filter(Boolean);
  return (
    <Sheet title={s.name?.ru || 'Новая услуга'} onClose={onClose} wide
      footer={<><DeleteButton what="услугу" onConfirm={() => { ws.update('services', (d) => { d.services = d.services.filter((x: any) => x.slug !== slug); }); onClose(); }} /><span style={{ flex: 1 }} /><button type="button" className="adm-btn adm-btn--primary" onClick={onClose}>Готово</button></>}>
      <div className="adm-editor">
        <div className="adm-editor__form">
          <Group title="Название"><L3 value={s.name} onChange={setName} placeholder="Педиатрия" /></Group>
          <Group title="Описание" footer="Одно короткое предложение."><L3 multiline value={s.desc} onChange={(v) => set((x) => { x.desc = v; })} /></Group>
          <Group title="Подробно (страница услуги)" footer="2–3 предложения: что это, кому и как проходит приём."><L3 multiline value={s.about} onChange={(v) => set((x) => { x.about = v; })} /></Group>
          <Group title="Что входит" footer="По одному пункту на строку. Показывается списком с галочками."><L3 multiline value={s.includes} onChange={(v) => set((x) => { x.includes = v; })} /></Group>
          <Group title="Где показывать">
            <Field label="Группа"><Select value={s.group} onChange={(v) => set((x) => { x.group = v; })} options={groups.map((g) => ({ value: g.id, label: g.name?.ru || g.id }))} /></Field>
            <Toggle checked={s.featured > 0} onChange={(v) => ws.update('services', (d) => {
              const x = d.services.find((y: any) => y.slug === slug);
              if (!x) return;
              x.featured = v ? featuredCount + 1 : 0;
              d.services.filter((y: any) => y.featured > 0).sort((p: any, q: any) => p.featured - q.featured).forEach((y: any, k: number) => { y.featured = k + 1; });
            })} label="Популярная" hint="Крупная карточка в «Чаще всего обращаются»; первые три — на главной." />
            <Toggle checked={!!s.badge} onChange={(v) => set((x) => { x.badge = v; })} label="Значок акции −30%" />
            <Toggle checked={!!s.hidden} onChange={(v) => set((x) => { x.hidden = v; })} label="Скрыть с сайта" />
          </Group>
          <Group title="Цена" footer="Необязательно. Например «от 1 500 сом». Пусто — цена не показывается."><L3 value={s.price} onChange={(v) => set((x) => { x.price = v; })} placeholder="от 1 500 сом" /></Group>
          <Group title="Кто ведёт приём" footer="Лица этих врачей видны на карточке услуги, а в форме записи они идут первыми.">
            <div style={{ padding: '12px 16px' }}><PeoplePicker people={people} value={s.doctors ?? []} onChange={(v) => set((x) => { x.doctors = v; })} /></div>
          </Group>
          <Group title="Оформление карточки">
            <Field label="Вид" wide>
              <Segmented value={style} onChange={(v) => { setWantPhoto(v === 'photo'); if (v === 'art') set((x) => { x.photo = ''; x.art = x.art ?? { bg: 'brand', main: 'stethoscope', extra: [] }; }); }}
                options={[{ value: 'art', label: 'Иллюстрация' }, { value: 'photo', label: 'Фото' }]} />
            </Field>
            {style === 'photo' && (
              <Field label="Фото" hint="Горизонтальное фото кабинета или процедуры." wide>
                <ImageField value={photoUrl(s.photo)} onChange={(u) => set((x) => { x.photo = u.startsWith('/images/') ? u.slice('/images/'.length) : u; })} folder="services" name={s.name?.en || s.slug} shape={{ w: 1280, h: 960 }} />
              </Field>
            )}
            {style === 'art' && (
              <>
                <Field label="Цвет">
                  <div className="adm-swatches">{COLORS.map((c) => <button key={c.value} type="button" className={art.bg === c.value ? 'is-on' : ''} style={{ background: c.css }} onClick={() => set((x) => { x.art = { ...art, bg: c.value }; })} aria-label={c.label} title={c.label} />)}</div>
                </Field>
                <Field label="Главный рисунок" wide><IconPicker value={art.main} onChange={(v) => set((x) => { x.art = { ...art, main: v }; })} /></Field>
                <Field label="Маленькие рисунки" hint="До двух, рядом с главным." wide>
                  <div className="adm-icons adm-icons--multi">
                    {(['thermometer', 'bandage', 'stethoscope', 'heart-pulse', 'microscope', 'dna', 'pill', 'baby', 'hand-heart', 'syringe', 'tablets', 'activity', 'eye', 'ear', 'test-tube-diagonal']).map((n) => {
                      const on = (art.extra ?? []).includes(n);
                      return <button key={n} type="button" className={on ? 'is-on' : ''} onClick={() => set((x) => { const e = art.extra ?? []; x.art = { ...art, extra: on ? e.filter((y: string) => y !== n) : [...e, n].slice(-2) }; })} aria-label={n}><Icon name={n} size={20} /></button>;
                    })}
                  </div>
                </Field>
              </>
            )}
          </Group>
        </div>
        <aside className="adm-editor__preview">
          <div className="adm-preview__bar"><span>Так это выглядит на сайте</span><Segmented value={lang} onChange={setLang} options={LANGS.map(([l, tag]) => ({ value: l, label: tag }))} /></div>
          <div className={`mm-service adm-preview__service${!s.photo ? ` mm-service--art mm-service--${art.bg}` : ' mm-service--photo'}`}>
            {s.photo ? <Img url={photoUrl(s.photo)} /> : (
              <div className="mm-art" aria-hidden="true">
                <Icon name={art.main} className="mm-art__main" />
                {(art.extra ?? []).slice(0, 2).map((n: string, i: number) => <Icon key={n} name={n} className={`mm-art__extra mm-art__extra--${i + 1}`} />)}
                <span className="mm-plus mm-art__plus mm-art__plus--1" /><span className="mm-plus mm-art__plus mm-art__plus--2" /><span className="mm-plus mm-art__plus mm-art__plus--3" />
              </div>
            )}
            {(s.badge || s.price?.[lang]) && <div className="mm-badges">{s.badge && <span className="mm-badge mm-badge--offer">{t.promo.big} · {t.promo.sticker}</span>}{s.price?.[lang] && <span className="mm-badge mm-badge--glass">{s.price[lang]}</span>}</div>}
            <div className="mm-service__info">
              <div className="mm-service__body">
                <h3 className="mm-service__title">{s.name?.[lang] || s.name?.ru || 'Название'}</h3>
                <p className="mm-service__text">{s.desc?.[lang] || s.desc?.ru}</p>
                {docs.length > 0 && <span className="mm-service__who"><span className="mm-service__faces">{docs.slice(0, 3).map((p: any) => <Avatar key={p.slug} p={p} size={30} />)}</span>{docs.length <= 2 && <span className="mm-service__names">{docs.map((p: any) => p.short).join(', ')}</span>}</span>}
              </div>
              <span className="mm-service__go mm-glass"><Icon name="arrow-right" className="mm-icon" /></span>
            </div>
          </div>
        </aside>
      </div>
    </Sheet>
  );
}

function GroupsEditor({ onClose }: { onClose: () => void }) {
  const ws = useWS();
  const groups: any[] = ws.draft.services.groups ?? [];
  const services: any[] = ws.draft.services.services ?? [];
  return (
    <Sheet title="Группы услуг" subtitle="Порядок групп — порядок на странице «Все услуги»." onClose={onClose}
      footer={<><button type="button" className="adm-btn" onClick={() => ws.update('services', (d) => { d.groups = d.groups ?? []; d.groups.push({ id: uniqueSlug('group-' + Date.now().toString(36), groups.map((g) => g.id)), name: { en: '', ru: '', ky: '' } }); })}><Icon name="plus" />Добавить группу</button><span style={{ flex: 1 }} /><button type="button" className="adm-btn adm-btn--primary" onClick={onClose}>Готово</button></>}>
      {groups.map((g, i) => {
        const used = services.filter((s) => s.group === g.id).length;
        return (
          <Group key={g.id} title={<>Группа {i + 1}<span className="adm-group__aside"><MoveButtons index={i} count={groups.length} onMove={(a, b) => ws.update('services', (d) => move(d.groups, a, b))} /></span></>}
            footer={used ? `Услуг в группе: ${used}. Удалить можно только пустую группу.` : undefined}>
            <L3 value={g.name} onChange={(v) => ws.update('services', (d) => { d.groups[i].name = v; })} placeholder="Название группы" />
            {!used && <div style={{ padding: '0 16px 12px' }}><button type="button" className="adm-btn adm-btn--plain adm-btn--danger-text" onClick={() => ws.update('services', (d) => { d.groups.splice(i, 1); })}><Icon name="trash" />Удалить группу</button></div>}
          </Group>
        );
      })}
    </Sheet>
  );
}
