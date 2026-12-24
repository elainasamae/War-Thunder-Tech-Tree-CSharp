import test from 'node:test';
import assert from 'node:assert/strict';
import { vehiclePrice } from '../src/tree/storePrices';
import packs from '../src/tree/storePacks.json';
// @ts-expect-error The data generator runs as a standalone JS module.
import { economy, syncTree } from '../tools/update-tech-trees.mjs';
// @ts-expect-error Standalone catalog importer.
import { offers } from '../tools/update-tree-store.mjs';

test('direct GE, pack, hidden and squadron purchases have distinct currencies', () => {
  const cost = { costGold: 9270, value: 1000 };
  assert.equal(economy(cost, 'premium').purchase_ge, 9270);
  assert.equal(economy(cost, 'premium').purchase_sl, null);
  assert.equal(economy({ ...cost, gift: 'bundle' }, 'premium').purchase_ge, null);
  assert.equal(economy({ ...cost, showOnlyWhenBought: true }, 'premium').purchase_ge, null);
  assert.equal(economy({ ...cost, researchType: 'clanVehicle' }, 'premium').purchase_sl, 1000);
  assert.equal(economy(cost, 'researchable').purchase_sl, 1000);
});

test('refresh clears legacy silver, then removes GE if availability changes', () => {
  const row = {unit_id:'demo', tree_section:'premium', premium_kind:'premium', rank_number:1, tree_column:1,
    tree_row:1, purchase_sl:800, purchase_display:'800', purchase_ge:null};
  const run = (data: object) => syncTree({ vehicles:[row], groups:{} }, { range:[{ demo:{rank:1} }] },
    new Map([['demo', data]]), new Map(), 'test');
  run({ costGold:1000 });
  assert.deepEqual([row.purchase_sl,row.purchase_display,row.purchase_ge],[null,null,1000]);
  run({ costGold:1000, gift:'pack' });
  assert.equal(row.purchase_ge,null);
  assert.equal(run({ costGold:1000, gift:'pack' }).prices,0);
});

test('store catalog keeps the regular price during a sale and leaves missing offers unavailable', () => {
  assert.deepEqual(offers('data-cart-item-id="12"><span class="showcase-item-price__old">$64</span><span class="showcase-item-price__new">$32.99</span>data-cart-item-id="13">'),{'12':64});
  assert.equal(vehiclePrice({unit_id:'unknown'},'zh-CN'),null);
  const ids = Object.values(packs.units).flat();
  assert.equal(new Set(ids).size,ids.length);
  const unit_id = packs.units['12205'][0];
  assert.equal(vehiclePrice({unit_id, purchase_ge:1000},'en')?.kind,'ge');
  const gold = vehiclePrice({unit_id, purchase_ge:9270},'zh-CN');
  assert.equal(gold?.amount,'9,270');
  assert.equal(gold?.title,'9,270 金鹰');
  assert.equal(packs.base,'USD');
  assert.deepEqual(offers('data-cart-item-id="12"><span class="showcase-item-price__default">&pound;32.99</span>'),{});
  for (const locale of ['zh-CN','zh-TW','en','de','fr','es','ru','pt-BR','ja','ko','pl']) {
    for (const [id, usd] of Object.entries(packs.prices)) {
      const units = packs.units[id as keyof typeof packs.units];
      for (const unit_id of units) {
        const price = vehiclePrice({unit_id},locale);
        assert.equal(price?.kind,'pack');
        assert.equal(price?.amount,'$' + usd.toFixed(2),locale + ' ' + unit_id);
      }
    }
  }
});
