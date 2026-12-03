let loaded = false;

/** Adds `/w.js` once, so pages can show `<donut-button>` and `<donut-widget>` as a site would. */
export function loadWidgetScript() {
  if (loaded) return;
  loaded = true;
  const s = document.createElement('script');
  s.src = '/w.js';
  s.async = true;
  document.head.appendChild(s);
}
