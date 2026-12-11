// Bundles each 3D summary into one self-contained HTML file (script, styles and fonts inline).
//   node build.mjs            -> dist/<page>/index.html
//   node build.mjs --deploy   -> also copies the pages to ../docs/<page>/index.html (GitHub Pages)
import { build } from 'esbuild';
import fs from 'node:fs';

const PAGES = [
  { src: 'pi', slug: 'ml-labb-1-pi-3d' },
  { src: 'fjader', slug: 'ml-labb-3-tyngdkraft-fjaderkraft-3d' },
];
const dev = process.argv.includes('--dev');
const deploy = process.argv.includes('--deploy');

const face = (family, file, weight, style = 'normal') => {
  const b64 = fs.readFileSync(`fonts/${file}`).toString('base64');
  return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
};
const fonts = [
  face('Fira Sans', 'FiraSans-Light.woff2', 300),
  face('Fira Sans', 'FiraSans-Regular.woff2', 400),
  face('Fira Sans', 'FiraSans-Italic.woff2', 400, 'italic'),
  face('Fira Sans', 'FiraSans-Medium.woff2', 500),
  face('Fira Sans', 'FiraSans-SemiBold.woff2', 600),
  face('Fira Sans', 'FiraSans-Bold.woff2', 700),
  face('Fira Math Sym', 'FiraMathSym.woff2', 400),
].join('\n');
const css = fs.readFileSync('src/engine/style.css', 'utf8');

for (const p of PAGES) {
  if (!fs.existsSync(`src/${p.src}/main.js`)) { console.log(`skip ${p.slug} (no source yet)`); continue; }
  const result = await build({
    entryPoints: [`src/${p.src}/main.js`], bundle: true, minify: !dev, format: 'iife', target: 'es2020',
    write: false, legalComments: 'eof', logLevel: 'warning', loader: { '.json': 'json' },
  });
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  let html = fs.readFileSync(`src/${p.src}/page.html`, 'utf8');
  html = html.replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
  fs.mkdirSync(`dist/${p.slug}`, { recursive: true });
  fs.writeFileSync(`dist/${p.slug}/index.html`, html);
  console.log(`dist/${p.slug}/index.html  ${(html.length / 1024).toFixed(0)} KB  (script ${(js.length / 1024).toFixed(0)} KB)`);
  if (deploy) {
    fs.mkdirSync(`../docs/${p.slug}`, { recursive: true });
    fs.copyFileSync(`dist/${p.slug}/index.html`, `../docs/${p.slug}/index.html`);
    console.log(`  -> ../docs/${p.slug}/index.html`);
  }
}
