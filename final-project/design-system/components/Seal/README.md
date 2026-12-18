# Seal

A white disc with the clinic's two promises running around a red-orange medical plus. It turns slowly; it stops for visitors who prefer reduced motion.

**Markup:** an inline `<svg class="mm-seal" viewBox="0 0 120 120">` with `circle.mm-seal__bg`, `g.mm-seal__ring` (a circular `path` with a unique `id` and `text > textPath`, `textLength="280"`), and two `rect.mm-seal__plus`.

- One per page: on the Hero stage, or on a brand panel. Never on white (it needs a coloured ground to read as a disc).
- Translate the ring text per language and keep it to two short phrases; `textLength` spreads it evenly.
- The plus links the brand to medicine: the logo's wordmark hides the same plus in "MERCY".
