import { describe, expect, it } from 'vitest';
import { reminderDue, summarizeBackup } from '../src/progress/backup-reminder';
import { parseBackup, makeBackup } from '../src/progress/backup';

const now = new Date('2026-12-17T12:00:00Z');
describe('Lembrete de backup', () => {
  it('só lembra com dados, lembrete ativo e backup antigo ou inexistente', () => {
    expect(reminderDue(null, 14, now, true)).toBe(true);
    expect(reminderDue(null, 14, now, false)).toBe(false);
    expect(reminderDue(null, 0, now, true)).toBe(false);
    expect(reminderDue('2026-12-10T00:00:00Z', 14, now, true)).toBe(false);
    expect(reminderDue('2026-11-01T00:00:00Z', 14, now, true)).toBe(true);
    expect(reminderDue('lixo', 14, now, true)).toBe(true);
  });
  it('resume o conteúdo de um backup, incluindo layout e tarefas, e rejeita estruturas inválidas', () => {
    const empty = { meta: { schemaVersion: 2, catalogVersion: 'x' }, ownedGames: [], goals: [], specimens: [], goalLinks: [], registrations: [], personalActions: [] };
    const file = makeBackup(empty as never, { 'planner-tasks': { tasks: [{}, {}] }, 'box-layout': { custom: { boxes: [{}, {}, {}] } } }, now);
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(summarizeBackup(parsed.backup)).toMatchObject({ plannerTasks: 2, customBoxes: 3, settings: 2 });
    expect(parseBackup(JSON.stringify({ ...file, data: { ...file.data, goals: 'x' } })).ok).toBe(false);
  });
});
