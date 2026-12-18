# MercyMed website

The MercyMed clinic website in Kyrgyz, Russian and English, built on the MercyMed design system.

**Stack:** [Astro](https://astro.build) 5 (static pages, good for Google), React 18 for the booking form and the admin panel, plain CSS from the design system. No database: the content is JSON files in this repository. The pages are plain HTML/CSS/JS that run on any web host; on Vercel one small function powers the admin panel.

**Admin panel:** `/admin/` lets the clinic's staff change the team, services, partners, contacts, photos and every text in Kyrgyz, Russian and English, then publish. Setup and use: [ADMIN.md](ADMIN.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # production site in dist/
npm run build:static-preview   # dist-static/: same site with relative links, opens from any folder
```

Node 18.20+ or 20+.

## Where things live

| What | File |
| --- | --- |
| Clinic contacts and settings (WhatsApp, phone, Instagram, address, hours, who is in the hero, clinic photos, promo on/off) | `src/data/site.json` |
| Team (names, roles, languages, bios, photos, home / leader / hidden) | `src/data/team.json` + photos in `public/images/team/` |
| Services and groups (prices, popular cards, who provides each) | `src/data/services.json` |
| Partner organisations | `src/data/partners.json` + logos in `public/images/partners/` |
| All page text | `src/i18n/en.json`, `ru.json`, `ky.json` (same keys in each; missing Russian or Kyrgyz falls back to English) |
| Reading the content safely in pages | `src/lib/content.ts` |
| Admin panel | `src/admin/` (API, checks, React app), page `src/pages/admin/index.astro` |
| Design tokens (colours, type, spacing) | `design-system/tokens.json` → `npm run tokens` writes `src/styles/tokens.css` |
| Component styles from the design system | `src/styles/mm.css` |
| Site-only layout styles | `src/styles/site.css` |
| Pages | `src/pages/[lang]/*.astro` (each built for ky, ru, en) |
| Booking form | `src/components/BookingForm.tsx` |

## Pages

`/ky/`, `/ru/`, `/en/` plus `services`, `doctors`, `international`, `organisations`, `mobile-clinics`, `education`, `about`, `contact`, `book` in each language (30 pages), and `/admin/`. The root address picks a language from the browser (Russian by default) and remembers the visitor's choice.

## Booking

The form checks the four required fields (first name, last name, date of birth, phone; numbers from abroad start with +), then opens WhatsApp with a ready message to reception. On the Book page a phone beside the form shows the message as it is being written. Links from doctor cards and services prefill the form (`/en/book/?doctor=nancy-yau`, `?service=ultrasound`). No time slots, so no double bookings with OpenEMR or O-Doctor.

## Before launch (TODO)

- Set up the admin panel (two environment variables in Vercel, see [ADMIN.md](ADMIN.md)); then the clinic can do the rest of this list itself.
- Contacts: the phone number for calls (empty now, so call buttons are hidden), email, opening hours.
- Team: confirm each person's languages (`languagesToConfirm: true`) and bio; add Nargiza Islamova's photo.
- Photos in `public/images/` are cropped from the clinic's presentation: replace them with the originals from the clinic's photographer.
- Kyrgyz and Russian text: have the clinic's Kyrgyz and Russian speakers review `ky.ts` and `ru.ts`, especially medical terms.
- Instagram section: links to the profile. A live feed needs the clinic's Instagram account connected to a widget (for example Behold or Elfsight).
- Google: submit `https://mercymed.kg/sitemap-index.xml` in Google Search Console after launch.


## Photos

The home-visit photo on the home page and the Mobile clinics page is a stock photo by Nappy on Unsplash (free Unsplash License), loaded from images.unsplash.com and credited on the image. Swap it for a real MercyMed home-visit photo when there is one (`src/components/HomeVisitPhoto.astro`).
