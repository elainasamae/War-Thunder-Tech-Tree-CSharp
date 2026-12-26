import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { createHitInspectionStyle, replayPartGroups, replayCrewCondition, visibleReplayGroups } from '../src/shot/hitInspectionStyle';
import { drawReplayFragments, fragmentTime, sheddingTime } from '../src/shot/replayFragments';
import { followFrame, replayTimes } from '../src/shot/followShot';
import { drawProjectile, projectileArt, projectileKey, type ReplayAmmunition } from '../src/shot/projectileArt';
import { atlasRound } from '../src/shot/atlasRound';
import artIndex from '../src/shot/projectile-sprites.json';

test('all selectable rounds resolve to artwork and the T-90M rounds draw their own profiles', async () => {
  const { attackers } = JSON.parse(readFileSync('Data/shot/attackers.json', 'utf8')) as {
    attackers: { id: string; rank: number; shells: ReplayAmmunition[] }[];
  };
  for (const vehicle of attackers) {
    for (const shell of vehicle.shells) {
      const key = projectileKey(shell);
      assert.ok(key && Object.hasOwn(artIndex.rounds, key), vehicle.id + ' / ' + shell.name);
    }
  }
  const shells = attackers.find(a => a.id === 'ussr_t_90m_2020')!.shells;
  const sheet = await loadImage('src/shot/projectile-sprites.webp');
  assert.deepEqual([sheet.width, sheet.height], artIndex.size);
  for (const model of new Set(Object.values(artIndex.rounds))) {
    const sprite = artIndex.sprites[model as keyof typeof artIndex.sprites];
    assert.ok(sprite && sprite.edge.length >= 2, model);
    const [x, y, width, height] = sprite.rect;
    assert.ok(x >= 0 && y >= 0 && x + width <= sheet.width && y + height <= sheet.height, model);
    const sample = createCanvas(width, height).getContext('2d');
    sample.drawImage(sheet, x, y, width, height, 0, 0, width, height);
    assert.ok(sample.getImageData(0, 0, width, height).data.some((v, i) => i % 4 === 3 && v > 127), model);
  }
  const canvas = createCanvas(84, 64), ctx = canvas.getContext('2d');
  const images = new Set<string>();
  for (const [name, model] of [
    ['3BM60', 'tank_shell_apdsfs_ld_30_su'], ['3OF26', 'tank_shell_he_fs'],
    ['3BK18M', 'tank_shell_heat_fs'], ['9M119M1', '125mm_9m119m'],
  ]) {
    const art = projectileArt(shells.find(s => s.name === name));
    assert.equal(art.model, model);
    const [x, y, w, h] = art.sprite.rect;
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= sheet.width && y+h <= sheet.height);
    ctx.clearRect(0, 0, 84, 64); ctx.save(); ctx.translate(68, 32);
    drawProjectile(ctx as unknown as CanvasRenderingContext2D, art, sheet as unknown as CanvasImageSource);
    ctx.restore();
    assert.ok(ctx.getImageData(0, 0, 84, 64).data.some(v => v > 0));
    images.add(canvas.toDataURL());
  }
  assert.equal(images.size, 4);
});

test('registered missiles keep their shape with no GLB and no downloaded texture', () => {
  const type03 = projectileArt({ name: 'Type 03', bullet: 'jp_type_03@1120', family: 'he' });
  assert.equal(type03.model, 'type_03_chusam_rocket_deployed');
  assert.notEqual(type03.model, artIndex.families.he);
  for (const key of ['jp_type_03@1120', '140mm_hj_12@150', '140mm_hj_12@160', '152mm_zur_9m311_1m@910', '70mm_m247@739']) {
    const group = atlasRound(key, 100);
    const body = group?.children[0];
    assert.ok(body && body.name === artIndex.rounds[key as keyof typeof artIndex.rounds]);
    assert.ok('geometry' in body);
    const canvas = createCanvas(80, 72);
    const ctx = canvas.getContext('2d');
    ctx.translate(70, 36);
    drawProjectile(ctx as unknown as CanvasRenderingContext2D, projectileArt({ name: key, bullet: key, family: 'he' }));
    assert.ok(ctx.getImageData(0, 0, 80, 72).data.some(v => v > 0), key);
  }
  assert.equal(atlasRound('not-a-round'), undefined);
});

test('the exterior stays framed as the tip advances, then the interior camera follows and releases', () => {
  const hit = { x: .64, y: .47 };
  const frame = (time: number) => followFrame(time, hit, true, false);
  assert.deepEqual(frame(replayTimes.arrival).outerHead, hit);
  const approach = frame(600), near = frame(1200);
  assert.ok(near.outerHead.x > approach.outerHead.x && near.outerHead.y < approach.outerHead.y);
  for (const time of [0, 600, 1200, replayTimes.arrival, replayTimes.mark, replayTimes.reveal]) {
    assert.equal(frame(time).transform, 'none');
  }
  assert.equal(followFrame(replayTimes.track, hit, false, false).transform, 'none');
  const enter = frame(replayTimes.track), through = frame(replayTimes.fragments - 100);
  assert.ok(through.innerHead.x > enter.innerHead.x && through.innerAlpha === 1);
  assert.notEqual(enter.transform, through.transform);
  assert.equal(frame(replayTimes.end).transform, 'none');
  assert.equal(frame(replayTimes.end).innerAlpha, 0);
  assert.equal(followFrame(replayTimes.track + 500, hit, true, true).transform, 'none');
  assert.equal(followFrame(replayTimes.track + 500, hit, false, false).innerAlpha, 0);
});

test('replay severity colours persist at freeze, stay consistent across a part and reset on replay', () => {
  const base = new MeshStandardMaterial();
  const style = createHitInspectionStyle(base);
  const ids = ['sample-a', 'sample-b', 'sample-c', 'sample-d'];
  const assignment = replayPartGroups({
    modules: [{ id: ids[2], parts: ['a-mesh', 'another-mesh'] }],
    mesh: [ids[0], ids[1], 'a-mesh', 'another-mesh', ids[3]].map(n => ({ part: { n, g: 'int', v: [0, 0, 0] } })),
  });
  const parts = ids.map(id => style.interiorMaterial(assignment.get(id)));
  const colours = () => parts.map(part => part.color.getHex());
  const grey = 0x839098, yellow = 0xffcd26, red = 0xf03528, black = 0x080808;
  try {
    assert.equal(assignment.size, 4);
    assert.equal(replayCrewCondition(undefined, 3).crew, '暂无状态');
    for (const reduced of [false, true]) {
      for (const [progress, expected] of [
        [0, [grey, grey, grey, grey]], [.33, [yellow, grey, grey, grey]],
        [.58, [yellow, red, grey, grey]], [1, [yellow, red, black, grey]], [0, [grey, grey, grey, grey]],
      ] as const) {
        style.reveal(1, progress, reduced);
        assert.deepEqual(colours(), expected);
        const visible = visibleReplayGroups(progress, reduced);
        const states = ids.map(id => replayCrewCondition(assignment.get(id), visible));
        assert.deepEqual(states.map(state => state.color), expected);
        assert.deepEqual(states.map(state => state.crew), expected.map(color =>
          color === black ? '阵亡' : color === red ? '重伤' : color === yellow ? '轻伤' : '未受伤'));
      }
    }
  } finally { style.dispose(); base.dispose(); }
});

test('the chips branch from the travelling tip, extend forward and clear after the replay', () => {
  const shot = { x: .52, y: .53 };
  const start = followFrame(replayTimes.fragments, shot, true, false).innerHead;
  const end = followFrame(replayTimes.fragments + sheddingTime, shot, true, false).innerHead;
  assert.ok(end.x > start.x);
  const canvas = createCanvas(640, 480);
  const ctx = canvas.getContext('2d');
  function extent(age: number, reduced = false) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawReplayFragments(ctx as unknown as CanvasRenderingContext2D, start, end, fragmentTime(age, reduced));
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let left = canvas.width, right = -1;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 48) continue;
      const x = ((i - 3) / 4) % canvas.width;
      left = Math.min(left, x); right = Math.max(right, x);
    }
    return { left, right };
  }
  const early = extent(100), later = extent(560);
  assert.ok(early.left >= start.x * canvas.width - 2);
  assert.ok(later.left >= early.left - 2 && later.right > early.right + 45);
  assert.deepEqual(extent(200, true), extent(900, true));
  assert.equal(extent(-1).right, -1);
  assert.equal(extent(1800).right, -1);
  assert.equal(followFrame(replayTimes.fragments + 150, shot, false, false).fragmentAge, -1);
});
