const STORAGE_KEY = 'docsify-theme';

export function bindTheme(select) {
  const root = document.documentElement;
  const media = matchMedia('(prefers-color-scheme: dark)');

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (['system', 'light', 'dark'].includes(saved)) select.value = saved;
  } catch {
    // Storage may be unavailable in restricted contexts.
  }

  const apply = () => {
    const isDark = select.value === 'dark' || (select.value === 'system' && media.matches);
    root.dataset.theme = isDark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg-canvas').trim() || (isDark ? '#000000' : '#edf2fa');
  };

  select.addEventListener('change', () => {
    try {
      localStorage.setItem(STORAGE_KEY, select.value);
    } catch {
      // Session-only preference.
    }
    apply();
  });

  media.addEventListener('change', apply);
  apply();
}
