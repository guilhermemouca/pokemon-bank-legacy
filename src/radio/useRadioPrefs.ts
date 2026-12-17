import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../app/context';
import { DEFAULT_RADIO_PREFS, RADIO_PREFS_KEY, normalizeRadioPrefs, type RadioPrefs } from './prefs';

/**
 * Preferências do Pokémon Radio — MÓDULO DORMENTE (Tarefa 015: funcionalidade desativada da interface pública).
 * Autocontido: lê/grava a chave `radio-prefs` direto no banco, sem passar pelo contexto da aplicação.
 * Nada importa este arquivo enquanto o Radio estiver desativado; ver docs/RADIO.md para reativar.
 */
export function useRadioPrefs(): { radioPrefs: RadioPrefs; setRadioPrefs: (u: (p: RadioPrefs) => RadioPrefs) => void } {
  const { db } = useApp();
  const [radioPrefs, set] = useState<RadioPrefs>(DEFAULT_RADIO_PREFS);
  useEffect(() => { void db?.getSetting<unknown>(RADIO_PREFS_KEY).then((v) => set(normalizeRadioPrefs(v))); }, [db]);
  const setRadioPrefs = useCallback((u: (p: RadioPrefs) => RadioPrefs) => {
    set((p) => { const n = u(p); void db?.setSetting(RADIO_PREFS_KEY, n); return n; });
  }, [db]);
  return { radioPrefs, setRadioPrefs };
}
