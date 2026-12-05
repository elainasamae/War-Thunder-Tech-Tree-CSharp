import catalogue from './projectile-sprites.json';
import type { Shell } from './sim';

export type ReplayAmmunition = Pick<Shell, 'name' | 'bullet' | 'family'>;
interface Sprite { rect: number[]; edge: number[][] }
export interface ProjectileAppearance { model: string; sprite: Sprite; width: number }
const rounds: Record<string, string> = catalogue.rounds;
const sprites: Record<string, Sprite> = catalogue.sprites;

export function projectileArt(ammunition?: ReplayAmmunition): ProjectileAppearance {
  const model = (ammunition?.bullet && rounds[ammunition.bullet])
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
