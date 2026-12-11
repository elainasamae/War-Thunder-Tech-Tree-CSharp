import { useEffect } from 'react';
import { installClickStars } from './click-stars';

export function useClickStars() {
  useEffect(installClickStars, []);
}
