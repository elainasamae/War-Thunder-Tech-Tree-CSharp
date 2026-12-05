import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// The game nickname each site account bound (one per account), kept in a small file next to the
// replay session (no database schema change). Binding only makes queries default to that player
// and keeps the player's battles synced for good; it does not prove the account owns the player.
export type GameBinding = { nickname: string; boundAt: number };
const MAX_BINDINGS = 20000;

export const validGameNickname = (nickname: string) =>
  !!nickname && Array.from(nickname).length <= 64 && !/[\u0000-\u001f\u007f]/u.test(nickname);

export class GameBindings {
  private bindings = new Map<string, GameBinding>();
  constructor(
    private file: string,
    private now = Date.now,
  ) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      if (saved?.version !== 1 || !saved.bindings || typeof saved.bindings !== 'object') throw new Error('INVALID');
      for (const [account, value] of Object.entries(saved.bindings as Record<string, GameBinding>).slice(0, MAX_BINDINGS))
        if (/^[\w-]{1,64}$/.test(account) && typeof value?.nickname === 'string' && validGameNickname(value.nickname) && Number.isSafeInteger(value.boundAt))
          this.bindings.set(account, { nickname: value.nickname, boundAt: value.boundAt });
    } catch {
      /* No file yet, or a damaged one: accounts bind again. */
    }
  }
  get(account: string) {
    return this.bindings.get(account);
  }
  /** Nicknames bound by any account. */
  nicknames() {
    return [...new Set([...this.bindings.values()].map((b) => b.nickname))];
  }
  /** Whether another account still binds this nickname (case-insensitive). */
  boundElsewhere(nickname: string, except: string) {
    const key = nickname.toLowerCase();
    return [...this.bindings].some(([account, b]) => account !== except && b.nickname.toLowerCase() === key);
  }
  set(account: string, nickname: string) {
    if (!this.bindings.has(account) && this.bindings.size >= MAX_BINDINGS) throw new Error('FULL');
    const binding = { nickname, boundAt: this.now() };
    this.bindings.set(account, binding);
    this.save();
    return binding;
  }
  remove(account: string) {
    const removed = this.bindings.get(account);
    if (removed) {
      this.bindings.delete(account);
      this.save();
    }
    return removed;
  }
  private save() {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file + '.tmp', JSON.stringify({ version: 1, bindings: Object.fromEntries(this.bindings) }), { mode: 0o600 });
    renameSync(this.file + '.tmp', this.file);
  }
}
