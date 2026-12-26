// Run alongside npm run preview:paint. Measure the actual WebGL picture, including after the HD textures arrive.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { unzipSync } from 'fflate';
import { clear, fixStage, inspect, tool, viewport } from './paint-stage.mjs';

const url = process.env.PAINT_URL || 'http://127.0.0.1:5192/paint/';
const browser = await chromium.launch({
  args: (process.env.PAINT_GPU || '--enable-unsafe-swiftshader').split(' '),
});
const errors = [];
const blue = (r, g, b) => b > 85 && b > r * 2 && b > g * 1.5;
const yellow = (r, g, b) => r > 105 && g > 95 && b < 50;
const red = (r, g, b) => r > 90 && g < 65 && b < 65;

async function countPixels(buffer) {
  const image = await loadImage(buffer);
  const { width, height } = image;
  const ctx = createCanvas(width, height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  return (match, x = 0, y = 0, w = width, h = height) => {
    let n = 0;
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const k = (j * width + i) * 4;
        if (match(data[k], data[k + 1], data[k + 2])) n++;
      }
    return n;
  };
}
async function testVehicle(id) {
  const p = await browser.newPage({ viewport });
  p.setDefaultTimeout(90000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url + '?vehicle=' + id, { waitUntil: 'commit' });
  await p.waitForFunction(() => /就绪/.test(document.querySelector('#status')?.textContent));
  await fixStage(p);
  await p.uncheck('#preview');
  const view = async (name) => {
    await p.getByText(name, { exact: true }).click();
    await p.waitForTimeout(420);
  };
  const shot = async () => {
    await p.mouse.move(830, 540);
    await p.waitForTimeout(300);
    return countPixels(await p.screenshot({ clip: { x: 0, y: 68, width: 820, height: 622 } }));
  };
  const line = async (x, y, u, v, steps = 20) => {
    await p.mouse.move(x, y + 68);
    await p.mouse.down();
    await p.mouse.move(u, v + 68, { steps });
    await p.mouse.up();
    return p.innerText('#status');
  };
  const download = async (button) => {
    const file = p.waitForEvent('download');
    await p.click(button);
    const result = await file;
    return { name: result.suggestedFilename(), buffer: await readFile(await result.path()) };
  };
  await view(id === 'mi_8amtsh' ? '俯视' : '左侧');
  await p.fill('#color', '#0055ff');
  if (id === 'mi_8amtsh') {
    await p.fill('#size', '25');
    assert.match(await line(457, 220, 457, 86), /旋翼.*共用/);
    assert(await p.isDisabled('#undo'));
    await p.check('#linked');
    assert.match(await line(457, 220, 457, 86), /一起上色/);
    const seen = await shot();
    for (const [x, y] of [
      [457, 155],
      [279, 281],
      [640, 275],
      [350, 486],
      [561, 488],
    ])
      assert(seen(blue, x - 20, y - 20, 40, 40) > 90, 'linked blue blade at ' + [x, y]);
    await p.click('#undo');
    assert.equal((await shot())(blue, 450, 90, 14, 120), 0);
    await p.click('#redo');
    assert((await shot())(blue, 450, 90, 14, 120) > 380);
    // Intent belongs to the stroke or decal, independent of the current switch.
    const linkedPixels = async () => {
      const report = await inspect(p);
      assert.match(report, /当前配置未检出导出冲突/);
      assert.match(report, /游戏内确认/);
      assert.doesNotMatch(report, /紫色|和预览一致/);
      await p.click('#inspect');
      return Number(report.match(/主动联动 · 共用 (\d+) 像素/)[1]);
    };
    await p.uncheck('#linked');
    const brush = await linkedPixels();
    assert(brush > 0);
    const canvas = createCanvas(256, 128);
    canvas.getContext('2d').fillRect(0, 0, 256, 128);
    const stamp = async (x, y, size) => {
      await p.setInputFiles('#file', {
        name: 'sample.png',
        mimeType: 'image/png',
        buffer: canvas.toBuffer('image/png'),
      });
      await p.waitForFunction(() =>
        /图片已就绪/.test(document.querySelector('#status').textContent),
      );
      await p.fill('#scale', String(size));
      await p.mouse.click(x, y + 68);
      assert.match(await p.innerText('#status'), /已放置/);
      await tool(p, 0);
    };
    await p.check('#linked');
    await stamp(457, 240, 25);
    const rotor = await linkedPixels();
    assert(rotor > brush);
    await p.uncheck('#linked');
    await stamp(525, 335, 40);
    assert.equal(await linkedPixels(), rotor);
    const zip = await download('#save');
    assert.match(await p.innerText('#status'), /已保留主动联动/);
    await clear(p);
    await p.setInputFiles('#importFile', { ...zip, mimeType: 'application/zip' });
    await p.waitForFunction(() => /已导入/.test(document.querySelector('#status').textContent));
    assert.equal(await linkedPixels(), rotor);
    console.log({ brush, rotor });
  }
  if (id === 'us_m4a3e8_76w_sherman') {
    await p.fill('#size', '25');
    await p.check('#both');
    // One path crosses a track, the second crosses a one-pixel gap.
    for (const y of [360, 398]) {
      assert.match(await line(285, y, 682, y, 50), /已绘制.*另一侧.*同步.*跳过.*不可/);
      await tool(p, 1);
      assert.match(await line(285, y, 682, y, 50), /已擦除.*另一侧.*同步.*跳过.*不可/);
      await tool(p, 0);
    }
  }
  if (id.startsWith('b-17g')) {
    await p.fill('#size', '45');
    await p.check('#lock');
    await line(209, 340, 704, 340, 53);
    assert.equal(await p.innerText('#lockName'), '机身');
    // Remove the grey dimming of unselected parts before checking the actual paint.
    await p.click('#lockOff');
    assert((await shot())(blue, 200, 328, 510, 24) > 3000);
    for (const name of ['俯视', '仰视']) {
      await view(name);
      const seen = await shot();
      for (const y of [210, 337])
        assert(seen(blue, 261, y, 72, 75) < 5, id + ' ' + name + ' tailplane');
    }
  }
  if (id === 'ussr_t_35') {
    await p.fill('#size', '35');
    await p.fill('#color', '#ff2020');
    const status = await line(305, 226, 305, 396, 6);
    assert.match(status, /履带/);
    assert.match(status, /橡胶/);
    const seen = await shot();
    for (const y of [230, 270, 340, 375])
      assert(seen(red, 295, y, 20, 15) > 160, 'painted plate at ' + y);
    assert(seen(red, 295, 324, 20, 8) < 10, 'tracks stay clean');
    await p.check('#both');
    assert.match(await line(305, 226, 305, 396, 6), /另一侧已同步可绘部分.*跳过.*橡胶.*履带/);
  }
  if (id === 'ka_29') {
    await p.fill('#size', '35');
    await p.fill('#color', '#ffdd00');
    assert.match(await line(337, 342, 726, 338, 48), /共用贴图.*同款部件一起涂/);
    assert((await shot())(yellow, 560, 330, 78, 20) > 800);
    await tool(p, 1);
    await line(575, 342 - (4 * (575 - 337)) / 389, 620, 342 - (4 * (620 - 337)) / 389, 8);
    const seen = await shot();
    // Ignore the subpixel fringe of the antialiased stroke.
    assert.equal(seen(yellow, 580, 334, 33, 10), 0);
    assert(seen(yellow, 640, 330, 35, 20) > 300);
    await tool(p, 0);
    await p.check('#both');
    assert.match(await line(337, 342, 726, 338, 48), /另一侧.*同步.*没有上色.*玻璃.*共用贴图/);
  }
  if (id === 'it_ab_41') {
    await p.click('#addText');
    await p.fill('#words', 'TEST 26');
    await p.press('#words', 'Enter');
    await p.fill('#fill', '#0055ff');
    await p.fill('#scale', '80');
    await p.mouse.click(325, 68 + 218);
    await p.click('#pair');
    assert.match(await p.innerText('#status'), /双侧正向/);
    await p.fill('#scale', '150');
    await p.fill('#rotation', '45');
    assert(await p.isVisible('#fit'));
    await p.click('#fit');
    const size = Number(await p.inputValue('#scale'));
    assert.match(await p.innerText('#status'), new RegExp('已完整显示.*' + size + ' cm'));
    assert.equal(await p.inputValue('#rotation'), '45');
    for (const side of ['左侧', '右侧']) {
      await view(side);
      const seen = await shot();
      assert(seen(blue, 240, 184, 330, 62) > 65, 'letters on ' + side);
      assert(seen(blue, 240, 246, 330, 24) < 5, 'no letter on deck');
    }
    await p.click('#undo');
    assert.equal(await p.inputValue('#scale'), '150');
    await p.click('#redo');
    await view('左侧');
    const png = await download('#cover');
    assert.match(png.name, /_cover\.png$/);
    const cover = await loadImage(png.buffer);
    assert.deepEqual([cover.width, cover.height], [1920, 1080]);
    assert((await countPixels(png.buffer))(blue) > 150);
    const zip = await download('#save');
    const files = unzipSync(zip.buffer);
    for (const ext of ['.wtpaint', '.blk', '.tga'])
      assert(Object.keys(files).some((s) => s.endsWith(ext)));
    await clear(p);
    await p.setInputFiles('#importFile', { ...zip, mimeType: 'application/zip' });
    await p.waitForFunction(() => /已导入/.test(document.querySelector('#status').textContent));
    const reopened = unzipSync((await download('#save')).buffer);
    for (const name of Object.keys(files))
      assert(Buffer.from(files[name]).equals(reopened[name]), name);
  }
  await p.close();
  console.log(id + ' passed');
}
try {
  for (const id of (
    process.env.VEHICLES ||
    'mi_8amtsh,b-17g,b-17g_iaf,us_m4a3e8_76w_sherman,ussr_t_35,ka_29,it_ab_41'
  ).split(','))
    await testVehicle(id);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
