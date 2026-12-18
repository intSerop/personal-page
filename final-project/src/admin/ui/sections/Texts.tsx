import { useMemo, useState } from 'react';
import { useWS } from '../workspace';
import { Group, Icon, MoveButtons, TextArea, LANGS } from '../components';
import { SectionHead, getPath, setPath } from './common';

type P = (string | number)[];
const SECTIONS: Record<string, string> = {
  hero: 'Главная: первый экран', home: 'Главная страница', promo: 'Акция −30%', faq: 'Частые вопросы', booking: 'Форма записи',
  servicesPage: 'Страница «Услуги»', doctorsPage: 'Страница «Врачи»', intlPage: 'Иностранным пациентам', orgPage: 'Организациям',
  aboutPage: 'О клинике', mobilePage: 'Выездные клиники', eduPage: 'Обучение', contactPage: 'Контакты', bookPage: 'Страница «Запись»',
  nav: 'Меню', common: 'Общие кнопки и подписи', social: 'Соцсети', footer: 'Подвал сайта', vis: 'Иллюстрации', meta: 'Google: заголовки и описания', langName: 'Название языка',
};
const WORDS: Record<string, string> = {
  title: 'заголовок', lead: 'подзаголовок', eyebrow: 'надпись над заголовком', text: 'текст', button: 'кнопка', link: 'ссылка', sub: 'подпись', label: 'подпись',
  note: 'примечание', hint: 'подсказка', name: 'название', t: 'заголовок', d: 'описание', q: 'вопрос', a: 'ответ', when: 'когда', desc: 'описание', alt: 'описание фото',
  caption: 'подпись к фото', services: 'услуги', team: 'команда', values: 'ценности', mobile: 'выездные клиники', faq: 'вопросы', book: 'запись', ig: 'Instagram',
  help: 'помощь', find: 'как найти', langs: 'языки', cta: 'призыв', steps: 'шаги', offers: 'предложения', partners: 'партнёры', story: 'история', mission: 'миссия',
  vision: 'видение', ebm: 'доказательная медицина', leaders: 'руководство', invite: 'приглашение', how: 'как это работает', photo: 'фото', home: 'главная',
  visit: 'визит', items: 'пункты', levels: 'уровни', dd: 'меню', check: 'медосмотр', pass: 'карта', err: 'ошибка', msg: 'сообщение', success: 'успех',
  open: 'открыть', again: 'снова', new: 'новая', request: 'заявка', featured: 'популярные', all: 'все', other: 'другое', slot: 'ваша организация', kind: 'тип',
  status: 'статус', heading: 'заголовок', points: 'пункты', lab: 'лаборатория', first: 'имя', last: 'фамилия', dob: 'дата рождения', phone: 'телефон', reason: 'причина',
  doctor: 'врач', doctors: 'врачи', any: 'любой', submit: 'отправить', summary: 'итог', reception: 'регистратура', for: 'для', bio: 'о себе', with: 'с', ask: 'спросить',
  whats: 'WhatsApp', app: '', map: 'карта', regions: 'регионы', trips: 'поездки', clinic: 'клиника', bishkek: 'Бишкек', who: 'кто', count: 'количество', spot: 'карточка',
  speak: 'говорит', pyramid: 'пирамида', up: 'вверх', mosaic: 'мозаика', bento: 'плитки', in: 'в', specialists: 'специалисты', languages: 'языки', checkups: 'медосмотры',
  ticker: 'бегущая строка', seal: 'печать', mercy: 'MercyMed', skip: 'пропустить', write: 'написать', directions: 'маршрут', address: 'адрес', hours: 'часы работы',
  call: 'звонок', meet: 'познакомиться', more: 'подробнее', learn: 'узнать', before: 'начало', after: 'конец', rest: 'продолжение', m: 'М', kicker: 'надпись',
  big: 'крупно', what: 'на что', cond: 'условия', sticker: 'наклейка', also: 'также', instagram: 'Instagram', whatsapp: 'WhatsApp', rights: 'права', tagline: 'описание',
  patients: 'пациентам', live: 'онлайн', adult: 'взрослый', child: 'ребёнок', pregnancy: 'беременность', optional: 'необязательно', or: 'или', ph: 'пример', clear: 'убрать',
  preview: 'превью', typing: 'печатает', today: 'сегодня', message: 'сообщение', channels: 'каналы', story_: 'история', suffix: 'окончание', desc_: 'описание',
};
const humanize = (key: string | number) => {
  if (typeof key === 'number') return `№${key + 1}`;
  const tokens = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_]+/).map((w) => w.toLowerCase());
  const out = tokens.map((w) => WORDS[w] ?? w).filter(Boolean).join(' · ');
  return out.charAt(0).toUpperCase() + out.slice(1);
};

// Texts that need a word of explanation
const HINTS: Record<string, string> = {
  'hero.before': 'Заголовок главной собирается из частей: начало + буква «М» (логотип) + продолжение + конец. Начало может быть пустым.',
  'hero.mRest': 'Слово после буквы «М»-логотипа: «едицина» даёт «Медицина».',
  'hero.after': 'Конец заголовка, после него идут три лица.',
  'hero.note': 'Рукописная подпись со стрелкой на красной карточке.',
  'meta.suffix': 'Дописывается к названию каждой страницы во вкладке браузера и в Google.',
  'common.sealText': 'Текст по кругу на печати. Длина примерно как сейчас.',
  'vis.who.count': '{n} заменяется числом.',
  'langName': 'Название языка на этом языке.',
};

interface Leaf { path: P; en: string }
function leaves(node: any, path: P = []): Leaf[] {
  if (typeof node === 'string') return [{ path, en: node }];
  if (Array.isArray(node)) return node.flatMap((x, i) => leaves(x, [...path, i]));
  if (node && typeof node === 'object') return Object.keys(node).flatMap((k) => leaves(node[k], [...path, k]));
  return [];
}

export default function TextsSection() {
  const ws = useWS();
  const en = ws.draft.en;
  const keys = Object.keys(en).sort((a, b) => Object.keys(SECTIONS).indexOf(a) - Object.keys(SECTIONS).indexOf(b));
  const [current, setCurrent] = useState(keys[0] ?? 'hero');
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const found = useMemo(() => {
    if (query.length < 2) return [];
    return leaves(en).filter((l) => (['ky', 'ru', 'en'] as const).some((lang) => String(getPath(ws.draft[lang], l.path) ?? '').toLowerCase().includes(query))).slice(0, 60);
  }, [query, ws.draft]);

  return (
    <>
      <SectionHead title="Тексты сайта" text={<>Все надписи на трёх языках. Найдите текст, который видите на сайте, и измените его. Слова внутри <code>&lt;em&gt;…&lt;/em&gt;</code> выделяются красным.</>} />
      <div className="adm-texts">
        <nav className="adm-texts__nav" aria-label="Разделы текстов">
          <label className="adm-search"><Icon name="search" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по текстам" /></label>
          {keys.map((k) => (
            <button key={k} type="button" className={!query && current === k ? 'is-on' : ''} onClick={() => { setQ(''); setCurrent(k); }}>
              {SECTIONS[k] ?? humanize(k)}<span>{leaves(en[k]).length}</span>
            </button>
          ))}
        </nav>
        <div className="adm-texts__body">
          {query.length >= 2 ? (
            <>
              <p className="adm-muted">{found.length ? `Найдено: ${found.length}${found.length === 60 ? ' (показаны первые 60)' : ''}` : 'Ничего не найдено.'}</p>
              <Group>{found.map((l) => <TextLeaf key={l.path.join('.')} path={l.path} showWhere />)}</Group>
            </>
          ) : (
            <Node path={[current]} node={en[current]} title={SECTIONS[current] ?? humanize(current)} />
          )}
        </div>
      </div>
    </>
  );
}

function Node({ path, node, title }: { path: P; node: any; title: string }) {
  if (typeof node === 'string') return <Group title={title}><TextLeaf path={path} /></Group>;
  if (Array.isArray(node)) return <ListNode path={path} node={node} title={title} />;
  const strings = Object.keys(node).filter((k) => typeof node[k] === 'string');
  const nested = Object.keys(node).filter((k) => typeof node[k] !== 'string');
  return (
    <>
      {strings.length > 0 && <Group title={title}>{strings.map((k) => <TextLeaf key={k} path={[...path, k]} />)}</Group>}
      {nested.map((k) => <Node key={k} path={[...path, k]} node={node[k]} title={`${title} · ${humanize(k)}`} />)}
    </>
  );
}

/** A list (questions, steps, levels): items can be added, removed and reordered, in all three languages at once. */
function ListNode({ path, node, title }: { path: P; node: any[]; title: string }) {
  const ws = useWS();
  const blank = (x: any): any => (typeof x === 'string' ? '' : Array.isArray(x) ? [] : Object.fromEntries(Object.keys(x ?? {}).map((k) => [k, blank(x[k])])));
  const all = (fn: (list: any[]) => void) => { for (const l of ['ky', 'ru', 'en'] as const) ws.update(l, (d) => { const list = getPath(d, path); if (Array.isArray(list)) fn(list); else { const fresh: any[] = []; fn(fresh); setPath(d, path, fresh); } }); };
  const len = node.length;
  return (
    <div className="adm-list">
      <h3 className="adm-group__title">{title}</h3>
      {node.map((item, i) => (
        <Group key={i} title={<>{typeof item === 'string' ? `Пункт ${i + 1}` : `№${i + 1}`}<span className="adm-group__aside">
          <MoveButtons index={i} count={len} onMove={(a, b) => all((list) => { if (b < 0 || b >= list.length) return; const [x] = list.splice(a, 1); list.splice(b, 0, x); })} />
          {len > 1 && <button type="button" className="adm-iconbtn adm-iconbtn--sm" onClick={() => all((list) => { list.splice(i, 1); })} aria-label="Удалить пункт"><Icon name="trash" size={15} /></button>}
        </span></>}>
          {typeof item === 'string' ? <TextLeaf path={[...path, i]} bare /> : Object.keys(item).map((k) => typeof item[k] === 'string' ? <TextLeaf key={k} path={[...path, i, k]} /> : null)}
        </Group>
      ))}
      <button type="button" className="adm-btn adm-btn--plain adm-list__add" onClick={() => all((list) => { list.push(blank(node[0] ?? '')); })}><Icon name="plus" />Добавить пункт</button>
    </div>
  );
}

function TextLeaf({ path, showWhere = false, bare = false }: { path: P; showWhere?: boolean; bare?: boolean }) {
  const ws = useWS();
  const values = { ky: getPath(ws.draft.ky, path) ?? '', ru: getPath(ws.draft.ru, path) ?? '', en: getPath(ws.draft.en, path) ?? '' };
  const long = Math.max(...Object.values(values).map((v) => String(v).length)) > 70;
  const label = path.filter((x) => typeof x === 'string').slice(-1)[0] as string;
  const where = showWhere ? `${SECTIONS[path[0] as string] ?? humanize(path[0])} · ` : '';
  const hasEm = Object.values(values).some((v) => String(v).includes('<em>'));
  const hint = HINTS[path.join('.')];
  return (
    <div className="adm-text">
      {!bare && <div className="adm-text__label">{where}{humanize(label)}{typeof path[path.length - 2] === 'number' ? ` ${humanize(path[path.length - 2])}` : ''}{hasEm && <small> · красным: текст в &lt;em&gt;</small>}</div>}
      {hint && <p className="adm-field__hint">{hint}</p>}
      <div className="adm-text__langs">
        {LANGS.map(([l, tag]) => (
          <label key={l} className="adm-l3__row">
            <span className="adm-l3__tag">{tag}</span>
            {long
              ? <TextArea value={String(values[l])} onChange={(v) => ws.update(l, (d) => setPath(d, path, v))} />
              : <input className="adm-input" lang={l} value={String(values[l])} onChange={(e) => ws.update(l, (d) => setPath(d, path, e.target.value))} />}
          </label>
        ))}
      </div>
    </div>
  );
}
