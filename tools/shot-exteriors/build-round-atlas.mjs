// Append missing replay artwork without moving existing sprites. Input is the site's
// published shot/rounds directory, plus any newer attackers.json snapshots to support.
// node tools/shot-exteriors/build-round-atlas.mjs <rounds-dir> [attackers.json ...]
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import assert from 'node:assert/strict';

const [root, ...extra] = process.argv.slice(2);
if (!root) throw Error('Expected the published shot/rounds directory');
const output = 'src/shot/projectile-sprites';
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const atlas = await json(output + '.json');
const files = await json(join(root, 'index.json'));
const requested = new Set(),
  kinds = new Map();
// Site model selection includes all ranks. Most gun rounds share artwork by
// ballistic type. These three launcher variants have a model under a sibling key.
const launcher = {
  '115_milan_2@185': '103_milan@200',
  '120_aft_07@130': '125mm_hj_73@140',
  '127_bgm_71_itow@296': '127mm_i_tow@296',
};
const sameType = {
  ac_ap:
    'ap_i_ball ap_ball_M2 ap_ball ap_i_ball_M8 ap_i_t_ball ap_i_t apcr_i_ball_bs41 apcr apcr_t sapi',
  ac_he: 'he_i_ball he_i_t he_frag frag_i_t sap_hei aphe',
  tank_shell_ap: 'ap_tank',
  tank_shell_apbc: 'apbc_tank apbc_usa_tank aphebc_tank',
  tank_shell_apcbc:
    'apcbc_tank aphe_tank apcbc_solid_medium_caliber_tank apc_tank apc_solid_medium_caliber_tank',
  tank_shell_apcr: 'apcr_tank',
  tank_shell_apds: 'apds_early_tank apds_l15_tank apds_tank',
  tank_shell_apdsfs: 'apds_fs_full_body_steel_tank apds_fs_tungsten_small_core_tank apds_fs_tank',
  tank_shell_apdsfs_ld_13: 'apds_fs_tungsten_l10_l15_tank',
  tank_shell_apdsfs_ld_30: 'apds_fs_long_l30_tank',
  tank_shell_apdsfs_long: 'apds_fs_long_tank',
  tank_shell_hesh: 'hesh_tank',
  tank_shell_he: 'he_frag_tank he_grenade_tank ac_shell_tank',
  tank_shell_he_fs: 'he_frag_fs_tank',
  tank_shell_he_vt: 'he_frag_radio_fuse he_frag_dist_fuse',
  tank_shell_heat: 'heat_tank heat_grenade_tank',
  tank_shell_heat_fs: 'heat_fs_tank',
  tank_shell_sap: 'sapcbc_tank sap_hei_tank',
};
const typeArt = new Map(
  Object.entries(sameType).flatMap(([sprite, types]) => types.split(' ').map((k) => [k, sprite])),
);
for (const path of [
  'Data/shot/attackers.json',
  'Data/shot/rollback-20261111/attackers.json',
  ...extra,
]) {
  const doc = await json(path);
  for (const unit of doc.attackers) {
    for (const round of unit.shells) {
      if (!round.bullet) {
        assert.ok(
          ['S-5KP', 'Granata da 100 Mod.914'].includes(round.name),
          unit.id + ' / ' + round.name,
        );
        continue;
      }
      requested.add(round.bullet);
      kinds.set(round.bullet, doc.bullets[round.bullet].bt);
    }
  }
}
const pending = new Map(),
  models = new Map();
for (const key of [...requested].sort()) {
  if (Object.hasOwn(atlas.rounds, key)) continue;
  const file = (files[key] ?? files[launcher[key]])?.split('#')[0];
  if (!file) {
    const art = typeArt.get(kinds.get(key));
    assert.ok(art, 'Unmapped round ' + key + ' (' + kinds.get(key) + ')');
    atlas.rounds[key] = art;
    continue;
  }
  const match = /^([\w-]+)-([a-f0-9]{12})\.glb$/.exec(file);
  assert.ok(match, 'No registered model for ' + key);
  const [, name, hash] = match;
  // Keep distinct revisions of a mesh, e.g. 9M311 and 9M311-1M.
  const model = models.has(name) && models.get(name) !== file ? name + '_' + hash : name;
  models.set(model, file);
  atlas.rounds[key] = model;
  if (!atlas.sprites[model]) pending.set(model, file);
}
const old = await loadImage(output + '.webp');
const count = Object.keys(atlas.sprites).length;
const sheet = createCanvas(
  old.width,
  Math.max(old.height, 80 * Math.ceil((count + pending.size) / 6)),
);
const ctx = sheet.getContext('2d');
ctx.drawImage(old, 0, 0);
const previous = Object.values(atlas.sprites).map(({ rect }) => [
  rect,
  Buffer.from(ctx.getImageData(...rect).data),
]);
if (pending.size) {
  const script = await build({
    bundle: true,
    write: false,
    minify: true,
    stdin: {
      resolveDir: process.cwd(),
      contents:
        "import * as THREE from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';Object.assign(window,{THREE,GLTFLoader});",
    },
  });
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: script.outputFiles[0].text });
    await page.evaluate(() => {
      const T = window.THREE;
      const renderer = new T.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(912, 456);
      renderer.setClearColor(0, 0);
      const loader = new window.GLTFLoader();
      window.sideView = async (bytes) => {
        const gltf = await loader.parseAsync(
          Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer,
          '',
        );
        const model = gltf.scene;
        // As in projectiles.py, the nose is +X. Roll slightly so the fins separate.
        model.rotation.x = 0.318;
        model.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(model, true);
        const size = bounds.getSize(new T.Vector3());
        model.position.sub(bounds.getCenter(new T.Vector3()));
        const span = Math.max(size.x, size.y * 2) * 1.012;
        const camera = new T.OrthographicCamera(
          -span / 2,
          span / 2,
          span / 4,
          -span / 4,
          0.001,
          1000,
        );
        camera.position.z = 100;
        const scene = new T.Scene();
        const sun = new T.DirectionalLight(0xfff6e4, 2.45);
        sun.position.set(0.4, 1, 0.7);
        scene.add(sun, new T.HemisphereLight(0xffffff, 0xb9cada, 1.65), model);
        const maps = new Set();
        model.traverse((mesh) => {
          if (!mesh.isMesh) return;
          for (const tex of Object.values(mesh.material)) if (tex?.isTexture) maps.add(tex);
          mesh.material.metalness = 0.04;
          mesh.material.roughness = 0.78;
          mesh.material.transparent = false;
        });
        renderer.render(scene, camera);
        const result = renderer.domElement.toDataURL();
        model.traverse((mesh) => {
          if (mesh.isMesh) {
            mesh.geometry.dispose();
            mesh.material.dispose();
          }
        });
        maps.forEach((t) => {
          t.dispose();
          t.source.data?.close?.();
        });
        return result;
      };
    });
    let slot = count;
    for (const [model, file] of pending) {
      const bytes = await readFile(join(root, file));
      const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
      assert.ok(file.endsWith('-' + digest + '.glb'), file);
      const image = await loadImage(
        await page.evaluate((s) => window.sideView(s), bytes.toString('base64')),
      );
      const mini = createCanvas(152, 76).getContext('2d');
      mini.imageSmoothingQuality = 'high';
      mini.drawImage(image, 0, 0, 152, 76);
      const data = mini.getImageData(0, 0, 152, 76).data;
      const alpha = (x, y) => data[4 * (152 * y + x) + 3];
      let l = 152,
        r = 0,
        t = 76,
        b = 0;
      for (let y = 0; y < 76; y++)
        for (let x = 0; x < 152; x++) {
          if (alpha(x, y) < 12) continue;
          l = Math.min(l, x);
          r = Math.max(r, x);
          t = Math.min(t, y);
          b = Math.max(b, y);
        }
      const w = r - l + 1,
        h = b - t + 1;
      assert.ok(w > 0 && h > 0, file);
      const x = (slot % 6) * 160 + 3,
        y = Math.floor(slot / 6) * 80 + 2;
      const edge = [];
      for (let i = 0; i < 25; i++) {
        const c = Math.floor((i * (w - 1)) / 24);
        let top = t,
          bot = b;
        while (top <= b && alpha(l + c, top) < 72) top++;
        while (bot >= t && alpha(l + c, bot) < 72) bot--;
        if (bot >= top) edge.push([c, top - t, bot - t + 1]);
      }
      assert.ok(edge.length >= 8, model);
      ctx.drawImage(mini.canvas, l, t, w, h, x, y, w, h);
      atlas.sprites[model] = { rect: [x, y, w, h], edge };
      console.log(slot, model, w, h);
      slot++;
    }
  } finally {
    await browser.close();
  }
  const payload = sheet.toBuffer('image/webp', 100);
  const check = createCanvas(old.width, old.height).getContext('2d');
  check.drawImage(await loadImage(payload), 0, 0);
  for (const [rect, data] of previous)
    assert.ok(
      data.equals(Buffer.from(check.getImageData(...rect).data)),
      'Existing pixels changed at ' + rect,
    );
  await writeFile(output + '.webp', payload);
}
atlas.size = [sheet.width, sheet.height];
for (const key of requested) assert.ok(atlas.sprites[atlas.rounds[key]], key);
atlas.rounds = Object.fromEntries(
  Object.entries(atlas.rounds).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
);
await writeFile(output + '.json', JSON.stringify(atlas) + '\n');
console.log({
  requested: requested.size,
  rounds: Object.keys(atlas.rounds).length,
  added: pending.size,
  sprites: Object.keys(atlas.sprites).length,
});
