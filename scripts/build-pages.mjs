// Baut die statische Version der Website für GitHub Pages in den Ordner _site/.
// Wird automatisch von .github/workflows/pages.yml ausgeführt.
// Lokal: Pakete in .pages-deps installieren (siehe Workflow) und dann `node scripts/build-pages.mjs`.

import { cp, mkdir, readFile, writeFile, rm, readdir, access } from 'node:fs/promises';
import path from 'node:path';

const out = '_site';
const repo = process.env.GITHUB_REPOSITORY || 'Jet07Top/zeroSecond';

async function exists(p) { try { await access(p); return true; } catch { return false; } }
async function findModules() {
  for (const dir of ['.pages-deps/node_modules', 'node_modules']) {
    if (await exists(path.join(dir, 'three/build/three.min.js'))) return dir;
  }
  throw new Error('Pakete fehlen: three und @fontsource/* in .pages-deps installieren (siehe Workflow).');
}

const mods = await findModules();
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// 1. Startseite & Rechtsseiten: absolute Pfade relativ machen (damit es auch unter /zeroSecond/ funktioniert) und statischen Modus einschalten
const rewriteHtml = (raw) => raw
  .replace(/(["'])\/(demo|fonts|vendor|brand)\//g, '$1$2/')
  .replace(/(["'])\/(legal\.(?:css|js))(["'])/g, '$1$2$3')
  .replace(/href="\/"/g, 'href="./"')
  .replace(/href="\/#([^"]+)"/g, 'href="./#$1"')
  .replace(/href="\/(impressum|datenschutz)"/g, 'href="$1.html"')
  .replace('</head>', '<script>window.ZS_STATIC=true</script>\n</head>');

for (const page of ['index.html', 'impressum.html', 'datenschutz.html']) {
  const raw = await readFile(path.join('public', page), 'utf8');
  await writeFile(path.join(out, page), rewriteHtml(raw));
}

// 2. Demo-Clips, Bilder, Legal-Assets und Inhalte
await cp('public/legal.css', path.join(out, 'legal.css'));
await cp('public/legal.js', path.join(out, 'legal.js'));
await cp('public/demo', path.join(out, 'demo'), { recursive: true });
await cp('public/brand', path.join(out, 'brand'), { recursive: true });
await cp('content', path.join(out, 'content'), { recursive: true });

// 4. Schriften selbst ausliefern (keine Verbindung zu Google Fonts)
const fonts = { montserrat: [400, 500, 600, 700], 'hanken-grotesk': [400, 500, 600] };
for (const [name, weights] of Object.entries(fonts)) {
  const src = path.join(mods, '@fontsource', name);
  const dst = path.join(out, 'fonts', name);
  await mkdir(path.join(dst, 'files'), { recursive: true });
  for (const w of weights) await cp(path.join(src, `${w}.css`), path.join(dst, `${w}.css`));
  for (const f of await readdir(path.join(src, 'files'))) {
    if (weights.some((w) => f.includes(`-${w}-normal.`))) await cp(path.join(src, 'files', f), path.join(dst, 'files', f));
  }
}

// 5. 3D-Bibliothek
await mkdir(path.join(out, 'vendor'), { recursive: true });
await cp(path.join(mods, 'three/build/three.min.js'), path.join(out, 'vendor/three.min.js'));

console.log(`Fertig: ${out}/ (Repository ${repo})`);
