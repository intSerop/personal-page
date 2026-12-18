# Notice

One quiet line with a coloured dot, instead of boxed alerts: grey for information, a live green dot for "reception is answering", red for a problem.

**Markup:** `<p class="mm-notice" role="status">Text</p>`; variants `mm-notice--live`, `mm-notice--error` (`role="alert"`).

- One sentence, plain words, no bold lead-in, no icon box.
- Field problems belong next to the field (TextField); the error line only sums up at the submit button.
- Success is not a notice: show the MessagePreview.
