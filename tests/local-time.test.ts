import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountTimestamp, formatLocalDateTime, formatLocalDate } from '../src/shared/local-time';

test('UTC database dates gain a suffix while explicit timezone offsets stay intact', () => {
  assert.equal(accountTimestamp('2026-10-05 23:30:00.000'), '2026-10-05T23:30:00.000Z');
  assert.equal(accountTimestamp('2026-10-05T23:30:00Z'), '2026-10-05T23:30:00Z');
  assert.equal(accountTimestamp('2026-10-05T23:30:00+08:00'), '2026-10-05T23:30:00+08:00');
});
test('missing or invalid timestamps keep meaningful placeholders', () => {
  assert.equal(formatLocalDateTime(null, '尚未验证'), '尚未验证');
  assert.equal(formatLocalDateTime('bad-time'), '时间未提供');
  assert.equal(formatLocalDate(null), '未提供日期');
});
