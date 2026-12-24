import { missileName as formatName, type Missile } from './physics';
import { chineseSite } from '../shared/site-language';

export function useMissileNames() {
  return { chinese: chineseSite, missileName: (m: Missile) => formatName(m, chineseSite) };
}
