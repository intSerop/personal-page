import { useWS } from '../workspace';
import { Field, Group, Icon, L3, TextInput } from '../components';
import { SectionHead } from './common';

const digits = (v: string) => v.replace(/\D/g, '');
function prettyKg(d: string) {
  // 996770231813 -> +996 770 231 813
  if (d.length === 12 && d.startsWith('996')) return `+996 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}`;
  return d ? `+${d}` : '';
}

export default function ContactsSection() {
  const ws = useWS();
  const s = ws.draft.site;
  const set = (fn: (x: any) => void) => ws.update('site', fn);
  const wa = digits(s.whatsappNumber ?? '');
  const waOk = wa.length >= 10 && wa.length <= 15;
  return (
    <>
      <SectionHead title="Контакты" text="Номер WhatsApp, телефон, адрес и часы работы. Используются на всех страницах, в форме записи и в подвале сайта." />
      <Group title="WhatsApp" footer="На этот номер приходят все заявки на запись. Только цифры с кодом страны, без «+», например 996770231813.">
        <Field label="Номер WhatsApp" hint={waOk ? <>Будет показан как {prettyKg(wa)}. <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener">Проверить <Icon name="external" size={12} /></a></> : <span className="adm-error">Номер выглядит неполным.</span>}>
          <TextInput value={s.whatsappNumber ?? ''} onChange={(v) => set((x) => { x.whatsappNumber = digits(v); })} inputMode="numeric" mono placeholder="996XXXXXXXXX" />
        </Field>
      </Group>
      <Group title="Телефон" footer="Оставьте пустым, если звонки не принимаются: кнопки «Позвонить» исчезнут с сайта.">
        <Field label="Номер для звонков" hint="Как показывать на сайте, например +996 770 23 18 13."><TextInput value={s.phoneDisplay ?? ''} onChange={(v) => set((x) => { x.phoneDisplay = v; })} placeholder="+996 …" type="tel" /></Field>
      </Group>
      <Group title="Instagram">
        <Field label="Имя аккаунта" hint="Без @."><TextInput value={s.instagramHandle ?? ''} onChange={(v) => set((x) => { const h = v.replace(/^@/, '').trim(); x.instagramHandle = h; if (!x.instagramUrl || /instagram\.com\/[^/]*\/?$/.test(x.instagramUrl)) x.instagramUrl = h ? `https://www.instagram.com/${h}/` : ''; })} mono /></Field>
        <Field label="Ссылка" hint="Заполняется сама из имени аккаунта. Пусто — блок Instagram на главной скрывается."><TextInput value={s.instagramUrl ?? ''} onChange={(v) => set((x) => { x.instagramUrl = v.trim(); })} type="url" mono /></Field>
      </Group>
      <Group title="Адрес и карта">
        <Field label="Адрес" wide><L3 value={s.address} onChange={(v) => set((x) => { x.address = v; })} placeholder="мкр. Тунгуч, рядом с Ayu Grand, Бишкек" /></Field>
        <Field label="Ссылка на 2ГИС" hint="Кнопка «Как добраться»."><TextInput value={s.map2gisUrl ?? ''} onChange={(v) => set((x) => { x.map2gisUrl = v.trim(); })} type="url" mono /></Field>
        <Field label="Ссылка на Google Maps"><TextInput value={s.googleMapsUrl ?? ''} onChange={(v) => set((x) => { x.googleMapsUrl = v.trim(); })} type="url" mono /></Field>
      </Group>
      <Group title="Часы работы" footer="Например «Пн–Сб 9:00–18:00». Пусто — строка не показывается.">
        <L3 value={s.hours} onChange={(v) => set((x) => { x.hours = v; })} placeholder="Пн–Сб 9:00–18:00" />
      </Group>
      <Group title="Эл. почта" footer="Необязательно. Если указать, появится в подвале и на странице «Контакты».">
        <Field label="Адрес почты"><TextInput value={s.email ?? ''} onChange={(v) => set((x) => { x.email = v.trim(); x.emailTODO = false; })} type="email" mono placeholder="info@mercymed.kg" /></Field>
      </Group>
    </>
  );
}
