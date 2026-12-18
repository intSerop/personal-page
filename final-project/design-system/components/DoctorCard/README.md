# DoctorCard

A team member as a full-photo card: the portrait fills the card and the details sit on a dark frosted fade at the bottom, with a white Book button and a glass WhatsApp button.

**Markup:** `<div class="mm-team">` › repeated `article.mm-profile` › `img` + `div.mm-profile__info` (`h3.mm-profile__name` with `span.mm-profile__mark` (the plus), `p.mm-profile__role`, `div.mm-profile__langs` (`span` each), `p.mm-profile__bio`, `div.mm-profile__actions` with `mm-btn--light` and `mm-btn--glass mm-btn--icon`).

- Name, specialty, languages, two sentences. The red plus mark says "MercyMed team" (instead of a verified tick).
- One column on phones, two on tablets, three on desktop. Everyone patients meet, about ten people.
- Portraits: real photos, 4:5, head and shoulders, light background. The ones here come from the clinic's slides; use originals from the clinic's photographer for the site.
- Languages as short codes on the card (EN, DE, FR), in full on the team page if space allows.
- "Book with …" opens the booking form with that doctor preselected; the glass button opens WhatsApp.
