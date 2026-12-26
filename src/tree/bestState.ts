import { siteLanguage } from '../shared/site-language';

// The card shows one state only: every modification researched, crew fully trained (user, 2026-12-24).
const texts = {
  note: {
    zh: '数值为满级乘员组、全部改装件时的最佳状态。',
    'zh-TW': '數值為滿級乘員組、全部改裝件時的最佳狀態。',
    en: 'Values are the best state: fully trained crew and all modifications.',
    de: 'Werte im Bestzustand: voll ausgebildete Besatzung, alle Modifikationen.',
    es: 'Valores en su mejor estado: tripulación al máximo y todas las modificaciones.',
    fr: 'Valeurs à l\'état optimal : équipage au maximum et toutes les modifications.',
    ja: '搭乗員最大・全改良時の最良値です。',
    ko: '최대 숙련 승무원과 모든 개조를 적용한 최고 상태 값입니다.',
    pl: 'Wartości w najlepszym stanie: w pełni wyszkolona załoga i wszystkie modyfikacje.',
    pt: 'Valores no melhor estado: tripulação no máximo e todas as modificações.',
    ru: 'Значения в лучшем состоянии: экипаж максимального уровня и все модификации.',
  },
  estimate: {
    zh: '（街机估算）',
    'zh-TW': '（街機估算）',
    en: ' (arcade estimate)',
    de: ' (Arcade-Schätzung)',
    es: ' (estimación arcade)',
    fr: ' (estimation arcade)',
    ja: '（アーケード推定）',
    ko: ' (아케이드 추정)',
    pl: ' (szacunek zręcznościowy)',
    pt: ' (estimativa arcade)',
    ru: ' (оценка для аркады)',
  },
  reload: {
    zh: '装填时间（王牌乘员）',
    'zh-TW': '裝填時間（王牌乘員）',
    en: 'Reload time (ace crew)',
    de: 'Nachladezeit (Ass-Besatzung)',
    es: 'Tiempo de recarga (tripulación as)',
    fr: 'Temps de rechargement (équipage as)',
    ja: '装填時間（エース搭乗員）',
    ko: '재장전 시간 (에이스 승무원)',
    pl: 'Czas przeładowania (załoga asów)',
    pt: 'Tempo de recarga (tripulação ás)',
    ru: 'Время перезарядки (экипаж-ас)',
  },
  reloadShort: {
    zh: '装填（王牌）',
    'zh-TW': '裝填（王牌）',
    en: 'Reload (ace)',
    de: 'Nachladen (Ass)',
    es: 'Recarga (as)',
    fr: 'Rechargement (as)',
    ja: '装填（エース）',
    ko: '재장전 (에이스)',
    pl: 'Przeładowanie (as)',
    pt: 'Recarga (ás)',
    ru: 'Перезарядка (ас)',
  },
};
export function bestText(key: keyof typeof texts) {
  const text: Record<string, string> = texts[key];
  return text[siteLanguage] ?? text.en;
}

/** The end of a stock-to-upgraded range that the upgraded vehicle has: less is better for these. */
const lessIsBetter = new Set(['turn_time', 'takeoff_run', 'base_weight']);
export function bestValue(range: { minimum: unknown; maximum: unknown }, field?: string) {
  return field && lessIsBetter.has(field) ? range.minimum : range.maximum;
}
