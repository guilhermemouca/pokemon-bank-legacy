import { useCallback, useEffect, useState } from 'react';
import { ToastQueue } from '../../app/toasts';
import { readSave, type HallSave } from '../../domain/hall';
import type { ProgressDb } from '../../progress/db';

const PREFIX = 'hall:';

/** Um registro `hall:<id>` em `settings` por save: entra em backups e no Drive sem mudar o esquema. */
export function useHall(db: ProgressDb | null) {
  const [saves, setSaves] = useState<HallSave[] | null>(db ? null : []);
  useEffect(() => {
    if (!db) return;
    let alive = true;
    db.listSettings<unknown>(PREFIX).then(
      (rows) => alive && setSaves(rows.flatMap((r) => readSave(r) ?? [])),
      (e: Error) => { ToastQueue.negative(`Não foi possível ler o Hall da Fama: ${e.message}`); },
    );
    return () => { alive = false; };
  }, [db]);
  const failed = (e: Error) => { ToastQueue.negative(`Não foi possível salvar o Hall da Fama: ${e.message}`); };
  const put = useCallback((save: HallSave) => {
    setSaves((list) => (list?.some((s) => s.id === save.id) ? list.map((s) => (s.id === save.id ? save : s)) : [...(list ?? []), save]));
    db?.setSetting(PREFIX + save.id, save).catch(failed);
  }, [db]);
  const remove = useCallback((id: string) => {
    setSaves((list) => list?.filter((s) => s.id !== id) ?? null);
    db?.removeSetting(PREFIX + id).catch(failed);
  }, [db]);
  return { saves, put, remove };
}
