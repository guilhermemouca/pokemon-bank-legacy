/**
 * Pokémon GO Living Dex (lógica pura, sem React/DOM/rede). Fontes lidas em tempo de execução, sem lista montada à mão:
 *  - pokemon-go-api (Game Master): espécies e presença de ícone (`assets`);
 *  - pogoapi.net `released_pokemon`: segunda fonte (pode estar defasada);
 *  - ScrapedDuck (LeekDuck): reides, ovos e eventos atuais/futuros.
 * "Lançado" é INFERIDO (ver `statusOf`); o usuário pode corrigir por espécie. Nada aqui apaga progresso.
 */
export const GO_BOX_SIZE = 30;
export const GO_STATE_KEY = 'go-dex';

export type GoRelease = 'released' | 'likely' | 'unreleased';
export type GoOverride = 'released' | 'unreleased';
export type SeenSource = 'raid' | 'egg' | 'event';

/** Espécie vista pela API: `a` = há ícone no Game Master; `m` = classe Mítico (só presente quando verdadeiro). */
export interface GoApiSpecies { d: number; n: string; a: boolean; m?: true }
/** Forma regional: '' = normal (ou forma sem efeito na evolução). */
export type FormKey = '' | 'ALOLA' | 'GALARIAN' | 'HISUIAN' | 'PALDEA';
const REGIONS: readonly FormKey[] = ['ALOLA', 'GALARIAN', 'HISUIAN', 'PALDEA'];
export const regionOf = (text: unknown): FormKey => { const u = typeof text === 'string' ? text.toUpperCase() : ''; return REGIONS.find((r) => u.includes(r)) ?? ''; };
/** Aresta de evolução: [espécie, forma, evolui para espécie, forma resultante]. */
export type EvoEdge = [number, FormKey, number, FormKey];
export interface Upcoming { dex: number; date: string; event: string; form?: FormKey; /** espécie vista de fato, quando esta é descendente dela */ via?: number }
/** Onde a espécie aparece agora (fonte ScrapedDuck): `detail` = nível da reide, tipo de ovo ou nome do evento; `end` = fim da janela (eventos). */
export interface Source { dex: number; src: SeenSource; detail: string; end?: string; form?: FormKey; via?: number }
export interface GoCache {
  version: 1;
  /** ISO do último download do Game Master / das fontes de aparições. */
  catalogAt: string | null;
  sightingsAt: string | null;
  species: GoApiSpecies[];
  /** `null` = segunda fonte indisponível (não é o mesmo que lista vazia). */
  released2: number[] | null;
  /** pvpoke (`released` por espécie; mantido ativamente). `null` = indisponível. */
  released3: number[] | null;
  /** Espécies em reides, ovos ou eventos neste momento / nos próximos eventos. */
  active: number[];
  upcoming: Upcoming[];
  /** Detalhe de cada aparição atual (para «como obter»). */
  sources: Source[];
  /** Linhas evolutivas por forma (pokemon-go-api); `null` = ainda não baixadas. */
  edges: EvoEdge[] | null;
}
export const EMPTY_CACHE: GoCache = { version: 1, catalogAt: null, sightingsAt: null, species: [], released2: null, released3: null, active: [], upcoming: [], sources: [], edges: null };

export type SeenMap = Record<string, { last: string; src: SeenSource }>;
export interface GoState { version: 1; sent: number[]; overrides: Record<string, GoOverride>; seen: SeenMap }
export const EMPTY_STATE: GoState = { version: 1, sent: [], overrides: {}, seen: {} };

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeState(raw: unknown): GoState {
  if (!isObj(raw)) return EMPTY_STATE;
  const sent = Array.isArray(raw.sent) ? [...new Set(raw.sent.filter((n): n is number => Number.isInteger(n) && n > 0))].sort((a, b) => a - b) : [];
  const overrides: Record<string, GoOverride> = {};
  if (isObj(raw.overrides)) for (const [k, v] of Object.entries(raw.overrides)) if (/^\d+$/.test(k) && (v === 'released' || v === 'unreleased')) overrides[k] = v;
  const seen: SeenMap = {};
  if (isObj(raw.seen)) for (const [k, v] of Object.entries(raw.seen)) {
    if (/^\d+$/.test(k) && isObj(v) && typeof v.last === 'string' && DATE.test(v.last) && (v.src === 'raid' || v.src === 'egg' || v.src === 'event')) seen[k] = { last: v.last, src: v.src };
  }
  return { version: 1, sent, overrides, seen };
}

export function normalizeCache(raw: unknown): GoCache {
  if (!isObj(raw) || raw.version !== 1 || !Array.isArray(raw.species)) return EMPTY_CACHE;
  const species = raw.species.filter((s): s is GoApiSpecies => isObj(s) && Number.isInteger(s.d) && typeof s.n === 'string' && typeof s.a === 'boolean' && (s.m === undefined || s.m === true));
  const nums = (x: unknown) => (Array.isArray(x) ? x.filter((n): n is number => Number.isInteger(n)) : []);
  const upcoming = Array.isArray(raw.upcoming) ? raw.upcoming.filter((u): u is Upcoming => isObj(u) && Number.isInteger(u.dex) && typeof u.date === 'string' && typeof u.event === 'string' && (u.form === undefined || regionOf(u.form) === u.form)) : [];
  const sources = Array.isArray(raw.sources) ? raw.sources.filter((u): u is Source => isObj(u) && Number.isInteger(u.dex) && typeof u.detail === 'string' && (u.src === 'raid' || u.src === 'egg' || u.src === 'event') && (u.end === undefined || typeof u.end === 'string') && (u.form === undefined || regionOf(u.form) === u.form)) : [];
  const edges = Array.isArray(raw.edges) ? raw.edges.filter((e): e is EvoEdge => Array.isArray(e) && e.length === 4 && Number.isInteger(e[0]) && Number.isInteger(e[2]) && typeof e[1] === 'string' && typeof e[3] === 'string') : null;
  return {
    version: 1, catalogAt: typeof raw.catalogAt === 'string' ? raw.catalogAt : null, sightingsAt: typeof raw.sightingsAt === 'string' ? raw.sightingsAt : null,
    species, released2: raw.released2 === null ? null : Array.isArray(raw.released2) ? nums(raw.released2) : null,
    released3: Array.isArray(raw.released3) ? nums(raw.released3) : null, active: nums(raw.active), upcoming, sources, edges,
  };
}

// ------------------------------------------------------------------ destilação das respostas das APIs

/** pokemon-go-api `pokedex.json`: uma entrada por espécie; `a` se qualquer forma tiver ícone. */
export function distillPokedex(raw: unknown): GoApiSpecies[] {
  if (!Array.isArray(raw)) throw new Error('Resposta inesperada do pokemon-go-api (esperava uma lista).');
  const by = new Map<number, GoApiSpecies>();
  for (const e of raw) {
    if (!isObj(e) || !Number.isInteger(e.dexNr) || !isObj(e.names)) continue;
    const d = e.dexNr as number;
    const name = typeof e.names.English === 'string' ? e.names.English : `#${d}`;
    const a = isObj(e.assets) && typeof e.assets.image === 'string';
    const m = e.pokemonClass === 'POKEMON_CLASS_MYTHIC';
    const cur = by.get(d);
    if (!cur) by.set(d, m ? { d, n: name, a, m: true } : { d, n: name, a });
    else { if (a) cur.a = true; if (m) cur.m = true; }
  }
  if (by.size < 100) throw new Error('Resposta do pokemon-go-api com poucas espécies; ignorada.');
  return [...by.values()].sort((x, y) => x.d - y.d);
}

/** Linhas evolutivas por forma regional: cada entrada do pokedex e suas `regionForms` (Alola, Galar, Hisui, Paldea) → evoluções (`id` → espécie pelo nome). */
export function distillEdges(raw: unknown): EvoEdge[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, number>();
  for (const e of raw) if (isObj(e) && typeof e.id === 'string' && Number.isInteger(e.dexNr)) byId.set(e.id, e.dexNr as number);
  const seen = new Set<string>();
  const out: EvoEdge[] = [];
  const take = (dex: number, fromForm: FormKey, evs: unknown) => {
    if (!Array.isArray(evs)) return;
    for (const ev of evs) {
      if (!isObj(ev) || typeof ev.id !== 'string') continue;
      const to = byId.get(ev.id);
      if (!to) continue;
      const toForm = regionOf(typeof ev.formId === 'string' ? ev.formId.slice(ev.id.length) : '');
      const k = `${dex}|${fromForm}|${to}|${toForm}`;
      if (!seen.has(k)) { seen.add(k); out.push([dex, fromForm, to, toForm]); }
    }
  };
  for (const e of raw) {
    if (!isObj(e) || !Number.isInteger(e.dexNr)) continue;
    const dex = e.dexNr as number;
    take(dex, '', e.evolutions);
    if (isObj(e.regionForms)) for (const rf of Object.values(e.regionForms)) {
      if (!isObj(rf)) continue;
      const f = regionOf(typeof rf.formId === 'string' && typeof e.id === 'string' ? rf.formId.slice(e.id.length) : '');
      if (f) take(dex, f, rf.evolutions);
    }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) || a[2] - b[2]);
}

/** pogoapi.net `released_pokemon.json`: objeto id → {id,name}. */
export function distillReleased(raw: unknown): number[] {
  if (!isObj(raw)) throw new Error('Resposta inesperada do pogoapi.net.');
  const ids = Object.values(raw).map((v) => (isObj(v) ? v.id : null)).filter((n): n is number => Number.isInteger(n));
  if (ids.length < 100) throw new Error('Resposta do pogoapi.net com poucas espécies; ignorada.');
  return [...new Set(ids)].sort((a, b) => a - b);
}

/** pvpoke `gamemaster/pokemon.json`: lista de formas com `dex` e `released`; a espécie conta se qualquer forma estiver lançada. */
export function distillPvpoke(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length < 500) throw new Error('Resposta inesperada do pvpoke (lista pequena ou inválida).');
  const ids = new Set<number>();
  for (const e of raw) if (isObj(e) && Number.isInteger(e.dex) && e.released === true) ids.add(e.dex as number);
  if (ids.size < 100) throw new Error('Resposta do pvpoke com poucas espécies lançadas; ignorada.');
  return [...ids].sort((a, b) => a - b);
}

/** Número nacional a partir da URL de um ícone (`pm58.fHISUIAN.icon.png`, `pokemon_icon_252_00.png`). */
export function dexFromImage(url: unknown): number | null {
  if (typeof url !== 'string') return null;
  const m = /\/pm(\d+)\.[^/]*$/.exec(url) ?? /\/pokemon_icon_(\d+)_[^/]*$/.exec(url);
  return m ? Number(m[1]) : null;
}

/** Forma regional de um ícone (`pm58.fHISUIAN.icon.png` → HISUIAN); formas sem efeito na evolução (Mega, fantasias…) → ''. */
export const formFromImage = (url: unknown): FormKey => { const m = typeof url === 'string' ? /\.f([A-Za-z0-9_]+)\.icon/.exec(url) : null; return m ? regionOf(m[1]) : ''; };

function collectDex(node: unknown, out: Map<string, { dex: number; form: FormKey }>, depth = 0) {
  if (depth > 8) return;
  if (Array.isArray(node)) { for (const x of node) collectDex(x, out, depth + 1); return; }
  if (!isObj(node)) return;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'image' && typeof v === 'string' && /pokemon_icons/.test(v)) { const d = dexFromImage(v); if (d) { const form = formFromImage(v); out.set(`${d}:${form}`, { dex: d, form }); } }
    else collectDex(v, out, depth + 1);
  }
}
const day = (s: unknown) => (typeof s === 'string' && DATE.test(s.slice(0, 10)) ? s.slice(0, 10) : null);

export interface Sightings { seen: { dex: number; date: string; src: SeenSource }[]; active: number[]; upcoming: Upcoming[]; sources: Source[] }

/** ScrapedDuck: reides e ovos = agora; eventos = janela [início, fim] (início ausente → data do `eventID`). Eventos futuros viram "em breve". */
export function sightingsFrom(raids: unknown, eggs: unknown, events: unknown, today: string): Sightings {
  const seen: Sightings['seen'] = [];
  const active = new Set<number>();
  const upcoming = new Map<string, Upcoming>();
  const sources: Source[] = [];
  const now = (items: Iterable<{ dex: number; form: FormKey }>, src: SeenSource, detail: string, end?: string) => {
    for (const { dex: d, form } of items) {
      seen.push({ dex: d, date: today, src }); active.add(d);
      if (!sources.some((x) => x.dex === d && x.src === src && x.detail === detail && (x.form ?? '') === form)) sources.push({ dex: d, src, detail, ...(end ? { end } : {}), ...(form ? { form } : {}) });
    }
  };
  const fromList = (list: unknown, detailOf: (r: Record<string, unknown>) => string) => {
    if (Array.isArray(list)) for (const r of list) if (isObj(r)) { const d = dexFromImage(r.image); if (d) now([{ dex: d, form: formFromImage(r.image) }], list === raids ? 'raid' : 'egg', detailOf(r)); }
  };
  fromList(raids, (r) => `Reide: ${typeof r.tier === 'string' ? r.tier : 'nível não informado'}`);
  fromList(eggs, (r) => `Ovo de ${typeof r.eggType === 'string' ? r.eggType : 'distância não informada'}`);
  if (Array.isArray(events)) for (const e of events) {
    if (!isObj(e) || !isObj(e.extraData)) continue;
    const id = typeof e.eventID === 'string' ? /(\d{4}-\d{2}-\d{2})$/.exec(e.eventID)?.[1] : undefined;
    const start = day(e.start) ?? id ?? null;
    const end = day(e.end) ?? start;
    if (!start || !end) continue;
    const dexes = new Map<string, { dex: number; form: FormKey }>();
    collectDex(e.extraData, dexes);
    if (dexes.size === 0) continue;
    const name = typeof e.name === 'string' ? e.name : 'Evento';
    if (start > today) {
      for (const { dex: d, form } of dexes.values()) { const k = `${d}:${form}`; const u = upcoming.get(k); if (!u || start < u.date) upcoming.set(k, { dex: d, date: start, event: name, ...(form ? { form } : {}) }); }
    } else if (end >= today) now(dexes.values(), 'event', name, end);
    else for (const { dex: d } of dexes.values()) seen.push({ dex: d, date: end, src: 'event' });
  }
  return { seen, sources, active: [...active].sort((a, b) => a - b), upcoming: [...upcoming.values()].sort((a, b) => a.date.localeCompare(b.date) || a.dex - b.dex) };
}

/** Acumula "última vez visto"; nunca regride uma data já registrada. */
export function mergeSeen(prev: SeenMap, seen: Sightings['seen']): SeenMap {
  const next: SeenMap = { ...prev };
  for (const s of seen) {
    const cur = next[String(s.dex)];
    if (!cur || s.date > cur.last) next[String(s.dex)] = { last: s.date, src: s.src };
  }
  return next;
}

// ------------------------------------------------------------------ lista e status

export interface GoEntry { dex: number; name: string; known: boolean }
/** União das espécies do app (todas as nacionais) com as da API (espécies novas entram sozinhas). */
export function buildEntries(appSpecies: readonly { id: number; name: string }[], api: readonly GoApiSpecies[]): GoEntry[] {
  const m = new Map<number, GoEntry>();
  for (const s of appSpecies) m.set(s.id, { dex: s.id, name: s.name, known: true });
  for (const s of api) if (!m.has(s.d)) m.set(s.d, { dex: s.d, name: s.n, known: false });
  return [...m.values()].sort((a, b) => a.dex - b.dex);
}

/**
 * Espécies que o Pokémon GO não deixa transferir ao HOME (Serebii, 2026-12-19; docs/DATA_SOURCES.md). Só bloqueios da espécie inteira:
 * Zygarde entra porque todas as formas do GO (10%, 50%, Complete) são bloqueadas. Bloqueios de forma ou do exemplar ficam em `GO_HOME_NOTES`.
 */
export const GO_HOME_BLOCKED: Readonly<Record<number, string>> = {
  327: 'Spinda não pode ser transferido do GO para o HOME',
  718: 'Nenhuma forma de Zygarde (10%, 50%, Complete) pode ser transferida do GO para o HOME',
  890: 'Eternatus não pode ser transferido do GO para o HOME',
};
export const isHomeBlocked = (dex: number) => dex in GO_HOME_BLOCKED;
/** Observações (não bloqueiam a espécie): formas ou exemplares que não transferem e formas que mudam ao transferir. */
export const GO_HOME_NOTES: readonly string[] = [
  'Formas bloqueadas (a espécie normal transfere): Mewtwo Armored; Dialga e Palkia Origin Forme; Kyurem Black e White; Necrozma Dusk Mane e Dawn Wings; Zacian Crowned Sword; Zamazenta Crowned Shield.',
  'Exemplares bloqueados: Mega Evoluídos, Shadow, capazes de Gigantamax, capturados em Safari Ball do GO e com Hyper Training.',
  'Mudam de forma ao transferir: Castform (Sunny/Rainy/Snowy → Normal), Cherrim Sunshine → Overcast, Giratina Origin → Altered, Darmanitan Zen → Standard (inclui Galar), Keldeo Resolute → Ordinary, Meloetta Pirouette → Aria, Genesect (Drives → Normal).',
];

export interface ReleaseInfo { status: GoRelease; overridden: boolean; reason: string; /** transferência GO → HOME bloqueada para a espécie inteira */ blocked?: boolean;
  /** Não lançada no GO, mas uma pré-evolução disponível pode ser enviada e evoluída fora do GO (ex.: Duraludon → Archaludon); guarda o nº dessa pré-evolução. */
  viaEvolution?: number }
/**
 * Lançado = pvpoke indica lançada; ou (ícone no Game Master E presente no pogoapi) → released; só um dos dois → likely (hipótese, mostrado como lançado);
 * Mítico só com ícone (fora do pogoapi) → unreleased; visto em reide/ovo/evento → released; nenhum → unreleased. Sem a segunda fonte, o ícone sozinho vale released.
 * A correção do usuário sempre prevalece.
 */
/** `evo`: nº da espécie → nº da pré-evolução (catálogo do app). Sem ele, não há exceção por evolução. */
export type EvoMap = ReadonlyMap<number, number>;
export function releaseOf(dex: number, cache: GoCache, state: GoState, evo?: EvoMap): ReleaseInfo {
  const r = releaseBase(dex, cache, state);
  if (isHomeBlocked(dex)) return { ...r, blocked: true };
  if (r.status === 'unreleased' && !r.overridden && evo) {
    // Uma pré-evolução lançada e transferível basta: envia-se a forma inicial e evolui-se em outro jogo.
    let p = evo.get(dex);
    for (let i = 0; p && i < 8; i++, p = evo.get(p)) {
      if (releaseBase(p, cache, state).status !== 'unreleased' && !isHomeBlocked(p)) return { ...r, viaEvolution: p, reason: `Não lançado no GO, mas pode vir da pré-evolução #${p} evoluída fora do GO` };
    }
  }
  return r;
}
function releaseBase(dex: number, cache: GoCache, state: GoState): ReleaseInfo {
  const o = state.overrides[String(dex)];
  if (o) return { status: o, overridden: true, reason: 'Corrigido por você' };
  if (state.seen[String(dex)] || cache.active.includes(dex)) return { status: 'released', overridden: false, reason: 'Já apareceu no jogo (reide, ovo ou evento)' };
  // pvpoke marca explicitamente `released` e é atualizado com frequência: confirma sozinho (inclui espécies sem ícone no Game Master, como Minior).
  if (cache.released3?.includes(dex)) return { status: 'released', overridden: false, reason: 'Lançada segundo o pvpoke' };
  const api = cache.species.find((s) => s.d === dex);
  const second = cache.released2 === null ? null : cache.released2.includes(dex);
  if (second === null) return api?.a ? { status: 'released', overridden: false, reason: 'Ícone no Game Master (segunda fonte indisponível)' } : { status: 'unreleased', overridden: false, reason: api ? 'Sem ícone no Game Master' : 'Fora do Game Master' };
  if (api?.a && second) return { status: 'released', overridden: false, reason: 'Ícone no Game Master e lista do pogoapi.net' };
  // O Game Master traz ícones de Míticos antes do lançamento (Arceus, Phione, Manaphy…); sozinho, não confirma. Aparição em reide/ovo/evento ou correção manual prevalecem.
  if (api?.a && api.m && !second) return { status: 'unreleased', overridden: false, reason: 'Mítico com ícone no Game Master, sem confirmação de lançamento (pogoapi.net não lista)' };
  if (api?.a || second) return { status: 'likely', overridden: false, reason: api?.a ? 'Só o Game Master indica lançamento (pogoapi.net pode estar defasado)' : 'Só o pogoapi.net indica lançamento' };
  return { status: 'unreleased', overridden: false, reason: 'Nenhuma fonte indica lançamento' };
}
/** Disponível para enviar ao HOME: lançado (ou provável) e não bloqueado pelo GO. */
export const isAvailable = (r: ReleaseInfo) => (r.status !== 'unreleased' || r.viaEvolution !== undefined) && !r.blocked;

/** Ciclo do editor de lançamento: automático → lançado → não lançado → automático. */
export function nextOverride(cur: GoOverride | undefined): GoOverride | undefined {
  return cur === undefined ? 'released' : cur === 'released' ? 'unreleased' : undefined;
}

export const chunkBoxes = <T>(list: readonly T[], size = GO_BOX_SIZE): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

/**
 * Busca do Pokémon GO com os números nacionais das espécies que faltam (disponíveis e ainda não marcadas como no HOME),
 * separados por vírgula, em ordem crescente (o GO aceita `1,4,7` na caixa de busca). Vazia se não falta nenhuma.
 */
export function goMissingSearch(entries: readonly GoEntry[], cache: GoCache, state: GoState, evo?: EvoMap): string {
  const sent = new Set(state.sent);
  return entries.filter((e) => !sent.has(e.dex) && isAvailable(releaseOf(e.dex, cache, state, evo))).map((e) => e.dex).join(',');
}

export interface GoProgress { sent: number; available: number; total: number; missing: number }
export function goProgress(entries: readonly GoEntry[], cache: GoCache, state: GoState, evo?: EvoMap): GoProgress {
  const sent = new Set(state.sent);
  let available = 0, done = 0;
  for (const e of entries) { if (isAvailable(releaseOf(e.dex, cache, state, evo))) { available++; if (sent.has(e.dex)) done++; } }
  return { sent: done, available, total: entries.length, missing: available - done };
}

// ------------------------------------------------------------------ edição em massa

export type GoBulkOp = { kind: "sent"; on: boolean } | { kind: "release"; value: GoOverride | null };
export interface GoBulkResult { state: GoState; changed: number; skipped: number }
/**
 * Aplica uma operação a várias espécies (chaves = número nacional). Marcar no HOME ignora (não altera) as não lançadas,
 * como a Origin Living Dex ignora itens não elegíveis; o restante é idempotente. Função pura.
 */
export function planGoBulk(state: GoState, cache: GoCache, op: GoBulkOp, dexes: readonly number[], evo?: EvoMap): GoBulkResult {
  const sent = new Set(state.sent);
  const overrides = { ...state.overrides };
  let changed = 0, skipped = 0;
  for (const d of new Set(dexes)) {
    if (op.kind === "sent") {
      if (op.on) {
        if (sent.has(d)) continue;
        if (!isAvailable(releaseOf(d, cache, state, evo))) { skipped++; continue; }
        sent.add(d); changed++;
      } else if (sent.delete(d)) changed++;
    } else {
      const cur = overrides[String(d)] ?? null;
      if (cur === op.value) continue;
      if (op.value) overrides[String(d)] = op.value; else delete overrides[String(d)];
      changed++;
    }
  }
  if (changed === 0) return { state, changed, skipped };
  return { state: { ...state, sent: [...sent].sort((a, b) => a - b), overrides }, changed, skipped };
}

// ------------------------------------------------------------------ atualização diária às 10h01 (horário local)

export const REFRESH_HOUR = 10;
export const REFRESH_MINUTE = 1;
/** Última ocorrência de 10h01 que já passou. */
export function lastSlot(now: Date): Date {
  const d = new Date(now);
  d.setHours(REFRESH_HOUR, REFRESH_MINUTE, 0, 0);
  if (d.getTime() > now.getTime()) d.setDate(d.getDate() - 1);
  return d;
}
export function nextSlot(now: Date): Date {
  const d = lastSlot(now);
  d.setDate(d.getDate() + 1);
  return d;
}
/** Devida = nunca atualizou, ou a última atualização é anterior ao último 10h01 já ocorrido. */
export function isDue(lastIso: string | null, now: Date = new Date()): boolean {
  const t = lastIso ? Date.parse(lastIso) : NaN;
  return Number.isNaN(t) || t < lastSlot(now).getTime();
}

// ------------------------------------------------------------------ faltantes em jogo, notificações e «como obter»

/** Faltantes = disponíveis e ainda não enviadas ao HOME. */
export function missingDexes(entries: readonly GoEntry[], cache: GoCache, state: GoState, evo?: EvoMap): Set<number> {
  const sent = new Set(state.sent);
  return new Set(entries.filter((e) => !sent.has(e.dex) && isAvailable(releaseOf(e.dex, cache, state, evo))).map((e) => e.dex));
}

export interface NotifyMemory { keys: string[]; /** disponíveis na última avaliação; `null` = ainda sem linha de base (primeira vez, sem avisar "novos"). */ available: number[] | null }
export const EMPTY_NOTIFY: NotifyMemory = { keys: [], available: null };
export function normalizeNotify(raw: unknown): NotifyMemory {
  if (!isObj(raw)) return EMPTY_NOTIFY;
  return {
    keys: Array.isArray(raw.keys) ? raw.keys.filter((k): k is string => typeof k === 'string').slice(-2000) : [],
    available: Array.isArray(raw.available) ? raw.available.filter((n): n is number => Number.isInteger(n)) : null,
  };
}
export interface NotifyPlan { lines: string[]; memory: NotifyMemory }
/**
 * Avisos (sem repetir): faltante agora em reide/ovo/evento; faltante com evento futuro anunciado; espécie nova no jogo (passou a disponível).
 * `names` = nº → nome. Só considera faltantes; o que já está no HOME nunca avisa.
 */
/**
 * Considera a linha evolutiva: uma aparição de S na forma f vale para toda espécie alcançável por evolução a partir de (S, f).
 * Ex.: Clobbopus em ovo conta para Grapploct; Wooper de Paldea leva a Clodsire, não a Quagsire. Sem as arestas (cache antigo), só vale a espécie vista.
 */
export function expandHits<T extends { dex: number; form?: FormKey; via?: number }>(items: readonly T[], edges: readonly EvoEdge[] | null): T[] {
  const idx = new Map<string, [number, FormKey][]>();
  for (const [a, af, b, bf] of edges ?? []) { const k = `${a}:${af}`; (idx.get(k) ?? idx.set(k, []).get(k)!).push([b, bf]); }
  const out: T[] = [];
  const dup = new Set<string>();
  for (const it of items) {
    const form = it.form ?? '';
    const reach = new Map<number, true>([[it.dex, true]]);
    const seen = new Set<string>([`${it.dex}:${form}`]);
    const stack: [number, FormKey][] = [[it.dex, form]];
    while (stack.length) {
      const [d, f] = stack.pop()!;
      for (const [b, bf] of idx.get(`${d}:${f}`) ?? []) { const k = `${b}:${bf}`; if (!seen.has(k)) { seen.add(k); reach.set(b, true); stack.push([b, bf]); } }
    }
    for (const t of reach.keys()) {
      const x = t === it.dex ? it : { ...it, dex: t, via: it.dex };
      const key = JSON.stringify({ ...x, form: undefined });
      if (!dup.has(key)) { dup.add(key); out.push(x); }
    }
  }
  return out;
}
/** Aparições atuais e futuras que servem à espécie (própria ou via pré-evolução), e as de pré-evoluções que NÃO servem (forma regional que evolui para outra espécie). */
export function hitsFor(dex: number, cache: GoCache, evo: EvoMap): { now: Source[]; soon: Upcoming[]; skipped: (Source | Upcoming)[] } {
  const now = expandHits(cache.sources, cache.edges).filter((s) => s.dex === dex);
  const soon = expandHits(cache.upcoming, cache.edges).filter((u) => u.dex === dex);
  const chain = new Set(evolutionChain(dex, evo));
  const skipped = [...cache.sources, ...cache.upcoming].filter((x) => chain.has(x.dex) && !now.some((n) => n.via === x.dex) && !soon.some((n) => n.via === x.dex));
  return { now, soon, skipped };
}

export function planNotifications(missing: ReadonlySet<number>, availableAll: ReadonlySet<number>, cache: GoCache, memory: NotifyMemory, names: ReadonlyMap<number, string>): NotifyPlan {
  const seenKeys = new Set(memory.keys);
  const keys = [...memory.keys];
  const lines: string[] = [];
  const nm = (d: number) => names.get(d) ?? `#${d}`;
  const add = (key: string, line: string) => { if (!seenKeys.has(key)) { seenKeys.add(key); keys.push(key); lines.push(line); } };
  if (memory.available) {
    const before = new Set(memory.available);
    for (const d of [...availableAll].sort((a, b) => a - b)) if (!before.has(d) && missing.has(d)) add(`new:${d}`, `${nm(d)} (#${d}) foi adicionado ao jogo`);
  }
  const via = (v: number | undefined) => (v ? ` (evolua ${nm(v)})` : '');
  for (const s of expandHits(cache.sources, cache.edges)) if (missing.has(s.dex)) add(`now:${s.dex}:${s.src}:${s.detail}:${s.via ?? ''}`, `${nm(s.dex)} está disponível agora — ${s.detail}${via(s.via)}`);
  for (const u of expandHits(cache.upcoming, cache.edges)) if (missing.has(u.dex)) add(`soon:${u.dex}:${u.event}:${u.date}:${u.via ?? ''}`, `${nm(u.dex)} chega em ${u.date.slice(8, 10)}/${u.date.slice(5, 7)} — ${u.event}${via(u.via)}`);
  return { lines, memory: { keys, available: [...availableAll].sort((a, b) => a - b) } };
}

/** Pré-evoluções (da espécie para trás) a partir do mapa do catálogo. */
export function evolutionChain(dex: number, evo: EvoMap): number[] {
  const out: number[] = [];
  for (let p = evo.get(dex), i = 0; p && i < 8; p = evo.get(p), i++) out.push(p);
  return out;
}

const flat = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Custo de evolução do pokemon-go-api (`/api/pokedex/id/{pré-evolução}.json` → `evolutions`): localiza o filho pelo nome em inglês (ex.: `VAPOREON`). */
export interface EvoCost { candies: number | null; item: string | null; quests: string[] }
export function evolutionCost(parentJson: unknown, childName: string): EvoCost | null {
  if (!isObj(parentJson) || !Array.isArray(parentJson.evolutions)) return null;
  for (const e of parentJson.evolutions) {
    if (!isObj(e) || typeof e.id !== 'string' || flat(e.id) !== flat(childName)) continue;
    const item = typeof e.item === 'string' ? e.item : isObj(e.item) && isObj(e.item.names) && typeof e.item.names.English === 'string' ? e.item.names.English : isObj(e.item) && typeof e.item.id === 'string' ? e.item.id : null;
    const quests = Array.isArray(e.quests) ? e.quests.map((q) => (isObj(q) && isObj(q.names) && typeof q.names.English === 'string' ? q.names.English : null)).filter((x): x is string => !!x) : [];
    return { candies: typeof e.candies === 'number' ? e.candies : null, item, quests };
  }
  return null;
}

// ------------------------------------------------------------------ apresentação das formas de obter

/** Texto curto de uma aparição: «Reide 5★», «Ovo de 10 km» ou o nome do evento. */
export function wayLabel(s: Pick<Source, 'src' | 'detail'>): string {
  if (s.src !== 'raid') return s.detail;
  const tier = s.detail.replace(/^Reide:\s*/, '').replace(/\s*Raids?$/i, '').replace(/(\d+)-Star/i, '$1★').replace(/^Tier\s+(\d+)/i, '$1★');
  return tier === 'nível não informado' ? 'Reide' : `Reide ${tier}`;
}
/** Uma forma de obter. `direct` = a própria espécie aparece; `via` = pré-evoluções que também servem. */
export interface Way { src: SeenSource; label: string; end?: string; date?: string; direct: boolean; via: number[] }
const addWay = (by: Map<string, Way>, key: string, base: Omit<Way, 'direct' | 'via'>, via: number | undefined) => {
  const w = by.get(key) ?? by.set(key, { ...base, direct: false, via: [] }).get(key)!;
  if (base.end && (!w.end || base.end > w.end)) w.end = base.end;
  if (via === undefined) w.direct = true; else if (!w.via.includes(via)) w.via.push(via);
};
/** Junta aparições repetidas (própria e por pré-evolução, ou a mesma reide listada por forma) numa linha só. */
export function groupNow(list: readonly Source[]): Way[] {
  const by = new Map<string, Way>();
  for (const s of list) { const label = wayLabel(s); addWay(by, `${s.src}|${label}`, { src: s.src, label, ...(s.end ? { end: s.end } : {}) }, s.via); }
  return [...by.values()];
}
export function groupSoon(list: readonly Upcoming[]): Way[] {
  const by = new Map<string, Way>();
  for (const u of list) addWay(by, `${u.date}|${u.event}`, { src: 'event', label: u.event, date: u.date }, u.via);
  return [...by.values()].sort((a, b) => a.date!.localeCompare(b.date!));
}
