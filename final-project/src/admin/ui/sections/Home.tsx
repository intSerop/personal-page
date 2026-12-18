import { useWS } from '../workspace';
import { Avatar, Field, Group, ImageField, L3, PeoplePicker, PersonSelect, TextInput, Toggle } from '../components';
import { SectionHead, useText } from './common';

const PHOTOS = [
  { key: 'ultrasound', title: 'Кабинет УЗИ', where: 'Страница «Услуги» (плитка в шапке), «О клинике».', shape: { w: 1280, h: 960 } },
  { key: 'mobileClinic', title: 'Выездная клиника', where: '«О клинике», «Выездные клиники».', shape: { w: 1200, h: 1200 } },
  { key: 'homeVisit', title: 'Визит врача на дом', where: 'Главная (блок «Выездные клиники»), «Выездные клиники».', shape: { w: 1400, h: 1050 } },
  { key: 'checkup', title: 'Медосмотр для организаций', where: 'Страница «Организациям».', shape: { w: 1200, h: 1500 } },
];

function TextRow({ path, label, multiline = false }: { path: (string | number)[]; label: string; multiline?: boolean }) {
  const [v, set] = useText(path);
  return <Field label={label} wide><L3 value={v} onChange={set} multiline={multiline} /></Field>;
}

export default function HomeSection() {
  const ws = useWS();
  const s = ws.draft.site;
  const home = s.home ?? {};
  const people: any[] = (ws.draft.team.people ?? []).filter((p: any) => p.name && !p.hidden);
  const withPhoto = people.filter((p) => p.photo);
  const onHome = people.filter((p) => p.home);
  const setHome = (fn: (h: any) => void) => ws.update('site', (d) => { d.home = d.home ?? {}; fn(d.home); });
  return (
    <>
      <SectionHead title="Главная и фото" text="Кто на первом экране, акция и фотографии клиники на разных страницах." />

      <Group title="Первый экран главной" footer="Две карточки на красном фоне и три лица в заголовке. Если человека удалить, его место займёт следующий сотрудник с фото.">
        <Field label="Большая карточка"><PersonSelect people={withPhoto} value={home.heroFront ?? ''} onChange={(v) => setHome((h) => { h.heroFront = v; })} empty="— автоматически —" /></Field>
        <Field label="Маленькая карточка"><PersonSelect people={withPhoto} value={home.heroBack ?? ''} onChange={(v) => setHome((h) => { h.heroBack = v; })} empty="— автоматически —" /></Field>
        <Field label="Лица в заголовке" hint="Выберите троих." wide><PeoplePicker people={withPhoto} value={home.heroFaces ?? []} onChange={(v) => setHome((h) => { h.heroFaces = v; })} max={3} /></Field>
        <TextRow path={['hero', 'note']} label="Подпись со стрелкой (про большую карточку)" />
      </Group>

      <Group title="Блок «Наша команда» на главной" footer="Показываются сотрудники с отметкой «На главной странице» (раздел «Команда»), первые трое.">
        <div className="adm-row adm-row--static">
          {onHome.length ? onHome.slice(0, 3).map((p) => <span key={p.slug} className="adm-inline-person"><Avatar p={p} size={28} />{p.short || p.name}</span>) : <span className="adm-muted">Никто не отмечен: будут показаны первые трое с фото.</span>}
        </div>
      </Group>

      <Group title="Карточки в блоке Instagram" footer="Три человека на веере фото рядом с кнопкой Instagram.">
        <div style={{ padding: '12px 16px' }}><PeoplePicker people={withPhoto} value={home.instagramPeople ?? []} onChange={(v) => setHome((h) => { h.instagramPeople = v; })} max={3} /></div>
      </Group>

      <Group title="Акция в лаборатории">
        <Toggle checked={s.promo?.show !== false} onChange={(v) => ws.update('site', (d) => { d.promo = { ...(d.promo ?? {}), show: v }; })} label="Показывать акцию" hint="Красный купон на главной и на странице «Услуги»." />
        <TextRow path={['promo', 'big']} label="Скидка (крупно)" />
        <TextRow path={['promo', 'what']} label="На что" />
        <TextRow path={['promo', 'cond']} label="Условия" multiline />
        <TextRow path={['promo', 'sticker']} label="Наклейка" />
        <TextRow path={['promo', 'button']} label="Кнопка" />
      </Group>

      {PHOTOS.map((ph) => {
        const v = s.photos?.[ph.key] ?? {};
        const setPhoto = (fn: (p: any) => void) => ws.update('site', (d) => { d.photos = d.photos ?? {}; d.photos[ph.key] = typeof d.photos[ph.key] === 'object' ? d.photos[ph.key] : { src: d.photos[ph.key] ?? '' }; fn(d.photos[ph.key]); });
        const stock = /unsplash\.com/.test(v.src ?? '');
        return (
          <Group key={ph.key} title={`Фото: ${ph.title}`} footer={<>Где: {ph.where}{stock && ' Сейчас стоит фото из фотобанка — лучше заменить его настоящим фото клиники.'}</>}>
            <Field label="Фото" wide><ImageField value={v.src ?? ''} onChange={(u) => setPhoto((p) => { p.src = u; if (!/unsplash\.com/.test(u)) { p.credit = ''; p.creditUrl = ''; } })} folder="clinic" name={ph.key} shape={ph.shape} /></Field>
            <Field label="Подпись автора" hint="Если фото чужое, например «Фото: Иван Иванов». Своё фото — пусто."><TextInput value={v.credit ?? ''} onChange={(x) => setPhoto((p) => { p.credit = x; })} /></Field>
          </Group>
        );
      })}
    </>
  );
}
