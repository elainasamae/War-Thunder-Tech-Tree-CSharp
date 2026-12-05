import type { VehicleClassIconName } from './vehicleClass';

/** The official SVG retains its own viewBox; the outer viewport controls its displayed size. */
export default function VehicleClassIcon({ icon, color }: { icon: VehicleClassIconName; color?: string }) {
  const style = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? { color } : undefined;
  return (
    <svg className="vehicle-class-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={style}>
      <use href={`${import.meta.env.BASE_URL}vehicle-class-icons/${icon}.svg#icon`} width="24" height="24" />
    </svg>
  );
}
