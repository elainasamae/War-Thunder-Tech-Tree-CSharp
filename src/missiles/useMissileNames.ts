import { useEffect, useState } from 'react';
import { missileName as formatName, type Missile } from './physics';
import { chineseVehicleNames, saveVehicleNameLanguage } from '../shared/site-language';
const languageEvent = 'wt-name-language';
export function useMissileNames() {
  const [chinese, setChinese] = useState(chineseVehicleNames);
  useEffect(() => {
    const sync = () => setChinese(chineseVehicleNames());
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
    saveVehicleNameLanguage(next);
    setChinese(next);
  };
  return { chinese, toggleChinese, missileName: (m: Missile) => formatName(m, chinese) };
}
