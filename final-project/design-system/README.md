MercyMed is a private medical centre in Bishkek: family medicine and pediatrics, local and international doctors, evidence-based care, and mobile clinics in the regions. The website has one job above all: get a patient from "I need a doctor" to a booking request in under a minute. This system is built for that: light, Apple-like surfaces, one bold red-orange for brand moments, the real faces of the team, a black Book button and a WhatsApp-green send.

**Mission (from the brand book):** to improve the quality of life of our patients through competent, compassionate and comprehensive medical care.
**Values:** compassion, holistic care, integrity, trust, sustainability.
**Client brief, in three words:** professional, informative, uncluttered.

## Principles

1. **Phones first.** Most visitors arrive on a phone, so every component is designed at 390px first and grows from there (`bundle.css` is mobile-first: base rules for phones, `min-width: 735px` tablet, `1069px` desktop). Check every page on a phone before a laptop.
2. **Booking first.** Every screen has a visible way to book: the Book button in `NavBar`, `MobileBookBar` floating at the bottom on phones, and the black button in the Hero. Black opens booking; green sends it to WhatsApp.
3. **Real people, not decoration.** The clinic is its team. Staff photos lead the Hero, services are shown with photos of the real rooms, and there are no icon-and-text cards or stock pictures.
4. **Calm, not flashy.** White and `surface-alt` bands, generous `space-10` section padding, few colours per screen. Modern, but the content leads, not the effects.
5. **Readable for everyone.** Visitors are mostly middle-aged and older, with low to medium comfort with technology. Body text is 17px, contrast is WCAG AA or better, tap targets are at least 44px, and nothing important hides behind hover.
6. **Three languages, equal.** Kyrgyz, Russian and English, each written properly, never machine-translated without a check. Layouts must survive text 30% longer than English.
7. **Easy to keep current.** Team, prices, promos and photos change. Components take their content from one place, so staff can update without a developer, and nothing on the site goes stale.

## Content and voice

- Speak to the visitor as "you" and about the clinic as "we". Warm, plain and direct, like a good family doctor.
- Sentence case everywhere: headings, buttons, navigation. Never all caps (the old slides used caps; the website does not).
- Short sentences. One idea per paragraph. Explain medical terms the first time: "Evidence-based medicine: treatment based on current research, not habit."
- Lead with what the patient gets: "Doctors who speak your language", not "Our multilingual team".
- No superlatives ("the best clinic"), no exclamation marks, no emoji, no fear-based messages.
- Use the clinic's own words for its offer: evidence-based medicine, care for the whole family in one place, local and international experience, the charitable heart of the clinic (mobile clinics).
- Write the clinic name as **MercyMed** in running text (one word, capital M twice). The logo's MERCYMED lettering is artwork, not a spelling.
- Keep a shared glossary of medical terms in all three languages, checked by the clinic's Kyrgyz and Russian speakers.

## Colour

Four colours with four jobs, so the site never looks like one orange everywhere:

- **White and greys** carry the page: `surface`, `surface-alt` bands, `ink` text, `ink-secondary` (the logo grey) for leads.
- **`brand` red-orange** is the one loud colour: a more saturated take on the logo's red and oranges. Use it in big confident areas (the Hero stage, the promo coupon panel, the seal) and in small signals (the eyebrow plus, links, one highlighted phrase in a heading). Panels get the faint `grid-line` grid and glass on top.
- **`primary` black** for "Book an appointment" on light grounds, like Apple's buttons. On `brand` panels and photos the main button is white (`mm-btn--light`).
- **`whatsapp` green** is WhatsApp's real brand green, only for things that go to WhatsApp, with dark `on-whatsapp` text (white on that green is unreadable).
- Glass: `glass-light` for icon buttons and chips over photos, `glass-deep` when the glass carries text on `brand`, `glass-dark` for the mobile book bar. Always with a backdrop blur and `glass-line` edge.
- The logo palette (`logo-red` to `logo-yellow`) stays for the logo, `BrandBand`, the colour steps on ValueItems and the cover. `logo-yellow` also marks stickers, offers and hand-drawn arrows on `brand`.
- `success` and `danger` only for form feedback, in words, never colour alone. Keyboard focus is a solid `focus` blue ring (white on `brand`).

## Typography

- One family for all three languages: **Inter** (SIL Open Font License), self-hosted from `fonts/InterVariable.woff2`, a single variable file with weights 100 to 900 and optical sizing (it switches to its display cut at large sizes, like Apple's SF Pro Display and Text). It contains the full Cyrillic set including the Kyrgyz letters ң, ө and ү, so the font never changes when the language changes. Do not add a second font per language.
- `tokens.css` declares it with `@font-face`; copy the font file into the site. The Google Fonts link `https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..700&display=swap` is an equal alternative (it serves Cyrillic Extended automatically).
- SF Pro itself is licensed only for Apple platforms, so it cannot be served as a web font; Inter is the closest open equivalent.
- Scale: `display` (hero only) › `title-1` (page titles) › `title-2` (section headings) › `title-3` › `headline` (card titles) › `lead` › `body` › `callout` › `label` / `button` › `eyebrow` › `caption`.
- Headings are weight 600 with tight tracking (the Hero headline at -0.03em); body is 400. 700 only for the coupon figure and stickers: the client prefers finer type to heavy bold.
- Headlines can carry brand marks inside the words: the emblem in place of a capital M, round staff photos after a key word (see Hero). One such trick per page.
- Paragraphs never go below `body` (17px). Keep line length under about 70 characters.
- On phones (below 734px) `bundle.css` steps the large styles down: `display` 40px, `title-1` 34px, `title-2` 28px.

## Layout and spacing

- Content sits in `mm-container` (max `container`, 1200px) with `space-4` side gutters on phones and `space-7` from tablets up. Reading pages and the booking form use `mm-container--narrow` (`container-narrow`).
- Sections are bands: `mm-section` with `space-8` vertical padding on phones, `space-9` on tablets, `space-10` on desktop. Alternate `surface` and `surface-alt`.
- `mm-grid`: one column on phones, two on tablets, three on desktop. On phones stack content vertically; never hide content in sideways scrollers that look cut off.
- Breakpoints follow Apple's: phone up to 734px, tablet from 735px, desktop from 1069px. The Hero sizes itself from its own width (container query).
- One primary action per section. Leave space empty rather than filling it.

## Shape and depth

- Radii: `radius-pill` for every button, chip and the language switch, `radius-md` for inputs, `radius-lg` for small cards, `radius-xl` for photo cards, panels and the booking form. Cards on the Hero stage tilt a few degrees, like photos laid on a table.
- Depth is subtle: `shadow-card` for cards on white, none on `surface-alt`, `shadow-hover` plus a 2px lift for clickable cards, `shadow-float` for floating bars.
- Hairlines in `line`; input borders in `line-strong`.
- The navigation and mobile book bar use `surface-glass` with a background blur, the one "frosted glass" effect in the system.

## Imagery

- Real photographs from the clinic only: the team, the rooms, mobile clinic trips. Sources: the clinic's Instagram, its videographer and the nurse who photographs. No stock and no AI-generated images (a client requirement).
- People first. The team (about ten people) appears in the Hero stage, the headline faces and the full-photo DoctorCards. The Photos group holds the team portraits from the clinic's slides for layout work; for the live site, ask the clinic for the original photos at full size.
- Natural light, real moments, people looking relaxed. Children are photographed only with parental consent.
- Crops: 4:3 for service cards, 3:4 or 4:5 for team portraits (head and shoulders, face in the upper third, so the text fade never covers it); all portraits against the same light background.
- Until a photo exists, keep the empty slot (`mm-photo__empty`); never ship a placeholder stock image.
- Instagram is where the clinic is most active: embed the latest posts in a simple grid near the bottom of the home page, linking out to Instagram.

## Logo

- Use the files in the Logos group, never a redrawn or recoloured version.
- `mercymed-logo-horizontal.svg` in the nav (32px tall) and footer; `mercymed-logo-stacked.svg` for large, centred placements; `mercymed-emblem.svg` alone for the favicon and app icon.
- On white or `surface-alt` only. On photos or dark grounds use `mercymed-logo-white.svg`; for one-colour print use `mercymed-logo-black.svg`.
- Keep clear space around the logo of at least the height of the circle in the emblem.

## Iconography

- Icons are functional only: inside buttons, contact rows, chevrons and arrows. Never decorate a card or a feature with an icon tile; use a photo or plain words.
- The clinic's own mark is the **medical plus** (`mm-plus`): in eyebrows, the FAQ toggle, the doctor mark and the seal. It is also hidden in the logo's wordmark, and says "clinic" at a glance.
- Hand-drawn arrows (`mm-arrow`, yellow on `brand`) point from a short handwritten-style note to a real fact, at most one per page.
- Line icons from **Lucide** (ISC licence), 24px grid, 2px stroke, round caps. The Icons group holds the set the site needs. Inline the SVG so it takes `currentColor`.
- WhatsApp and Instagram are the only brand glyphs (Simple Icons, CC0), on links to those services, in their brand tiles (SocialLinks).
- An icon never stands alone without a text label or an `aria-label`.

## Motion

- Short and soft: 200 to 250ms, `cubic-bezier(.25,.1,.25,1)`. Hover colour changes, a slow photo zoom on service cards, the FAQ plus turning into a cross, a 0.98 press scale on buttons, the seal turning once every 24 seconds.
- No auto-playing carousels, no animated hero pictures (the client dislikes them), no parallax.
- `bundle.css` turns transitions off for visitors who prefer reduced motion.

## Accessibility

- Text contrast is AA (4.5:1) or better on its stated surfaces; borders and focus rings at least 3:1. Every token's note names where it is legible.
- Every input has a visible label; errors appear next to the field with an icon and a fix.
- Set `lang` on the page and on the language links (`ky`, `ru`, `en`).
- The site must work fully with a keyboard and at 200% zoom.

## Using this system

Load `tokens.css` (generated from `tokens.json`, with the font), then `components/bundle.css`. Components are plain HTML and CSS: copy the markup from each component's preview, keep the `mm-` classes, and put type styles on text with the style's class (`class="title-2"`). No framework or JavaScript library is needed; the booking form needs only the small script in the Booking flow section.
