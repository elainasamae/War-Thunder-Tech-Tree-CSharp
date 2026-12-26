import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (file: string) => JSON.parse(readFileSync(`src/datamine/${file}`, 'utf8'));

test('every language has a name for every common field', () => {
  const common = read('common-field-names.json') as Record<string, string[]>, files = readdirSync('src/datamine/field-names');
  assert.deepEqual(files.sort(), ['de.json', 'es.json', 'fr.json', 'ja.json', 'ko.json', 'pl.json', 'pt.json', 'ru.json']);
  for (const [key, names] of Object.entries(common)) assert(names.length === 3 && names.every(Boolean), key);
  for (const file of files) {
    const own = read(`field-names/${file}`) as Record<string, string>;
    assert.deepEqual(Object.keys(own).filter((key) => key[0] !== '@'), Object.keys(common).filter((key) => key[0] !== '@'), file);
    assert.deepEqual(Object.keys(own).filter((key) => key[0] === '@' && !common[key]), ['@velocity', '@slopeEffect', '@wing.from', '@wing.to', '@stab.from', '@stab.to', '@fin.from', '@fin.to'], file);
    for (const key of Object.keys(common).filter((name) => name[0] === '@')) assert(own[key].includes('#'), `${file} ${key}`);
    assert(own['@velocity'].includes('#') && own['@slopeEffect'].includes('#'), file);
    for (const [key, name] of Object.entries(own)) assert(name.trim() && (file === 'ja.json' || !/[\u4e00-\u9fff]/.test(name)), `${file} ${key}`);
  }
});
