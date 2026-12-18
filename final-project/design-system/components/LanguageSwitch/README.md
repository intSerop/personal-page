# LanguageSwitch

Kyrgyz, Russian and English as KG · RU · EN, in the nav (desktop), the menu sheet and the footer.

**Markup:** `<nav class="mm-lang" aria-label="Language">` with three `<a lang="ky|ru|en">`; the active one has `aria-current="true"`.

- Each link opens the same page in the other language. Always KG, RU, EN.
- The font stays Inter in every language (it covers Kyrgyz ң, ө, ү). Set `<html lang>` to match.
