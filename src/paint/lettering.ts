import { CanvasTexture } from 'three';

export type Lettering = {
  content: string;
  family: string;
  bold: boolean;
  fill: string;
  outline: string;
  thickness: number;
};

// Work in em-relative units so changing width on the model also scales the outline.
export function letteringTexture(style: Lettering) {
  const canvas = document.createElement('canvas');
  // Kept in memory: a canvas that moves there from the graphics card later on comes back with its colours rounded otherwise.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = (style.bold ? '700' : '400') + ' 256px ' + style.family;
  ctx.font = font;
  const metrics = ctx.measureText(style.content);
  const stroke = (256 * style.thickness) / 100;
  const padding = stroke + 6;
  const width =
    Math.max(1, metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight) + 2 * padding;
  const height =
    Math.max(1, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) + 2 * padding;
  const factor = Math.min(2, 1536 / Math.max(width, height));
  canvas.width = Math.ceil(width * factor);
  canvas.height = Math.ceil(height * factor);
  ctx.scale(factor, factor);
  ctx.font = font;
  ctx.lineJoin = 'round';
  const x = padding + metrics.actualBoundingBoxLeft,
    y = padding + metrics.actualBoundingBoxAscent;
  if (stroke > 0) {
    ctx.strokeStyle = style.outline;
    ctx.lineWidth = stroke * 2;
    ctx.strokeText(style.content, x, y);
  }
  ctx.fillStyle = style.fill;
  ctx.fillText(style.content, x, y);
  return new CanvasTexture(canvas);
}
