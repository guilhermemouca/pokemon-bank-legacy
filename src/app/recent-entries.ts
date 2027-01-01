const KEY = 'pbl-recent-entries';
/** Últimas fichas abertas na Origin Living Dex, neste aparelho. */
export function readRecentEntries(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((k): k is string => typeof k === 'string').slice(0, 6) : [];
  } catch { return []; }
}
export function rememberEntry(key: string) {
  try { localStorage.setItem(KEY, JSON.stringify([key, ...readRecentEntries().filter((k) => k !== key)].slice(0, 6))); } catch { /* vale só nesta visita */ }
}
