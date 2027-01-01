import { useEffect, useRef, useState } from 'react';

/** Estado de uma tela (busca e filtros) que volta ao retornar a ela na mesma aba. Não é progresso nem entra nos backups. */
export function useSessionState<T extends object>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Partial<T> | null;
      // Só campos conhecidos: a aba pode ter ficado aberta durante uma atualização do site.
      return saved && typeof saved === 'object' ? Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, k in saved ? saved[k as keyof T] : v])) as T : initial;
    } catch { return initial; }
  });
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* vale só nesta tela */ } }, [key, value]);
  return [value, setValue] as const;
}

/** `#/tela?open=<chave>`: abre o item pedido por outra tela ou pela busca global e limpa o endereço. */
export function useOpenParam(ready: boolean, open: (key: string) => void) {
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (!ready) return;
    const read = () => {
      const [path, query] = window.location.hash.split('?');
      const key = new URLSearchParams(query ?? '').get('open');
      if (!key) return;
      window.history.replaceState(window.history.state, '', path);
      latest.current(key);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [ready]);
}
