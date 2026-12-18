// Generates src/styles/tokens.css from design-system/tokens.json (the MercyMed design system).
// Run automatically by `npm run dev` and `npm run build`. Edit tokens.json, never tokens.css.
import { readFileSync, writeFileSync } from 'node:fs';

const t = JSON.parse(readFileSync(new URL('../design-system/tokens.json', import.meta.url), 'utf8'));
const first = t.color.themes[0].id;
const val = (v) => (typeof v === 'string' ? v : v[first]).replace(/^\{(.+)\}$/, 'var(--$1)');

let css = '/* MercyMed — generated from design-system/tokens.json by scripts/build-tokens.mjs. Do not edit. */\n';
for (const f of t.type.fonts) {
  const file = f.file.replace(/^fonts\//, '/fonts/');
  css += `@font-face { font-family: "${f.family}"; src: url("${file}") format("woff2"); font-weight: ${f.weight}; font-style: ${f.style || 'normal'}; font-display: swap; }\n`;
}
css += ':root {\n';
for (const c of t.color.tokens) css += `  --${c.name}: ${val(c.value)};\n`;
for (const fam of ['spacing', 'radius', 'shadow', 'size']) for (const x of t[fam].tokens) css += `  --${x.name}: ${val(x.value)};\n`;
for (const [k, v] of Object.entries(t.type.families)) css += `  --font-${k}: ${v};\n`;
css += '}\n';
for (const g of t.type.groups) {
  for (const s of g.styles) {
    css += `.${s.name} { font-family: var(--font-${s.family || g.family}); font-size: ${s.fontSize}; line-height: ${s.lineHeight}; font-weight: ${s.fontWeight};`;
    if (s.letterSpacing) css += ` letter-spacing: ${s.letterSpacing};`;
    if (s.opticalSize) css += ` font-variation-settings: "opsz" ${s.opticalSize};`;
    css += ' }\n';
  }
}
writeFileSync(new URL('../src/styles/tokens.css', import.meta.url), css);
console.log('tokens.css written');
