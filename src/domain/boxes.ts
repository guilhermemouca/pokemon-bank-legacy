import { ALTERNATES, BOX_COLUMNS, BOX_SIZE, COLLECTIONS, LAYOUT_VERSION, REGIONS, UNKNOWN_ORIGIN_SPECIES, formRegionOf, type AlternateSpec, type KeySel, type RegionId } from '../catalog/boxspec';
import { classifyForm, isBlocked, type HomeClass } from '../catalog/home-forms';

/** Índice compacto de formas (public/data/v1/forms.json). */
export interface FormsIndex { genderDifferences: number[]; species: Record<string, { d: string; f: [key: string, pokemonId: number, kind: string][] }> }
export interface SpeciesRef { id: number; identifier: string; name: string }

export type EntryKind = 'species' | 'form' | 'female';
export interface BoxEntry {
  /** Chave do objetivo (progresso): identificador da espécie, `especie/forma` ou `especie/female`. Estável. */
  key: string;
  kind: EntryKind;
  speciesId: number;
  speciesIdentifier: string;
  formKey: string;
  /** `pokemon.id` usado só para o sprite (pode ser o da espécie quando a PokéAPI não separa a forma). */
  pokemonId: number;
  label: string;
  /** Mesma entrada (mesmo objetivo) de outra caixa: não cria objetivo nem progresso próprio. */
  alias: boolean;
}
export interface Box {
  id: string; name: string; groupId: string; groupName: string; region: RegionId | 'unknown'; category: Category;
  /** Índice global, estável (0-based). */
  index: number;
  /** Exatamente BOX_SIZE posições; `null` = posição reservada. */
  slots: (BoxEntry | null)[];
}
export type Category = 'dex' | 'females' | 'collection' | 'alternates' | 'regional' | 'unknown-origin';
export interface Location { boxIndex: number; boxId: string; boxName: string; slot: number; row: number; column: number; alias: boolean }
export interface Unclassified { speciesIdentifier: string; formKey: string; reason: string }
/** Área de revisão: formas fora das caixas. Nada é descartado em silêncio. */
export interface ReviewForm { speciesIdentifier: string; formKey: string; kind: string; home: HomeClass }
export interface Review {
  /** Comprovadamente não armazenáveis (fora das caixas e do denominador). */
  excluded: ReviewForm[];
  /** Compatibilidade não verificada (fora das caixas; incluem as não classificadas). */
  unknown: ReviewForm[];
  /** Curadas e posicionadas, mas já classificadas como bloqueadas (não entram): para auditoria. */
  blockedFromSpec: ReviewForm[];
}
export interface BoxLayout {
  version: number;
  boxes: Box[];
  /** entrada → posições (a primeira é a primária; as demais são aliases). */
  locations: Map<string, Location[]>;
  entries: Map<string, BoxEntry>;
  unclassified: Unclassified[];
  review: Review;
}

export const slotRowCol = (slot: number) => ({ row: Math.floor(slot / BOX_COLUMNS) + 1, column: (slot % BOX_COLUMNS) + 1 });
export const locationText = (l: Location) => `${l.boxName} · linha ${l.row} · coluna ${l.column}`;
const pretty = (s: string) => s.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');

/** Região de introdução da espécie ou 'unknown' (sem região convencional). */
export function regionOfSpecies(id: number): RegionId | 'unknown' {
  if (UNKNOWN_ORIGIN_SPECIES.includes(id)) return 'unknown';
  return REGIONS.find((r) => id >= r.from && id <= r.to)?.id ?? 'unknown';
}

export function buildLayout(species: readonly SpeciesRef[], forms: FormsIndex): BoxLayout {
  const byIdent = new Map(species.map((s) => [s.identifier, s]));
  const female = new Set(forms.genderDifferences);
  const entries = new Map<string, BoxEntry>();
  const placed = new Set<string>(); // `especie/forma` já posicionadas
  const groups: { id: string; name: string; region: RegionId | 'unknown'; category: Category; list: BoxEntry[] }[] = [];

  const speciesEntry = (s: SpeciesRef): BoxEntry => ({ key: s.identifier, kind: 'species', speciesId: s.id, speciesIdentifier: s.identifier, formKey: '', pokemonId: s.id, label: s.name, alias: false });
  const formEntry = (s: SpeciesRef, key: string, pokemonId: number): BoxEntry => ({ key: `${s.identifier}/${key}`, kind: 'form', speciesId: s.id, speciesIdentifier: s.identifier, formKey: key, pokemonId, label: `${s.name} (${pretty(key)})`, alias: false });
  const own = (e: BoxEntry) => { if (!entries.has(e.key)) entries.set(e.key, e); return e; };
  const aliasOf = (e: BoxEntry): BoxEntry => ({ ...e, alias: true });
  const push = (id: string, name: string, region: RegionId | 'unknown', category: Category, list: BoxEntry[]) => { if (list.length) groups.push({ id, name, region, category, list }); };

  const select = (identifier: string, info: FormsIndex['species'][string] | undefined, keys: KeySel): [string, number][] => {
    if (!info) return [];
    const usable = info.f.filter(([k, , kind]) => kind === 'o' && !isBlocked(classifyForm(identifier, k, kind)));
    if (Array.isArray(keys)) return (keys as readonly string[]).flatMap((k) => { const r = usable.find((u) => u[0] === k); return r ? [[k, r[1]] as [string, number]] : []; });
    const except = new Set((keys as { except?: readonly string[] }).except ?? []);
    return usable.filter(([k]) => !except.has(k) && !formRegionOf(identifier, k)).map(([k, p]) => [k, p]);
  };
  const formsOf = (identifier: string, keys: KeySel): BoxEntry[] => {
    const s = byIdent.get(identifier);
    if (!s) return [];
    const info = forms.species[s.id];
    return select(identifier, info, keys).map(([k, p]) => { placed.add(`${identifier}/${k}`); return own(formEntry(s, k, p)); });
  };
  const alternatesOf = (list: readonly AlternateSpec[]) => list.flatMap((a) => formsOf(a.species, a.keys));

  for (const r of REGIONS) {
    const inRegion = species.filter((s) => s.id >= r.from && s.id <= r.to && !UNKNOWN_ORIGIN_SPECIES.includes(s.id)).sort((a, b) => a.id - b.id);
    push(`${r.id}-dex`, r.name, r.id, 'dex', inRegion.map((s) => own(speciesEntry(s))));

    const fem: BoxEntry[] = [];
    for (const s of inRegion) {
      if (!female.has(s.id)) continue;
      const f = forms.species[s.id]?.f.find(([k]) => k === 'female');
      placed.add(`${s.identifier}/female`);
      fem.push(own({ key: `${s.identifier}/female`, kind: 'female', speciesId: s.id, speciesIdentifier: s.identifier, formKey: 'female', pokemonId: f?.[1] ?? s.id, label: `${s.name} (fêmea)`, alias: false }));
    }
    if (r.generation <= 4) push(`${r.id}-females`, `${r.name} Females`, r.id, 'females', fem);

    for (const c of COLLECTIONS.filter((x) => x.region === r.id)) {
      const s = byIdent.get(c.species);
      if (!s) continue;
      const info = forms.species[s.id];
      const list = formsOf(c.species, c.keys);
      const def = info && info.d && (!Array.isArray(c.keys) || c.keys.includes(info.d)) ? [aliasOf(speciesEntry(s))] : [];
      push(`${r.id}-${c.id}`, c.name, r.id, 'collection', [...def, ...list]);
    }
    const extras = alternatesOf(ALTERNATES[r.id]);
    if (r.generation > 4) extras.push(...fem);
    if (r.id === 'hisui') {
      const dex = groups.find(g => g.id === 'hisui-dex');
      if (dex) dex.list.push(...extras.sort((a,b) => a.speciesId - b.speciesId));
    } else {
      // Ordenação nacional estável, mantendo a ordem curada das formas de cada espécie.
      const special = (e: BoxEntry) => e.key === 'greninja/battle-bond' ? 9999 : e.speciesId === 676 ? 667 : e.speciesId;
      extras.sort((a,b) => special(a) - special(b));
      push(`${r.id}-alternates`, `${r.name} Alternates`, r.id, 'alternates', extras);
    }

    const regional: BoxEntry[] = [];
    for (const [idStr, info] of Object.entries(forms.species).sort((a, b) => Number(a[0]) - Number(b[0]))) {
      const s = species.find((x) => x.id === Number(idStr));
      if (!s) continue;
      for (const [k, p, kind] of info.f) {
        if (kind !== 'o' || isBlocked(classifyForm(s.identifier, k, kind)) || formRegionOf(s.identifier, k) !== r.id) continue;
        placed.add(`${s.identifier}/${k}`);
        const alt = groups.find(g => g.id === r.id + '-alternates');
        if (alt && s.identifier === 'ursaluna') {
          const pos = alt.list.findIndex(e => e.speciesIdentifier === 'poltchageist');
          alt.list.splice(pos < 0 ? alt.list.length : pos, 0, own(formEntry(s,k,p)));
        } else if (alt && s.identifier === 'zygarde') alt.list.push(own(formEntry(s,k,p)));
        else regional.push(own(formEntry(s, k, p)));
      }
    }
    if (r.id === 'alola') {
      const z = groups.find(g => g.id === 'alola-alternates')?.list;
      const target = groups.find(g => g.id === 'kalos-alternates')?.list;
      if (z && target) {
        const at = z.findIndex(e => e.key === 'zygarde/10');
        if (at >= 0) target.splice(target.length - 1, 0, ...z.splice(at,1));
      }
    }
    push(`${r.id}-forms`, `${r.name} Regional`, r.id, 'regional', regional);
    // As coleções vêm depois dos grupos regionais. Gigantamax indica o fator no exemplar normal.
    const collection = groups.findIndex(g => g.region === r.id && g.category === 'collection');
    if (collection >= 0) groups.push(...groups.splice(collection, 1));
    if (r.id === 'galar') {
      const factor: BoxEntry[] = [];
      for (const s of [...species].sort((a,b) => a.id - b.id)) {
        for (const [k, pid] of forms.species[s.id]?.f ?? []) {
          if (!k.endsWith('gmax')) continue;
          const variant = ({10219:'amped',10228:'low-key',10226:'single-strike',10227:'rapid-strike'} as Record<number,string>)[pid] ?? '';
          const entry = formEntry(s, variant ? variant + '-gigantamax-factor' : 'gigantamax-factor', pid === 10227 ? 10191 : pid === 10228 ? 10184 : s.id);
          entry.label = s.name + ' (Fator Gigantamax' + (variant ? ' · ' + pretty(variant) : '') + ')';
          factor.push(own(entry));
        }
      }
      push('galar-factor', 'Gigantamax', 'galar', 'collection', factor);
    }
    // Ordem obrigatória: ... Alola, Unknown Origin (incl. Meltan/Melmetal), Galar, Hisui, Paldea.
    if (r.id === 'alola') {
      push('unknown-origin', 'Unknown Origin', 'unknown', 'unknown-origin',
        species.filter((x) => UNKNOWN_ORIGIN_SPECIES.includes(x.id)).sort((a, b) => a.id - b.id).map((x) => own(speciesEntry(x))));
    }
  }

  // lacunas: formas permanentes da PokéAPI que a especificação não classificou (nunca presumidas armazenáveis nem inexistentes)
  const unclassified: Unclassified[] = [];
  const review: Review = { excluded: [], unknown: [], blockedFromSpec: [] };
  for (const [idStr, info] of Object.entries(forms.species).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const s = species.find((x) => x.id === Number(idStr));
    if (!s) continue;
    for (const [k, , kind] of info.f) {
      if (placed.has(`${s.identifier}/${k}`)) continue;
      const home = classifyForm(s.identifier, k, kind);
      const rf: ReviewForm = { speciesIdentifier: s.identifier, formKey: k, kind, home };
      if (isBlocked(home)) { review.excluded.push(rf); continue; }
      const u = { speciesIdentifier: s.identifier, formKey: k, reason: 'forma da PokéAPI sem classificação na especificação (armazenabilidade no HOME não confirmada)' };
      unclassified.push(u);
      review.unknown.push({ ...rf, home: { ...home, status: 'unknown', evidence: 'none', reason: u.reason } });
    }
  }

  const boxes: Box[] = [];
  const locations = new Map<string, Location[]>();
  for (const g of groups) {
    const count = Math.ceil(g.list.length / BOX_SIZE);
    for (let n = 0; n < count; n++) {
      const slots: (BoxEntry | null)[] = Array.from({ length: BOX_SIZE }, (_, i) => g.list[n * BOX_SIZE + i] ?? null);
      const index = boxes.length;
      const numbered = count > 1;
      const box: Box = { id: `box:${g.id}:${n + 1}`, name: numbered ? `${g.name} ${n + 1}` : g.name, groupId: g.id, groupName: g.name, region: g.region, category: g.category, index, slots };
      boxes.push(box);
      slots.forEach((e, slot) => {
        if (!e) return;
        const l: Location = { boxIndex: index, boxId: box.id, boxName: box.name, slot, ...slotRowCol(slot), alias: e.alias };
        locations.set(e.key, [...(locations.get(e.key) ?? []), l]);
      });
    }
  }
  return { version: LAYOUT_VERSION, boxes, locations, entries, unclassified, review };
}

/** Posição primária (a da entrada original, não alias). */
export const primaryLocation = (layout: BoxLayout, key: string): Location | undefined =>
  layout.locations.get(key)?.find((l) => !l.alias) ?? layout.locations.get(key)?.[0];

/** Progresso de uma caixa por objetivos ÚNICOS (aliases contam uma vez por caixa; entradas distintas nunca duplicam). */
export function boxProgress(box: Box, done: (key: string) => boolean) {
  const keys = new Set(box.slots.flatMap((e) => (e ? [e.key] : [])));
  let n = 0;
  for (const k of keys) if (done(k)) n++;
  return { done: n, total: keys.size };
}

/** Pesquisa: entradas cujo nome/identificador/número corresponde (para localizar e abrir a caixa). */
export function searchEntries(layout: BoxLayout, query: string, normalize: (s: string) => string): BoxEntry[] {
  const q = normalize(query).replace(/^#/, '');
  if (!q) return [];
  const numeric = /^\d+$/.test(q) ? Number(q) : null;
  const out: BoxEntry[] = [];
  for (const e of layout.entries.values()) {
    if (numeric !== null ? e.speciesId === numeric : normalize(e.label).includes(q) || e.key.includes(q)) out.push(e);
  }
  return out.sort((a, b) => a.speciesId - b.speciesId || a.key.localeCompare(b.key));
}

/**
 * Chaves de progresso que NÃO têm posição no layout atual (objetivo removido ou reclassificado). Nunca são apagadas:
 * a área de revisão as lista e o progresso permanece intacto no IndexedDB.
 */
export const orphanedKeys = (layout: BoxLayout, progressKeys: Iterable<string>): string[] => [...progressKeys].filter((k) => !layout.entries.has(k)).sort();
