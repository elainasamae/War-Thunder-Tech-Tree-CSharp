import { chineseSite, uiText } from './site-language';
import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import './theme.css';
import './mobile.css';
import './tablet.css';
import './desktop-review.css';
import './navigation.css';
import './tactical.css';

type Preference = 'system' | 'light' | 'dark';
const key = 'wt-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();
function stored(): Preference {
  try {
    const value = localStorage.getItem(key);
    // First visit (nothing stored) opens in the light theme.
    return value === 'light' || value === 'dark' || value === 'system' ? value : 'light';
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

/** One button: each click switches between the light and the dark theme. The icon and the label show
 *  the theme in use (a stored "follow the system" preference keeps working until the first click). */
export function ThemeControl() {
  const current = useSyncExternalStore(subscribe, () => preference);
  const theme = current === 'system' ? (media.matches ? 'dark' : 'light') : current;
  const Icon = theme === 'dark' ? Moon : Sun;
  const name = uiText(theme === 'dark' ? '夜间模式' : '浅色模式');
  const label = `${uiText('页面主题')}${chineseSite ? '：' : ': '}${name}`;
  return (
    <button
      type="button"
      className="theme-control"
      aria-label={label}
      title={label}
      data-theme-choice={theme}
      onClick={() => {
        preference = theme === 'dark' ? 'light' : 'dark';
        try {
          localStorage.setItem(key, preference);
        } catch {
          /* Still works when storage is unavailable. */
        }
        apply();
      }}
    >
      <Icon size={17} aria-hidden="true" />
      {/* Shown in the sidebar only. */}
      <span className="theme-control-name" aria-hidden="true">{name}</span>
    </button>
  );
}
