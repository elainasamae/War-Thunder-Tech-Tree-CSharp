import airfield from './air-symbols/objective_airfield.svg';
import carrier from './air-symbols/map_aircraft_carrier.svg';
import player from './air-symbols/map_player.svg';
import contact from './air-symbols/pix_fighter_radar.svg';
import helicopter from './air-symbols/objective_helicopter.svg';
import runway from './air-symbols/basezone_landing_strip.svg';
import storage from './air-symbols/basezone_warehouses.svg';
import hangars from './air-symbols/basezone_parking.svg';
import housing from './air-symbols/basezone_living_sector.svg';

// Same order as the module points in air-sim.json and CCRP_LABELS.
export const moduleIcons = [runway, storage, hangars, housing];
export const airTeamColors = ['#8996a4', 'var(--map-team-1)', 'var(--map-team-2)'];
export const airTint = (side: number) => `url(#air-target-tint-${side})`;

export function AirMapTints() {
  return <defs>
    {airTeamColors.map((color, team) =>
      <filter key={team} id={'air-target-tint-' + team} colorInterpolationFilters="sRGB">
        <feFlood floodColor={color} result="tint"/>
        <feComposite in="SourceGraphic" in2="tint" operator="arithmetic" k1="1"/>
      </filter>
    )}
  </defs>;
}

export function AirfieldIcon({ team }: { team: number }) {
  return <image className="air-airfield-mark" href={airfield} filter={airTint(team)}
    x={-22.5} y={-12.5} width={45} height={25}/>;
}

// config/hud.blk draws surveyed runways as lines, with a 12 px minimum length
// and a 1 px border. Coordinates are screen pixels relative to the airfield.
export function AirRunway({ x1, y1, x2, y2 }: { x1:number; y1:number; x2:number; y2:number }) {
  const half = Math.max(12, Math.hypot(x2-x1, y2-y1)) / 2;
  const angle = Math.atan2(y2-y1, x2-x1) * 180 / Math.PI;
  const d = `M${-half} 0H${half}`;
  return <g transform={`translate(${(x1+x2)/2} ${(y1+y2)/2}) rotate(${angle})`} fill="none">
    <path d={d} stroke="transparent" strokeWidth={14}/>
    <path d={d} stroke="white" strokeWidth={4} strokeLinecap="square"/>
    <path className="maps-runway-line" d={d} stroke="currentColor" strokeWidth={2}/>
  </g>;
}

export function CarrierIcon({ team, heading }: { team: number; heading: number }) {
  // The bow in map_aircraft_carrier points north-east, heading 0 points east.
  return <image href={carrier} x={-15} y={-17} width={30} height={34}
    transform={`rotate(${45-heading})`} filter={airTint(team)}/>;
}

export function FlightIcon({ team, heading, kind }: { team?: number; heading:number; kind:'aircraft'|'helicopter' }) {
  if (!team) return <image className="air-player" href={player} width={19} height={32}
    x={-9.5} y={-16} transform={`rotate(${heading+90})`}/>;
  if (kind==='helicopter') return <image href={helicopter} x={-9} y={-9} width={18} height={18}
    transform={`rotate(${heading+90})`} filter={airTint(team)}/>;
  return <image href={contact} x={-5.5} y={-5.5} width={11} height={11} filter={airTint(team)}/>;
}
