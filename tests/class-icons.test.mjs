import test from 'node:test';
import assert from 'node:assert/strict';
import { addClassIcons, classIcons, isClassIcon } from '../tools/update-class-icons.mjs';

const svg = '<svg id="icon" viewBox="0 0 1 1"><path fill="currentColor" d="M0 0"/></svg>';
test('only symbols the site lacks are fetched, and only plain drawings are taken', async () => {
  const icons = classIcons([{ vehicles: [{ classification: { icon: 'submarine' } }, { classification: { icon: 'fighter' } }, {}] },
    { vehicles: [{ classification: { icon: 'submarine' } }, { classification: { icon: '../x' } }, { classification: { icon: 'ufo' } }, { classification: { icon: 'odd' } }] }]);
  assert.deepEqual(icons, ['fighter', 'odd', 'submarine', 'ufo']);
  const manifest = { assets: { fighter: {} } }, asked = [], saved = [];
  const result = await addClassIcons(icons, manifest, (icon) => icon === 'fighter', async (url) => {
    asked.push(url.split('/').at(-1));
    if (url.endsWith('ufo.svg')) throw Error('HTTP 404');
    return url.endsWith('odd.svg') ? '<svg id="icon"><script>1</script><path/></svg>' : svg;
  }, async (icon) => { saved.push(icon); });
  assert.deepEqual(asked, ['odd.svg', 'submarine.svg', 'ufo.svg']);
  assert.deepEqual(result, { added: ['submarine'], unavailable: ['odd', 'ufo'] });
  assert.deepEqual(saved, ['submarine']);
  assert.equal(manifest.assets.submarine.bytes, svg.length);
  assert.ok(!isClassIcon('<html></html>') && !isClassIcon(svg.replace('<path', '<use href="https://example.test/x"/><path')));
});
