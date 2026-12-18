// Makes a copy of dist/ that works from any folder (dist-static/): every "/path" becomes a relative path and
// folder links point at index.html. Used for previews and hosts without clean URLs. The real site uses dist/ as is.
import { cpSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';

const src = new URL('../dist/', import.meta.url).pathname;
const out = new URL('../dist-static/', import.meta.url).pathname;
rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

const rel = (fromFile, target) => {
  const [pathPart, rest = ''] = target.split(/(?=[?#])/);
  let p = pathPart;
  if (p.endsWith('/')) p += 'index.html';
  let r = relative(dirname(fromFile), join(out, p));
  if (!r.startsWith('.')) r = './' + r;
  return r + rest;
};

for (const file of walk(out)) {
  if (file.endsWith('.html')) {
    let s = readFileSync(file, 'utf8');
    s = s.replace(/(\s(?:href|src|component-url|renderer-url|before-hydration-url)=")(\/(?!\/)[^"]*)"/g, (_, a, p) => `${a}${rel(file, p)}"`);
    s = s.replace(/url\((\/(?!\/)[^)]*)\)/g, (_, p) => `url(${rel(file, p)})`);
    s = s.replace(/location\.replace\('\.\/' \+ target \+ '\/'\)/, "location.replace('./' + target + '/index.html')");
    s = s.replace(/href="\.\/(ky|ru|en)\/"/g, 'href="./$1/index.html"');
    writeFileSync(file, s);
  } else if (file.endsWith('.css') || file.endsWith('.js')) {
    let s = readFileSync(file, 'utf8');
    s = s.replace(/url\((\/(?!\/)[^)"']*)\)/g, (_, p) => `url(${rel(file, p)})`);
    writeFileSync(file, s);
  }
}
console.log('dist-static written');
