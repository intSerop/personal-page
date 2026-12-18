# MessagePreview

The success state of the booking form: the request shown as the WhatsApp message it became, in a green outgoing bubble on WhatsApp's chat background, addressed to MercyMed reception.

**Markup:** `<div class="mm-msg" role="status">` › `div.mm-msg__to` (`span.mm-msg__avatar` with the emblem, `p.mm-msg__who`, `p.mm-msg__status`) + `p.mm-msg__bubble` (the message text, line breaks kept, ending in `span.mm-msg__meta`) + `p.mm-msg__hint`.

- Replaces the form after a valid submit, so the visitor sees exactly what reception gets.
- The hint says the one thing left to do: press send in WhatsApp. Add a link to open WhatsApp again.
