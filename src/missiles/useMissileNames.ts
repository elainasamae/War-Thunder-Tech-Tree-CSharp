import { useEffect, useState } from 'react';
import { missileName as formatName, type Missile } from './physics';
const languageEvent = 'wt-name-language';
let fallback = true;
function readChinese() {
  try { return JSON.parse(localStorage.getItem('wt-settings') || '{}').chinese !== false; }
  catch { return fallback; }
}
export function useMissileNames() {
  const [chinese, setChinese] = useState(readChinese);
  useEffect(() => {
    const sync = () => setChinese(readChinese());
    const changed = (event: Event) => setChinese((event as CustomEvent<boolean>).detail);
    window.addEventListener('storage', sync);
    window.addEventListener(languageEvent, changed);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(languageEvent, changed);
    };
  }, []);
  const toggleChinese = () => {
    const next = !chinese;
    fallback = next;
    try {
      const existing = JSON.parse(localStorage.getItem('wt-settings') || '{}');
      localStorage.setItem('wt-settings', JSON.stringify({ ...existing, chinese: next }));
    } catch { /* Name switching remains available if storage is blocked. */ }
    window.dispatchEvent(new CustomEvent(languageEvent, { detail: next }));
    setChinese(next);
  };
  return { chinese, toggleChinese, missileName: (m: Missile) => formatName(m, chinese) };
}
