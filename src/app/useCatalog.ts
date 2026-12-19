import { useEffect, useState } from 'react';
import { loadBootstrap, loadForms, type Bootstrap } from '../data/catalog';
import { buildLayout, type BoxLayout } from '../domain/boxes';

let shared: Promise<Bootstrap> | null = null;
/** Índice leve + núcleo + referências de sprites (carregamento inicial), compartilhado entre telas. */
export function useBootstrap(enabled = true): { data: Bootstrap | null; error: string | null; retry: () => void } {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    shared ??= loadBootstrap();
    shared.then((d) => alive && (setData(d), setError(null)), (e: Error) => { shared = null; if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [enabled, n]);
  return { data, error, retry: () => setN((x) => x + 1) };
}


let layoutShared: Promise<BoxLayout> | null = null;
/** Layout das caixas (determinístico; construído uma vez sob demanda após o índice e `forms.json`). */
export function useLayout(data: Bootstrap | null): { layout: BoxLayout | null; error: string | null } {
  const [layout, setLayout] = useState<BoxLayout | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!data) return;
    let alive = true;
    layoutShared ??= loadForms().then((f) => buildLayout(data.species, f));
    layoutShared.then((l) => alive && setLayout(l), (e: Error) => { layoutShared = null; if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [data]);
  return { layout, error };
}
