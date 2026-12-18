# TextField

A labelled input with a hint and an error; includes the phone input with a fixed +996 prefix and the multi-line box.

**Markup:** `<div class="mm-field">` › `label.mm-field__label` (optional: `span.mm-field__opt`) + `input.mm-input` + `p.mm-field__hint` + `p.mm-field__error`. On error: `is-invalid` on the field (label and border turn `danger`) and `aria-invalid="true"` on the input.

- Label above, always visible. Mark optional fields, not required ones.
- 17px inputs, so iPhones do not zoom in. Right keyboards: `type="tel"`, `type="date"`, `autocomplete`.
- Errors are one short sentence that says how to fix it.
