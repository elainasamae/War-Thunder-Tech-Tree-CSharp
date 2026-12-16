import type { DecalImage } from './painter';

export type DecalShape = 'star' | 'roundel' | 'cross' | 'triangle' | 'stripes' | 'text' | 'image';

export type Decal = DecalImage & { canvas: HTMLCanvasElement };

function finish(canvas: HTMLCanvasElement): Decal {
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data, canvas };
}

function blank(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext('2d', { willReadFrequently: true })! };
}

/** Draws one of the built-in insignia in `colour` (and `second` where the shape has two colours). */
export function shapeDecal(shape: Exclude<DecalShape, 'text' | 'image'>, colour: string, second: string): Decal {
  const size = 512, { canvas, context } = blank(size, size), c = size / 2;
  context.fillStyle = colour;
  if (shape === 'star') {
    context.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? size * 0.19 : size * 0.48, a = -Math.PI / 2 + i * Math.PI / 5;
      context.lineTo(c + r * Math.cos(a), c + r * Math.sin(a) + size * 0.04);
    }
    context.closePath();
    context.fill();
  } else if (shape === 'roundel') {
    for (const [radius, fill] of [[0.48, colour], [0.32, second], [0.16, colour]] as const) {
      context.fillStyle = fill;
      context.beginPath();
      context.arc(c, c, size * radius, 0, Math.PI * 2);
      context.fill();
    }
  } else if (shape === 'cross') {
    const arm = size * 0.15, border = size * 0.06;
    context.fillStyle = second;
    context.fillRect(c - arm - border, size * 0.04, (arm + border) * 2, size * 0.92);
    context.fillRect(size * 0.04, c - arm - border, size * 0.92, (arm + border) * 2);
    context.fillStyle = colour;
    context.fillRect(c - arm, size * 0.04 + border, arm * 2, size * 0.92 - border * 2);
    context.fillRect(size * 0.04 + border, c - arm, size * 0.92 - border * 2, arm * 2);
  } else if (shape === 'triangle') {
    context.beginPath();
    context.moveTo(c, size * 0.06);
    context.lineTo(size * 0.96, size * 0.9);
    context.lineTo(size * 0.04, size * 0.9);
    context.closePath();
    context.fill();
  } else {
    for (let i = 0; i < 4; i++) {
      context.fillStyle = i % 2 ? second : colour;
      context.fillRect(0, i * size / 4, size, size / 4);
    }
  }
  return finish(canvas);
}

/** Renders text, such as a hull number, as a decal. */
export function textDecal(text: string, colour: string, outline: string | undefined, font = '"Barlow Condensed", "Arial Narrow", "Microsoft YaHei", sans-serif'): Decal {
  const height = 256, measure = blank(1, 1).context;
  const value = text.trim() || ' ';
  measure.font = `700 ${height * 0.8}px ${font}`;
  const width = Math.min(4096, Math.max(64, Math.ceil(measure.measureText(value).width + height * 0.3)));
  const { canvas, context } = blank(width, height);
  context.font = measure.font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  if (outline) {
    context.lineJoin = 'round';
    context.lineWidth = height * 0.08;
    context.strokeStyle = outline;
    context.strokeText(value, width / 2, height * 0.54);
  }
  context.fillStyle = colour;
  context.fillText(value, width / 2, height * 0.54);
  return finish(canvas);
}

/** Reads a picture the visitor chose, scaled to at most 1024 pixels on its longer side. */
export async function imageDecal(file: Blob): Promise<Decal> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const { canvas, context } = blank(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return finish(canvas);
  } finally {
    bitmap.close();
  }
}
