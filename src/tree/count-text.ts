import { isNaval, type VehicleType } from './types';

/** A text that counts vehicles, with the counting word for ships in a naval tree (Chinese, Japanese, Korean). */
export const countText = (type: VehicleType, text: string) =>
  isNaval(type) ? text.replace(/[辆輛]/, '艘').replace('両', '隻').replace('대', '척') : text;
