// Run alongside npm run preview:paint, or with PAINT_URL of the live site. Seen from where it was drawn, a stroke is one
// band of even width over everything that takes paint, from the turret over straps and gaps down to the wheels, and nothing
// else has its colour. PAINT_SHOTS=folder keeps a picture of each stroke with what is missing (red) or too much (blue).
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { fixStage, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const W = 820,
  H = 622,
  TOP = 68;
/** View (1 oblique, 2 left, 3 right, 4 front, 5 top), brush in cm, way in parts of the stage, pixels between two events. */
const STROKES = [
  { name: 'along the turrets', view: 3, size: 18, way: [0.2, 0.47, 0.8, 0.47], jump: 6 },
  { name: 'along the hull', view: 3, size: 18, way: [0.15, 0.6, 0.85, 0.6], jump: 6 },
  {
    name: 'from the turret to the wheels',
    view: 3,
    size: 18,
    way: [0.42, 0.35, 0.42, 0.78],
    jump: 6,
  },
  { name: 'across at a stroke', view: 3, size: 24, way: [0.2, 0.42, 0.75, 0.68], jump: 70 },
  { name: 'over all of it', view: 1, size: 30, way: [0.25, 0.3, 0.75, 0.7], jump: 40 },
  { name: 'over the roof', view: 5, size: 18, way: [0.2, 0.45, 0.8, 0.45], jump: 12 },
  { name: 'over the front', view: 4, size: 18, way: [0.35, 0.58, 0.65, 0.48], jump: 12 },
];
/** The greatest shares, in per cent of the band, and edges in pixels. */
const LIMITS = { gaps: 2, allGaps: 0.8, beyond: 0.5, astray: 40, uneven: 1.6 };

const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [],
  /** All of them at the end: one bad stroke does not hide the others. */
  failures = [];
const expect = (fine, text) => fine || failures.push(text);
async function open(id) {
  const page = await browser.newPage({ viewport });
  page.on('dialog', (d) => d.accept());
  page.on('pageerror', (e) => errors.push(e.message));
  // three.js reports its scenes and renderers to its developer tools, which gives the measure the model and the camera.
  await page.addInitScript(() => {
    window.seen = {};
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (!detail.render) return;
      const { render } = detail;
      detail.render = function (scene, camera) {
        if (camera.isPerspectiveCamera) Object.assign(window.seen, { scene, camera });
        return render.apply(this, arguments);
      };
    });
  });
  await page.goto(url + '?vehicle=' + id);
  await page.waitForFunction(() => !document.querySelector('#upload').disabled);
  await fixStage(page);
  await page.uncheck('#preview');
  await page.fill('#color', '#ff00ff');
  return page;
}
async function picture(page) {
  await page.mouse.move(1450, 755);
  await page.waitForTimeout(200);
  const image = await loadImage(
    await page.screenshot({ clip: { x: 0, y: TOP, width: W, height: H } }),
  );
  const ctx = createCanvas(W, H).getContext('2d');
  ctx.drawImage(image, 0, 0);
  return { image, data: ctx.getImageData(0, 0, W, H).data };
}
/** What each pixel of the stage shows: its place on the vehicle, its depth and how much it faces the eye. */
async function survey(page) {
  const found = await page.evaluate(
    ([w, h]) => {
      const { scene, camera } = window.seen;
      camera.updateMatrixWorld();
      const V = camera.matrixWorldInverse.elements,
        P = camera.projectionMatrix.elements,
        C = camera.matrixWorld.elements,
        [fx, fy] = [(P[0] * w) / 2, (P[5] * h) / 2],
        depth = new Float32Array(w * h).fill(Infinity),
        facing = new Float32Array(w * h);
      const at = [0, 1, 2].map(() => [0, 0, 0]);
      scene.traverseVisible((mesh) => {
        if (!mesh.isMesh) return;
        const M = mesh.matrixWorld.elements,
          { position } = mesh.geometry.attributes,
          order = mesh.geometry.index,
          front = Math.sign(mesh.matrixWorld.determinant());
        for (let i = 0; i + 2 < (order?.count ?? position.count); i += 3) {
          for (let k = 0; k < 3; k++) {
            const n = order ? order.getX(i + k) : i + k,
              p = [position.getX(n), position.getY(n), position.getZ(n), 1],
              turned = (m, v) =>
                [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]);
            at[k] = turned(V, turned(M, p));
          }
          const [a, b, c] = at;
          if (Math.max(a[2], b[2], c[2]) > -0.1) continue;
          const e = b.map((v, k) => v - a[k]),
            f = c.map((v, k) => v - a[k]),
            normal = [0, 1, 2].map(
              (k) => e[(k + 1) % 3] * f[(k + 2) % 3] - e[(k + 2) % 3] * f[(k + 1) % 3],
            );
          const toward =
            (-front * (normal[0] * a[0] + normal[1] * a[1] + normal[2] * a[2])) /
            (Math.hypot(...normal) * Math.hypot(...a) || 1);
          if (!toward || (toward < 0 && mesh.material.side !== 2)) continue;
          const [p, q, r] = at.map(([x, y, z]) => [w / 2 - (fx * x) / z, h / 2 + (fy * y) / z]),
            whole = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]);
          if (Math.abs(whole) < 1e-9) continue;
          const xs = [p[0], q[0], r[0]],
            ys = [p[1], q[1], r[1]];
          for (
            let y = Math.max(0, Math.floor(Math.min(...ys)));
            y < Math.min(h, Math.max(...ys));
            y++
          )
            for (
              let x = Math.max(0, Math.floor(Math.min(...xs)));
              x < Math.min(w, Math.max(...xs));
              x++
            ) {
              const u = x + 0.5 - r[0],
                v = y + 0.5 - r[1],
                s = ((q[1] - r[1]) * u + (r[0] - q[0]) * v) / whole,
                t = ((r[1] - p[1]) * u + (p[0] - r[0]) * v) / whole;
              if (s < 0 || t < 0 || s + t > 1) continue;
              const d = -1 / (s / a[2] + t / b[2] + (1 - s - t) / c[2]);
              if (d >= depth[y * w + x]) continue;
              depth[y * w + x] = d;
              facing[y * w + x] = Math.abs(toward);
            }
        }
      });
      const pack = (all) => {
        const bytes = new Uint8Array(all.buffer);
        let text = '';
        for (let i = 0; i < bytes.length; i += 32768)
          text += String.fromCharCode(...bytes.subarray(i, i + 32768));
        return btoa(text);
      };
      return { depth: pack(depth), facing: pack(facing), fx, fy, C: [...C] };
    },
    [W, H],
  );
  const unpack = (text) => {
    const { buffer, byteOffset, length } = Buffer.from(text, 'base64');
    return new Float32Array(buffer.slice(byteOffset, byteOffset + length));
  };
  const { fx, fy, C } = found,
    depth = unpack(found.depth),
    place = (x, y, d = depth[Math.floor(y) * W + Math.floor(x)]) => {
      const p = [((x - W / 2) / fx) * d, ((H / 2 - y) / fy) * d, -d];
      return [0, 1, 2].map((r) => C[r] * p[0] + C[4 + r] * p[1] + C[8 + r] * p[2] + C[12 + r]);
    };
  return { depth, facing: unpack(found.facing), fy, place };
}
/** Which pixels show something that takes paint of its own; the page itself says so. */
async function paintable(page, plain) {
  await page.check('#highlight');
  const { data } = await picture(page);
  await page.uncheck('#highlight');
  return Uint8Array.from({ length: W * H }, (_, n) => {
    const i = n * 4,
      [r, g, b] = data.subarray(i, i + 3),
      changed = Math.abs(r - plain[i]) + Math.abs(g - plain[i + 1]) + Math.abs(b - plain[i + 2]);
    return +(changed >= 12 && g > r * 1.3 && g > b * 1.1);
  });
}
/** How many of some pixels lie in a patch; lines a pixel wide are where the filter reads beyond a seam of the texture. */
function patches(all) {
  let count = 0;
  for (let n = W; n < all.length; n++)
    if (all[n])
      count += +[-1, 1].some((x) =>
        [-W, W].some((y) => all[n + x] && all[n + y] && all[n + x + y]),
      );
  return count;
}
/** How far a pixel went towards magenta. Dirty paint and bare spots in a part's texture let less of it through. */
function tint(before, after, n) {
  const share = (data) => (data[n * 4 + 1] + 4) / ((data[n * 4] + data[n * 4 + 2]) / 2 + 4);
  const was = share(before);
  return (was - share(after)) / (was - 0.12);
}
const coloured = (before, after, n) => tint(before, after, n) > 0.3;
async function draw(page, { size, way, jump }) {
  const [x0, y0, x1, y1] = way.map((part, k) => Math.round(part * (k % 2 ? H : W)));
  await page.fill('#size', String(size));
  await page.mouse.move(x0, y0 + TOP);
  await page.mouse.down();
  await page.mouse.move(x1, y1 + TOP, {
    steps: Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / jump)),
  });
  await page.mouse.up();
  // The pointer's way, pixel by pixel.
  const length = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
  return Array.from({ length: length + 1 }, (_, k) => [
    x0 + ((x1 - x0) * k) / length,
    y0 + ((y1 - y0) * k) / length,
  ]);
}
/** Compares a painted picture with the pointer's way, swept with the brush's disc. */
function measure({ depth, facing, fy, place }, free, before, after, way, size) {
  // Over a gap or a track the brush is as wide as on the last thing that it touched.
  let last;
  const spots = way.flatMap(([x, y]) => {
    const n = Math.floor(y) * W + Math.floor(x);
    if (free[n]) last = depth[n];
    return last ? [{ x, y, depth: last, radius: ((size / 200) * fy) / last }] : [];
  });
  const result = { band: 0, gaps: 0, beyond: 0, uneven: 0 },
    wrong = new Uint8Array(W * H),
    painted = Uint8Array.from({ length: W * H }, (_, n) => +coloured(before, after, n));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = y * W + x;
      if (!painted[n] && !free[n]) continue;
      let wanted = false,
        outside = Infinity;
      for (const spot of spots) {
        const away = Math.hypot(x + 0.5 - spot.x, y + 0.5 - spot.y) - spot.radius;
        outside = Math.min(outside, away);
        // Two pixels of the edge are the filter's. What stands out or back a little is under the brush.
        const back = depth[n] - spot.depth;
        wanted ||= away < -2 && facing[n] > 0.3 && back < 0.06 && back > -0.12;
      }
      if (free[n] && wanted) {
        result.band++;
        if (tint(before, after, n) < 0.15) {
          result.gaps++;
          wrong[n] = 1;
        }
      }
      if (painted[n] && outside > 2) wrong[n] = 2;
    }
  result.beyond = patches(wrong.map((kind) => +(kind === 2)));
  // The edges: how far the paint goes to both sides of the way, where the surface goes on.
  const edges = [];
  for (let k = 4; k + 4 < spots.length; k++) {
    const spot = spots[k],
      dx = spots[k + 4].x - spots[k - 4].x,
      dy = spots[k + 4].y - spots[k - 4].y,
      length = Math.hypot(dx, dy) || 1;
    for (const side of [-1, 1]) {
      let covered = 0,
        clear = true;
      for (let off = -6; off < 6 && clear; off += 0.5) {
        const far = spot.radius + off + 0.25,
          x = Math.floor(spot.x - (dy / length) * side * far),
          y = Math.floor(spot.y + (dx / length) * side * far),
          n = y * W + x;
        clear =
          x >= 0 &&
          y >= 0 &&
          x < W &&
          y < H &&
          !!free[n] &&
          facing[n] > 0.35 &&
          Math.abs(depth[n] - spot.depth) < 0.05;
        covered += painted[n] / 2;
      }
      if (clear) edges.push(covered - 6);
    }
  }
  const middle = edges.reduce((a, b) => a + b, 0) / (edges.length || 1);
  // One place in twenty may be a rivet that takes no colour of its own.
  result.uneven =
    edges.length < 40
      ? 0
      : [...edges.map((v) => Math.abs(v - middle))].sort((a, b) => a - b)[
          Math.floor(edges.length * 0.95)
        ];
  // All that the pointer was over, and beside it the last painted thing.
  const touched = [
    ...spots.map(({ x, y, depth: d }) => place(x, y, d)),
    ...way
      .filter(([x, y]) => depth[Math.floor(y) * W + Math.floor(x)] < Infinity)
      .map(([x, y]) => place(x, y)),
  ];
  return { result, wrong, touched };
}
async function keep(name, { image }, wrong) {
  if (!process.env.PAINT_SHOTS) return;
  const canvas = createCanvas(W * 2, H),
    ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  ctx.drawImage(image, W, 0);
  wrong.forEach((kind, n) => {
    if (!kind) return;
    ctx.fillStyle = kind === 1 ? '#ff2020' : '#00a0ff';
    ctx.fillRect(W + (n % W), Math.floor(n / W), 1, 1);
  });
  await writeFile(`${process.env.PAINT_SHOTS}/${name}.png`, canvas.toBuffer('image/png'));
}
const differ = (a, b) => {
  let count = 0;
  for (let i = 0; i < a.data.length; i += 4)
    if ([0, 1, 2].reduce((sum, k) => sum + Math.abs(a.data[i + k] - b.data[i + k]), 0) > 24)
      count++;
  return count;
};
/** Whether the stage comes to look like a picture; replaying a long drawing may take a moment. */
async function becomes(page, wanted) {
  const end = Date.now() + 8000;
  do if (!differ(await picture(page), wanted)) return true;
  while (Date.now() < end);
  return false;
}
async function skin(page) {
  // How long it takes is for paint-speed to tell: three vehicles are drawn at once here.
  const pending = page.waitForEvent('download', { timeout: 90000 });
  await page.click('#save');
  return unzipSync(await readFile(await (await pending).path()));
}
async function check(id) {
  const page = await open(id),
    view = async (n) => {
      await page.click(`#views button:nth-child(${n})`);
      await page.waitForTimeout(400);
    };
  const views = new Map();
  for (const n of new Set(STROKES.map((stroke) => stroke.view))) {
    await view(n);
    const bare = await picture(page);
    views.set(n, { bare, sight: await survey(page), free: await paintable(page, bare.data) });
  }
  let band = 0,
    gaps = 0;
  for (const stroke of STROKES) {
    const { bare, sight, free } = views.get(stroke.view);
    await view(stroke.view);
    const way = await draw(page, stroke),
      after = await picture(page),
      { result, wrong, touched } = measure(sight, free, bare.data, after.data, way, stroke.size);
    await keep(`${id} ${stroke.name}`, after, wrong);
    band += result.band;
    gaps += result.gaps;
    const said = `${id}, ${stroke.name}: ${JSON.stringify(result)}`;
    // On a small vehicle a way may pass over next to nothing.
    if (result.band > 300) {
      expect(result.gaps < 12 + (result.band * LIMITS.gaps) / 100, 'gaps: ' + said);
      expect(result.beyond < 12 + (result.band * LIMITS.beyond) / 100, 'beyond the brush: ' + said);
      expect(result.uneven <= LIMITS.uneven, 'uneven edges: ' + said);
    }
    // From elsewhere: the colour is where the pointer was, not on the other side or on a twin.
    const reach = 0.3 + (stroke.size / 200) * 4;
    for (const other of [1, 2, 4]) {
      if (other === stroke.view) continue;
      await view(other);
      const seen = await picture(page),
        there = views.get(other) ?? views.set(other, { bare: undefined }).get(other);
      if (!there.bare) {
        // That view was not measured yet: look at it without the stroke.
        await page.click('#undo');
        there.bare = await picture(page);
        there.sight = await survey(page);
        await page.click('#redo');
      }
      const astray = new Uint8Array(W * H);
      for (let n = 0; n < W * H; n++) {
        if (there.sight.depth[n] === Infinity || !coloured(there.bare.data, seen.data, n)) continue;
        const [x, y, z] = there.sight.place((n % W) + 0.5, Math.floor(n / W) + 0.5);
        astray[n] = +touched.every((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) > reach);
      }
      const count = patches(astray);
      expect(count < LIMITS.astray, `${count} pixels elsewhere in view ${other}: ${said}`);
    }
    await page.click('#undo');
  }
  expect(gaps < (band * LIMITS.allGaps) / 100, `${id}: ${gaps} of ${band} pixels are bare`);
  // Undo and redo give the very same paint, on the screen and in the skin.
  await view(1);
  await draw(page, STROKES[4]);
  await view(3);
  await draw(page, STROKES[3]);
  const drawn = await picture(page),
    files = await skin(page);
  await page.click('#undo');
  await page.click('#undo');
  expect(await becomes(page, views.get(3).bare), id + ': undo leaves paint behind');
  await page.click('#redo');
  await page.click('#redo');
  expect(await becomes(page, drawn), id + ': redo paints something else');
  const again = await skin(page);
  for (const name of Object.keys({ ...files, ...again }))
    expect(
      Buffer.from(files[name] ?? []).equals(again[name] ?? []),
      id + ': redo exports another ' + name,
    );
  await page.close();
  console.log(
    `${id}: ${((gaps / band) * 100).toFixed(2)} % of the strokes' ${band} pixels are bare`,
  );
}
try {
  const ids = process.env.PAINT_ONLY?.split(',') ?? [
    'ussr_t_35',
    'germ_leopard_2a6',
    'us_m4_sherman',
  ];
  await Promise.all(ids.map(check));
  assert.deepEqual([...failures, ...errors], []);
} finally {
  await browser.close();
}
