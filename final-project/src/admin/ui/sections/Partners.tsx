import { useState } from 'react';
import { useWS } from '../workspace';
import { DeleteButton, Empty, Field, Group, Icon, ImageField, Img, L3, MoveButtons, Segmented, Select, Sheet, TextInput, Toggle, move, useDragSort, LANGS } from '../components';
import { slugify } from '../image';
import { SectionHead } from './common';
import { uniqueSlug } from './Team';

export const KINDS = [
  { value: 'university', label: 'Университет', icon: 'graduation-cap' },
  { value: 'lab', label: 'Лаборатория', icon: 'flask-conical' },
  { value: 'school', label: 'Школа', icon: 'school' },
  { value: 'kindergarten', label: 'Детский сад', icon: 'baby' },
  { value: 'hospital', label: 'Больница / медцентр', icon: 'hospital' },
  { value: 'company', label: 'Компания', icon: 'building-2' },
  { value: 'embassy', label: 'Посольство', icon: 'globe' },
];
const STATUSES = [
  { value: 'partner', label: 'Партнёр', hint: 'Подтверждённый партнёр. Без пометки на сайте.' },
  { value: 'toConfirm', label: 'Детали уточняются', hint: 'Партнёрство согласовывается. На карточке пометка «Детали уточняются».' },
  { value: 'example', label: 'Пример', hint: 'Не подтверждённый партнёр, только пример. Пометка «Пример · не подтверждено».' },
  { value: 'placeholder', label: 'Заглушка', hint: 'Общая карточка без конкретной организации.' },
];
const fresh = new Set<string>();

export default function PartnersSection() {
  const ws = useWS();
  const list: any[] = ws.draft.partners.partners ?? [];
  const [edit, setEdit] = useState<string | null>(null);
  const onMove = (a: number, b: number) => ws.update('partners', (d) => move(d.partners, a, b));
  const drag = useDragSort(onMove);
  const add = () => {
    const slug = uniqueSlug('new-partner-' + Date.now().toString(36), list.map((x) => x.slug));
    fresh.add(slug);
    ws.update('partners', (d) => { d.partners = d.partners ?? []; d.partners.push({ slug, kind: 'company', status: 'partner', name: { en: '', ru: '', ky: '' }, short: '', about: { en: '', ru: '', ky: '' }, url: '', emblem: '', hidden: false }); });
    setEdit(slug);
  };
  return (
    <>
      <SectionHead title="Партнёры" text="Организации на странице «Организациям», в этом порядке. Перетащите карточку, чтобы изменить порядок."
        action={<button type="button" className="adm-btn adm-btn--primary" onClick={add}><Icon name="plus" />Добавить партнёра</button>} />
      {list.length === 0 && <Empty icon="building-2" title="Пока нет партнёров" />}
      <div className="adm-cards adm-cards--wide">
        {list.map((x, i) => {
          const kind = KINDS.find((k) => k.value === x.kind);
          return (
            <article key={x.slug} className={`adm-card adm-card--row${x.hidden ? ' is-muted' : ''}`} {...drag(i)} onClick={() => setEdit(x.slug)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setEdit(x.slug)}>
              <span className="adm-logo">{x.emblem ? <Img url={x.emblem} /> : <Icon name={kind?.icon ?? 'building-2'} size={22} />}</span>
              <div className="adm-card__body">
                <strong>{x.name?.ru || x.name?.en || 'Без названия'}{x.short ? ` · ${x.short}` : ''}</strong>
                <span>{kind?.label ?? x.kind}</span>
                <span className="adm-badges">
                  <i className={`adm-badge${x.status === 'partner' ? ' adm-badge--green' : x.status === 'toConfirm' ? ' adm-badge--warn' : ' adm-badge--grey'}`}>{STATUSES.find((s) => s.value === x.status)?.label ?? x.status}</i>
                  {x.hidden && <i className="adm-badge adm-badge--grey"><Icon name="eye-off" size={12} />Скрыт</i>}
                </span>
              </div>
              <span className="adm-card__grip" aria-hidden="true"><Icon name="grip" /></span>
              <MoveButtons index={i} count={list.length} onMove={onMove} />
            </article>
          );
        })}
      </div>
      {edit && list.some((x) => x.slug === edit) && <PartnerEditor slug={edit} onSlug={setEdit} onClose={() => setEdit(null)} />}
    </>
  );
}

function PartnerEditor({ slug, onSlug, onClose }: { slug: string; onSlug: (s: string) => void; onClose: () => void }) {
  const ws = useWS();
  const list: any[] = ws.draft.partners.partners;
  const x = list.find((y) => y.slug === slug);
  const [lang, setLang] = useState<'ky' | 'ru' | 'en'>('ru');
  if (!x) return null;
  const set = (fn: (y: any) => void) => ws.update('partners', (d) => { const y = d.partners.find((z: any) => z.slug === slug); if (y) fn(y); });
  const setName = (v: Record<string, string>) => {
    if (fresh.has(slug)) {
      const next = uniqueSlug(slugify(v.en || v.ru || v.ky || '') || slug, list.map((y) => y.slug), slug);
      if (next && next !== slug) { fresh.delete(slug); fresh.add(next); ws.update('partners', (d) => { const y = d.partners.find((z: any) => z.slug === slug); if (y) { y.name = v; y.slug = next; } }); onSlug(next); return; }
    }
    set((y) => { y.name = v; });
  };
  const t = ws.draft[lang].orgPage.partners;
  const kind = KINDS.find((k) => k.value === x.kind);
  return (
    <Sheet title={x.name?.ru || 'Новый партнёр'} onClose={onClose} wide
      footer={<><DeleteButton what="партнёра" onConfirm={() => { ws.update('partners', (d) => { d.partners = d.partners.filter((y: any) => y.slug !== slug); }); onClose(); }} /><span style={{ flex: 1 }} /><button type="button" className="adm-btn adm-btn--primary" onClick={onClose}>Готово</button></>}>
      <div className="adm-editor">
        <div className="adm-editor__form">
          <Group title="Название"><L3 value={x.name} onChange={setName} placeholder="Название организации" /></Group>
          <Group>
            <Field label="Сокращение" hint="Необязательно, например AUCA."><TextInput value={x.short ?? ''} onChange={(v) => set((y) => { y.short = v; })} /></Field>
            <Field label="Тип"><Select value={x.kind} onChange={(v) => set((y) => { y.kind = v; })} options={KINDS.map((k) => ({ value: k.value, label: k.label }))} /></Field>
            <Field label="Статус" hint={STATUSES.find((s) => s.value === x.status)?.hint}><Select value={x.status} onChange={(v) => set((y) => { y.status = v; })} options={STATUSES.map((s) => ({ value: s.value, label: s.label }))} /></Field>
            <Field label="Сайт" hint="Ссылка «Сайт» на карточке. Пусто — без ссылки."><TextInput value={x.url ?? ''} onChange={(v) => set((y) => { y.url = v.trim(); })} placeholder="https://" type="url" mono /></Field>
          </Group>
          <Group title="Логотип" footer="Квадратный знак без текста лучше всего. Прозрачный фон (PNG) сохраняется.">
            <Field label="Файл" wide><ImageField value={x.emblem ?? ''} onChange={(u) => set((y) => { y.emblem = u; })} folder="partners" name={x.name?.en || x.slug} shape={{ w: 256, h: 256, type: 'image/png', fit: true }} /></Field>
          </Group>
          <Group title="О партнёрстве" footer="Одно-два предложения: чем вы помогаете друг другу."><L3 multiline value={x.about} onChange={(v) => set((y) => { y.about = v; })} /></Group>
          <Group><Toggle checked={!!x.hidden} onChange={(v) => set((y) => { y.hidden = v; })} label="Скрыть с сайта" /></Group>
        </div>
        <aside className="adm-editor__preview">
          <div className="adm-preview__bar"><span>Так это выглядит на сайте</span><Segmented value={lang} onChange={setLang} options={LANGS.map(([l, tag]) => ({ value: l, label: tag }))} /></div>
          <div className={`mm-pcard mm-pcard--${x.status} adm-preview__pcard`}>
            <div className="mm-pcard__top">
              <span className="mm-pcard__medal">{x.emblem ? <Img url={x.emblem} /> : <Icon name={kind?.icon ?? 'building-2'} size={30} />}</span>
              {x.status !== 'partner' && <span className={`mm-pcard__status is-${x.status}`}>{t.status[x.status] ?? ''}</span>}
            </div>
            <p className="mm-pcard__kind">{t.kind[x.kind] ?? ''}</p>
            <h3 className="mm-pcard__name">{x.name?.[lang] || x.name?.ru || 'Название'}{x.short && <span> · {x.short}</span>}</h3>
            <p className="mm-pcard__about">{x.about?.[lang] || x.about?.ru}</p>
            {x.url && <span className="mm-pcard__link">{t.visit}<Icon name="arrow-right" size={16} /></span>}
          </div>
        </aside>
      </div>
    </Sheet>
  );
}
