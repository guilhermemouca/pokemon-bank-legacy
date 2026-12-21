import { loadSpCatalog } from '../catalog/sp';
import { loadHcCatalog } from '../catalog/hc';
import { buildPairs, type Ref } from '../domain/cross-links';
import { loadBootstrap } from './catalog';
import type { Loaded } from '../progress/cross-links';

export async function loadCrossLinks(): Promise<Loaded> {
  const [sp, hc, boot] = await Promise.all([loadSpCatalog(), loadHcCatalog(), loadBootstrap()]);
  const species = new Map(boot.species.map((s) => [s.id, s]));
  const pairs = buildPairs(sp.entries, (dex) => species.get(dex)?.identifier);
  const names = new Map<Ref, string>();
  const challenge = new Map(hc.challenges.map((c) => [c.id, c.label]));
  for (const p of pairs) {
    names.set(`sp:${p.entry.id}`, p.entry.name);
    const id = p.other.slice(p.other.indexOf(':') + 1);
    if (p.other.startsWith('hc:')) names.set(p.other, challenge.get(id) ?? id);
    else if (p.other.startsWith('ab:')) names.set(p.other, 'Battle Bond');
    else names.set(p.other, `${species.get(p.entry.dex!)?.name ?? id}${p.entry.form ? ` (${p.entry.form})` : ''}`);
  }
  return { pairs, names };
}
