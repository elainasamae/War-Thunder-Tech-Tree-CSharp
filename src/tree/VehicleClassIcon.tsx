import type { CSSProperties } from 'react';
import type { VehicleClassIconName } from './vehicleClass';

/** The official SVG retains its own viewBox; the outer viewport controls its displayed size. */
export default function VehicleClassIcon({ icon, color }: { icon: VehicleClassIconName; color?: string }) {
  // Passed as a variable so the light theme can darken the game's pale tint (see styles.css).
  const style =
    typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
      ? ({ '--class-color': color } as CSSProperties)
      : undefined;
  return (
    <svg className="vehicle-class-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={style}>
      {icon === 'submarine' ? (
        <path fill="currentColor" d="M2 10h7V7h2V4h4v2h-2v1h3v3h4l2-2v8l-2-2H4l-3-2zM3 17h18v2H3z" />
      ) : (
        <use href={`${import.meta.env.BASE_URL}vehicle-class-icons/${icon}.svg#icon`} width="24" height="24" />
      )}
    </svg>
  );
}
