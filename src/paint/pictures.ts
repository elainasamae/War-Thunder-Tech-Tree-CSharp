/** Longest side of a picture for a decal; no texture of the game shows more. */
const LONGEST = 2048;
/** How a finished file ends. Browsers open one that was cut off as well and leave the missing part empty. */
const ENDINGS: Record<string, number[]> = {
  'image/png': [0x49, 0x45, 0x4e, 0x44],
  'image/jpeg': [0xff, 0xd9],
};

/** Whether the end of a picture file is there. Some programs write a little more behind it. */
export function isWholeFile(tail: Uint8Array, type: string) {
  const ending = ENDINGS[type];
  if (!ending) return true;
  for (let i = tail.length - ending.length; i >= 0; i--)
    if (ending.every((byte, k) => tail[i + k] === byte)) return true;
  return false;
}
/** An error with a sentence for the user. */
export const wrong = (text: string) => Object.assign(Error(text), { said: true });

/** Reads a picture file for a decal. Fails with a sentence for the user. */
export async function readPicture(source: File) {
  if (!Object.hasOwn(ENDINGS, source.type) && source.type !== 'image/webp')
    throw wrong('只支持 PNG、JPEG 或 WebP 图片');
  const tail = new Uint8Array(await source.slice(-65536).arrayBuffer());
  const img = new Image(),
    url = URL.createObjectURL(source);
  try {
    img.src = url;
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  if (!isWholeFile(tail, source.type)) throw wrong('图片文件不完整，请重新保存或下载后再试');
  const ratio = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight)),
    canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
  // As in lettering.ts.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let some = false;
  for (let i = 3; !some && i < data.length; i += 4) some = data[i] > 12;
  if (!some) throw wrong('这张图片是全透明的，没有可以贴的内容');
  return canvas;
}
/** What to tell about a picture that could not be read. */
export const pictureFault = (error: unknown) =>
  error instanceof Error && 'said' in error
    ? error.message
    : '无法读取图片，请选择有效的 PNG、JPEG 或 WebP';
