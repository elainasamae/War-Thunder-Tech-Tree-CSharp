// Exports the tech tree as it looks on screen: the whole tree canvas (rank bands, research lines,
// cards, the chosen vehicles highlighted) at 100 % zoom, under a title strip and above the research
// plan totals, in the page's current light or dark theme. html-to-image copies the live DOM with
// its computed styles; vehicle pictures come from the official encyclopedia, which allows
// cross-origin use.
import { toCanvas } from 'html-to-image';

export type TreeImage = {
  /** The `.tree-canvas` element (its own size is the unscaled tree). */
  tree: HTMLElement;
  title: string;
  subtitle: string;
  flag?: string;
  totals: [label: string, value: string, accent?: boolean][];
};

const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const HEADER = 96,
  FOOTER = 104,
  PAD = 32;
// Browsers refuse canvases much beyond 16k pixels a side or ~100M pixels in all.
const MAX_SIDE = 16000,
  MAX_AREA = 90_000_000;

function cssColor(name: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}
function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/**
 * Gets the live tree ready to be copied, and returns how to undo it: SVG lines take their
 * stylesheet colour and width as attributes (the copy keeps attributes, not SVG styles), and lazy
 * vehicle pictures, including those scrolled out of view, are loaded first (a lazy picture never
 * loads inside the copy).
 */
async function prepare(node: HTMLElement) {
  const undo: (() => void)[] = [];
  for (const path of node.querySelectorAll<SVGElement>('svg path, svg line, svg polyline')) {
    const style = getComputedStyle(path);
    for (const [name, value] of [['stroke', style.stroke], ['stroke-width', style.strokeWidth], ['fill', style.fill]] as const) {
      const before = path.getAttribute(name);
      path.setAttribute(name, value);
      undo.push(() => (before === null ? path.removeAttribute(name) : path.setAttribute(name, before)));
    }
  }
  const pictures = [...node.querySelectorAll('img')].filter((img) => img.style.display !== 'none');
  for (const img of pictures)
    if (img.loading === 'lazy') {
      img.loading = 'eager';
      undo.push(() => (img.loading = 'lazy'));
    }
  await Promise.race([
    Promise.all(pictures.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined)))),
    new Promise((resolve) => setTimeout(resolve, 15000)),
  ]);
  return () => undo.reverse().forEach((step) => step());
}

export async function renderTreeImage(input: TreeImage): Promise<Blob> {
  const width = input.tree.offsetWidth,
    treeHeight = input.tree.offsetHeight;
  const height = HEADER + treeHeight + FOOTER;
  const ratio = Math.max(0.5, Math.min(2, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height))));
  const background = getComputedStyle(document.body).backgroundColor || cssColor('--bg', '#0f1318');
  const restore = await prepare(input.tree);
  let tree: HTMLCanvasElement;
  try {
    tree = await toCanvas(input.tree, {
      width,
      height: treeHeight,
      pixelRatio: ratio,
      backgroundColor: background,
      // The on-screen zoom is a transform on this element; the export is always at 100 %.
      style: { transform: 'none', transformOrigin: '0 0' },
      // A picture that cannot be fetched becomes blank instead of failing the whole export; pictures
      // the page already hid after a load error are left out.
      imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
      filter: (child) => !(child instanceof HTMLImageElement && child.style.display === 'none'),
    });
  } finally {
    restore();
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d')!;
  context.scale(ratio, ratio);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  const text = cssColor('--text', '#eef1f5'),
    muted = cssColor('--muted', '#8a94a6'),
    accent = cssColor('--accent', '#e3a52a'),
    line = cssColor('--line', '#2a323d');

  // Title strip: flag, nation and branch, mode and date.
  let x = PAD;
  const flag = input.flag ? await loadImage(input.flag) : null;
  if (flag) {
    context.drawImage(flag, x, 28, 54, 36);
    x += 70;
  }
  context.textBaseline = 'top';
  context.fillStyle = text;
  context.font = `700 30px ${FONT}`;
  context.fillText(input.title, x, 24);
  context.fillStyle = muted;
  context.font = `400 15px wt_symbol, ${FONT}`;
  context.fillText(input.subtitle, x, 62);

  context.drawImage(tree, 0, HEADER, width, treeHeight);

  // Research plan totals, as in the bar under the tree.
  const top = HEADER + treeHeight;
  context.strokeStyle = line;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(PAD, top + 0.5);
  context.lineTo(width - PAD, top + 0.5);
  context.stroke();
  let tx = PAD;
  for (const [label, value, highlight] of input.totals) {
    context.fillStyle = muted;
    context.font = `400 14px ${FONT}`;
    context.fillText(label, tx, top + 22);
    context.fillStyle = highlight ? accent : text;
    context.font = `700 26px ${FONT}`;
    context.fillText(value, tx, top + 44);
    tx += Math.max(context.measureText(value).width, 90) + 56;
  }
  context.fillStyle = muted;
  context.font = `400 13px ${FONT}`;
  const site = 'WTWIKI 战争雷霆中文工具站 · wtwiki.pw/tree/';
  context.fillText(site, width - PAD - context.measureText(site).width, top + 76);

  // A whole tree is tall: as PNG it runs to tens of megabytes, as a high-quality JPEG about two.
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('EXPORT_FAILED'))), 'image/jpeg', 0.92));
}

/** Saves a blob as a file through a temporary link. */
export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
