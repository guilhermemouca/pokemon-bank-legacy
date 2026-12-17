import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from './context';
import type { BoxLayout } from '../domain/boxes';
import { DEFAULT_LAYOUT_SETTING, LAYOUT_SETTING_KEY, activeData, materialize, normalizeLayoutSetting, type BoxColor, type LayoutSetting } from '../domain/box-layouts';

/**
 * Layout efetivo das caixas: o preset ativo (Classic = o catálogo como está) ou o layout personalizado salvo em `settings['box-layout']`
 * (classe A: entra nos backups). Só muda a POSIÇÃO dos objetivos; progresso e exemplares não são tocados.
 */
export function useBoxLayout(base: BoxLayout | null) {
  const { db } = useApp();
  const [setting, setSettingState] = useState<LayoutSetting | null>(null);
  useEffect(() => {
    let alive = true;
    (db ? db.getSetting<unknown>(LAYOUT_SETTING_KEY).catch(() => undefined) : Promise.resolve(undefined)).then((v) => alive && setSettingState(normalizeLayoutSetting(v)));
    return () => { alive = false; };
  }, [db]);
  const setSetting = useCallback((next: LayoutSetting) => {
    setSettingState(next);
    db?.setSetting(LAYOUT_SETTING_KEY, next).catch(() => undefined);
  }, [db]);
  const view = useMemo(() => {
    if (!base || !setting) return null;
    const data = activeData(setting, base);
    if (!data) return { layout: base, colors: new Map<string, BoxColor>(), pinned: new Set<string>(), recovered: [] as string[] };
    const m = materialize(data, base);
    return { layout: m.layout, colors: m.colors, pinned: m.pinned, recovered: m.recovered };
  }, [base, setting]);
  return { setting: setting ?? DEFAULT_LAYOUT_SETTING, ready: setting !== null, setSetting, ...(view ?? { layout: null, colors: new Map<string, BoxColor>(), pinned: new Set<string>(), recovered: [] as string[] }) };
}
