// Which files the admin panel may read and write, and how uploads are checked.
// Everything else in the repository is out of reach: a request for any other path is refused.

export const CONTENT_FILES = [
  'src/data/site.json',
  'src/data/team.json',
  'src/data/services.json',
  'src/data/partners.json',
  'src/i18n/en.json',
  'src/i18n/ru.json',
  'src/i18n/ky.json',
] as const;

export const IMAGE_DIRS = ['team', 'partners', 'clinic', 'services', 'uploads'] as const;
const IMAGE_PATH = new RegExp(`^public/images/(${IMAGE_DIRS.join('|')})/[a-z0-9][a-z0-9._-]{0,90}\\.(jpe?g|png|webp)$`);

export const MAX_JSON_BYTES = 1_000_000;
export const MAX_IMAGE_BYTES = 4_000_000;

export const isContentFile = (p: string): p is (typeof CONTENT_FILES)[number] => (CONTENT_FILES as readonly string[]).includes(p);
export const isImagePath = (p: string) => IMAGE_PATH.test(p) && !p.includes('..');
/** Images the site already has, for the photo picker (team photos, logos, clinic photos). */
export const isListedImage = (p: string) => /^public\/images\/(team|partners|clinic|services|uploads)\/[^/]+\.(jpe?g|png|webp|svg)$/i.test(p);

/** Recognises JPEG, PNG and WebP by their first bytes, whatever the file is called. */
export function imageKind(buf: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 12 && String.fromCharCode(...buf.slice(0, 4)) === 'RIFF' && String.fromCharCode(...buf.slice(8, 12)) === 'WEBP') return 'webp';
  return null;
}

export interface Change { path: string; text?: string; base64?: string; baseSha?: string | null }
export interface CheckedChange { path: string; bytes: Uint8Array; baseSha?: string | null; kind: 'json' | 'image' }

/** Validates one requested change; throws a message a person can read when it is not acceptable. */
export function checkChange(c: Change): CheckedChange {
  if (!c || typeof c.path !== 'string') throw new Error('Не указан файл.');
  if (isContentFile(c.path)) {
    if (typeof c.text !== 'string') throw new Error(`Нет содержимого для ${c.path}.`);
    if (c.text.length > MAX_JSON_BYTES) throw new Error(`Файл ${c.path} слишком большой.`);
    let parsed: unknown;
    try { parsed = JSON.parse(c.text); } catch { throw new Error(`Файл ${c.path} повреждён (неверный JSON).`); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error(`Файл ${c.path} имеет неверную структуру.`);
    // Always store tidy, consistently formatted JSON
    const text = JSON.stringify(parsed, null, 2) + '\n';
    // baseSha: the version the editor started from (null: the file did not exist); left out, the file is overwritten on purpose
    return { path: c.path, bytes: new TextEncoder().encode(text), baseSha: 'baseSha' in c ? (c.baseSha ?? null) : undefined, kind: 'json' };
  }
  if (isImagePath(c.path)) {
    if (typeof c.base64 !== 'string') throw new Error(`Нет данных изображения для ${c.path}.`);
    const bytes = Uint8Array.from(Buffer.from(c.base64, 'base64'));
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) throw new Error('Изображение слишком большое (больше 4 МБ).');
    const kind = imageKind(bytes);
    const ext = c.path.split('.').pop()!.toLowerCase();
    const ok = (kind === 'jpeg' && (ext === 'jpg' || ext === 'jpeg')) || kind === ext;
    if (!ok) throw new Error('Можно загружать только изображения JPEG, PNG или WebP.');
    return { path: c.path, bytes, kind: 'image' };
  }
  throw new Error(`Этот файл нельзя изменять через админ-панель: ${c.path}`);
}
