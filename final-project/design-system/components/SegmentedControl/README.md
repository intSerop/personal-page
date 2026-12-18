# SegmentedControl

Two or three short options side by side, built on radio buttons. Used for "Who is the appointment for?".

**Markup:** `<fieldset class="mm-segmented">` › hidden `legend` + repeated `<label><input type="radio" name="…" value="…"><span>Option</span></label>`. Keep a visible `mm-field__label` above.

- At most three options on phones, one always preselected.
