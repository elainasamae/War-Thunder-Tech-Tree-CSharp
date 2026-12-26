import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutsModel, nameBreaks } from '../src/tree/fitNames';

test('a designation with hyphens is one piece, two words with one between are not', () => {
  for (const name of [
    '米-|8AMTSh',
    '米-8AMTS|h',
    'P-51D-|20-NA',
    'P-51|D-20-NA',
    'T-72AV (TUR|MS-T)',
    'I-153 (M-6|2) (…)',
    '嘎斯-|AAA/4M',
    '◊米|格-15bis',
    'Ho-|Ri',
    'LVT(A)-|4/ZiS-2',
    'Т-|80У',
    '苏-|22UM3K',
  ])
    assert.equal(cutsModel(name.replace('|', ''), name.indexOf('|')), true, name);
  for (const name of [
    '普梯洛夫-|加福德',
    '普梯|洛夫-加福德',
    'Putilov-|Garford',
    'F-15C |MSIP II',
    'T-34-85 |(D-5T)',
    '嘎斯-AAA/|德什卡',
    'T-72B3/|竞技场',
    'BTR-80A|步兵战车',
    'Sd.Kfz.|251/10',
    '四号坦克 |J 型',
    '叶-2 |(ACh-30B)',
  ])
    assert.equal(cutsModel(name.replace('|', ''), name.indexOf('|')), false, name);
  assert.equal(nameBreaks('米格-15bis').get(1), 5);
});
