import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMods } from '../tools/update-missing-mods-wiki.mjs';

const escaped = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const popover = (name) => escaped(`<div class="game-unit_popover-header"><img src="https://example.test/mod.png"><span>${name}</span></div><span>Research:</span><span>9,000</span><span>Purchase:</span><span>14,000</span><span>or 420<img alt="GE"></span>`);
const table = (rows) => `<div class="game-unit_mods-container"><table class="game-unit_mods-table"><thead><tr><th>Weaponry</th></tr></thead><tbody>${rows}<tbody></table></div>`;

test('wiki modifications retain prerequisite items regardless of attribute order', () => {
  const html = table(`<tr>
    <td><button data-mod-id="cn_ls_laser" data-mod-req-id="cn_k_adc03a" data-feature-popover="${popover('GB')}"></button></td>
    <td><button data-feature-popover="${popover('PL-5C')}" class="mod" data-mod-required="j_7_pl5b" data-mod-id="cn_pl5c"></button></td>
    <td><button data-feature-popover='${popover('LS-6 IR')}' data-mod-id='cn_glide_bomb_ir' data-mod-req-id='cn_glide_bomb'></button></td>
  </tr>`);
  const [category] = parseMods(html);
  assert.equal(category.name, 'Weaponry');
  assert.deepEqual(category.mods.map(({ mod_id, name, tier, column }) => ({ mod_id, name, tier, column })), [
    { mod_id: 'cn_ls_laser', name: 'GB', tier: 1, column: 1 },
    { mod_id: 'cn_pl5c', name: 'PL-5C', tier: 1, column: 2 },
    { mod_id: 'cn_glide_bomb_ir', name: 'LS-6 IR', tier: 1, column: 3 },
  ]);
  for (const mod of category.mods) {
    assert.equal(mod.research_rp, 9000);
    assert.equal(mod.purchase_sl, 14000);
    assert.equal(mod.ge_cost, 420);
    assert.equal(mod.icon_url, 'https://example.test/mod.png');
  }
});

test('wiki modifications preserve blank columns and tiers in the original table', () => {
  const html = table(`
    <tr><td></td><td><button data-mod-id="cn_k_adc03a" data-feature-popover="${popover('K/ADC03A')}"></button></td><td></td></tr>
    <tr><td></td><td><button data-mod-id="cn_ls_laser" data-mod-req-id="cn_k_adc03a" data-feature-popover="${popover('GB')}"></button></td><td></td></tr>
    <tr><td></td><td></td><td></td></tr>
    <tr><td></td><td><button data-feature-popover="${popover('LS-6 IR')}" data-mod-req-id="cn_glide_bomb" data-mod-id="cn_glide_bomb_ir"></button></td><td></td></tr>`);
  const [category] = parseMods(html);
  assert.deepEqual(category.mods.map(({ mod_id, tier, column }) => [mod_id, tier, column]), [
    ['cn_k_adc03a', 1, 2],
    ['cn_ls_laser', 2, 2],
    ['cn_glide_bomb_ir', 4, 2],
  ]);
});
