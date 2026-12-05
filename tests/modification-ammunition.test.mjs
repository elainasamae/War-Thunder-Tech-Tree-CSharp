import assert from 'node:assert/strict';
import test from 'node:test';
import { ammunitionByWeapon, modificationAmmunition, modificationStores } from '../tools/update-modifications.mjs';

test('a belt pack uses the mounted gun including a modification-only gun, retaining repeated rounds in firing order',()=>{
  const file='aces.vromfs.bin_u/gamedata/weapons/optional.blkx';
  const use=(path,gun=file)=>({group:'aircraft',weapon:'Optional cannon',file:gun,belt:'通用',path});
  const unused=file.replace('optional','unused');
  const weapons=ammunitionByWeapon([
    {name:'B',usedBy:[use(['belt','bullet',1]),use(['bullet'])]},
    {name:'A',usedBy:[use(['belt','bullet',2]),use(['belt','bullet',0])]},
    {name:'C',usedBy:[use(['belt','bullet'],unused)]},
  ]);
  const defs={choice:{effects:{bulletMod:'belt'},reqModification:'pack'},other:{effects:{bulletMod:'belt'},reqModification:'repair'}};
  const model={modifications:{choice:{},other:{},gun:{modClass:'weapon',effects:{commonWeapons:{Weapon:{blk:'gameData/Weapons/optional.blk'}}}}}};
  const cards=modificationAmmunition(model,defs,weapons,new Set(['gun','pack','other','repair']));
  assert.deepEqual(cards.get('pack'),[{weapon:'Optional cannon',belts:[{name:'通用',rounds:['A','B','A']}]}]);
  assert.deepEqual(cards.get('gun')[0].belts,[{name:'武器默认',rounds:['B']}]);
  assert.deepEqual(cards.get('other'),cards.get('pack'));
  assert.equal(cards.has('repair'),false);
});

test('an unknown weapon or incomplete sequence never produces a partial ammunition row',()=>{
  const weapons=ammunitionByWeapon([{name:'A',usedBy:[{group:'ground',weapon:'炮',file:'aces.vromfs.bin_u/gamedata/weapons/test.blkx',path:['b','bullet',2]}]}]);
  const model={commonWeapons:{Weapon:{blk:'gameData/Weapons/test.blk'}},modifications:{b:{effects:{additiveBulletMod:'b'},reqModification:'pack'}}};
  assert.equal(modificationAmmunition(model,{},weapons,new Set(['pack'])).size,0);
  model.commonWeapons.Weapon.blk='gameData/Weapons/other.blk';
  assert.equal(modificationAmmunition(model,{},weapons,new Set(['pack'])).size,0);
});

test('a gun upgrade lists the default belt only for a mounted gun which implements that game upgrade',()=>{
  const prefix='aces.vromfs.bin_u/gamedata/weapons/';
  const guns=ammunitionByWeapon(['a','b'].map(id=>({name:'round '+id,usedBy:[{
    group:'aircraft',weapon:id,file:prefix+id+'.blkx',path:['bullet']
  }]})));
  guns.get(prefix+'a.blkx').upgradeKeys=new Set(['upgrade_a']);
  guns.get(prefix+'b.blkx').upgradeKeys=new Set(['upgrade_b']);
  const model={commonWeapons:{Weapon:['a','b'].map(id=>({blk:'gameData/weapons/'+id+'.blk'}))},modifications:{barrel:{}}};
  const defs={barrel:{modUpgradeType:'new_gun',effects:{weaponMod:'upgrade_b'}}};
  assert.deepEqual(modificationAmmunition(model,defs,guns,new Set(['barrel'])).get('barrel'),[
    {weapon:'b',belts:[{name:'武器默认',rounds:['round b']}]}
  ]);
});

test('slot requirements, individual weapon requirements, and complete fixed presets retain their own contents',async()=>{
  const left={blk:'A'}, right={blk:'B',reqModification:'onlyB'};
  const option={name:'pair',reqModification:'rack',Weapon:[left,right,{dummy:true,blk:'dummy'}]};
  const fixed={name:'fixed',reqModification:'fixed',blk:'gamedata/presets/pair.blk'};
  const model={WeaponSlots:{WeaponSlot:[{index:1,WeaponPreset:option},{index:2,WeaponPreset:option}]},weapon_presets:{preset:fixed}};
  const {stores}=await modificationStores(model,new Set(['rack','onlyB','fixed','repair']),
    async()=>({Weapon:{slot:2,preset:'pair'}}),async name=>({name}));
  assert.deepEqual([...stores],[['rack',{options:['A + B']}],['onlyB',{options:['B']}],['fixed',{presets:['A + B']}]]);
  const missing=await modificationStores(model,new Set(['fixed']),async()=>null,async name=>({name}));
  assert.equal(missing.stores.size,0);
});
