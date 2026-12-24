import { test } from 'node:test';
import assert from 'node:assert/strict';
import { betterBreaks, nameBreaks } from '../src/tree/fitNames';

/** Widths like those of a card's font at 12px: 12 for a Chinese character, 3.3 for a space or a mark, 6.8 for the others. */
const widthOf = (text: string) => [...text].reduce((sum, character) => sum + (/[\p{Script=Han}（）]/u.test(character) ? 12 : /[\s\-/.()“”]/.test(character) ? 3.3 : 6.8), 0);
/** The name's two lines after the correction, for a card with `width` for its name (the button takes 14 of the second line). */
const lines = (name: string, width = 70) => {
  const [first, second] = name.split('|'), text = name.replace('|', ''), start = first.length + (/^ /.test(second) ? 1 : 0);
  const at = betterBreaks(text, start, widthOf, width, width - 14)[0] ?? start;
  return `${text.slice(0, at).trim()}|${text.slice(at).trim()}`;
};

test('a second line of one character or a piece of a word gets a better start', () => {
  for (const [present, expected, width] of [
    ['嘎斯-AAA/德什|卡', '嘎斯-AAA/|德什卡'], ['T-28 1938| 型', 'T-28|1938 型'], ['4M 自行防空機|槍', '4M 自行|防空機槍', 80], ['F-15C MSIP| II', 'F-15C|MSIP II'],
    ['四号坦克 F2| 型', '四号坦克|F2 型'], ['T-72B3/竞技|场', 'T-72B3/|竞技场'], ['Sd.Kfz.251/|10', 'Sd.Kfz.|251/10'], ['P-47D-22-|RE', 'P-47D-|22-RE'], ['一式战二|型', '一式战|二型'],
  ] as [string, string, number?][]) assert.equal(lines(present, width), expected);
});

test('good breaks and names without a better place stay', () => {
  for (const name of ['T-34-85| (D-5T)', '普梯洛夫-|加福德', '四号坦克|H 型', 'P-26A-34| M2', 'Beutepanzer| IV']) {
    const [first, second] = name.split('|');
    assert.equal(lines(name), `${first}|${second.trim()}`);
  }
});

test('nothing is broken inside a designation or before a mark', () => {
  assert.deepEqual([...nameBreaks('M1A2').keys()], []);
  assert.equal(nameBreaks('玛蒂尔达/F-96').has(4), false);
  assert.equal(nameBreaks('四号歼击坦克').get(3), 5);
});
