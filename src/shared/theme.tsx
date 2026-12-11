import { uiText } from './site-language';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import './theme.css';
import './mobile.css';
import './navigation.css';
import './tactical.css';

type Preference = 'system' | 'light' | 'dark';
const key = 'wt-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();
function stored(): Preference {
  try {
    const value = localStorage.getItem(key);
    // First visit (nothing stored) opens in the dark tactical theme.
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'dark';
  } catch {
    return 'system';
  }
}
let preference = stored();
function apply() {
  const theme = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#0f1318' : '#e9ebe4');
  window.dispatchEvent(new Event('wt-theme-change'));
  listeners.forEach((listener) => listener());
}
media.addEventListener('change', apply);
window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === null) {
    preference = stored();
    apply();
  }
});
apply();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function ThemeControl() {
  const current = useSyncExternalStore(subscribe, () => preference);
  const Icon = current === 'system' ? Monitor : current === 'dark' ? Moon : Sun;
  return (
    <label className="theme-control" title={uiText("选择页面外观，跟随系统会自动切换昼夜主题")}>
      <Icon size={17} aria-hidden="true" />
      <select
        aria-label={uiText("页面主题")}
        value={current}
        onChange={(event) => {
          preference = event.target.value as Preference;
          try {
            localStorage.setItem(key, preference);
          } catch {
            /* Still works when storage is unavailable. */
          }
          apply();
        }}
      >
        <option value="system">{uiText("跟随系统")}</option>
        <option value="light">{uiText("浅色模式")}</option>
        <option value="dark">{uiText("夜间模式")}</option>
      </select>
    </label>
  );
}
