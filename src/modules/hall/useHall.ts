import { useCallback, useEffect, useState } from 'react';
import { ToastQueue } from '../../app/toasts';
import { readHallView, readSave, type HallSave, type HallView } from '../../domain/hall';
import { linkTrainer, unlinkTrainer } from '../../domain/hall-trainer';
import type { TrainerProfile } from '../../progress/trainer-profiles';
import type { ProgressDb } from '../../progress/db';

const PREFIX = 'hall:';
const VIEW_KEY = 'hall-view';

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

/** Antes de remover um treinador do Perfil: os saves dele ficam com o nome e o ID atuais. */
export async function keepTrainer(db: ProgressDb, profile: TrainerProfile) {
  for (const raw of await db.listSettings<unknown>(PREFIX)) {
    const save = readSave(raw);
    if (save?.profileId === profile.id) await db.setSetting(PREFIX + save.id, unlinkTrainer(linkTrainer(save, profile)));
  }
}

/** Ordenação escolhida e ordem manual dos saves, em `settings['hall-view']`. */
export function useHallView(db: ProgressDb | null) {
  const [view, setState] = useState<HallView | null>(db ? null : readHallView(null));
  useEffect(() => {
    if (!db) return;
    let alive = true;
    db.getSetting<unknown>(VIEW_KEY).then((raw) => alive && setState(readHallView(raw)), () => alive && setState(readHallView(null)));
    return () => { alive = false; };
  }, [db]);
  const setView = useCallback((next: HallView) => {
    setState(next);
    db?.setSetting(VIEW_KEY, next).catch((e: Error) => { ToastQueue.negative(`Não foi possível salvar a ordem dos saves: ${e.message}`); });
  }, [db]);
  return { view, setView };
}
