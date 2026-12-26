import assert from 'node:assert/strict';
import test from 'node:test';
import { collect, historyUntil, render, today } from '../tools/changelog.mjs';

const history = '<!-- until 2026-10-18 -->\n# WTWIKI 更新日志\n\n战争雷霆中文工具站 · https://wtwiki.pw\n\n## 10 月 18 日\n\n- 旧内容\n';

test('each day after the history gets its notes by section and the datamine versions', () => {
  const notes = [
    { date: '2026-10-19', section: '导弹弹道', text: '新增 A。' },
    { date: '2026-10-19', section: '科技树', text: '新增 B。' },
    { date: '2026-10-19', section: '科技树', text: '新增 B。' }, // a repeated deploy note
    { date: '2026-10-20', section: '不存在的分类', text: '新增 C。' },
    { date: '2026-10-18', section: '科技树', text: '已在历史里。' },
    { date: '2026-10-19', section: '拆包数据（/d/）', text: '新增 D。' }, // the section's old name
  ];
  const releases = ['20261019-datamine-2.59.0.75', '20261019-tree-fix-v185', '20261018-datamine-2.59.0.73'];
  const days = collect(notes, releases, historyUntil(history));
  assert.deepEqual([...days.keys()], ['2026-10-19', '2026-10-20']);
  const text = render(days, history);
  assert.equal(
    text,
    [
      '# WTWIKI 更新日志',
      '',
      '战争雷霆中文工具站 · https://wtwikiapp.com',
      '',
      '## 10 月 20 日',
      '',
      '**其他**',
      '- 新增 C。',
      '',
      '## 10 月 19 日',
      '',
      '**科技树**',
      '- 新增 B。',
      '',
      '**导弹弹道**',
      '- 新增 A。',
      '',
      '**拆包数据（/gamedata/）**',
      '- 新增 D。',
      '- 拆包数据已自动更新到游戏版本 2.59.0.75。',
      '',
      '## 10 月 18 日',
      '',
      '- 旧内容',
      '',
    ].join('\n'),
  );
});

test('days are China time', () => {
  // CEST (UTC+2) until 25 October 2026, CET (UTC+1) after.
  assert.equal(today(new Date('2026-10-18T22:30:00Z')), '2026-10-19');
  assert.equal(today(new Date('2026-10-18T21:30:00Z')), '2026-10-18');
  assert.equal(today(new Date('2026-11-06T23:00:00Z')), '2026-11-07');
  assert.equal(today(new Date('2026-11-06T22:59:00Z')), '2026-11-06');
});
