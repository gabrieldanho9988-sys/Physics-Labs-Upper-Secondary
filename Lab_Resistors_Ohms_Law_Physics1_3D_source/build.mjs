// Bundles the 3D lab into one self-contained HTML file: dist/index.html (script, styles and fonts inline).
import { build } from 'esbuild';
import fs from 'node:fs';

const dev = process.argv.includes('--dev');
const result = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: !dev, format: 'iife', target: 'es2020',
  write: false, legalComments: 'eof', logLevel: 'warning',
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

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

const css = fs.readFileSync('src/style.css', 'utf8');
let html = fs.readFileSync('src/page.html', 'utf8');
html = html.replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB  (script ${(js.length / 1024).toFixed(0)} KB)`);
