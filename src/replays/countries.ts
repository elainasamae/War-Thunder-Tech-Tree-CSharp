import usa from './flags/usa.svg';
import germany from './flags/germany.svg';
import ussr from './flags/ussr.svg';
import britain from './flags/britain.svg';
import japan from './flags/japan.svg';
import china from './flags/china.svg';
import italy from './flags/italy.svg';
import france from './flags/france.svg';
import sweden from './flags/sweden.svg';
import israel from './flags/israel.svg';

export const replayCountries: Record<string, { name: string; flag: string }> = {
  usa: { name: '美国', flag: usa },
  germany: { name: '德国', flag: germany },
  ussr: { name: '苏联', flag: ussr },
  britain: { name: '英国', flag: britain },
  japan: { name: '日本', flag: japan },
  china: { name: '中国', flag: china },
  italy: { name: '意大利', flag: italy },
  france: { name: '法国', flag: france },
  sweden: { name: '瑞典', flag: sweden },
  israel: { name: '以色列', flag: israel },
};
