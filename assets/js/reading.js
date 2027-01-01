/* Só nas páginas de artigo. Executado antes do CSS para restaurar a preferência. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root.hasAttribute('data-reading-page')) return;
  const key = 'kemuel-leitura';
  let preference = { size: 1, theme: 'light' };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isInteger(saved?.size) && saved.size >= 0 && saved.size <= 3) preference.size = saved.size;
    if (['light', 'night'].includes(saved?.theme)) preference.theme = saved.theme;
  } catch { /* Armazenamento indisponível ou preferência inválida: leitura continua. */ }
  function apply() {
    root.dataset.readingSize = String(preference.size);
    root.dataset.readingTheme = preference.theme;
  }
  apply();

  function init() {
    const settings = document.querySelector('[data-reading-settings]');
    if (!settings) return;
    const toggle = settings.querySelector('[data-reading-toggle]');
    const panel = document.getElementById(toggle.getAttribute('aria-controls'));
    const sizeButtons = [...settings.querySelectorAll('[data-reading-size-choice]')];
    const themeButtons = [...settings.querySelectorAll('[data-reading-theme-choice]')];
    const status = settings.querySelector('[data-reading-storage-status]');
    function refresh() {
      apply();
      sizeButtons.forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.dataset.readingSizeChoice) === preference.size));
      });
      themeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.readingThemeChoice === preference.theme)));
    }
    function save() {
      refresh();
      try {
        localStorage.setItem(key, JSON.stringify(preference));
        status.textContent = '';
      } catch { status.textContent = 'Os ajustes valem nesta leitura, mas não puderam ser guardados.'; }
      document.dispatchEvent(new Event('kemuel:reading-change'));
    }
    function close(restore = true) {
      if (panel.hidden) return;
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (restore) toggle.focus({ preventScroll: true });
    }
    toggle.addEventListener('click', () => {
      if (!panel.hidden) return close();
      panel.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      sizeButtons.find(button => button.getAttribute('aria-pressed') === 'true')?.focus({ preventScroll: true });
    });
    settings.querySelector('[data-reading-close]').addEventListener('click', () => close());
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); close(); }
    });
    document.addEventListener('click', event => { if (!settings.contains(event.target)) close(false); });
    settings.addEventListener('focusout', event => { if (!settings.contains(event.relatedTarget)) close(false); });
    sizeButtons.forEach(button => button.addEventListener('click', () => {
      preference.size = Number(button.dataset.readingSizeChoice);
      save();
    }));
    themeButtons.forEach(button => button.addEventListener('click', () => {
      preference.theme = button.dataset.readingThemeChoice;
      save();
    }));
    refresh();
    settings.hidden = false;

    const header = document.querySelector('[data-reading-header]');
    if (!header) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let previous = Math.max(0, scrollY), pending = false;
    function showHeader() { header.removeAttribute('data-reading-hidden'); }
    function updateHeader() {
      pending = false;
      const current = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));
      const protectedHeader = current <= header.offsetHeight || header.contains(document.activeElement) || header.querySelector('[aria-expanded="true"]') || document.body.classList.contains('k-menu-open') || reduced.matches;
      if (protectedHeader || current < previous) showHeader();
      else if (current > previous) header.setAttribute('data-reading-hidden', 'true');
      previous = current;
    }
    addEventListener('scroll', () => {
      if (!pending) { pending = true; requestAnimationFrame(updateHeader); }
    }, { passive: true });
    header.addEventListener('focusin', showHeader);
    new MutationObserver(() => {
      if (header.querySelector('[aria-expanded="true"]')) showHeader();
    }).observe(header, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] });
    reduced.addEventListener('change', showHeader);
    addEventListener('pageshow', () => { previous = Math.max(0, scrollY); showHeader(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
