# ServiceList

The full list of services as clean rows grouped by type, like a clinic's price list: name, a short line, an optional price and a chevron.

**Markup:** `<div class="mm-servlist">` › `h3.mm-servlist__group` + repeated `a.mm-servlist__row` (`div.mm-servlist__main` with `span.mm-servlist__name`, `span.mm-servlist__desc`; optional `span.mm-servlist__price`; `chevron-right`).

- The Services page and the "all services" view. Rows are at least 64px tall.
- Prices: "from 1 500 сом", currency after the number, kept in one data file.
