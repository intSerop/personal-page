// One place that reads the clinic's content (src/data/*.json) for every page.
// The admin panel edits those files, so everything here is defensive: a removed doctor, an empty field
// or a missing photo never breaks the build, the page simply leaves that piece out.
import siteRaw from '../data/site.json';
import teamRaw from '../data/team.json';
import servicesRaw from '../data/services.json';
import partnersRaw from '../data/partners.json';
import type { Lang } from '../i18n';

export type L3 = Partial<Record<Lang, string>>;
type Raw = Record<string, unknown>;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const l3 = (v: unknown): L3 => (v && typeof v === 'object' ? (v as L3) : {});
const list = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const strings = (v: unknown) => list(v).map(str).filter(Boolean);

/** A path or URL for an image: absolute URLs and /paths stay, bare names get the folder. */
export const imageUrl = (v: unknown, folder: string) => {
  const s = str(v);
  if (!s) return '';
  if (/^(https?:)?\/\//.test(s) || s.startsWith('/') || s.startsWith('data:')) return s;
  return `/images/${folder}/${s.replace(/^\/+/, '')}`;
};

// ---------- Site settings and contacts ----------
const s = siteRaw as unknown as Raw;
const phoneDisplay = str(s.phoneDisplay);
const phoneDigits = phoneDisplay.replace(/[^\d+]/g, '');
const home = (s.home && typeof s.home === 'object' ? s.home : {}) as Raw;
const promo = (s.promo && typeof s.promo === 'object' ? s.promo : {}) as Raw;
const photos = (s.photos && typeof s.photos === 'object' ? s.photos : {}) as Raw;

export interface Photo { src: string; credit: string; creditUrl: string }
const photo = (v: unknown, fallback = ''): Photo => {
  if (v && typeof v === 'object') {
    const o = v as Raw;
    return { src: imageUrl(o.src, 'clinic') || fallback, credit: str(o.credit), creditUrl: str(o.creditUrl) };
  }
  return { src: imageUrl(v, 'clinic') || fallback, credit: '', creditUrl: '' };
};


export const site = {
  name: str(s.name) || 'MercyMed',
  domain: str(s.domain) || 'https://mercymed.kg',
  whatsappNumber: str(s.whatsappNumber).replace(/\D/g, ''),
  /** Empty when the clinic has not given a phone number yet: every phone link hides itself. */
  phoneDisplay,
  phoneHref: phoneDigits.replace(/\D/g, '').length >= 6 ? `tel:${phoneDigits.startsWith('+') ? phoneDigits : '+' + phoneDigits}` : '',
  instagramHandle: str(s.instagramHandle).replace(/^@/, ''),
  instagramUrl: str(s.instagramUrl),
  email: s.emailTODO ? '' : str(s.email),
  map2gisUrl: str(s.map2gisUrl),
  googleMapsUrl: str(s.googleMapsUrl),
  address: l3(s.address),
  hours: l3(s.hours),
  home: {
    heroFront: str(home.heroFront),
    heroBack: str(home.heroBack),
    heroFaces: strings(home.heroFaces),
    instagramPeople: strings(home.instagramPeople),
  },
  promo: { show: promo.show !== false },
  photos: {
    homeVisit: photo(photos.homeVisit),
    checkup: photo(photos.checkup),
    ultrasound: photo(photos.ultrasound, '/images/clinic/ultrasound-room.jpg'),
    mobileClinic: photo(photos.mobileClinic, '/images/clinic/mobile-clinic.jpg'),
    road: photo(photos.road),
  },
};
export const whatsappUrl = (text?: string) => `https://wa.me/${site.whatsappNumber}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

// ---------- Team ----------
export interface Person {
  slug: string; name: string; short: string; photo: string; bookable: boolean; languages: string[];
  role: L3; bio: L3; home: boolean; leader: boolean;
  /** Two-letter country codes (ISO 3166), shown as small round flags next to the name; empty = none. */
  countries: string[];
}
const allPeople: Person[] = list<Raw>((teamRaw as Raw).people)
  .filter((p) => p && str(p.slug) && str(p.name) && !p.hidden)
  .map((p) => ({
    slug: str(p.slug),
    name: str(p.name),
    short: str(p.short) || str(p.name).replace(/\s.*$/, ''),
    photo: imageUrl(p.photo, 'team'),
    bookable: p.bookable !== false,
    languages: strings(p.languages),
    countries: [...strings(p.countries), ...(p.country ? [str(p.country)] : [])].map((c) => c.trim().toUpperCase()).filter((c, i, a) => /^[A-Z]{2}$/.test(c) && a.indexOf(c) === i),
    role: l3(p.role),
    bio: l3(p.bio),
    home: !!p.home,
    leader: !!p.leader,
  }));
export const team = allPeople;
export const person = (slug: string) => team.find((p) => p.slug === slug);
export const withPhoto = team.filter((p) => p.photo);
export const initials = (name: string) => name.replace(/^(Dr|Др)\.?\s*/i, '').split(/[\s-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
export const teamLanguages = [...new Set(team.flatMap((p) => p.languages))];

/**
 * The people named by `slugs` (skipping any that left), topped up to `n` with others.
 * `prefer` decides who tops up first; people with a photo always come before people without.
 */
export function pickPeople(slugs: string[], n: number, prefer: (p: Person) => boolean = () => false, needPhoto = true) {
  const out: Person[] = [];
  for (const s of slugs) { const p = person(s); if (p && !out.includes(p) && (!needPhoto || p.photo)) out.push(p); }
  const rest = team.filter((p) => !out.includes(p) && (!needPhoto || p.photo));
  const ranked = [...rest.filter(prefer), ...rest.filter((p) => !prefer(p))];
  return [...out, ...ranked].slice(0, n);
}

// ---------- Services ----------
export interface Service {
  slug: string; group: string; featured: number; photo: string; badge: boolean;
  art: { bg: string; main: string; extra: string[] } | null;
  name: L3; desc: L3; price: L3; doctors: Person[];
  /** A few sentences for the service's own page. */
  about: L3;
  /** What a visit includes, one item per line. */
  includes: L3;
  credit: string; creditUrl: string;
}
const sv = servicesRaw as unknown as Raw;
export const groups = list<Raw>(sv.groups).filter((g) => str(g.id)).map((g) => ({ id: str(g.id), name: l3(g.name) }));
export const services: Service[] = list<Raw>(sv.services)
  .filter((x) => x && str(x.slug) && !x.hidden)
  .map((x) => {
    const art = x.art && typeof x.art === 'object' ? (x.art as Raw) : null;
    return {
      slug: str(x.slug),
      group: str(x.group),
      featured: Number(x.featured) || 0,
      photo: imageUrl(x.photo, ''),
      badge: !!x.badge,
      art: art && str(art.main) ? { bg: str(art.bg) || 'brand', main: str(art.main), extra: strings(art.extra) } : null,
      name: l3(x.name),
      desc: l3(x.desc),
      price: l3(x.price),
      about: l3(x.about),
      includes: l3(x.includes),
      credit: str(x.credit),
      creditUrl: str(x.creditUrl),
      doctors: strings(x.doctors).map(person).filter((p): p is Person => !!p),
    };
  });
export const featuredServices = services.filter((x) => x.featured > 0).sort((a, b) => a.featured - b.featured);
export const service = (slug: string) => services.find((x) => x.slug === slug);

// ---------- Partners ----------
export interface Partner { slug: string; kind: string; status: string; name: L3; short: string; about: L3; url: string; emblem: string }
export const partners: Partner[] = list<Raw>((partnersRaw as Raw).partners)
  .filter((x) => x && str(x.slug) && !x.hidden)
  .map((x) => ({
    slug: str(x.slug), kind: str(x.kind) || 'other', status: str(x.status) || 'partner', name: l3(x.name), short: str(x.short),
    about: l3(x.about), url: str(x.url), emblem: imageUrl(x.emblem, 'partners'),
  }));
