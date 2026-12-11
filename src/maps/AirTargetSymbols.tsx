import tracked from './air-symbols/pix_tracked_radar.svg';
import wheeled from './air-symbols/pix_wheeled_radar.svg';
import emplacement from './air-symbols/pix_airdefence_radar.svg';
import spaa from './air-symbols/pix_spaa_radar.svg';
import structure from './air-symbols/pix_structure_radar.svg';
import infantry from './air-symbols/pix_infantry_radar.svg';
import bombZone from './air-symbols/bombingzone_small_side_axis.svg';

// config/hud.blk -> radar.mapIcons shares glyphs across several unit categories.
// Keep the category key for the marker's label and use the game's display dimensions.
const fixedGun = { image: emplacement, width: 10, height: 9 };
const mobileAirDefence = { image: spaa, width: 13, height: 11 };
const fixedStructure = { image: structure, width: 9, height: 9 };
const targets: Record<string, { image: string; width: number; height: number }> = {
  armor: { image: tracked, width: 9, height: 6 },
  vehicle: { image: wheeled, width: 8, height: 8 },
  aaa: fixedGun,
  spaa: mobileAirDefence,
  sam: mobileAirDefence,
  gun: fixedGun,
  howitzer: fixedGun,
  antiTankGun: fixedGun,
  pillbox: fixedGun,
  lightPillbox: fixedGun,
  heavyPillbox: fixedGun,
  fort: fixedStructure,
  infantry: { image: infantry, width: 10, height: 14 },
  bridge: fixedStructure,
  base: { image: bombZone, width: 21, height: 27 },
  radar: mobileAirDefence,
};

export const airTeamColors = ['#647180', '#2169b5', '#c63b30'];

export function targetSize(kind: string) {
  return targets[kind] ?? targets.fort;
}

export function AirTargetSymbols() {
  return <defs>
    {airTeamColors.map((color, team) =>
      <filter key={team} id={'air-target-tint-' + team} colorInterpolationFilters="sRGB">
        <feFlood floodColor={color} result="tint"/>
        <feComposite in="SourceGraphic" in2="tint" operator="arithmetic" k1="1"/>
      </filter>
    )}
    {Object.entries(targets).map(([kind, { image, width, height }]) =>
      <symbol key={kind} id={'air-symbol-' + kind} viewBox={`0 0 ${width} ${height}`}>
        <image href={image} width={width} height={height}/>
      </symbol>
    )}
  </defs>;
}

export function AirTargetIcon({ kind, team, scale=1 }: { kind: string; team: number; scale?:number }) {
  const symbol = Object.hasOwn(targets, kind) ? kind : 'fort';
  const size = targetSize(symbol);
  const width=size.width*scale, height=size.height*scale;
  return <use className="maps-target-symbol" href={'#air-symbol-' + symbol}
    x={-width / 2} y={-height / 2} width={width} height={height}
    filter={`url(#air-target-tint-${team})`}/>;
}
