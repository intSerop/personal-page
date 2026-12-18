# ServiceCard

A featured service as a full-bleed photo with its name on a dark fade and a glass arrow: for the main services on the home page.

**Markup:** `<a class="mm-service" href="/services/ultrasound">` › `img` + optional `div.mm-badges` (offer) + `div.mm-service__info` (`div` with `h3.mm-service__title` and `p.mm-service__text`, then `span.mm-service__go.mm-glass` with `arrow-right`).

- A real photo of that service at MercyMed: the doctor, the room, the equipment. No icons.
- One line of text. Details and prices live on the service page and in ServiceList.
- No photo yet: `div.mm-service__empty` keeps the slot warm.
