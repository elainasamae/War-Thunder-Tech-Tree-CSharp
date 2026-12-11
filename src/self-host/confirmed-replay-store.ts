import { readFileSync, statSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
// Confirmed battle details survive a restart for a week (finished battles are in the database for good).
const KEEP_MS = 7 * 86400000,
  KEEP_ENTRIES = 1024;
import {
  parseConfirmedDetails,
  type ConfirmedDetails,
  type ConfirmedDetailStore,
} from '../replays/confirmed-details';

export class FileConfirmedReplayStore implements ConfirmedDetailStore {
  private entries = new Map<string, { until: number; value: ConfirmedDetails }>();
  constructor(
    private file: string,
    private now = Date.now,
  ) {
    try {
      if (statSync(file).size > 4194304) return;
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      if (saved.version !== 1 || !Array.isArray(saved.entries) || saved.entries.length > 2048)
        return;
      for (const [key, entry] of saved.entries) {
        if (
          typeof key !== 'string' ||
          key.length > 256 ||
          !entry ||
          !Number.isSafeInteger(entry.until) ||
          entry.until <= now() ||
          entry.until > now() + KEEP_MS
        )
          continue;
        const value = parseConfirmedDetails(entry.value);
        if (value) this.entries.set(key, { until: entry.until, value });
      }
    } catch {
      /* An unavailable metadata cache never blocks a live query. */
    }
  }
  get(key: string) {
    const saved = this.entries.get(key);
    if (saved && saved.until > this.now()) return saved.value;
    this.entries.delete(key);
  }
  set(key: string, input: ConfirmedDetails) {
    const value = parseConfirmedDetails(input);
    if (!value || key.length > 256) return;
    if (JSON.stringify(this.get(key)) === JSON.stringify(value)) return;
    this.entries.set(key, { until: this.now() + KEEP_MS, value });
    for (const [k, entry] of this.entries) if (entry.until <= this.now()) this.entries.delete(k);
    while (this.entries.size > KEEP_ENTRIES) this.entries.delete(this.entries.keys().next().value!);
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(
        this.file + '.tmp',
        JSON.stringify({ version: 1, entries: [...this.entries] }),
        { mode: 0o600 },
      );
      renameSync(this.file + '.tmp', this.file);
    } catch {
      /* Keep the process's validated metadata if the disk is unavailable. */
    }
  }
}
