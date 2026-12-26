import catalogue from './projectile-sprites.json';
import type { Shell } from './sim';

export type ReplayAmmunition = Pick<Shell, 'name' | 'bullet' | 'family'>;
interface Sprite { rect: number[]; edge: number[][] }
export interface ProjectileAppearance { model: string; sprite: Sprite; width: number }
const rounds: Record<string, string> = catalogue.rounds;
const sprites: Record<string, Sprite> = catalogue.sprites;
const legacyKeys = new Map([
  ['S-5KP', '57mm_s_5kp@480'],
  ['Granata da 100 Mod.914', '100mm_gr_mod914@244'],
]);

export function projectileKey(ammunition?: Pick<ReplayAmmunition, 'bullet' | 'name'>) {
  return ammunition?.bullet || (ammunition && legacyKeys.get(ammunition.name));
}

export function mappedModel(key?: string) {
  return key && Object.hasOwn(rounds, key) ? rounds[key] : undefined;
}

export function projectilePreview(ammunition: ReplayAmmunition, url: string) {
  const { sprite, model } = projectileArt(ammunition);
  const [x, y, width, height] = sprite.rect;
  const [sw, sh] = catalogue.size;
  const scale = Math.min(92 / width, 24 / height);
  return {
    'aria-hidden': true, 'data-projectile': model,
    style: {
      display: 'inline-block', width: width * scale, height: height * scale,
      backgroundImage: 'url("' + url + '")', backgroundRepeat: 'no-repeat',
      backgroundSize: sw * scale + 'px ' + sh * scale + 'px',
      backgroundPosition: -x * scale + 'px ' + -y * scale + 'px',
    },
  };
}

export function projectileArt(ammunition?: ReplayAmmunition): ProjectileAppearance {
  const model = mappedModel(projectileKey(ammunition))
    || catalogue.families[ammunition?.family ?? 'ap'];
  const width = model.startsWith('ac_') ? 25 : model.startsWith('tank_shell_apdsfs') ? 52
    : model.startsWith('tank_shell_') ? 36 : 48;
  return { model, sprite: sprites[model], width };
}

export function drawProjectile(ctx: CanvasRenderingContext2D, art: ProjectileAppearance, sheet?: CanvasImageSource) {
  const [x, y, width, height] = art.sprite.rect;
  ctx.save();
  ctx.scale(art.width / width, art.width / width);
  ctx.translate(-width, -height / 2);
  if (sheet) {
    ctx.drawImage(sheet, x, y, width, height, 0, 0, width, height);
  } else {
    // Use the outline of this same model until its colour texture is available.
    const edge = art.sprite.edge;
    ctx.beginPath();
    ctx.moveTo(edge[0][0], edge[0][1]);
    for (const [column, top] of edge) ctx.lineTo(column, top);
    for (let i = edge.length - 1; i >= 0; i--) ctx.lineTo(edge[i][0], edge[i][2]);
    ctx.closePath();
    const metal = ctx.createLinearGradient(0, 0, 0, height);
    metal.addColorStop(0, '#72746b'); metal.addColorStop(.38, '#d5d1b8'); metal.addColorStop(1, '#555750');
    ctx.fillStyle = metal; ctx.fill();
  }
  ctx.restore();
}
