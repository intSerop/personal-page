// Building blocks of the admin panel, styled like macOS / iOS settings (admin.css).
import { useEffect, useId, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react';
import { icons as siteIcons } from '../../components/icons';
import { useWS } from './workspace';
import { fileName, loadImage, readFile, renderCrop, renderFit, type Crop } from './image';
import { api } from './api';

// ---------- Icons ----------
const extra: Record<string, string> = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  grip: '<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',
  up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  zoom: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
};
export function Icon({ name, size = 18, className = 'adm-icon' }: { name: string; size?: number; className?: string }) {
  const body = extra[name] ?? siteIcons[name] ?? '';
  const filled = name === 'whatsapp' || name === 'instagram';
  return filled
    ? <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" dangerouslySetInnerHTML={{ __html: body }} />
    : <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: body }} />;
}
export const ART_ICONS = Object.keys(siteIcons).filter((n) => !['arrow-right', 'chevron-down', 'chevron-right', 'menu', 'whatsapp', 'instagram', 'x', 'check'].includes(n));

// ---------- Layout pieces ----------
export function Group({ title, footer, children }: { title?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="adm-group">
      {title && <h3 className="adm-group__title">{title}</h3>}
      <div className="adm-group__card">{children}</div>
      {footer && <p className="adm-group__foot">{footer}</p>}
    </section>
  );
}

export function Field({ label, hint, children, wide = false }: { label: ReactNode; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`adm-field${wide ? ' adm-field--wide' : ''}`}>
      <div className="adm-field__label">{label}</div>
      <div className="adm-field__control">{children}{hint && <p className="adm-field__hint">{hint}</p>}</div>
    </div>
  );
}

export function TextInput({ value, onChange, placeholder, type = 'text', mono = false, ...rest }: { value: string; onChange: (v: string) => void; placeholder?: string; type?: string; mono?: boolean; [k: string]: unknown }) {
  return <input className={`adm-input${mono ? ' adm-input--mono' : ''}`} type={type} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

export function TextArea({ value, onChange, placeholder, rows = 2, id }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; id?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } }, [value]);
  return <textarea ref={ref} id={id} className="adm-input adm-textarea" rows={rows} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

export const LANGS = [['ky', 'KG'], ['ru', 'RU'], ['en', 'EN']] as const;

/** One text in Kyrgyz, Russian and English. */
export function L3({ value, onChange, multiline = false, placeholder }: { value: Record<string, string> | undefined; onChange: (v: Record<string, string>) => void; multiline?: boolean; placeholder?: string }) {
  const v = value ?? {};
  return (
    <div className="adm-l3">
      {LANGS.map(([l, tag]) => (
        <label key={l} className="adm-l3__row">
          <span className="adm-l3__tag" title={l === 'ky' ? 'Кыргызча' : l === 'ru' ? 'Русский' : 'English'}>{tag}</span>
          {multiline
            ? <TextArea value={v[l] ?? ''} onChange={(x) => onChange({ ...v, [l]: x })} placeholder={placeholder} />
            : <input className="adm-input" value={v[l] ?? ''} placeholder={placeholder} onChange={(e) => onChange({ ...v, [l]: e.target.value })} lang={l} />}
        </label>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  const id = useId();
  return (
    <div className="adm-toggle">
      <label htmlFor={id} className="adm-toggle__text"><span>{label}</span>{hint && <small>{hint}</small>}</label>
      <button id={id} type="button" role="switch" aria-checked={checked} className={`adm-switch${checked ? ' is-on' : ''}`} onClick={() => onChange(!checked)}><i /></button>
    </div>
  );
}

export function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select className="adm-input adm-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="adm-seg" role="radiogroup">
      {options.map((o) => <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? 'is-on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

// ---------- Sheet (slides in from the right) and dialogs ----------
export function Sheet({ title, subtitle, onClose, children, footer, wide = false }: { title: ReactNode; subtitle?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    document.body.classList.add('adm-locked');
    return () => { window.removeEventListener('keydown', k); document.body.classList.remove('adm-locked'); };
  }, [onClose]);
  return (
    <div className="adm-sheet" role="dialog" aria-modal="true">
      <div className="adm-sheet__scrim" onClick={onClose} />
      <div className={`adm-sheet__panel${wide ? ' adm-sheet__panel--wide' : ''}`}>
        <header className="adm-sheet__head">
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button type="button" className="adm-iconbtn" onClick={onClose} aria-label="Закрыть"><Icon name="x" /></button>
        </header>
        <div className="adm-sheet__body">{children}</div>
        {footer && <footer className="adm-sheet__foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function Dialog({ title, children, actions, onClose }: { title: ReactNode; children?: ReactNode; actions: ReactNode; onClose: () => void }) {
  useEffect(() => {
    // Escape closes only this dialog, not the sheet behind it
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return (
    <div className="adm-dialog" role="alertdialog" aria-modal="true">
      <div className="adm-dialog__scrim" onClick={onClose} />
      <div className="adm-dialog__box">
        <h2>{title}</h2>
        {children && <div className="adm-dialog__text">{children}</div>}
        <div className="adm-dialog__actions">{actions}</div>
      </div>
    </div>
  );
}

/** "Delete" that asks first. */
export function DeleteButton({ what, onConfirm, label = 'Удалить' }: { what: string; onConfirm: () => void; label?: string }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <button type="button" className="adm-btn adm-btn--danger" onClick={() => setAsk(true)}><Icon name="trash" />{label}</button>
      {ask && (
        <Dialog title={`Удалить ${what}?`} onClose={() => setAsk(false)} actions={<>
          <button type="button" className="adm-btn" onClick={() => setAsk(false)}>Отмена</button>
          <button type="button" className="adm-btn adm-btn--danger-solid" onClick={() => { setAsk(false); onConfirm(); }}>Удалить</button>
        </>}>
          Это исчезнет с сайта после публикации. До публикации всё можно вернуть кнопкой «Отменить изменения».
        </Dialog>
      )}
    </>
  );
}

// ---------- Reordering ----------
export function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length || from === to) return;
  const [x] = list.splice(from, 1);
  list.splice(to, 0, x);
}

/** Up/down buttons plus drag and drop for a list of cards. */
export function useDragSort(onMove: (from: number, to: number) => void) {
  const from = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const props = (i: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => { from.current = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
    onDragOver: (e: React.DragEvent) => { if (from.current !== null) { e.preventDefault(); setOver(i); } },
    onDragLeave: () => setOver((o) => (o === i ? null : o)),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); if (from.current !== null && from.current !== i) onMove(from.current, i); from.current = null; setOver(null); },
    onDragEnd: () => { from.current = null; setOver(null); },
    'data-over': over === i ? 'true' : undefined,
  });
  return props;
}

export function MoveButtons({ index, count, onMove }: { index: number; count: number; onMove: (from: number, to: number) => void }) {
  return (
    <span className="adm-move">
      <button type="button" className="adm-iconbtn adm-iconbtn--sm" disabled={index === 0} onClick={(e) => { e.stopPropagation(); onMove(index, index - 1); }} aria-label="Выше"><Icon name="up" size={15} /></button>
      <button type="button" className="adm-iconbtn adm-iconbtn--sm" disabled={index === count - 1} onClick={(e) => { e.stopPropagation(); onMove(index, index + 1); }} aria-label="Ниже"><Icon name="down" size={15} /></button>
    </span>
  );
}

// ---------- Photos ----------
/** Shows a site image; for a photo just published (not yet on the live site) it falls back to the copy in the repository. */
export function Img({ url, alt = '', className, style }: { url: string; alt?: string; className?: string; style?: React.CSSProperties }) {
  const ws = useWS();
  const resolved = ws.src(url);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [resolved]);
  const [dead, setDead] = useState(false);
  useEffect(() => setDead(false), [resolved]);
  if (!resolved) return null;
  const canProxy = resolved.startsWith('/images/');
  if (dead || (failed && !canProxy)) return <span className={`adm-img-missing ${className ?? ''}`} style={style}><Icon name="image" size={18} />Фото не загрузилось</span>;
  return <img className={className} style={style} alt={alt} src={failed && canProxy ? api.imageUrl(resolved) : resolved} onError={() => (failed ? setDead(true) : setFailed(true))} />;
}

interface Shape { w: number; h: number; type?: 'image/jpeg' | 'image/png'; fit?: boolean }

/**
 * Choosing a photo: upload one (then crop it to the shape the site uses), pick one already on the site, or remove it.
 * `folder` is where uploads go (public/images/<folder>); the value is the image's address on the site.
 */
export function ImageField({ value, onChange, folder, shape, name, allowRemove = true, round = false }: {
  value: string; onChange: (url: string) => void; folder: string; shape: Shape; name: string; allowRemove?: boolean; round?: boolean;
}) {
  const ws = useWS();
  const input = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<{ src: string; img: HTMLImageElement } | null>(null);
  const [gallery, setGallery] = useState(false);
  const [error, setError] = useState('');

  const pick = async (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (!/^image\//.test(file.type)) { setError('Это не изображение.'); return; }
    if (file.size > 25_000_000) { setError('Файл слишком большой (больше 25 МБ).'); return; }
    try {
      const src = await readFile(file);
      const img = await loadImage(src);
      if (shape.fit) { save(renderFit(img, Math.max(shape.w, shape.h), shape.type ?? 'image/png')); return; }
      setCrop({ src, img });
    } catch (e) { setError((e as Error).message); }
  };

  const save = (dataUrl: string) => {
    const ext = dataUrl.startsWith('data:image/png') ? 'png' : 'jpg';
    const url = ws.addUpload(`public/images/${folder}/${fileName(name, ext)}`, dataUrl);
    onChange(url);
    setCrop(null);
  };

  const ratio = `${shape.w} / ${shape.h}`;
  return (
    <div className="adm-image">
      <div className={`adm-image__frame${round ? ' adm-image__frame--round' : ''}${shape.fit ? ' adm-image__frame--fit' : ''}`} style={{ aspectRatio: ratio }}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0]); }}>
        {value ? <Img url={value} /> : <span className="adm-image__empty"><Icon name="image" size={26} />Нет фото</span>}
      </div>
      <div className="adm-image__actions">
        <button type="button" className="adm-btn" onClick={() => input.current?.click()}><Icon name="upload" />{value ? 'Заменить' : 'Загрузить'}</button>
        <button type="button" className="adm-btn adm-btn--plain" onClick={() => setGallery(true)}>Выбрать из загруженных</button>
        {allowRemove && value && <button type="button" className="adm-btn adm-btn--plain adm-btn--danger-text" onClick={() => onChange('')}>Убрать</button>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        <p className="adm-field__hint">Можно перетащить файл на рамку. Фото уменьшится и обрежется под сайт автоматически.</p>
        {error && <p className="adm-error">{error}</p>}
      </div>
      {crop && <Cropper img={crop.img} src={crop.src} shape={shape} round={round} onCancel={() => setCrop(null)} onDone={save} />}
      {gallery && <Gallery folder={folder} onClose={() => setGallery(false)} onPick={(u) => { onChange(u); setGallery(false); }} />}
    </div>
  );
}

function Cropper({ img, src, shape, round, onCancel, onDone }: { img: HTMLImageElement; src: string; shape: Shape; round: boolean; onCancel: () => void; onDone: (dataUrl: string) => void }) {
  const [c, setC] = useState<Crop>({ x: 0.5, y: 0.4, zoom: 1 });
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; c: Crop } | null>(null);
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const fw = 320, fh = (320 * shape.h) / shape.w;
  const cover = Math.max(fw / iw, fh / ih);
  const scale = cover * c.zoom;
  const dw = iw * scale, dh = ih * scale;
  // keep the frame covered: clamp the centre
  const clamp = (v: Crop): Crop => {
    const s = cover * v.zoom;
    const hx = fw / (2 * iw * s), hy = fh / (2 * ih * s);
    return { zoom: v.zoom, x: Math.min(Math.max(v.x, hx), 1 - hx), y: Math.min(Math.max(v.y, hy), 1 - hy) };
  };
  const cc = clamp(c);
  const left = fw / 2 - cc.x * dw, top = fh / 2 - cc.y * dh;
  const down = (e: RPointerEvent) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, c: cc }; };
  const moveP = (e: RPointerEvent) => {
    const d = drag.current; if (!d) return;
    setC(clamp({ ...d.c, x: d.c.x - (e.clientX - d.x) / dw, y: d.c.y - (e.clientY - d.y) / dh }));
  };
  const small = Math.min(iw / shape.w, ih / shape.h) < 0.6;
  return (
    <Dialog title="Кадрирование" onClose={onCancel} actions={<>
      <button type="button" className="adm-btn" onClick={onCancel}>Отмена</button>
      <button type="button" className="adm-btn adm-btn--primary" onClick={() => onDone(renderCrop(img, cc, shape.w, shape.h, shape.type ?? 'image/jpeg'))}>Готово</button>
    </>}>
      <p>Перетащите фото, чтобы лицо было в верхней части рамки. Колёсиком или ползунком можно приблизить.</p>
      <div ref={frame} className={`adm-crop${round ? ' adm-crop--round' : ''}`} style={{ width: fw, height: fh }}
        onPointerDown={down} onPointerMove={moveP} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => setC(clamp({ ...cc, zoom: Math.min(4, Math.max(1, cc.zoom * (e.deltaY < 0 ? 1.08 : 0.93))) }))}>
        <img src={src} alt="" draggable={false} style={{ width: dw, height: dh, left, top }} />
        <span className="adm-crop__guide" aria-hidden="true" />
      </div>
      <label className="adm-crop__zoom"><Icon name="zoom" /><input type="range" min="1" max="4" step="0.01" value={cc.zoom} onChange={(e) => setC(clamp({ ...cc, zoom: Number(e.target.value) }))} /></label>
      {small && <p className="adm-warn">Фото маленькое ({iw}×{ih}), на сайте может выглядеть нечётко. Лучше загрузить оригинал большего размера.</p>}
    </Dialog>
  );
}

function Gallery({ folder, onClose, onPick }: { folder: string; onClose: () => void; onPick: (url: string) => void }) {
  const ws = useWS();
  const [all, setAll] = useState(false);
  const pending = Object.keys(ws.uploads).map((p) => '/' + p.replace(/^public\//, ''));
  const list = [...new Set([...pending, ...ws.images])].filter((u) => all || u.startsWith(`/images/${folder}/`)).filter((u) => !u.endsWith('.svg'));
  return (
    <Dialog title="Фото на сайте" onClose={onClose} actions={<button type="button" className="adm-btn" onClick={onClose}>Закрыть</button>}>
      <Segmented value={all ? 'all' : 'here'} onChange={(v) => setAll(v === 'all')} options={[{ value: 'here', label: 'Этот раздел' }, { value: 'all', label: 'Все фото' }]} />
      <div className="adm-gallery">
        {list.length === 0 && <p className="adm-field__hint">Здесь пока нет фото.</p>}
        {list.map((u) => <button key={u} type="button" onClick={() => onPick(u)} title={u.split('/').pop()}><Img url={u} /></button>)}
      </div>
    </Dialog>
  );
}

// ---------- Picking people and icons ----------
export interface PersonLite { slug: string; name: string; short?: string; photo?: string; role?: Record<string, string> }
export const personPhoto = (p: PersonLite) => (p.photo ? (p.photo.startsWith('/') || /^https?:/.test(p.photo) ? p.photo : `/images/team/${p.photo}`) : '');
export const initialsOf = (name: string) => name.replace(/^(Dr|Др)\.?\s*/i, '').split(/[\s-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

export function Avatar({ p, size = 32 }: { p: PersonLite; size?: number }) {
  const url = personPhoto(p);
  return url
    ? <Img url={url} className="adm-avatar" style={{ width: size, height: size }} />
    : <span className="adm-avatar adm-avatar--init" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initialsOf(p.name)}</span>;
}

export function PeoplePicker({ people, value, onChange, max }: { people: PersonLite[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const set = new Set(value);
  return (
    <div className="adm-people">
      {people.map((p) => {
        const on = set.has(p.slug);
        const full = !on && max !== undefined && value.length >= max;
        return (
          <button key={p.slug} type="button" className={`adm-person${on ? ' is-on' : ''}`} disabled={full}
            onClick={() => onChange(on ? value.filter((s) => s !== p.slug) : [...value, p.slug])}>
            <Avatar p={p} size={30} /><span>{p.short || p.name}</span>{on && <Icon name="check" size={15} />}
          </button>
        );
      })}
    </div>
  );
}

export function PersonSelect({ people, value, onChange, empty = '— не выбрано —' }: { people: PersonLite[]; value: string; onChange: (v: string) => void; empty?: string }) {
  return <Select value={value} onChange={onChange} options={[{ value: '', label: empty }, ...people.map((p) => ({ value: p.slug, label: p.name }))]} />;
}

export function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="adm-icons">
      {ART_ICONS.map((n) => <button key={n} type="button" className={n === value ? 'is-on' : ''} onClick={() => onChange(n)} title={n} aria-label={n}><Icon name={n} size={22} /></button>)}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text?: string; action?: ReactNode }) {
  return <div className="adm-empty"><Icon name={icon} size={30} /><h3>{title}</h3>{text && <p>{text}</p>}{action}</div>;
}
