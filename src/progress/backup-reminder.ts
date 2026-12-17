/**
 * Data do último backup exportado e lembrete discreto (preferências do DISPOSITIVO em localStorage; não entram no backup nem no progresso).
 * `days` = 0 desativa o lembrete. Funções puras + leitura/gravação simples.
 */
export const LAST_BACKUP_KEY = 'pbl-last-backup';
export const REMINDER_DAYS_KEY = 'pbl-backup-reminder-days';
export const DEFAULT_REMINDER_DAYS = 14;

export function reminderDue(last: string | null, days: number, now: Date, hasData: boolean): boolean {
  if (!hasData || days <= 0) return false;
  if (!last) return true;
  const t = Date.parse(last);
  return Number.isNaN(t) || now.getTime() - t >= days * 86_400_000;
}
export const getLastBackup = (): string | null => { try { return localStorage.getItem(LAST_BACKUP_KEY); } catch { return null; } };
export const setLastBackup = (iso: string) => { try { localStorage.setItem(LAST_BACKUP_KEY, iso); } catch { /* sem armazenamento local */ } };
export const getReminderDays = (): number => {
  try { const v = localStorage.getItem(REMINDER_DAYS_KEY); if (v === null) return DEFAULT_REMINDER_DAYS; const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_REMINDER_DAYS; } catch { return DEFAULT_REMINDER_DAYS; }
};
export const setReminderDays = (n: number) => { try { localStorage.setItem(REMINDER_DAYS_KEY, String(Math.max(0, Math.floor(n)))); } catch { /* idem */ } };

/** Resumo legível do conteúdo de um backup (prévia antes de restaurar). */
export function summarizeBackup(b: { schemaVersion: number; exportedAt: string; data: { goals: unknown[]; specimens: unknown[]; registrations: unknown[]; ownedGames: unknown[]; personalActions: unknown[] }; settings: Record<string, unknown> }) {
  const s = b.settings;
  const tasks = (s['planner-tasks'] as { tasks?: unknown[] } | undefined)?.tasks?.length ?? 0;
  const layout = (s['box-layout'] as { custom?: { boxes?: unknown[] } | null } | undefined)?.custom?.boxes?.length ?? 0;
  return {
    goals: b.data.goals.length, specimens: b.data.specimens.length, registrations: b.data.registrations.length, ownedGames: b.data.ownedGames.length, personalActions: b.data.personalActions.length,
    settings: Object.keys(s).length, plannerTasks: tasks, customBoxes: layout, schemaVersion: b.schemaVersion, exportedAt: b.exportedAt,
  };
}
