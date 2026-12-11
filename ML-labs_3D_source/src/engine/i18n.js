// Language (Swedish by default, English on request) and number formatting.
// Static text is written twice in the page, <x class="sv"> and <x class="en">, and CSS shows one of them.
// Text inside the 3D figures uses T(sv, en) and is rebuilt when the language changes.

export const I18N = { lang: 'sv' };
const listeners = [];

export const T = (sv, en) => (I18N.lang === 'en' ? en : sv);
export const onLang = (fn) => listeners.push(fn);

// x with dec decimals: decimal comma and a real minus sign in Swedish, decimal point in English
export function fmt(x, dec = 2) {
  if (x === null || x === undefined || !isFinite(x)) return '–';
  let s = Math.abs(x).toFixed(dec);
  const zero = Number(s) === 0;
  if (I18N.lang === 'sv') s = s.replace('.', ',');
  return (x < 0 && !zero ? '−' : '') + s;
}
// always with a sign: +0,12 or −0,58
export function fmtS(x, dec = 2) {
  const s = fmt(x, dec);
  return s.startsWith('−') || s === '–' ? s : `+${s}`;
}
// about n significant figures, no powers of ten
export function sig(x, n = 3) {
  if (!x) return fmt(0, 0);
  const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
  return fmt(x, d);
}
// the notebook's rounding rule: the uncertainty to one significant figure, the value to the same decimal place
export function withUnc(x, u) {
  const places = Math.max(0, -Math.floor(Math.log10(u)));
  return { x: fmt(Number(x.toFixed(places)), places), u: fmt(Number(u.toFixed(places)), places), places };
}

export function setLang(lang) {
  I18N.lang = lang === 'en' ? 'en' : 'sv';
  document.documentElement.lang = I18N.lang;
  const t = document.querySelector('meta[name="title-' + I18N.lang + '"]');
  if (t) document.title = t.content;
  for (const b of document.querySelectorAll('[data-setlang]')) b.setAttribute('aria-pressed', String(b.dataset.setlang === I18N.lang));
  try { localStorage.setItem('ml-labs-lang', I18N.lang); } catch (e) { /* storage may be blocked */ }
  for (const fn of listeners) fn(I18N.lang);
}

export function initLang() {
  let lang = 'sv';
  const q = new URLSearchParams(location.search).get('lang');
  if (q) lang = q;
  else {
    try { lang = localStorage.getItem('ml-labs-lang') || 'sv'; } catch (e) { lang = 'sv'; }
  }
  for (const b of document.querySelectorAll('[data-setlang]')) b.addEventListener('click', () => setLang(b.dataset.setlang));
  setLang(lang);
}

// the same formats, always in English (for the sections that are always in English)
const inEN = (fn) => (...a) => { const p = I18N.lang; I18N.lang = 'en'; try { return fn(...a); } finally { I18N.lang = p; } };
export const fmtEN = inEN(fmt);
export const fmtSEN = inEN(fmtS);
export const TEN = (sv, en) => en;
// run fn with the language of the element (English inside .force-en)
export function inLangOf(el, fn) { return el && el.closest && el.closest('.force-en') ? inEN(fn)() : fn(); }
