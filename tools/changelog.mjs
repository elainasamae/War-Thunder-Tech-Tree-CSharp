// The daily changelog (docs/CHANGELOG.md format), built on the server by wt-changelog.timer.
//   note:  node tools/changelog.mjs note <section> <text…> [--date YYYY-MM-DD] [--release NAME]
//          Every deploy adds one player-facing line per change (wrapper: wt-changelog-note).
//   build: node tools/changelog.mjs build
//          One entry per day: that day's notes by section, plus the datamine versions the
//          server published itself (releases named <date>-datamine-<version>), above history.md.
// Paths: CHANGELOG_DIR (default /var/lib/wt-changelog: notes/<date>.jsonl, history.md,
// CHANGELOG.md) and RELEASES_DIR (default /var/www/war-thunder-tech-tree/releases).
import { appendFile, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const SECTIONS = [
  '科技树',
  '科技树 · 载具性能',
  '科技树 · 载具资料',
  '科技树 · 辅助设备与挂载',
  '导弹弹道',
  '三维弹道',
  '载具模型',
  '战斗回放',
  '战场地图',
  '玩家数据',
  '拆包数据（/gamedata/）',
  '机器人接口',
  '其他',
];
const DATAMINE = '拆包数据（/gamedata/）';
// Keep earlier notes under their section's current name.
const RENAMED = { '拆包数据（/d/）': DATAMINE, '击穿模拟': '载具模型' };

/** Today in CET (CEST in summer): the site's day starts at 00:00 CET (user, 2026-11-07). */
const cetDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' });
export function today(now = new Date()) {
  const part = (type) => cetDate.formatToParts(now).find((p) => p.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
const heading = (date) => `## ${Number(date.slice(5, 7))} 月 ${Number(date.slice(8, 10))} 日`;

/** Days after `since`: { date → { section → [lines] } } from notes and datamine releases. */
export function collect(notes, releases, since) {
  const days = new Map();
  const add = (date, section, text) => {
    if (!(date > since)) return;
    const day = days.get(date) ?? new Map();
    const lines = day.get(section) ?? [];
    if (!lines.includes(text)) lines.push(text);
    day.set(section, lines);
    days.set(date, day);
  };
  for (const note of notes) {
    const section = RENAMED[note.section] ?? note.section;
    add(note.date, SECTIONS.includes(section) ? section : '其他', note.text);
  }
  for (const name of releases) {
    const m = name.match(/^(\d{4})(\d{2})(\d{2})-datamine-(.+)$/);
    if (m) add(`${m[1]}-${m[2]}-${m[3]}`, DATAMINE, `拆包数据已自动更新到游戏版本 ${m[4]}。`);
  }
  return days;
}

/** The changelog: generated days (newest first), then the history below its own title. */
export function render(days, history) {
  const out = ['# WTWIKI 更新日志', '', '战争雷霆中文工具站 · https://wtwikiapp.com', ''];
  for (const date of [...days.keys()].sort().reverse()) {
    out.push(heading(date), '');
    const day = days.get(date);
    for (const section of SECTIONS) {
      const lines = day.get(section);
      if (!lines?.length) continue;
      out.push(`**${section}**`, ...lines.map((line) => `- ${line}`), '');
    }
  }
  const body = history.replace(/^<!--[\s\S]*?-->\s*/, '').replace(/^# .*\n+(?:战争雷霆中文工具站.*\n+)?/, '');
  return `${out.join('\n')}\n${body.trim()}\n`;
}
/** History covers days up to the date in its first line: <!-- until YYYY-MM-DD -->. */
export const historyUntil = (history) => history.match(/^<!-- until (\d{4}-\d{2}-\d{2}) -->/)?.[1] ?? '0000-00-00';

async function readNotes(dir) {
  const notes = [];
  for (const file of (await readdir(dir).catch(() => [])).filter((f) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).sort())
    for (const line of (await readFile(path.join(dir, file), 'utf8')).split('\n'))
      if (line.trim())
        try {
          notes.push(JSON.parse(line));
        } catch {
          // A broken line never stops the changelog.
        }
  return notes;
}

if (process.argv[1]?.endsWith('changelog.mjs')) {
  const dir = process.env.CHANGELOG_DIR || '/var/lib/wt-changelog';
  const releasesDir = process.env.RELEASES_DIR || '/var/www/war-thunder-tech-tree/releases';
  const [command, ...args] = process.argv.slice(2);
  await mkdir(path.join(dir, 'notes'), { recursive: true });
  if (command === 'note') {
    const option = (name) => {
      const i = args.indexOf(name);
      return i < 0 ? null : args.splice(i, 2)[1];
    };
    const date = option('--date') ?? today();
    const release = option('--release');
    const [section, ...words] = args;
    const text = words.join(' ').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !section || !text) {
      console.error(`usage: changelog.mjs note <section> <text> [--date YYYY-MM-DD] [--release NAME]\nsections: ${SECTIONS.join(' | ')}`);
      process.exit(2);
    }
    if (!SECTIONS.includes(RENAMED[section] ?? section)) console.error(`unknown section "${section}", listed under 其他`);
    const note = { date, section, text, release, time: new Date().toISOString() };
    await appendFile(path.join(dir, 'notes', `${date}.jsonl`), JSON.stringify(note) + '\n');
    console.log(`noted for ${date}: [${section}] ${text}`);
  } else if (command === 'build') {
    const history = await readFile(path.join(dir, 'history.md'), 'utf8').catch(() => '');
    const releases = await readdir(releasesDir).catch(() => []);
    const days = collect(await readNotes(path.join(dir, 'notes')), releases, historyUntil(history));
    const file = path.join(dir, 'CHANGELOG.md');
    await writeFile(`${file}.tmp`, render(days, history));
    await rename(`${file}.tmp`, file);
    console.log(`changelog: ${days.size} generated day(s) above the history`);
  } else {
    console.error('usage: changelog.mjs note … | build');
    process.exit(2);
  }
}
