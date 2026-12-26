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
  /** The rendered research plan, including any squadron total. */
  plan: HTMLElement;
};

const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const HEADER = 96,
  CREDIT = 34,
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

// External <use> references don't load inside a self-contained SVG image. Copy just the
// viewBox and path from each distinct local class icon, keeping the card's own colour.
async function embedClassIcons(tree: HTMLElement) {
  const icons = new Map<string, SVGUseElement[]>();
  for (const use of tree.querySelectorAll<SVGUseElement>('.vehicle-class-icon use')) {
    const url = new URL(use.href.baseVal, document.baseURI);
    if (url.origin !== location.origin || !url.pathname.includes('/vehicle-class-icons/')) continue;
    const group = icons.get(url.pathname) ?? [];
    group.push(use);
    icons.set(url.pathname, group);
  }
  await Promise.all(
    [...icons].map(async ([url, uses]) => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) return;
        const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
        const box = doc.documentElement.getAttribute('viewBox');
        const d = doc.querySelector('path')?.getAttribute('d');
        if (!box || !d) return;
        for (const use of uses) {
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', d);
          use.ownerSVGElement?.setAttribute('viewBox', box);
          use.replaceWith(path);
        }
      } catch {
        // A missing class icon should not prevent exporting the rest of the tree.
      }
    }),
  );
}

async function prepare(tree: HTMLElement) {
  const pictures = [...tree.querySelectorAll('img')].filter((img) => img.style.display !== 'none');
  for (const img of pictures) img.loading = 'eager';
  await Promise.all([
    embedClassIcons(tree),
    document.fonts.ready,
    Promise.race([
      Promise.all(pictures.map((img) => img.decode().catch(() => undefined))),
      new Promise((resolve) => setTimeout(resolve, 15000)),
    ]),
  ]);
  // html-to-image copies the outer SVG's styles but only attributes on nested paths.
  for (const path of tree.querySelectorAll<SVGElement>('svg path, svg line, svg polyline')) {
    const style = getComputedStyle(path);
    path.setAttribute('stroke', style.stroke);
    path.setAttribute('stroke-width', style.strokeWidth);
    path.setAttribute('fill', style.fill);
  }
}

export async function renderTreeImage(input: TreeImage): Promise<Blob> {
  const width = Math.max(input.tree.offsetWidth, 640);
  // The glass theme has a transparent body. Start with the opaque page colour, then
  // composite the glass layers and viewport pattern above it before JPEG encoding.
  const background = cssColor(
    '--page',
    document.documentElement.dataset.theme === 'light' ? '#f6f8fc' : '#0b1020',
  );
  const main = input.tree.closest('.main');
  const workspace = input.tree.closest('.workspace');
  const viewport = input.tree.closest('.tree-viewport');
  const host = document.createElement('div');
  host.inert = true;
  host.style.cssText = 'position:fixed;right:100%;top:0;pointer-events:none';
  const stage = document.createElement('div');
  stage.style.width = width + 'px';
  if (main && getComputedStyle(main).backgroundColor === 'rgba(0, 0, 0, 0)') {
    // The page's moving highlights become a static background across the full height.
    stage.style.backgroundImage = ['::after', '::before']
      .map((pseudo) => getComputedStyle(document.body, pseudo).backgroundImage)
      .filter((image) => image !== 'none')
      .join(', ');
  }
  const panel = document.createElement('div');
  if (workspace) panel.style.background = getComputedStyle(workspace).background;
  const tree = input.tree.cloneNode(true) as HTMLElement;
  tree.style.transform = 'none';
  tree.style.margin = '0 auto';
  if (viewport) {
    const grid = getComputedStyle(viewport);
    tree.style.backgroundImage = grid.backgroundImage;
    tree.style.backgroundSize = grid.backgroundSize;
    tree.style.backgroundPosition = grid.backgroundPosition;
  }
  for (const label of tree.querySelectorAll<HTMLElement>('.group-toggle span'))
    label.style.whiteSpace = 'nowrap';

  const plan = input.plan.cloneNode(true) as HTMLElement;
  plan.querySelectorAll('.plan-actions, .wt-plan-announcement').forEach((node) => node.remove());
  Object.assign(plan.style, {
    position: 'static',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    margin: '12px 16px 0',
    padding: '10px 16px',
    gap: '8px 20px',
    width: 'auto',
    height: 'auto',
  });
  for (const item of plan.querySelectorAll<HTMLElement>('.plan-label, .plan-stat'))
    item.style.flex = '0 0 auto';
  panel.append(tree);
  stage.append(panel, plan);
  host.append(stage);
  (main ?? document.body).append(host);

  let content: HTMLCanvasElement, height: number, ratio: number, contentHeight: number;
  try {
    await prepare(tree);
    contentHeight = stage.offsetHeight;
    height = HEADER + contentHeight + CREDIT;
    ratio = Math.max(
      0.5,
      Math.min(2, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height))),
    );
    content = await toCanvas(stage, {
      width,
      height: contentHeight,
      pixelRatio: ratio,
      backgroundColor: background,
      imagePlaceholder:
        'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
      filter: (child) => !(child instanceof HTMLImageElement && child.style.display === 'none'),
    });
  } finally {
    host.remove();
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d')!;
  context.scale(ratio, ratio);
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  const text = cssColor('--text', '#eef1f5'),
    muted = cssColor('--muted', '#8a94a6');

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
  context.fillText(input.title, x, 24, width - x - PAD);
  context.fillStyle = muted;
  context.font = `400 15px wt_symbol, ${FONT}`;
  context.fillText(input.subtitle, x, 62, width - x - PAD);

  context.drawImage(content, 0, HEADER, width, contentHeight);
  context.fillStyle = muted;
  context.font = `400 13px ${FONT}`;
  const site = 'WTWIKI 战争雷霆中文工具站 · wtwikiapp.com/tree/';
  context.fillText(site, width - PAD - context.measureText(site).width, height - 25);

  // A whole tree is tall: as PNG it runs to tens of megabytes, as a high-quality JPEG about two.
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error('EXPORT_FAILED'))),
      'image/jpeg',
      0.92,
    ),
  );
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
