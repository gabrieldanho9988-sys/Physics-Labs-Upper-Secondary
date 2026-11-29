// Answer fields: what a student types is kept in this browser only (localStorage), nothing is sent anywhere.
const PREFIX = 'lab-resistorer-ohms-lag:';
const store = {
  get(k) { try { return window.localStorage.getItem(PREFIX + k); } catch (e) { return null; } },
  set(k, v) { try { window.localStorage.setItem(PREFIX + k, v); } catch (e) { /* storage unavailable */ } },
  clear(keys) { try { for (const k of keys) window.localStorage.removeItem(PREFIX + k); } catch (e) { /* storage unavailable */ } },
};

export function initForms() {
  const fields = [...document.querySelectorAll('[data-save]')];
  for (const el of fields) {
    const v = store.get(el.dataset.save);
    if (v !== null) el.value = v;
    el.addEventListener('input', () => store.set(el.dataset.save, el.value));
  }
  const clear = document.querySelector('[data-clear-answers]');
  if (clear) {
    clear.addEventListener('click', () => {
      if (!fields.some((el) => el.value)) return;
      store.clear(fields.map((el) => el.dataset.save));
      for (const el of fields) el.value = '';
    });
  }
}
