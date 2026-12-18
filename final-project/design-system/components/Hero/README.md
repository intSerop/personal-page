# Hero

The home page opening. Left: the clinic's difference in one line, with the logo emblem standing in for the M of "Medicine" and real staff faces set into the words, then the black Book button. Right: a red-orange stage with glass doctor cards, a hand-drawn note and the rotating seal with the medical plus, so it reads "clinic" at a glance.

**Markup:** `<section class="mm-hero">` › `div.mm-hero__inner` › text (`p.mm-eyebrow`, `h1.display.mm-hero__title` with `span.mm-m` (emblem img) + `span.mm-sr` "M", and `span.mm-faces` with three round staff photos; `p.lead.mm-hero__lead`; `div.mm-hero__actions`) + `div.mm-stage` (`div.mm-panel`, two ProfileCards with `mm-stage__back` / `mm-stage__front`, `span.mm-note-hand`, `svg.mm-arrow`, Seal).

- The message is MercyMed's difference from the interview: international and local doctors, evidence-based, family care in one place.
- The emblem-M works in all three languages: "Медицина" and "медицина" start with M too.
- The Hero sizes itself from its own width (a container query); phones get text, full-width button, then the stage.
- Use real staff photos only. The hand-drawn note names something true about the front doctor (their languages).
- One black button; the second action is a link.
