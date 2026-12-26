// Run alongside npm run preview:paint. A painting is still there after a reload, a crash and a look at another vehicle, and
// an exported skin opens again: the skin exported afterwards is the same, byte for byte, and every step can be undone.
// PAINT_ONLY=tank,sheer,files,refits,aircraft,fonts,limits,without runs some of the parts: an export takes many seconds on a busy computer.
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { clear, fixStage, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  // Nothing may ask before it lets one go: the painting is stored.
  page.on('dialog', (d) => (errors.push('asked: ' + d.type()), d.accept()));
};
async function ready(page, id) {
  await page.waitForURL(new RegExp('vehicle=' + id + '$'));
  await page.waitForFunction(
    () =>
      document.querySelector('#stage')?.dataset.state === 'ready' &&
      /就绪/.test(document.querySelector('#status').textContent),
    null,
    { timeout: 120000 },
  );
  await fixStage(page);
}
async function open(context, id) {
  const page = await context.newPage();
  // An export keeps the page busy, for long while other programs use the graphics card.
  page.setDefaultTimeout(120000);
  watch(page);
  await page.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await ready(page, id);
  return page;
}
const set = (page, id, value) =>
  page.evaluate(
    ([id, value]) => {
      const input = document.getElementById(id);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
    },
    [id, value],
  );
const status = (page) => page.innerText('#status');
const view = async (page, name) => {
  await page.getByText(name, { exact: true }).click();
  await page.waitForTimeout(150);
};
async function line(page, y, from = 0.3, to = 0.7) {
  const box = await page.locator('#stage canvas').boundingBox();
  await page.mouse.move(box.x + box.width * from, box.y + box.height * y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to, box.y + box.height * y, { steps: 14 });
  await page.mouse.up();
}
/** The exported skin: its name, its files and the painting in it. */
async function save(page) {
  const pending = page.waitForEvent('download');
  await page.click('#save');
  const download = await pending,
    zip = await readFile(await download.path()),
    name = download.suggestedFilename();
  assert((await status(page)).includes(name), 'says the name of the file');
  const files = unzipSync(zip),
    [project] = Object.keys(files).filter((name) => name.endsWith('.wtpaint'));
  // Beside the skin, and nothing in the skin names it.
  assert.match(project, /^WTWIKI_[^/]+\/WTWIKI_[^/]+\.wtpaint$/);
  const [config] = Object.keys(files).filter((name) => name.endsWith('.blk'));
  assert(!strFromU8(files[config]).includes('wtpaint'));
  return { name, zip, files, project: files[project] };
}
function same(a, b, what) {
  assert.deepEqual(Object.keys(a.files), Object.keys(b.files), what);
  for (const name of Object.keys(a.files))
    assert(Buffer.from(a.files[name]).equals(b.files[name]), what + ': ' + name);
}
/** What one sees from both sides; much faster than an export. */
async function look(page) {
  const clip = await page.locator('#stage canvas').boundingBox(),
    shots = [];
  await page.uncheck('#preview', { force: true });
  for (const name of ['左侧', '右侧']) {
    await view(page, name);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(150);
    const image = await loadImage(await page.screenshot({ clip })),
      ctx = createCanvas(image.width, image.height).getContext('2d');
    ctx.drawImage(image, 0, 0);
    shots.push(ctx.getImageData(0, 0, image.width, image.height).data);
  }
  return shots;
}
/** How many pixels differ visibly. */
const between = (a, b) =>
  a.reduce((sum, shot, k) => {
    for (let i = 0; i < shot.length; i += 4)
      sum += [0, 1, 2].some((c) => Math.abs(shot[i + c] - b[k][i + c]) > 6);
    return sum;
  }, 0);
const alike = (a, b, what) => assert(between(a, b) < 12, what + ': ' + between(a, b));
const layers = (page) =>
  page.evaluate(() => [...document.querySelectorAll('#layers span')].map((e) => e.textContent));
/** Tries to open a file; what the page says to it. */
async function bring(page, name, buffer, answer) {
  await page.setInputFiles('#importFile', { name, mimeType: 'application/zip', buffer });
  if (answer) {
    await page.waitForSelector('#bring[open]');
    const title = await page.innerText('#bringTitle');
    await page.click(`#bring button[value=${answer}]`);
    if (/这是/.test(title)) return title;
  }
  await page.waitForFunction(
    () =>
      /已导入|导入失败|没有导入/.test(document.querySelector('#status').textContent) &&
      document.querySelector('#stage').dataset.state === 'ready',
    null,
    { timeout: 120000 },
  );
  return status(page);
}
function picture() {
  const canvas = createCanvas(300, 180),
    ctx = canvas.getContext('2d'),
    shade = ctx.createLinearGradient(0, 0, 300, 180);
  shade.addColorStop(0, 'rgba(250,40,40,1)');
  shade.addColorStop(1, 'rgba(20,90,250,.35)');
  ctx.fillStyle = shade;
  ctx.fillRect(10, 10, 280, 160);
  return { name: '徽章 <b>.png', mimeType: 'image/png', buffer: canvas.toBuffer('image/png') };
}
/** The number of steps that can be taken back. */
async function steps(page) {
  let count = 0;
  for (; await page.isEnabled('#undo'); count++) await page.click('#undo');
  for (let i = 0; i < count; i++) await page.click('#redo');
  return count;
}
/** Reload, crash, clear, open again: always the same painting. */
async function check(context, page, id, count, names) {
  const before = await save(page),
    seen = await look(page);
  await page.waitForTimeout(600);
  await page.reload({ waitUntil: 'commit' });
  await ready(page, id);
  assert.match(await status(page), /已恢复上次的涂装/);
  assert.deepEqual(await layers(page), names);
  same(before, await save(page), 'after a reload');
  assert.equal(await steps(page), count, 'every step can be taken back');
  alike(seen, await look(page), 'after taking all back and forth');

  // The browser breaks down.
  await page.waitForTimeout(600);
  const crashed = page.waitForEvent('crash');
  const cdp = await context.newCDPSession(page);
  cdp.send('Page.crash').catch(() => {});
  await crashed;
  await page.close();
  page = await open(context, id);
  assert.match(await status(page), /已恢复上次的涂装/);
  alike(seen, await look(page), 'after a crash');

  await clear(page);
  assert(between(seen, await look(page)) > 500, 'cleared');
  assert.match(await bring(page, before.name, before.zip), /^已导入 WTWIKI_/);
  assert.deepEqual(await layers(page), names);
  alike(seen, await look(page), 'opened again');
  same(before, await save(page), 'opened again');
  assert.equal(await page.isEnabled('#undo'), true);
  return { page, file: before };
}
const jobs = {
  // Strokes for both sides, the rubber, a lock, linked wheels; a picture on both sides and a text; undone steps.
  async tank() {
    const context = await browser.newContext({ viewport }),
      id = 'ussr_2s38';
    let page = await open(context, id);
    await view(page, '左侧');
    await line(page, 0.58);
    await page.check('#both', { force: true });
    await set(page, 'color', '#2060d0');
    await line(page, 0.62, 0.35, 0.6);
    await line(page, 0.64, 0.4, 0.55);
    await tool(page, 1);
    await line(page, 0.6, 0.45, 0.5);
    await page.uncheck('#both', { force: true });
    await tool(page, 0);
    await page.check('#lock', { force: true });
    await line(page, 0.6, 0.62, 0.7);
    await page.uncheck('#lock', { force: true });
    await page.check('#linked', { force: true });
    await line(page, 0.735, 0.3, 0.4);
    await page.uncheck('#linked', { force: true });
    await page.setInputFiles('#file', picture());
    await page.waitForSelector('#layers button');
    await page.check('#both', { force: true });
    const box = await page.locator('#stage canvas').boundingBox();
    await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.6);
    await set(page, 'rotation', '17');
    await page.click('#addText');
    await page.fill('#words', '385 <i>');
    await page.press('#words', 'Enter');
    await page.selectOption('#family', { label: '楷体' });
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6);
    // One more that is taken back again, right before the page goes.
    await tool(page, 0);
    await line(page, 0.5);
    await page.click('#undo');
    await page.waitForTimeout(600);
    const undone = await steps(page);
    const names = ['385 <i>', '徽章 <b>.png'];
    let file;
    ({ page, file } = await check(context, page, id, undone, names));

    // A text can still be changed, a picture turned.
    await page.click('#layers button');
    assert.equal(await page.inputValue('#words'), '385 <i>');
    assert.match(await page.inputValue('#family'), /KaiTi/);
    await page.locator('#layers button').nth(1).click();
    assert.equal(await page.inputValue('#rotation'), '17');
    await set(page, 'rotation', '30');
    await page.locator('#layers button').nth(0).click();
    await page.fill('#words', '386');
    await page.press('#words', 'Enter');
    assert.deepEqual(await layers(page), ['386', '徽章 <b>.png']);
    await context.close();
    console.log(
      `Tank: ${file.project.length} bytes in a skin of ${file.zip.length}, all as before`,
    );
  },
  // Paint that lets half of what lies below show through, on both sides, rubbed out by half, and such a picture.
  async sheer() {
    const context = await browser.newContext({ viewport }),
      id = 'ussr_2s38';
    let page = await open(context, id);
    await view(page, '左侧');
    await line(page, 0.58);
    await set(page, 'opacity', '50');
    await set(page, 'color', '#2060d0');
    await page.check('#both', { force: true });
    await line(page, 0.6, 0.35, 0.65);
    await tool(page, 1);
    await set(page, 'rub', '40');
    await line(page, 0.6, 0.45, 0.5);
    await tool(page, 0);
    await page.setInputFiles('#file', picture());
    await page.waitForSelector('#layers button');
    const box = await page.locator('#stage canvas').boundingBox();
    await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.6);
    await set(page, 'clarity', '50');
    const count = await steps(page);
    let file;
    ({ page, file } = await check(context, page, id, count, ['徽章 <b>.png']));
    const { actions, decals } = JSON.parse(strFromU8(unzipSync(file.project)['project.json']));
    assert.deepEqual(
      actions.filter((a) => a.color).map((a) => a.opacity),
      [1, 0.5, 0.4],
    );
    assert.equal(decals.at(-1).opacity, 0.5);
    await page.click('#layers button');
    assert.equal(await page.innerText('#clarityText'), '50%');
    // What is painted next is still all there is to it.
    await tool(page, 0);
    assert.equal(await page.innerText('#opacityText'), (await page.inputValue('#opacity')) + '%');
    await context.close();
    console.log('Sheer paint: ' + file.project.length + ' bytes, all as before');
  },
  // Files that are opened over something else, on another vehicle's page, or that are no paintings at all.
  async files() {
    const context = await browser.newContext({ viewport }),
      id = 'ussr_2s38',
      page = await open(context, id);
    await view(page, '左侧');
    await line(page, 0.58);
    await page.setInputFiles('#file', picture());
    await page.waitForSelector('#layers button');
    const box = await page.locator('#stage canvas').boundingBox();
    await page.mouse.click(box.x + box.width * 0.42, box.y + box.height * 0.6);
    const file = await save(page),
      filed = await look(page);

    // A stroke right before the reload.
    await tool(page, 0);
    await set(page, 'color', '#2060d0');
    await view(page, '左侧');
    await line(page, 0.52);
    const last = await look(page);
    await view(page, '右侧');
    await line(page, 0.62, 0.42, 0.5);
    await page.reload({ waitUntil: 'commit' });
    await ready(page, id);
    assert(between(last, await look(page)) > 100, 'the last stroke came along');
    await page.click('#undo');
    alike(last, await look(page), 'and can be taken back');

    // Over something else: asked first, and it can be taken back.
    assert.match(await bring(page, file.name, file.zip, 'stay'), /没有导入/);
    alike(last, await look(page), 'nothing changed');
    assert.match(await bring(page, file.name, file.zip, 'go'), /已导入.*撤销/);
    alike(filed, await look(page), 'replaced');
    // A stroke, the picture and its place, and what cleared the page for them.
    for (let i = 0; i < 4; i++) await page.click('#undo');
    alike(last, await look(page), 'back at the old painting');

    // Cleared: nothing comes back by itself, but it can be brought back.
    await clear(page);
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'commit' });
    await ready(page, id);
    assert.doesNotMatch(await status(page), /恢复/);
    assert(await page.isDisabled('#save'));
    await page.click('#undo');
    alike(last, await look(page), 'the clearing taken back');

    const bad = async (name, bytes, why) =>
      assert.match(await bring(page, name, Buffer.from(bytes)), why, name);
    await bad('x.zip', strToU8('no zip'), /导入失败 · 这个文件打不开/);
    await bad('old.zip', zipSync({ X: { 'x.blk': strToU8('') } }), /没有工程文件/);
    await bad('cut.zip', file.zip.subarray(0, file.zip.length / 2), /打不开/);
    const parts = unzipSync(file.project),
      head = JSON.parse(strFromU8(parts['project.json'])),
      remade = (change, more = {}) => {
        const copy = structuredClone(head);
        change(copy);
        const project = zipSync({
          ...parts,
          'project.json': strToU8(JSON.stringify(copy)),
          ...more,
        });
        return zipSync({ X: { 'X.wtpaint': project } });
      };
    await bad(
      'new.zip',
      remade((h) => (h.version = 9)),
      /更新版本/,
    );
    await bad(
      'odd.zip',
      remade((h) => (h.actions[0] = 'x')),
      /已损坏/,
    );
    await bad(
      'none.zip',
      remade((h) => (h.vehicle = '__proto__')),
      /没有这套涂装的载具/,
    );
    alike(last, await look(page), 'refused files change nothing');
    // Pictures that are none: the rest opens, and nothing of them is run.
    const sizes = JSON.parse(strFromU8(parts['sizes.json'])),
      script = strToU8('<svg xmlns="http://www.w3.org/2000/svg" onload="document.title=1"/>'),
      fake = remade(() => {}, {
        'sizes.json': strToU8(JSON.stringify([sizes[0], sizes[1].map(() => script.length)])),
        pictures: Buffer.concat(sizes[1].map(() => script)),
      });
    const said = await bring(page, 'fake.zip', Buffer.from(fake), 'go');
    assert.match(said, /已导入 fake\.zip.*有 1 个贴花的图片已损坏/);
    assert.deepEqual(await layers(page), []);
    assert(await page.isEnabled('#save'), 'the strokes are there');
    // Made for an earlier model: painted again by its places.
    const older = remade((h) => (h.model = 'older.glb'));
    assert.match(await bring(page, 'older.zip', Buffer.from(older), 'go'), /模型已更新/);
    alike(filed, await look(page), 'made for an earlier model');

    // From another vehicle: says which one it is and goes there.
    await page.goto(url + '?vehicle=it_ab_41', { waitUntil: 'commit' });
    await ready(page, 'it_ab_41');
    await view(page, '左侧');
    await line(page, 0.55);
    const other = await look(page);
    assert.match(await bring(page, file.name, file.zip, 'stay'), /这是 2S38 的涂装/);
    assert.match(page.url(), /it_ab_41/);
    await bring(page, file.name, file.zip, 'go');
    await ready(page, id);
    assert.match(await status(page), /已导入 WTWIKI_2S38\.zip/);
    alike(filed, await look(page), 'opened from another vehicle');
    // The one that was left waits there, and nobody asks about this one.
    await page.click('#vehicle');
    await page.fill('#fleet input', 'it_ab_41');
    await page.click('#matches button[value="it_ab_41"]');
    await ready(page, 'it_ab_41');
    alike(other, await look(page), 'the vehicle before');
    // A link to no vehicle at all opens the usual one, with its draft, and says both.
    await page.goto(url + '?vehicle=nope', { waitUntil: 'commit' });
    await page.waitForFunction(() => /就绪/.test(document.querySelector('#status')?.textContent));
    assert.match(await status(page), /没有找到链接里的载具.*已恢复上次的涂装/);
    await context.close();
    console.log('Files: opened over other work and from other vehicles, bad ones refused');
  },
  // Strokes on a modification, below it and without it.
  async refits() {
    const context = await browser.newContext({ viewport }),
      id = 'us_m1a1_hc_abrams';
    let page = await open(context, id);
    const switches = page.locator('.paint-refit input'),
      kinds = await switches.count();
    assert(kinds > 0);
    for (let i = 0; i <= kinds; i++) {
      if (i) await switches.nth(i - 1).setChecked(!(await switches.nth(i - 1).isChecked()));
      await view(page, i % 2 ? '右侧' : '左侧');
      await set(page, 'color', ['#e03030', '#30c040', '#3050e0', '#e0c030'][i % 4]);
      await page.setChecked('#both', !!(i % 2), { force: true });
      await line(page, 0.5 + i * 0.04);
    }
    await page.locator('.paint-refit button:visible').first().click();
    await view(page, '斜侧');
    await line(page, 0.55, 0.2, 0.8);
    await page.click('#lockOff');
    await page.click('#addText');
    await page.press('#words', 'Enter');
    const box = await page.locator('#stage canvas').boundingBox();
    await view(page, '左侧');
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6);
    // Kept with another set of modifications than the text was laid on.
    await switches.nth(0).setChecked(!(await switches.nth(0).isChecked()));
    const fitted = () => switches.evaluateAll((all) => all.map((input) => input.checked)),
      before = await fitted();
    const count = await steps(page);
    assert(count >= kinds + 2, String(count));
    let file;
    ({ page, file } = await check(context, page, id, count, ['123']));
    assert.deepEqual(
      await page.locator('.paint-refit input').evaluateAll((all) => all.map((i) => i.checked)),
      before,
    );
    await context.close();
    console.log('Modifications: ' + file.project.length + ' bytes, all as before');
  },
  async aircraft() {
    const context = await browser.newContext({ viewport }),
      id = 'bf-109f-4';
    let page = await open(context, id);
    await set(page, 'size', '30');
    await view(page, '左侧');
    await line(page, 0.5);
    await view(page, '俯视');
    await line(page, 0.5);
    await tool(page, 1);
    await line(page, 0.5, 0.45, 0.5);
    await tool(page, 0);
    await page.setInputFiles('#file', picture());
    await page.waitForSelector('#layers button');
    const box = await page.locator('#stage canvas').boundingBox();
    await view(page, '左侧');
    await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
    const { file } = await check(context, page, id, await steps(page), ['徽章 <b>.png']);
    await context.close();
    console.log('Aircraft: ' + file.project.length + ' bytes, all as before');
  },
  // A font of the user's own stays with the draft, but not in the file; and two tabs with one vehicle.
  async fonts() {
    const context = await browser.newContext({ viewport }),
      id = 'it_ab_41',
      name = 'barlow-condensed-latin-700-normal.woff2',
      font = await readFile(
        new URL(import.meta.resolve('@fontsource/barlow-condensed/files/' + name)),
      ),
      page = await open(context, id);
    await page.click('#addText');
    await page.setInputFiles('#fontFile', { name, mimeType: 'font/woff2', buffer: font });
    await page.waitForFunction(() =>
      /字体已载入/.test(document.querySelector('#status').textContent),
    );
    await page.fill('#words', 'MMM 385');
    await page.press('#words', 'Enter');
    await view(page, '左侧');
    const box = await page.locator('#stage canvas').boundingBox();
    await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.55);
    assert.match(await status(page), /已放置/);
    const seen = await look(page),
      file = await save(page);
    const chosen = () =>
        page.$eval('#family', (e) => e.selectedOptions[0].textContent + ' ' + e.value),
      /** The text drawn anew, in its font or in another one. */
      again = async () => {
        await page.click('#layers button');
        await page.fill('#words', 'MMM 38');
        await page.fill('#words', 'MMM 385');
        await page.press('#words', 'Enter');
        return look(page);
      };
    await page.waitForTimeout(600);
    await page.reload({ waitUntil: 'commit' });
    await ready(page, id);
    alike(seen, await look(page), 'a text in a font of its own');
    await page.click('#layers button');
    assert.match(await chosen(), new RegExp('^' + name + ' LocalDecalFont1$'));
    alike(seen, await again(), 'the font is there after a reload');
    // Somebody else opens the file.
    const elsewhere = await browser.newContext({ viewport }),
      other = await open(elsewhere, id);
    assert.match(await bring(other, file.name, file.zip), /已导入/);
    alike(seen, await look(other), 'the text is there as a picture');
    await other.click('#layers button');
    assert.match(
      await other.$eval('#family', (e) => e.selectedOptions[0].textContent),
      /（未载入）$/,
    );
    await elsewhere.close();
    // Another tab goes on with it: this one follows when one comes back to it.
    const second = await open(context, id);
    await line(second, 0.5);
    await second.waitForTimeout(800);
    const now = await look(second);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(() => document.querySelector('#stage').dataset.state !== 'ready');
    await ready(page, id);
    alike(now, await look(page), 'as the other tab left it');
    await context.close();
    console.log('Fonts stay with the draft, tabs follow each other');
  },
  // Eight vehicles keep a draft; what belonged to the older ones goes with them.
  async limits() {
    const context = await browser.newContext({ viewport }),
      page = await open(context, 'it_ab_41');
    /** Puts drafts away as if so many vehicles had been painted before, or lists what there is. */
    const stored = (count = 0) =>
      page.evaluate(async (count) => {
        const done = (request) =>
            new Promise((go) => (request.onsuccess = () => go(request.result))),
          db = await done(indexedDB.open('wtwiki-paint', 1)),
          work = db.transaction(['drafts', 'pieces'], 'readwrite'),
          [drafts, pieces] = ['drafts', 'pieces'].map((name) => work.objectStore(name));
        for (let i = 0; i < count; i++) {
          const key = `old_${i}/x/1`;
          drafts.put(
            { time: 1000 + i, size: 10, head: '{}', keys: [[key], [], [], []] },
            'old_' + i,
          );
          pieces.put(new Uint8Array(10), key);
        }
        const found = {
          drafts: await done(drafts.getAllKeys()),
          pieces: await done(pieces.getAllKeys()),
        };
        db.close();
        return found;
      }, count);
    assert.equal((await stored(10)).drafts.length, 10);
    await view(page, '左侧');
    await line(page, 0.55);
    await page.waitForTimeout(900);
    const { drafts, pieces } = await stored();
    assert.deepEqual(drafts, ['it_ab_41', ...[3, 4, 5, 6, 7, 8, 9].map((i) => 'old_' + i)]);
    assert.deepEqual([...new Set(pieces.map((key) => key.split('/')[0]))], drafts);
    await context.close();
    console.log('Eight drafts are kept');
  },
  async backup() {
    const context = await browser.newContext({ viewport });
    await context.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
    });
    const page = await open(context, 'ussr_2s38');
    await view(page, '左侧');
    await line(page, 0.6);
    await page.click('#addText');
    await page.fill('#words', '832');
    await page.press('#words', 'Enter');
    for (const id of ['it_ab_41', 'ussr_2s38']) {
      await page.click('#vehicle');
      await page.fill('#fleet input', id);
      await page.locator('#matches button').first().click();
      await ready(page, id);
    }
    assert.match(await status(page), /已恢复上次/);
    assert(await page.isEnabled('#save'));
    assert.match(await page.innerText('#layers'), /832/);
    // Reload in the same task, before the idle autosave can store the undo.
    const navigation = page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame());
    await page.evaluate(() => {
      document.getElementById('undo').click();
      location.reload();
    });
    await navigation;
    await ready(page, 'ussr_2s38');
    assert(await page.isEnabled('#redo'), 'refresh must keep even the most recent undo');
    await page.click('#redo');
    assert.match(await page.innerText('#layers'), /832/);
    await context.close();
    console.log('IndexedDB blocked: stroke and decal survive a round trip');
  },
  // Quota runs out after a successful save. A recovery file must work without switching vehicles.
  async quota() {
    const context = await browser.newContext({ viewport });
    await context.addInitScript(() => {
      const put = IDBObjectStore.prototype.put,
        set = Storage.prototype.setItem;
      window.writes = { primary: 0, fallback: 0 };
      IDBObjectStore.prototype.put = function (...args) {
        if (this.name === 'drafts') {
          window.writes.primary++;
          if (window.full) throw new DOMException('full', 'QuotaExceededError');
        }
        return put.apply(this, args);
      };
      Storage.prototype.setItem = function (key, value) {
        if (window.full && key.startsWith('wtwiki-paint:backup:')) {
          window.writes.fallback++;
          throw new DOMException('full', 'QuotaExceededError');
        }
        return set.call(this, key, value);
      };
    });
    const page = await open(context, 'ussr_2s38');
    await view(page, '左侧');
    await line(page, 0.6);
    await page.waitForFunction(() => window.writes.primary > 0);
    await page.evaluate(() => (window.full = true));
    await page.click('#addText');
    await page.fill('#words', '629');
    await page.press('#words', 'Enter');
    await page.waitForFunction(() => window.writes.fallback > 0);
    const rescue = page.getByRole('button', { name: /下载工程文件/ });
    assert(await rescue.isVisible(), 'offer a project download right where autosave failed');
    assert.match(await page.innerText('.paint-panel > .paint-warning'), /草稿未保存.*离开/);
    await page.click('#undo');
    assert(await rescue.isVisible(), 'the warning survives other status messages');
    assert(await page.isEnabled('#redo'));
    const pending = page.waitForEvent('download');
    await rescue.click();
    const file = await pending,
      data = await readFile(await file.path());
    assert.match(file.suggestedFilename(), /\.wtpaint$/);
    assert(await page.isEnabled('#redo'), 'the live project keeps its redo stack');
    await page.click('#redo');
    assert.match(await page.innerText('#layers'), /629/);
    await page.evaluate(() => (window.full = false));
    await rescue.waitFor({ state: 'hidden', timeout: 15000 });
    await page.reload();
    await ready(page, 'ussr_2s38');
    assert.match(await page.innerText('#layers'), /629/);
    await clear(page);
    assert.match(await bring(page, file.suggestedFilename(), data), /已导入/);
    assert(await page.isEnabled('#redo'), 'the recovery file includes undone work');
    await page.click('#redo');
    assert.match(await page.innerText('#layers'), /629/);
    await context.close();
    console.log('Quota: downloaded in place, retried, restored and reopened with redo');
  },
  // Where nothing can be stored, painting works and leaving asks as it always did.
  async without() {
    const context = await browser.newContext({ viewport });
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('no', 'SecurityError');
        },
      });
      IDBFactory.prototype.open = () => {
        throw new DOMException('no', 'SecurityError');
      };
    });
    const page = await open(context, 'ussr_2s38');
    await view(page, '左侧');
    await line(page, 0.6);
    // The failed autosave can replace the transient stroke message before we read it.
    assert(await page.isEnabled('#undo'), 'the stroke is in the history');
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('草稿未保存'));
    await page.click('#vehicle');
    await page.fill('#fleet input', 'it_ab_41');
    await page.locator('#matches button').first().click();
    assert.match(await page.innerText('#leaveTitle'), /没能存下草稿.*会丢失/);
    await page.click('#leave button[value=stay]');
    // What was exported can be opened again.
    const file = await save(page),
      seen = await look(page);
    await clear(page);
    assert.match(await bring(page, file.name, file.zip), /已导入/);
    alike(seen, await look(page), 'without drafts');
    await page.click('#undo');
    await page.click('#redo');
    await page.click('#vehicle');
    await page.locator('#matches button[value="it_ab_41"]').click();
    await ready(page, 'it_ab_41');
    await context.close();
    console.log('Without storage: asks before anything is lost');
  },
};
const wanted = process.env.PAINT_ONLY?.split(',') ?? Object.keys(jobs);
for (let i = 0; i < wanted.length; i += 2)
  await Promise.all(wanted.slice(i, i + 2).map((name) => jobs[name]()));
await browser.close();
assert.deepEqual(errors, []);
