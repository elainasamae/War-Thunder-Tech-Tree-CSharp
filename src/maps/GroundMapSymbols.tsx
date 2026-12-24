import tank from './air-symbols/objective_tank.svg';
import outline from './ground-symbols/objective_tank_outline.svg';
import zone from './ground-symbols/objective_capturezone.svg';
import zoneA from './ground-symbols/basezone_small_mark_a.svg';
import zoneB from './ground-symbols/basezone_small_mark_b.svg';
import zoneC from './ground-symbols/basezone_small_mark_c.svg';
import zoneD from './ground-symbols/basezone_small_mark_d.svg';
import type { Capture } from './model';

// The ground mission briefings use tank and basezone_A…D. Match the sizes in
// config/hud.blk and tint only the white parts of the gameuiskin glyphs.
const zones = [zoneA, zoneB, zoneC, zoneD];
const tint = (team: number) => team ? `url(#ground-tint-${team})` : undefined;

export function GroundMapTints() {
  return <defs>
    {[1, 2].map(team => (
      <filter id={`ground-tint-${team}`} key={team} colorInterpolationFilters="sRGB">
        <feFlood floodColor={`var(--map-team-${team})`} result="team" />
        <feComposite in="SourceGraphic" in2="team" operator="arithmetic" k1="1" />
      </filter>
    ))}
  </defs>;
}

export function ZoneIcon({ point, pixel }: { point: Capture; pixel: number }) {
  // Some team-owned points have only the mission's zero-based icon index.
  const index = point.label ? point.label.charCodeAt(0) - 65 : point.index;
  const href = index === undefined ? zone : zones[index] ?? zone;
  return <image className="maps-zone-icon" href={href} filter={tint(point.team)}
    transform={`translate(${point.x} ${-point.z}) scale(${pixel})`}
    x={-10.5} y={-10.5} width={21} height={21} />;
}

export function SpawnIcon({ team }: { team: number }) {
  return <>
    <image href={outline} x={-18} y={-18} width={36} height={36} style={{ filter: 'brightness(0)' }} />
    <image href={tank} x={-18} y={-18} width={36} height={36} filter={tint(team)} />
  </>;
}
