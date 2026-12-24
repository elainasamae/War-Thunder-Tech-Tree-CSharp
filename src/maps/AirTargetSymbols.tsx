import tracked from './air-symbols/pix_tracked_radar.svg';
import wheeled from './air-symbols/pix_wheeled_radar.svg';
import emplacement from './air-symbols/pix_airdefence_radar.svg';
import spaa from './air-symbols/pix_spaa_radar.svg';
import structure from './air-symbols/pix_structure_radar.svg';
import infantry from './air-symbols/pix_infantry_radar.svg';
import bombZone from './air-symbols/bombingzone_small_side_axis.svg';
import protectZone from './air-symbols/bombingzone_small_side_allies.svg';
import trackedTarget from './air-symbols/pix_tracked_radar_target.svg';
import wheeledTarget from './air-symbols/pix_wheeled_radar_target.svg';
import emplacementTarget from './air-symbols/pix_airdefence_radar_target.svg';
import spaaTarget from './air-symbols/pix_spaa_radar_target.svg';
import structureTarget from './air-symbols/pix_structure_radar_target.svg';
import infantryTarget from './air-symbols/pix_infantry_radar_target.svg';
import { AirMapTints, airTint } from './AirMapSymbols';

// config/hud.blk -> radar.mapIcons shares glyphs across several unit categories.
// Keep the category key for the marker's label and use the game's display dimensions.
const fixedGun = { image: emplacement, selected: emplacementTarget, width: 10, height: 9 };
const mobileAirDefence = { image: spaa, selected: spaaTarget, width: 13, height: 11 };
const fixedStructure = { image: structure, selected: structureTarget, width: 9, height: 9 };
const targets: Record<string, { image: string; selected?: string; width: number; height: number }> = {
  armor: { image: tracked, selected: trackedTarget, width: 9, height: 6 },
  vehicle: { image: wheeled, selected: wheeledTarget, width: 8, height: 8 },
  aaa: fixedGun,
  spaa: mobileAirDefence,
  sam: mobileAirDefence,
  gun: fixedGun,
  howitzer: fixedGun,
  antiTankGun: fixedGun,
  // Use the game's square structure glyph so the pillbox stays distinct
  // from the gun emplacements grouped around it in missions and replays.
  pillbox: fixedStructure,
  lightPillbox: fixedStructure,
  heavyPillbox: fixedStructure,
  fort: fixedStructure,
  infantry: { image: infantry, selected: infantryTarget, width: 10, height: 14 },
  bridge: fixedStructure,
  base: { image: bombZone, width: 21, height: 27 },
  protect: { image: protectZone, width: 21, height: 27 },
  radar: mobileAirDefence,
};

export function targetSize(kind: string) {
  return targets[kind] ?? targets.fort;
}

export function AirTargetSymbols() {
  return <><AirMapTints/><defs>
    {Object.entries(targets).map(([kind, { image, width, height }]) =>
      <symbol key={kind} id={'air-symbol-' + kind} viewBox={`0 0 ${width} ${height}`}>
        <image href={image} width={width} height={height}/>
      </symbol>
    )}
  </defs></>;
}

export function AirTargetIcon({ kind, team, scale=1, selected }: { kind: string; team: number; scale?:number; selected?:boolean }) {
  const symbol = kind==='base' && team===1 ? 'protect' : Object.hasOwn(targets, kind) ? kind : 'fort';
  const size = targetSize(symbol);
  const width=size.width*scale, height=size.height*scale;
  return <>
    {selected && size.selected && <image className="maps-target-highlight" href={size.selected}
      x={-width/2-scale} y={-height/2-scale} width={width+2*scale} height={height+2*scale}/>}
    <use className="maps-target-symbol" href={'#air-symbol-' + symbol}
      x={-width / 2} y={-height / 2} width={width} height={height} filter={airTint(team)}/>
  </>;
}
