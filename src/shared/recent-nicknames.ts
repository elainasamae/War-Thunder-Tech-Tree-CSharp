// Nicknames this browser looked up (newest first), so the replay and player pages can start with
// the last one and suggest the others. Kept only in the visitor's own browser; unavailable storage
// (private windows, blocked site data) simply means nothing is remembered.
const KEY = 'wt-recent-nicknames';
const MAX = 8;

export function recentNicknames(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(value)
      ? value.filter((n): n is string => typeof n === 'string' && !!n.trim() && n.length <= 64).slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberNickname(nickname: string) {
  const name = nickname.trim();
  if (!name || name.length > 64) return recentNicknames();
  const list = [name, ...recentNicknames().filter((n) => n.toLowerCase() !== name.toLowerCase())].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* not remembered */
  }
  return list;
}

/** Small per-page settings (e.g. the replay page's battle count and mode). */
export function savedSettings<T extends Record<string, string>>(key: string, defaults: T, valid: (value: Record<string, unknown>) => boolean): T {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    if (value && typeof value === 'object' && valid(value)) return { ...defaults, ...value };
  } catch {
    /* defaults */
  }
  return defaults;
}
export function saveSettings(key: string, value: Record<string, string>) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* not remembered */
  }
}
