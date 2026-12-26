// Run alongside npm run preview:paint, or with PAINT_URL of the live site. The press that chooses a part for the lock
// paints on it at once, with the mouse, a pen or a finger; two fingers move the view and leave no trace.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { clear, fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
async function open(vehicle, options = {}) {
  const page = await (await browser.newContext({ viewport, ...options })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  await page.goto(url + '?vehicle=' + vehicle);
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('就绪'));
  await fixStage(page);
  await page.uncheck('#preview');
  await view(page, '右侧');
  await page.fill('#color', '#ff00ff');
  await page.fill('#size', '20');
  return page;
}
async function view(page, name) {
  await page.getByText(name, { exact: true }).click();
  await page.waitForTimeout(400);
}
/** The colours at some points of the page, with the pointer away from the vehicle. */
async function look(page, ...points) {
  await page.mouse.move(1000, 740);
  await page.waitForTimeout(200);
  const image = await loadImage(await page.screenshot()),
    ctx = createCanvas(image.width, image.height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  return points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
}
const magenta = async (page, ...points) =>
  (await look(page, ...points)).map(([r, g, b]) => r > 170 && b > 170 && g < 90);
async function drag(page, ...points) {
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(...point, { steps: 8 });
  await page.mouse.up();
}
const text = (page, id) => page.innerText(id);
/** Whether a part is still to be chosen. */
async function asking(page) {
  assert(await page.isChecked('#lock'));
  assert(await page.isVisible('#lockChip'));
  assert(await page.isHidden('#lockWide'));
}
// The T-35 from the right: two plates of its skirt that meet at x = 421, the main turret and a track.
const plate = [400, 440],
  next = [500, 440],
  turret = [450, 305],
  track = [700, 395],
  beside = [100, 200];

async function mouse() {
  const page = await open('ussr_t_35');
  await page.check('#lock');
  await asking(page);
  // The part below the pointer lights up; the rest is dimmed.
  await page.mouse.move(...plate);
  await page.waitForTimeout(200);
  const lit = await loadImage(await page.screenshot()),
    ctx = createCanvas(lit.width, lit.height).getContext('2d');
  ctx.drawImage(lit, 0, 0);
  const tint = ([x, y]) => {
    const [r, , b] = ctx.getImageData(x, y, 1, 1).data;
    return r - b;
  };
  assert(tint([380, 440]) > 12 && tint(next) < 6, 'green and grey: ' + [tint(plate), tint(next)]);
  // One drag chooses the plate and paints there, and nowhere else.
  await drag(page, plate, [540, 440]);
  assert.match(await text(page, '#lockName'), /^车体/);
  assert.match(await text(page, '#status'), /已绘制/);
  const over = [[395, 440], [415, 440], [428, 440], next];
  assert.deepEqual(await magenta(page, ...over), [true, true, false, false]);
  // Back goes the stroke, not the lock.
  await page.click('#undo');
  assert(await page.isDisabled('#undo'));
  assert(await page.isChecked('#lock'));
  assert(await page.isVisible('#lockWide'));
  assert.deepEqual(await magenta(page, ...over), [false, false, false, false]);
  await page.click('#redo');
  // Another part: a click is one dab.
  await page.click('#lockOther');
  await asking(page);
  await page.mouse.click(...turret);
  assert.match(await text(page, '#lockName'), /^炮塔/);
  const dab = [turret, [turret[0] - 14, turret[1]], [turret[0], turret[1] - 14]];
  assert.deepEqual(await magenta(page, ...dab, over[0]), [true, false, false, false]);
  await drag(page, [340, 440], [380, 440]);
  assert.match(await text(page, '#status'), /不在锁定的部件上/);
  await page.click('#lockOff');
  assert.deepEqual(await magenta(page, ...dab, ...over, [360, 440]), [
    ...[true, false, false],
    ...[true, true, false, false],
    false,
  ]);
  // Where nothing can be painted, nothing is locked.
  await page.keyboard.press('l');
  await page.mouse.click(...track);
  assert.match(await text(page, '#status'), /不可绘制/);
  await asking(page);
  await page.mouse.click(...beside);
  assert.match(await text(page, '#status'), /请画在/);
  await asking(page);
  await page.keyboard.press('Escape');
  assert(await page.isHidden('#lockChip'));
  assert(!(await page.isChecked('#lock')));
  // A stroke keeps the lock that it began with.
  await page.check('#lock');
  await page.mouse.move(...next);
  await page.mouse.down();
  await page.keyboard.press('Escape');
  await page.mouse.move(400, 470, { steps: 12 });
  await page.mouse.up();
  assert(await page.isChecked('#lock'));
  await page.click('#lockOff');
  assert.deepEqual(await magenta(page, next, [405, 468]), [true, false]);

  // The rubber: from the right plate over to the left one, which keeps its paint.
  await tool(page, 1);
  await page.fill('#size', '30');
  await page.check('#lock');
  await drag(page, [520, 440], [385, 440]);
  await page.click('#lockOff');
  assert.deepEqual(await magenta(page, next, over[0]), [false, true]);
  // It locks a clean part as well.
  await page.check('#lock');
  await page.mouse.click(600, 350);
  assert.match(await text(page, '#lockName'), /^炮塔/);
  assert.match(await text(page, '#status'), /没有笔迹/);
  await page.click('#lockOff');
  await clear(page);

  // While the view is turned a click only locks, and a drag still turns it.
  await tool(page, 2);
  await page.check('#lock');
  await drag(page, [400, 440], [330, 430]);
  assert.equal(await page.locator('#views [aria-pressed=true]').count(), 0);
  await asking(page);
  await view(page, '右侧');
  const steps = await page.isEnabled('#redo');
  await page.mouse.click(...plate);
  assert.match(await text(page, '#status'), /已锁定车体/);
  assert.equal(await page.isEnabled('#redo'), steps);
  assert.deepEqual(await magenta(page, plate), [false]);
  await tool(page, 0);
  await drag(page, plate, [380, 440]);
  assert.deepEqual(await magenta(page, [390, 440]), [true]);
  await page.click('#lockOff');
  await clear(page);

  // A picture that waits for its place goes onto the part that it locks, and ends at its edge.
  await tool(page, 3);
  await page.check('#lock');
  await page.setInputFiles('#file', {
    name: 'a.png',
    mimeType: 'image/png',
    buffer: (() => {
      const image = createCanvas(80, 20),
        ink = image.getContext('2d');
      ink.fillStyle = '#ff00ff';
      ink.fillRect(0, 0, 80, 20);
      return image.toBuffer('image/png');
    })(),
  });
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('就绪'));
  await asking(page);
  await page.fill('#scale', '120');
  await page.mouse.click(...track);
  await asking(page);
  assert.match(await text(page, '#layers small'), /未放置/);
  await page.mouse.click(...plate);
  assert.match(await text(page, '#status'), /已放置/);
  assert.match(await text(page, '#lockName'), /^车体/);
  const picture = [
    [370, 440],
    [415, 440],
    [430, 440],
  ];
  assert.deepEqual(await magenta(page, ...picture), [true, true, false]);
  // On all of the hull when the lock is as wide.
  await page.click('#lockWide');
  assert.deepEqual(await magenta(page, ...picture), [true, true, true]);
  await page.click('#lockWide');
  assert.deepEqual(await magenta(page, ...picture), [true, true, false]);
  // It is placed already: the next click only locks.
  await page.click('#lockOther');
  await page.mouse.click(...turret);
  assert.match(await text(page, '#status'), /已锁定炮塔/);
  await page.mouse.click(...plate);
  assert.match(await text(page, '#status'), /锁定的部件上/);
  await page.click('#lockOff');
  assert.deepEqual(await magenta(page, ...picture, turret), [true, true, false, false]);
  await clear(page);
  await page.context().close();
}

/** With both sides on, each locked wheel gives its colour to its own counterpart. */
async function bothSides() {
  const page = await open('germ_leopard_2a6');
  await page.fill('#size', '60');
  await page.check('#both');
  await page.check('#lock');
  const colours = ['#ff0000', '#00ff00', '#0000ff'];
  for (const [i, colour] of colours.entries()) {
    if (i) await page.click('#lockOther');
    await page.fill('#color', colour);
    await page.mouse.click(272 + i * 51, 486);
    assert.match(await text(page, '#status'), /另一侧已同步/);
    assert.match(await text(page, '#lockName'), /^车轮/);
  }
  await view(page, '左侧');
  // The strongest channel at the third to the fifth wheel from the rear.
  const wheels = [
      [558, 478],
      [502, 478],
      [456, 478],
    ],
    seen = async () =>
      (await look(page, ...wheels)).map((c) => c.indexOf(Math.max(...c.slice(0, 3))));
  // The last one is still locked: its counterpart is lit, too, and shows its true colour.
  const [red, , blue] = await look(page, ...wheels);
  assert(blue[2] > 2.5 * blue[0], 'lit: ' + blue);
  assert(red[0] < 2.5 * red[2], 'dimmed: ' + red);
  await page.click('#lockOff');
  assert.deepEqual(await seen(), [0, 1, 2]);
  await page.context().close();
}

async function fingers() {
  const page = await open('ussr_t_35', { hasTouch: true }),
    session = await page.context().newCDPSession(page);
  // The fingers have a clock of their own: on a busy machine the events would arrive too late to be one gesture.
  let clock = Date.now();
  const rest = async (time) => {
    clock += time;
    await page.waitForTimeout(time);
  };
  /** All fingers that are on the screen, by their numbers, or those that leave it; without any, all of them. */
  const touch = (type, points = {}) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      timestamp: (clock += 10) / 1000,
      touchPoints: Object.entries(points).map(([id, [x, y]]) => ({ id: +id, x, y })),
    });
  const pinch = async (first, second, pause = 0, far = 0) => {
    await touch('touchStart', { 1: first });
    if (far) await touch('touchMove', { 1: [first[0] - far, first[1]] });
    await rest(pause);
    const from = [first[0] - far, first[1]];
    await touch('touchStart', { 1: from, 2: second });
    for (let i = 1; i <= 5; i++)
      await touch('touchMove', {
        1: [from[0] - i * 8, from[1]],
        2: [second[0] + i * 8, second[1]],
      });
    await touch('touchEnd', { 1: [from[0] - 40, from[1]] });
    await touch('touchEnd');
    await page.waitForTimeout(150);
  };
  const turned = async () => !(await page.locator('#views [aria-pressed=true]').count());
  // Two fingers leave no trace, whether they come at once, after a short slip or after a rest, and zoom the view.
  await page.check('#lock');
  for (const [pause, far] of [
    [0, 0],
    [60, 14],
    [700, 0],
  ]) {
    await pinch(plate, next, pause, far);
    await asking(page);
    assert(await page.isDisabled('#undo'), 'nothing painted: ' + [pause, far]);
    assert(await turned(), 'the view has changed');
    await view(page, '右侧');
  }
  // A finger that slides chooses and paints.
  await touch('touchStart', { 1: plate });
  for (let x = 408; x <= 540; x += 12) await touch('touchMove', { 1: [x, 440] });
  await touch('touchEnd');
  assert.match(await text(page, '#lockName'), /^车体/);
  // A busy computer draws the end of the stroke in one of the next pictures.
  await page.waitForTimeout(500);
  assert.deepEqual(await magenta(page, [395, 440], [415, 440], [428, 440]), [true, true, false]);
  assert(!(await turned()));
  // A tap is a dab.
  await page.click('#lockOther');
  await touch('touchStart', { 1: turret });
  await touch('touchEnd');
  assert.match(await text(page, '#lockName'), /^炮塔/);
  assert.deepEqual(await magenta(page, turret, [turret[0] - 14, turret[1]]), [true, false]);
  // Undone strokes can still be brought back after two fingers.
  await page.click('#undo');
  await pinch([480, 300], [530, 300]);
  assert(await page.isEnabled('#redo'));
  assert.match(await text(page, '#lockName'), /^炮塔/);
  await view(page, '右侧');
  await page.click('#redo');
  assert.deepEqual(await magenta(page, turret), [true]);
  // A second finger later on costs no stroke.
  await page.click('#lockOther');
  await touch('touchStart', { 1: [500, 440] });
  for (let x = 508; x <= 540; x += 8) await touch('touchMove', { 1: [x, 440] });
  await rest(500);
  await touch('touchStart', { 1: [540, 440], 2: [600, 480] });
  await touch('touchEnd', { 2: [600, 480] });
  await touch('touchMove', { 1: [548, 440] });
  await touch('touchEnd');
  assert(!(await turned()));
  await page.click('#lockOff');
  assert.deepEqual(await magenta(page, [505, 440], [545, 440], [600, 480]), [true, true, false]);
  await clear(page);
  // While the view is turned: a tap locks, one or two fingers move the view.
  await tool(page, 2);
  await page.check('#lock');
  await pinch(plate, next);
  await asking(page);
  await view(page, '右侧');
  await touch('touchStart', { 1: plate });
  await touch('touchEnd');
  assert.match(await text(page, '#status'), /已锁定车体/);
  // Nor does a picture stay where two fingers began.
  await page.click('#addText');
  await page.click('#lockOther');
  await pinch(plate, next);
  await asking(page);
  assert.match(await text(page, '#layers small'), /未放置/);
  await view(page, '右侧');
  await touch('touchStart', { 1: plate });
  await touch('touchEnd');
  assert.match(await text(page, '#status'), /已放置/);
  assert.match(await text(page, '#lockName'), /^车体/);
  // A pen works as the mouse does.
  await tool(page, 0);
  await page.click('#lockOther');
  const pen = (type, [x, y], buttons = 1) =>
    session.send('Input.dispatchMouseEvent', {
      ...{ type, x, y, buttons, pointerType: 'pen' },
      ...(type === 'mouseMoved' ? {} : { button: 'left', clickCount: 1 }),
    });
  await pen('mouseMoved', [500, 460], 0);
  await pen('mousePressed', [500, 460]);
  for (let x = 490; x >= 380; x -= 10) await pen('mouseMoved', [x, 460]);
  await pen('mouseReleased', [380, 460], 0);
  await page.click('#lockOff');
  assert.deepEqual(await magenta(page, [495, 460], [430, 460], [410, 460]), [true, true, false]);
  await page.context().close();
}

try {
  await Promise.all([mouse(), bothSides(), fingers()]);
  assert.deepEqual(errors, []);
  console.log(
    'Lock: one press chooses and paints, with mouse, pen, fingers, rubber, pictures and both sides',
  );
} finally {
  await browser.close();
}
