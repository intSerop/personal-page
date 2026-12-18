// Photos are prepared in the browser before upload: cropped to the shape the site uses and made small enough to load fast.

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось открыть это изображение. Попробуйте JPEG или PNG.'));
    img.src = src;
  });
}

export const readFile = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(new Error('Не удалось прочитать файл.'));
  r.readAsDataURL(file);
});

export interface Crop { x: number; y: number; zoom: number } // x, y: centre of the crop, 0..1 of the image

/** Cuts `crop` out of the image at the output size (cover crop), as a data URL. */
export function renderCrop(img: HTMLImageElement, crop: Crop, w: number, h: number, type = 'image/jpeg', quality = 0.86) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const cover = Math.max(w / iw, h / ih);
  const scale = cover * crop.zoom;
  const sw = w / scale, sh = h / scale;
  const sx = Math.min(Math.max(crop.x * iw - sw / 2, 0), iw - sw);
  const sy = Math.min(Math.max(crop.y * ih - sh / 2, 0), ih - sh);
  // Never upscale a small photo: the output is at most the size of the cut-out
  const k = Math.min(1, sw / w);
  const ow = Math.round(w * Math.max(k, 0.5)), oh = Math.round(h * Math.max(k, 0.5));
  const c = document.createElement('canvas');
  c.width = ow; c.height = oh;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  if (type === 'image/jpeg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, ow, oh); }
  g.drawImage(img, sx, sy, sw, sh, 0, 0, ow, oh);
  return c.toDataURL(type, quality);
}

/** Scales the whole image to fit inside max×max (logos keep their transparency as PNG). */
export function renderFit(img: HTMLImageElement, max: number, type = 'image/png', quality = 0.9) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  if (type === 'image/jpeg') { g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(type, quality);
}

export const base64Of = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(',') + 1);
export const bytesOf = (dataUrl: string) => Math.round((base64Of(dataUrl).length * 3) / 4);

/** A file name safe for the web: latin letters, digits and dashes, plus a short time stamp so it never clashes. */
export function fileName(base: string, ext: string) {
  const slug = slugify(base) || 'photo';
  return `${slug.slice(0, 40)}-${Date.now().toString(36)}.${ext}`;
}

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};
/** "Др. Айгерим Садыкова" -> "aigerim-sadykova" (also used for new doctors' and services' ids). */
export function slugify(s: string) {
  return s.toLowerCase()
    .replace(/^(dr|др)\.?\s+/, '')
    .split('').map((ch) => CYR[ch] ?? ch).join('')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
