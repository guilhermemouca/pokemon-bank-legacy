import { useEffect, useState } from 'react';
import { loadBootstrap, type Bootstrap } from '../data/catalog';

let shared: Promise<Bootstrap> | null = null;
/** Índice leve + núcleo + referências de sprites (carregamento inicial), compartilhado entre telas. */
export function useBootstrap(): { data: Bootstrap | null; error: string | null; retry: () => void } {
  const [data, setData] = useState<Bootstrap | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    shared ??= loadBootstrap();
    shared.then((d) => alive && (setData(d), setError(null)), (e: Error) => { shared = null; if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [n]);
  return { data, error, retry: () => setN((x) => x + 1) };
}
