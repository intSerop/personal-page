# Button

Pill buttons with one meaning per colour: black `mm-btn--primary` opens booking, green `mm-btn--whatsapp` sends to WhatsApp, and red-orange `mm-btn--brand` is for rare brand moments.

**Markup:** `<a class="mm-btn mm-btn--primary" href="/book">Book an appointment</a>`. `<a>` to navigate, `<button>` to submit.

| Variant | Class | Use |
| --- | --- | --- |
| Primary | `mm-btn--primary` | "Book an appointment" on light grounds. Near-black, like Apple. |
| WhatsApp | `mm-btn--whatsapp` | The booking submit and anything that opens WhatsApp. Real WhatsApp green with dark text. |
| Light | `mm-btn--light` | The main button on `brand` panels and photos (white). |
| Glass | `mm-btn--glass` | Second action on `brand` panels and photos; icon-only glass circles on cards. |
| Brand | `mm-btn--brand` | Rare: one emphasis per page at most, never next to Primary. |
| Secondary, Quiet | `mm-btn--secondary`, `mm-btn--quiet` | Neutral second choices on light grounds. |
| Link | `mm-btn--link` | Text link with an arrow. |

Sizes: 48px default, `mm-btn--lg` 56px, `mm-btn--sm` 36px, `mm-btn--icon` round (needs `aria-label`), `mm-btn--block` full width on phones.

- Verb first, sentence case. Labels in Kyrgyz and Russian run about 30% longer: never fix a width.
