import { DEFAULTS, GROUND_DEFAULTS, SURFACE_DEFAULTS, type MissileCategory } from './physics';

export type MissileMode = 'aam' | 'agm' | 'sam';
export const CATALOGS = {
  aam: {
    category: 'air-to-air' as MissileCategory,
    label: '空空导弹',
    defaults: DEFAULTS,
    selected: ['us_aim_120a', 'su_r_27er'],
    placeholder: '搜索 AIM-120、R-73…',
    note: '目标航向：0° 同向远离，180° 迎面，90° 横向。目标保持匀速、等高。',
  },
  agm: {
    category: 'air-to-ground' as MissileCategory,
    label: '空对地导弹',
    defaults: GROUND_DEFAULTS,
    selected: ['us_agm_65d', 'su_kh_29t'],
    placeholder: '搜索 AGM-65、Kh-29…',
    note: '空对地默认目标高度与速度为 0；高度表示地表海拔，可调整移动目标的速度和航向。',
  },
  sam: {
    category: 'surface-to-air' as MissileCategory,
    label: '地对空导弹',
    defaults: SURFACE_DEFAULTS,
    selected: ['sam_152mm_mim146', 'sam_239mm_9m331'],
    placeholder: '搜索 毒刺、红缨、9M331…',
    note: '默认从静止地面平台发射；导弹初速另计游戏参数中的弹射速度。目标保持匀速、等高，制导采用近似模型。',
  },
};
export const missileModes: MissileMode[] = ['aam', 'agm', 'sam'];
export const catalogUrl = (mode: MissileMode) => `/${CATALOGS[mode].category}-ballistics.json`;
export const modeQuery = (mode: MissileMode) => (mode === 'aam' ? '' : `?type=${mode}`);
export function queryMode(): MissileMode {
  const value = new URLSearchParams(location.search).get('type');
  return value === 'sam' || value === 'agm' ? value : 'aam';
}
