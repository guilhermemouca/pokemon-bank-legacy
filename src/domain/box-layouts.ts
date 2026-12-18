import { BOX_SIZE, REGIONS } from '../catalog/boxspec';
import { regionOfSpecies, slotRowCol, type Box, type BoxEntry, type BoxLayout, type Category, type Location } from './boxes';

/**
 * Layouts de caixas (Tarefa 017, fase 4). Um layout só decide ONDE cada objetivo aparece: nunca altera exemplares, origens, OT nem progresso
 * (as chaves dos objetivos são as mesmas do catálogo). Funções puras e imutáveis, sem React/DOM.
 * Posição = chave do objetivo; `=chave` marca uma entrada repetida (alias, não cria progresso próprio). `null` = posição reservada.
 */
export type PresetId = 'classic' | 'optimized' | 'national' | 'custom';
export const PRESET_LABEL: Record<PresetId, string> = {
  classic: 'Grouped by Regions — Classic', optimized: 'Grouped by Regions — Optimized', national: 'National Dex Order', custom: 'Custom',
};
export const BOX_COLORS = ['none', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const;
export type BoxColor = (typeof BOX_COLORS)[number];

export interface CustomBox {
  /** Identificador estável (nunca reutilizado). */
  id: string; name: string; color: BoxColor; pinned: boolean;
  /** Exatamente BOX_SIZE posições. */
  slots: (string | null)[];
  /** Metadados de navegação herdados do preset de origem (opcionais). */
  region?: string; category?: Category;
}
export interface LayoutData {
  version: 1;
  basedOn: Exclude<PresetId, 'custom'>;
  boxes: CustomBox[];
  /** Objetivos retirados de caixas (ou de caixas excluídas): continuam recuperáveis. */
  displaced: string[];
  /** Contador para ids de caixas novas (nunca reutiliza). */
  nextId: number;
}
export interface LayoutSetting { version: 1; active: PresetId; custom: LayoutData | null }
export const DEFAULT_LAYOUT_SETTING: LayoutSetting = { version: 1, active: 'classic', custom: null };
export const LAYOUT_SETTING_KEY = 'box-layout';

const isAlias = (s: string) => s.startsWith('=');
const bare = (s: string) => (isAlias(s) ? s.slice(1) : s);
const emptySlots = (): (string | null)[] => Array.from({ length: BOX_SIZE }, () => null);
const chunk = <T,>(list: readonly T[], n: number): T[][] => { const out: T[][] = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
const pad = (list: readonly (string | null)[]): (string | null)[] => Array.from({ length: BOX_SIZE }, (_, i) => list[i] ?? null);

// ---------------------------------------------------------------- presets
export function fromLayout(base: BoxLayout, basedOn: LayoutData['basedOn'] = 'classic'): LayoutData {
  const boxes: CustomBox[] = base.boxes.map((b) => ({
    id: b.id, name: b.name, color: 'none', pinned: false, region: b.region, category: b.category,
    slots: b.slots.map((e) => (e ? (e.alias ? `=${e.key}` : e.key) : null)),
  }));
  return { version: 1, basedOn, boxes, displaced: [], nextId: 1 };
}

const MERGEABLE: readonly Category[] = ['dex', 'females', 'alternates', 'regional'];
/** Optimized: por região, dex + diferenças de sexo + formas alternativas + formas regionais em sequência contínua (sem posições vazias de preenchimento). */
export function optimizedPreset(base: BoxLayout): LayoutData {
  const out: CustomBox[] = [];
  const emitted = new Set<string>();
  for (const b of base.boxes) {
    if (!MERGEABLE.includes(b.category)) { out.push({ id: b.id, name: b.name, color: 'none', pinned: false, region: b.region, category: b.category, slots: b.slots.map((e) => (e ? (e.alias ? `=${e.key}` : e.key) : null)) }); continue; }
    if (emitted.has(b.region)) continue;
    emitted.add(b.region);
    const keys = base.boxes.filter((x) => x.region === b.region && MERGEABLE.includes(x.category)).flatMap((x) => x.slots.flatMap((e) => (e && !e.alias ? [e.key] : [])));
    const name = REGIONS.find((r) => r.id === b.region)?.name ?? b.region;
    chunk(keys, BOX_SIZE).forEach((c, i, all) => out.push({ id: `box:opt:${b.region}:${i + 1}`, name: all.length > 1 ? `${name} ${i + 1}` : name, color: 'none', pinned: false, region: b.region, category: 'dex', slots: pad(c) }));
  }
  return { version: 1, basedOn: 'optimized', boxes: out, displaced: [], nextId: 1 };
}

const KIND_RANK: Record<BoxEntry['kind'], number> = { species: 0, female: 1, form: 2 };
export function nationalPreset(base: BoxLayout): LayoutData {
  const keys = [...base.entries.values()].filter((e) => !e.alias)
    .sort((a, b) => a.speciesId - b.speciesId || KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.key.localeCompare(b.key)).map((e) => e.key);
  const boxes = chunk(keys, BOX_SIZE).map((c, i): CustomBox => ({ id: `box:nat:${i + 1}`, name: `National Dex ${i + 1}`, color: 'none', pinned: false, category: 'dex', slots: pad(c) }));
  return { version: 1, basedOn: 'national', boxes, displaced: [], nextId: 1 };
}
export function presetData(id: Exclude<PresetId, 'custom'>, base: BoxLayout): LayoutData {
  return id === 'optimized' ? optimizedPreset(base) : id === 'national' ? nationalPreset(base) : fromLayout(base, 'classic');
}

// ---------------------------------------------------------------- materialização
export interface Materialized { layout: BoxLayout; /** Entradas do catálogo sem posição no layout (também listadas em caixas de recuperação). */ recovered: string[]; /** Chaves do layout ausentes do catálogo atual (preservadas nos dados, não exibidas). */ unknown: string[]; colors: Map<string, BoxColor>; pinned: Set<string> }

export function materialize(data: LayoutData, base: BoxLayout): Materialized {
  const entries = base.entries;
  const seen = new Set<string>();
  const unknown: string[] = [];
  const boxes: Box[] = [];
  const colors = new Map<string, BoxColor>(), pinned = new Set<string>();
  const place = (key: string): BoxEntry | null => {
    const k = bare(key), e = entries.get(k);
    if (!e) { unknown.push(k); return null; }
    const alias = isAlias(key) || seen.has(k) || e.alias;
    seen.add(k);
    return { ...e, alias };
  };
  const push = (id: string, name: string, region: string | undefined, category: Category | undefined, slots: (BoxEntry | null)[], color: BoxColor, pin: boolean) => {
    const first = slots.find((s): s is BoxEntry => !!s);
    const reg = (region ?? (first ? regionOfSpecies(first.speciesId) : 'unknown')) as Box['region'];
    const cat: Category = category ?? (first?.kind === 'female' ? 'females' : first?.kind === 'form' ? 'alternates' : 'dex');
    const index = boxes.length;
    boxes.push({ id, name, groupId: id, groupName: name, region: reg, category: cat, index, slots });
    colors.set(id, color); if (pin) pinned.add(id);
  };
  for (const b of data.boxes) push(b.id, b.name, b.region, b.category, pad(b.slots).map((s) => (s ? place(s) : null)), b.color, b.pinned);
  // entradas do catálogo sem posição (novas no catálogo ou retiradas pelo usuário) ficam recuperáveis em caixas finais
  const missing = [...entries.values()].filter((e) => !e.alias && !seen.has(e.key)).sort((a, b) => a.speciesId - b.speciesId || a.key.localeCompare(b.key)).map((e) => e.key);
  const recovered = [...missing];
  chunk(missing, BOX_SIZE).forEach((c, i) => push(`box:recovered:${i + 1}`, `Sem posição ${i + 1}`, undefined, undefined, pad(c).map((s) => (s ? place(s) : null)), 'none', false));
  const locations = new Map<string, Location[]>();
  for (const b of boxes) b.slots.forEach((e, slot) => {
    if (!e) return;
    locations.set(e.key, [...(locations.get(e.key) ?? []), { boxIndex: b.index, boxId: b.id, boxName: b.name, slot, ...slotRowCol(slot), alias: e.alias }]);
  });
  const layout: BoxLayout = { version: base.version, boxes, locations, entries: new Map([...entries].filter(([, e]) => seen.has(e.key) || !e.alias)), unclassified: base.unclassified, review: base.review };
  return { layout, recovered, unknown: [...new Set(unknown)], colors, pinned };
}

// ---------------------------------------------------------------- operações do editor (imutáveis)
export interface Pos { box: string; slot: number }
const mapBox = (d: LayoutData, id: string, f: (b: CustomBox) => CustomBox): LayoutData => ({ ...d, boxes: d.boxes.map((b) => (b.id === id ? f(b) : b)) });
const without = (list: readonly string[], k: string) => list.filter((x) => x !== k);

export function addBox(d: LayoutData, name = '', afterId?: string): LayoutData {
  const id = `box:custom:${d.nextId}`;
  const box: CustomBox = { id, name: name.trim() || `Nova caixa ${d.nextId}`, color: 'none', pinned: false, slots: emptySlots() };
  const at = afterId ? d.boxes.findIndex((b) => b.id === afterId) + 1 : d.boxes.length;
  const boxes = [...d.boxes]; boxes.splice(at, 0, box);
  return { ...d, boxes, nextId: d.nextId + 1 };
}
/** Excluir uma caixa nunca apaga exemplares nem progresso: os objetivos vão para `displaced` (recuperáveis). */
export function deleteBox(d: LayoutData, id: string): LayoutData {
  const b = d.boxes.find((x) => x.id === id);
  if (!b) return d;
  const keys = b.slots.flatMap((s) => (s && !isAlias(s) ? [s] : []));
  return { ...d, boxes: d.boxes.filter((x) => x.id !== id), displaced: [...new Set([...d.displaced, ...keys])] };
}
export const renameBox = (d: LayoutData, id: string, name: string): LayoutData => (name.trim() ? mapBox(d, id, (b) => ({ ...b, name: name.trim() })) : d);
export const setBoxColor = (d: LayoutData, id: string, color: BoxColor): LayoutData => mapBox(d, id, (b) => ({ ...b, color }));
export const togglePin = (d: LayoutData, id: string): LayoutData => mapBox(d, id, (b) => ({ ...b, pinned: !b.pinned }));
export function moveBox(d: LayoutData, id: string, to: number): LayoutData {
  const from = d.boxes.findIndex((b) => b.id === id);
  if (from < 0 || to < 0 || to >= d.boxes.length || from === to) return d;
  const boxes = [...d.boxes]; const [b] = boxes.splice(from, 1); boxes.splice(to, 0, b!);
  return { ...d, boxes };
}
const get = (d: LayoutData, p: Pos) => d.boxes.find((b) => b.id === p.box)?.slots[p.slot] ?? null;
const set = (d: LayoutData, p: Pos, v: string | null): LayoutData => mapBox(d, p.box, (b) => ({ ...b, slots: b.slots.map((s, i) => (i === p.slot ? v : s)) }));
const valid = (d: LayoutData, p: Pos) => p.slot >= 0 && p.slot < BOX_SIZE && d.boxes.some((b) => b.id === p.box);

/** Troca o conteúdo de duas posições (inclui vazias). */
export function swapSlots(d: LayoutData, a: Pos, b: Pos): LayoutData {
  if (!valid(d, a) || !valid(d, b) || (a.box === b.box && a.slot === b.slot)) return d;
  const va = get(d, a), vb = get(d, b);
  return set(set(d, a, vb), b, va);
}
/**
 * Move várias posições para posições consecutivas a partir de `target` (na mesma caixa; falha se não couber). Os ocupantes deslocados
 * ocupam as posições de origem que ficaram livres, na ordem — nada se perde nem duplica.
 */
export function moveSlots(d: LayoutData, sources: readonly Pos[], target: Pos): LayoutData | null {
  if (!valid(d, target) || !sources.length || sources.some((s) => !valid(d, s))) return null;
  const uniq = sources.filter((s, i) => sources.findIndex((x) => x.box === s.box && x.slot === s.slot) === i);
  if (target.slot + uniq.length > BOX_SIZE) return null;
  const items = uniq.map((s) => get(d, s));
  const P: Pos[] = uniq.map((_, i) => ({ box: target.box, slot: target.slot + i }));
  const same = (a: Pos, b: Pos) => a.box === b.box && a.slot === b.slot;
  const isSource = (p: Pos) => uniq.some((s) => same(s, p));
  const displaced = P.filter((p) => !isSource(p)).map((p) => get(d, p)).filter((v): v is string => !!v);
  let next = d;
  for (const s of uniq) next = set(next, s, null);
  P.forEach((p, i) => { next = set(next, p, items[i] ?? null); });
  const free = uniq.filter((s) => !P.some((p) => same(p, s)));
  displaced.forEach((v, i) => { next = set(next, free[i]!, v); });
  return next;
}
/** Retira objetivos das posições (ficam em `displaced`, recuperáveis); alias é simplesmente removido. */
export function unplace(d: LayoutData, sources: readonly Pos[]): LayoutData {
  let next = d;
  for (const s of sources) {
    const v = get(next, s);
    if (!v) continue;
    next = set(next, s, null);
    if (!isAlias(v)) next = { ...next, displaced: [...new Set([...next.displaced, v])] };
  }
  return next;
}
/** Coloca na posição vazia um objetivo recuperável (de `displaced` ou sem posição). */
export function placeKey(d: LayoutData, key: string, target: Pos): LayoutData | null {
  if (!valid(d, target) || get(d, target)) return null;
  return { ...set(d, target, key), displaced: without(d.displaced, key) };
}
export function locateKey(d: LayoutData, key: string): Pos | null {
  for (const b of d.boxes) { const i = b.slots.findIndex((s) => s === key); if (i >= 0) return { box: b.id, slot: i }; }
  return null;
}

// ---------------------------------------------------------------- persistência e intercâmbio
export const LAYOUT_EXPORT_APP = 'pokemon-bank-legacy-layout';
export const exportLayout = (d: LayoutData, now = new Date()): string => JSON.stringify({ app: LAYOUT_EXPORT_APP, schemaVersion: 1, exportedAt: now.toISOString(), layout: d }, null, 2);

const COLORS = new Set<string>(BOX_COLORS);
export function normalizeLayoutData(raw: unknown): LayoutData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.boxes)) return null;
  const ids = new Set<string>();
  const boxes: CustomBox[] = [];
  for (const b of r.boxes) {
    if (!b || typeof b !== 'object') return null;
    const o = b as Record<string, unknown>;
    if (typeof o.id !== 'string' || !o.id || ids.has(o.id) || !Array.isArray(o.slots)) return null;
    ids.add(o.id);
    const slots = pad(o.slots.map((s) => (typeof s === 'string' && s ? s : null)));
    // Apenas caixas geradas que ainda contêm exclusivamente os antigos objetivos.
    const legacy = (key: string | null) => !!key?.endsWith('gigantamax-factor');
    if (/^box:galar-factor:[12]$/.test(o.id) && slots.some(legacy) && slots.every(k => !k || legacy(k))) continue;
    boxes.push({
      id: o.id, name: typeof o.name === 'string' && o.name.trim() ? o.name : 'Caixa', color: COLORS.has(o.color as string) ? (o.color as BoxColor) : 'none', pinned: o.pinned === true, slots,
      ...(typeof o.region === 'string' ? { region: o.region } : {}), ...(typeof o.category === 'string' ? { category: o.category as Category } : {}),
    });
  }
  const basedOn = (['classic', 'optimized', 'national'] as const).find((x) => x === r.basedOn) ?? 'classic';
  const displaced = Array.isArray(r.displaced) ? [...new Set(r.displaced.filter((x): x is string => typeof x === 'string' && !!x))] : [];
  const maxCustom = boxes.reduce((m, b) => { const n = /^box:custom:(\d+)$/.exec(b.id); return n ? Math.max(m, Number(n[1])) : m; }, 0);
  return { version: 1, basedOn, boxes, displaced, nextId: Math.max(typeof r.nextId === 'number' ? Math.floor(r.nextId) : 1, maxCustom + 1, 1) };
}
export function parseLayoutImport(text: string): { ok: true; data: LayoutData } | { ok: false; error: string } {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return { ok: false, error: 'O arquivo não é um JSON válido.' }; }
  const o = j as { app?: unknown; layout?: unknown } | null;
  if (!o || o.app !== LAYOUT_EXPORT_APP) return { ok: false, error: 'O arquivo não é um layout do Pokémon Bank Legacy (um backup pessoal não pode ser importado aqui).' };
  const data = normalizeLayoutData(o.layout);
  return data ? { ok: true, data } : { ok: false, error: 'O layout está malformado e não foi importado.' };
}
export function normalizeLayoutSetting(raw: unknown): LayoutSetting {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const custom = normalizeLayoutData(r.custom);
  const active = (['classic', 'optimized', 'national', 'custom'] as const).find((x) => x === r.active) ?? 'classic';
  return { version: 1, active: active === 'custom' && !custom ? 'classic' : active, custom };
}
/** Dados do layout ativo (presets são derivados do catálogo; o personalizado vem do armazenamento). */
export function activeData(s: LayoutSetting, base: BoxLayout): LayoutData | null {
  if (s.active === 'custom') return s.custom;
  return s.active === 'classic' ? null : presetData(s.active, base);
}

/** Envia posições para as primeiras posições vazias de outra caixa (ordem preservada); `null` se não houver espaço suficiente. */
export function sendToBox(d: LayoutData, sources: readonly Pos[], boxId: string): LayoutData | null {
  const target = d.boxes.find((b) => b.id === boxId);
  if (!target) return null;
  const items = sources.map((s) => ({ s, v: get(d, s) })).filter((x): x is { s: Pos; v: string } => !!x.v);
  const free = target.slots.flatMap((v, i) => (v === null && !sources.some((s) => s.box === boxId && s.slot === i) ? [i] : []));
  const sameBoxFree = sources.filter((s) => s.box === boxId).length;
  if (items.length > free.length + sameBoxFree) return null;
  let next = d;
  for (const { s } of items) next = set(next, s, null);
  const freeAfter = next.boxes.find((b) => b.id === boxId)!.slots.flatMap((v, i) => (v === null ? [i] : []));
  items.forEach(({ v }, i) => { next = set(next, { box: boxId, slot: freeAfter[i]! }, v); });
  return next;
}
