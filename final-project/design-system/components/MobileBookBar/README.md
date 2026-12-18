# MobileBookBar

Dark frosted pill floating at the bottom of every phone screen: a white "Book an appointment", a call button and a WhatsApp button, all clearly visible on the dark glass.

**Markup:** `<div class="mm-bookbar">` › `a.mm-btn.mm-btn--light` + `a.mm-bookbar__icon[href^="tel:"]` + `a.mm-bookbar__icon.mm-bookbar__icon--whatsapp`. Icon links need an `aria-label`.

- Phones only (hidden from 735px). Show it after the visitor scrolls past the hero button; hide it on the booking page.
- Add 96px bottom padding to the page so it never covers the footer.
