/**
 * Pokémon GO Living Dex (lógica pura, sem React/DOM/rede). Fontes lidas em tempo de execução, sem lista montada à mão:
 *  - pokemon-go-api (Game Master): espécies e presença de ícone (`assets`);
 *  - pogoapi.net `released_pokemon`: segunda fonte (pode estar defasada);
 *  - ScrapedDuck (LeekDuck): reides, ovos, pesquisas de campo e eventos atuais/futuros.
 * "Lançado" é INFERIDO (ver `statusOf`); o usuário pode corrigir por espécie. Nada aqui apaga progresso.
 */
export const GO_BOX_SIZE = 30;
export const GO_STATE_KEY = 'go-dex';

export type GoRelease = 'released' | 'likely' | 'unreleased';
export type GoOverride = 'released' | 'unreleased';
export type SeenSource = 'raid' | 'egg' | 'event' | 'research';
const SOURCES: readonly unknown[] = ['raid', 'egg', 'event', 'research'];

/** Espécie vista pela API: `a` = há ícone no Game Master; `m` = classe Mítico (só presente quando verdadeiro). */
export interface GoApiSpecies { d: number; n: string; a: boolean; m?: true }
/** Forma que muda a evolução: as quatro regionais e Basculin White-Striped; '' = normal (ou forma sem efeito na evolução). */
export type FormKey = '' | 'ALOLA' | 'GALARIAN' | 'HISUIAN' | 'PALDEA' | 'WHITE_STRIPED';
const FORMS: readonly FormKey[] = ['ALOLA', 'GALARIAN', 'HISUIAN', 'PALDEA', 'WHITE_STRIPED'];
export const formOf = (text: unknown): FormKey => { const u = typeof text === 'string' ? text.toUpperCase().replace(/[^A-Z]+/g, '_') : ''; return FORMS.find((r) => u.includes(r)) ?? ''; };
/** Aresta de evolução: [espécie, forma, evolui para espécie, forma resultante]. */
export type EvoEdge = [number, FormKey, number, FormKey];
/**
 * Uma aparição (ScrapedDuck). `detail` = nível da reide, tipo de ovo, nome do evento ou tarefa da pesquisa de campo. `start`/`end` são os horários da fonte:
 * sem "Z" = hora local do jogador, com "Z" = UTC (os dois entendidos por `Date.parse`). Sem `start` = já vale; sem `end` = fim não informado.
 */
export interface Spot {
  dex: number; src: SeenSource; detail: string; start?: string; end?: string; form?: FormKey;
  /** Shadow: só vai ao HOME depois de purificado. */
  shadow?: true;
  /** Não serve para o HOME: com fantasia de evento ou em forma bloqueada. */
  noHome?: 'costume' | 'form';
  /** Pesquisa de campo: quantas recompensas a tarefa pode dar (vem uma só). */
  pool?: number;
}
/** Aparição que serve a uma espécie; `via` = espécie vista, quando é uma pré-evolução; `outside` = parte da evolução só existe fora do GO. */
export interface Hit extends Spot { via?: number; outside?: true }
export interface GoCache {
  version: 3;
  /** ISO do último download do Game Master / das fontes de aparições. */
  catalogAt: string | null;
  sightingsAt: string | null;
  species: GoApiSpecies[];
  /** `null` = segunda fonte indisponível (não é o mesmo que lista vazia). */
  released2: number[] | null;
  /** pvpoke (`released` por espécie; mantido ativamente). `null` = indisponível. */
  released3: number[] | null;
  /** Aparições em andamento e futuras na última leitura; o que vale em cada instante sai de `goAt`. */
  spots: Spot[];
  /** Linhas evolutivas por forma (pokemon-go-api); `null` = ainda não baixadas. */
  edges: EvoEdge[] | null;
}
export const EMPTY_CACHE: GoCache = { version: 3, catalogAt: null, sightingsAt: null, species: [], released2: null, released3: null, spots: [], edges: null };
/** Cache visto num instante: aparições separadas em "agora" e "em breve"; as encerradas saem. */
export interface GoData extends GoCache { now: Spot[]; soon: Spot[] }
/** Há alguma fonte de lançamento? Sem nenhuma, "não lançado" significaria apenas "sem dados". */
export const hasReleaseData = (c: GoCache) => c.species.length > 0 || c.released3 !== null || c.released2 !== null;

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
    if (/^\d+$/.test(k) && isObj(v) && typeof v.last === 'string' && DATE.test(v.last) && SOURCES.includes(v.src)) seen[k] = { last: v.last, src: v.src as SeenSource };
  }
  return { version: 1, sent, overrides, seen };
}

export function normalizeCache(raw: unknown): GoCache {
  if (!isObj(raw) || (raw.version !== 1 && raw.version !== 2 && raw.version !== 3) || !Array.isArray(raw.species)) return EMPTY_CACHE;
  const species = raw.species.filter((s): s is GoApiSpecies => isObj(s) && Number.isInteger(s.d) && typeof s.n === 'string' && typeof s.a === 'boolean' && (s.m === undefined || s.m === true));
  const nums = (x: unknown) => (Array.isArray(x) ? x.filter((n): n is number => Number.isInteger(n)) : null);
  const time = (x: unknown) => x === undefined || (typeof x === 'string' && !Number.isNaN(Date.parse(x)));
  const isForm = (x: unknown) => x === undefined || x === '' || FORMS.includes(x as FormKey);
  const spots = Array.isArray(raw.spots) ? raw.spots.filter((u): u is Spot => isObj(u) && Number.isInteger(u.dex) && typeof u.detail === 'string' && SOURCES.includes(u.src) && (u.pool === undefined || Number.isInteger(u.pool))
    && time(u.start) && time(u.end) && isForm(u.form) && (u.shadow === undefined || u.shadow === true) && (u.noHome === undefined || u.noHome === 'costume' || u.noHome === 'form')) : [];
  const edges = Array.isArray(raw.edges) ? raw.edges.filter((e): e is EvoEdge => Array.isArray(e) && e.length === 4 && Number.isInteger(e[0]) && Number.isInteger(e[2]) && typeof e[1] === 'string' && typeof e[3] === 'string') : null;
  const base = { version: 3 as const, species, released2: nums(raw.released2), released3: nums(raw.released3), edges };
  // Formato 1: os lançamentos continuam valendo (inclusive sem conexão); aparições e evoluções são lidas de novo na próxima atualização.
  if (raw.version === 1) return { ...base, catalogAt: null, sightingsAt: null, spots: [] };
  return { ...base, catalogAt: typeof raw.catalogAt === 'string' ? raw.catalogAt : null, sightingsAt: raw.version === 3 && typeof raw.sightingsAt === 'string' ? raw.sightingsAt : null, spots }; // formato 2: sem pesquisas, então as aparições são relidas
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

/** Linhas evolutivas por forma: cada entrada do pokedex e suas `regionForms` → evoluções (`id` → espécie pelo nome). Formas sem efeito na evolução (estações de Deerling, cores de Flabébé…) contam como a normal. */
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
      if (!to || to === dex) continue; // sem destino, ou troca de forma da própria espécie
      const toForm = formOf(typeof ev.formId === 'string' ? ev.formId.slice(ev.id.length) : '');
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
      take(dex, formOf(typeof rf.formId === 'string' && typeof e.id === 'string' ? rf.formId.slice(e.id.length) : ''), rf.evolutions);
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

/** Número nacional a partir da URL de um ícone (`pm58.fHISUIAN.icon.png`, `pokemon_icon_252_00.png`, `poke_capture_0824_000_….png`). */
export function dexFromImage(url: unknown): number | null {
  if (typeof url !== 'string') return null;
  const m = /\/pm(\d+)\.[^/]*$/.exec(url) ?? /\/(?:pokemon_icon|poke_capture)_(\d+)_[^/]*$/.exec(url);
  return m ? Number(m[1]) : null;
}

/** Forma de um ícone (`pm58.fHISUIAN.icon.png` → HISUIAN); as que não mudam a evolução (Mega, Origin…) → ''. */
export const formFromImage = (url: unknown): FormKey => formOf(typeof url === 'string' ? /\.f([A-Za-z0-9_]+)\./.exec(url)?.[1] : '');
/** Fantasia de evento: `pm25.cJAN_2023_NOEVOLVE.icon.png`, `pokemon_icon_025_00_15.png` ou "… wearing …" no nome. */
export const isCostume = (name: unknown, url: unknown): boolean =>
  (typeof url === 'string' && /\.c[A-Za-z0-9][A-Za-z0-9_]*\.|\/pokemon_icon_\d+_\d+_\d+/.test(url)) || (typeof name === 'string' && /\bwearing\b/i.test(name));
/** Formas capturáveis no GO que não vão ao HOME, embora a espécie vá (Serebii; docs/DATA_SOURCES.md). */
const NO_HOME_FORMS: Readonly<Record<number, { icon: RegExp; name: RegExp }>> = {
  150: { icon: /\.fA\./, name: /\barmou?red\b/i },
  483: { icon: /\.fORIGIN\./, name: /\borigin\b/i },
  484: { icon: /\.fORIGIN\./, name: /\borigin\b/i },
};

interface Look { spot: Pick<Spot, 'dex' | 'form' | 'shadow' | 'noHome'>; /** mesma aparição em listas diferentes */ key: string }
/** Lê uma imagem com nome (reide, ovo, recompensa ou item de evento). `context` = nome do evento, que às vezes é o único a dizer "Shadow". */
function lookAt(r: Record<string, unknown>, context = ''): Look | null {
  const dex = dexFromImage(r.image);
  if (!dex) return null;
  const name = typeof r.name === 'string' ? r.name : '';
  const image = String(r.image);
  const form = formFromImage(image) || formOf(name);
  const shadow = /^shadow\b/i.test(name) || /\bshadow\b/i.test(context);
  const mega = /^mega\b/i.test(name) || /\.fMEGA/.test(image);
  const barred = NO_HOME_FORMS[dex];
  const noHome = isCostume(name, image) ? 'costume' as const : barred && (barred.icon.test(image) || barred.name.test(name)) ? 'form' as const : undefined;
  return { spot: { dex, ...(form ? { form } : {}), ...(shadow ? { shadow: true as const } : {}), ...(noHome ? { noHome } : {}) }, key: `${dex}|${form}|${shadow}|${mega}|${noHome ?? ''}` };
}

/** Itens com ícone de Pokémon dentro de `extraData`. `shinies` lista variantes brilhantes (inclui evoluções que não aparecem), então fica de fora. */
function collectLooks(node: unknown, context: string, out: Map<string, Look>, depth = 0) {
  if (depth > 8) return;
  if (Array.isArray(node)) { for (const x of node) collectLooks(x, context, out, depth + 1); return; }
  if (!isObj(node)) return;
  if (typeof node.image === 'string' && /pokemon_icons/.test(node.image)) { const l = lookAt(node, context); if (l) out.set(l.key, l); }
  for (const [k, v] of Object.entries(node)) if (k !== 'shinies' && typeof v === 'object') collectLooks(v, context, out, depth + 1);
}

const two = (n: number) => String(n).padStart(2, '0');
/** Dia local (AAAA-MM-DD) de um instante. */
export const dayOf = (at: Date | string): string => { const d = typeof at === 'string' ? new Date(at) : at; return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const timeOf = (s: unknown) => (typeof s === 'string' && !Number.isNaN(Date.parse(s)) ? s : null);
const started = (s: Spot, t: number) => !s.start || Date.parse(s.start) <= t;
const ended = (s: Spot, t: number) => !!s.end && Date.parse(s.end) <= t;
export type SeenItem = { dex: number; date: string; src: SeenSource };
/** Aparições que já começaram: hoje, se ainda valem; senão, o dia em que terminaram. */
export const seenIn = (spots: readonly Spot[], now: Date): SeenItem[] =>
  spots.filter((s) => started(s, now.getTime())).map((s) => ({ dex: s.dex, src: s.src, date: ended(s, now.getTime()) ? dayOf(s.end!) : dayOf(now) }));

const raidDetail = (tier: string, shadow: boolean) => `Reide: ${shadow && !/shadow/i.test(tier) ? tier.replace(/\s*Raids?$/i, '') + ' Shadow Raids' : tier}`;
/** Nível da reide a partir do nome do evento ("Reshiram in 5-star Raid Battles"). */
function tierFromEvent(name: string): string {
  const star = /(\d)-star/i.exec(name)?.[1];
  return star ? `${star}-Star Raids` : /\bmega raids?\b/i.test(name) ? 'Mega Raids' : /\bshadow raids?\b/i.test(name) ? 'Shadow Raids' : 'nível não informado';
}

const ENTITY: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
/** Texto de uma tarefa: a fonte o entrega com marcação (`<span>…</span>`). */
export const plainText = (html: string) => html.replace(/<[^>]*>/g, ' ')
  .replace(/&(?:#(\d+)|([a-z]+));/gi, (m, code?: string, name?: string) => (code ? String.fromCodePoint(Math.min(Number(code), 0x10ffff)) : ENTITY[name!.toLowerCase()] ?? m)).replace(/\s+/g, ' ').trim();
/** Pesquisas de campo: cada tarefa dá uma entre as recompensas listadas. Valem enquanto a fonte as lista; ela não informa prazo. */
export function researchSpots(research: unknown): Spot[] {
  if (!Array.isArray(research)) return [];
  return research.filter(isObj).flatMap((r) => {
    const looks = (Array.isArray(r.rewards) ? r.rewards : []).filter(isObj).map((w) => lookAt(w)).filter((l): l is Look => !!l);
    const task = typeof r.text === 'string' ? plainText(r.text) : '';
    return looks.map((l): Spot => ({ ...l.spot, src: 'research', detail: task || 'tarefa não informada', pool: looks.length }));
  });
}

export interface Sightings { seen: SeenItem[]; spots: Spot[] }
/**
 * ScrapedDuck → aparições em andamento e futuras. Reides, ovos e pesquisas de campo valem agora e não têm horário; eventos têm janela [início, fim]
 * (sem início, vale o dia no fim do `eventID`). Uma reide da lista assume a janela do evento da mesma reide: ganha o fim e sai quando ele termina.
 */
export function sightingsFrom(raids: unknown, eggs: unknown, events: unknown, now: Date, research: unknown = []): Sightings {
  const t = now.getTime();
  const spots = new Map<string, Spot>();
  const put = (s: Spot) => { const k = [s.dex, s.src, s.detail, s.form ?? '', s.start ?? '', s.noHome ?? ''].join('|'); if (!spots.has(k)) spots.set(k, s); };
  const raidEvents: { key: string; spot: Spot; }[] = [];
  if (Array.isArray(events)) for (const e of events) {
    if (!isObj(e) || !isObj(e.extraData)) continue;
    const id = typeof e.eventID === 'string' ? /(\d{4}-\d{2}-\d{2})$/.exec(e.eventID)?.[1] : undefined;
    const start = timeOf(e.start) ?? timeOf(id && `${id}T00:00:00`);
    if (!start) continue;
    const end = timeOf(e.end) ?? `${dayOf(start)}T23:59:59`;
    const name = typeof e.name === 'string' ? e.name : 'Evento';
    const { raidbattles, ...rest } = e.extraData;
    const bosses = new Map<string, Look>(), others = new Map<string, Look>();
    // Com vários chefes, a fonte deixa `bosses` vazio e só os lista em `shinies`.
    if (isObj(raidbattles)) collectLooks(Array.isArray(raidbattles.bosses) && raidbattles.bosses.length ? raidbattles.bosses : raidbattles.shinies, name, bosses);
    collectLooks(rest, '', others);
    for (const l of bosses.values()) raidEvents.push({ key: l.key, spot: { ...l.spot, src: 'raid', detail: raidDetail(tierFromEvent(name), !!l.spot.shadow), start, end } });
    for (const l of others.values()) put({ ...l.spot, src: 'event', detail: name, start, end });
  }
  const listed = new Set<string>();
  if (Array.isArray(raids)) for (const r of raids) {
    const l = isObj(r) ? lookAt(r) : null;
    if (!l) continue;
    listed.add(l.key);
    const window = raidEvents.filter((x) => x.key === l.key && started(x.spot, t)).map((x) => x.spot).sort((a, b) => Date.parse(b.end!) - Date.parse(a.end!))[0];
    put({ ...l.spot, src: 'raid', detail: raidDetail(typeof (r as Record<string, unknown>).tier === 'string' ? String((r as Record<string, unknown>).tier) : 'nível não informado', !!l.spot.shadow), ...(window ? { start: window.start!, end: window.end! } : {}) });
  }
  for (const x of raidEvents) if (!(listed.has(x.key) && started(x.spot, t))) put(x.spot);
  if (Array.isArray(eggs)) for (const r of eggs) {
    const l = isObj(r) ? lookAt(r) : null;
    if (!l) continue;
    const { eggType, isAdventureSync, isGiftExchange } = r as Record<string, unknown>;
    put({ ...l.spot, src: 'egg', detail: `Ovo de ${typeof eggType === 'string' ? eggType : 'distância não informada'}${isAdventureSync === true ? ' (Adventure Sync)' : isGiftExchange === true ? ' (presente de Rota)' : ''}` });
  }
  for (const s of researchSpots(research)) put(s);
  const all = [...spots.values()];
  return { seen: seenIn(all, now), spots: all.filter((s) => !ended(s, t)).sort((a, b) => a.dex - b.dex || (a.start ?? '').localeCompare(b.start ?? '')) };
}

/** O cache num instante. Função pura: quem chama decide quando reavaliar (ver `nextBoundary`). */
export function goAt(cache: GoCache, now: Date): GoData {
  const t = now.getTime();
  const live = cache.spots.filter((s) => !ended(s, t));
  return { ...cache, now: live.filter((s) => started(s, t)), soon: live.filter((s) => !started(s, t)).sort((a, b) => Date.parse(a.start!) - Date.parse(b.start!) || a.dex - b.dex) };
}
/** Próximo início ou fim de aparição depois de `now`; `null` se não houver. */
export function nextBoundary(spots: readonly Spot[], now: Date): Date | null {
  const next = Math.min(...spots.flatMap((s) => [s.start, s.end]).filter((x): x is string => !!x).map((x) => Date.parse(x)).filter((t) => t > now.getTime()));
  return Number.isFinite(next) ? new Date(next) : null;
}
/** Data curta de um horário: «hoje, 18h», «amanhã, 6h30» ou «05/01». */
export function whenText(iso: string, now: Date): string {
  const d = new Date(iso);
  const hour = `${d.getHours()}h${d.getMinutes() ? two(d.getMinutes()) : ''}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dayOf(d) === dayOf(now)) return `hoje, ${hour}`;
  return dayOf(d) === dayOf(tomorrow) ? `amanhã, ${hour}` : `${two(d.getDate())}/${two(d.getMonth() + 1)}`;
}

/** Acumula "última vez visto"; nunca regride uma data já registrada. Sem novidade, devolve o mesmo objeto. */
export function mergeSeen(prev: SeenMap, seen: readonly SeenItem[]): SeenMap {
  let next = prev;
  for (const s of seen) {
    const cur = next[String(s.dex)];
    if (!cur || s.date > cur.last) { if (next === prev) next = { ...prev }; next[String(s.dex)] = { last: s.date, src: s.src }; }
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
  'Exemplares bloqueados: com fantasia de evento, Shadow, Mega Evoluídos, Gigantamax e com Hyper Training. Purificados podem ir.',
  'Antes de enviar, desmarque como favorito, troque o companheiro (Buddy) e retire do ginásio.',
  'Safari Ball do GO: as fontes divergem (a ajuda oficial diz que transfere; o Serebii, que não).',
  'Mudam de forma ao transferir: Castform (Sunny/Rainy/Snowy → Normal), Cherrim Sunshine → Overcast, Giratina Origin → Altered, Darmanitan Zen → Standard (inclui Galar), Keldeo Resolute → Ordinary, Meloetta Pirouette → Aria, Genesect (Drives → Normal).',
];

export interface ReleaseInfo { status: GoRelease; overridden: boolean; reason: string; /** transferência GO → HOME bloqueada para a espécie inteira */ blocked?: boolean;
  /** Não lançada no GO, mas uma pré-evolução disponível pode ser enviada e evoluída fora do GO (ex.: Duraludon → Archaludon); guarda o nº dessa pré-evolução. */
  viaEvolution?: number }
/** `evo`: nº da espécie → nº da pré-evolução (catálogo do app). Sem ele, não há exceção por evolução. */
export type EvoMap = ReadonlyMap<number, number>;
/**
 * Lançado = pvpoke indica lançada; ou (ícone no Game Master E presente no pogoapi) → released; só um dos dois → likely (hipótese, mostrado como lançado);
 * Mítico só com ícone (fora do pogoapi) → unreleased; visto em reide/ovo/evento → released; nenhum → unreleased. Sem a segunda fonte, o ícone sozinho vale released.
 * A correção do usuário sempre prevalece.
 */
export function releaseOf(dex: number, data: GoData, state: GoState, evo?: EvoMap): ReleaseInfo {
  const r = releaseBase(dex, data, state);
  if (isHomeBlocked(dex)) return { ...r, blocked: true, reason: GO_HOME_BLOCKED[dex]! };
  if (r.status === 'unreleased' && !r.overridden && evo) {
    // Uma pré-evolução lançada e transferível basta: envia-se a forma inicial e evolui-se em outro jogo.
    let p = evo.get(dex);
    for (let i = 0; p && i < 8; i++, p = evo.get(p)) {
      if (releaseBase(p, data, state).status !== 'unreleased' && !isHomeBlocked(p)) return { ...r, viaEvolution: p, reason: `Não lançado no GO, mas pode vir da pré-evolução #${p} evoluída fora do GO` };
    }
  }
  return r;
}
interface Lookup { species: ReadonlyMap<number, GoApiSpecies>; second: ReadonlySet<number> | null; third: ReadonlySet<number>; live: ReadonlySet<number> }
const lookups = new WeakMap<GoData, Lookup>();
function lookupOf(data: GoData): Lookup {
  let l = lookups.get(data);
  if (!l) lookups.set(data, l = { species: new Map(data.species.map((s) => [s.d, s])), second: data.released2 && new Set(data.released2), third: new Set(data.released3 ?? []), live: new Set(data.now.map((s) => s.dex)) });
  return l;
}
function releaseBase(dex: number, data: GoData, state: GoState): ReleaseInfo {
  const o = state.overrides[String(dex)];
  if (o) return { status: o, overridden: true, reason: 'Corrigido por você' };
  const l = lookupOf(data);
  if (state.seen[String(dex)] || l.live.has(dex)) return { status: 'released', overridden: false, reason: 'Já apareceu no jogo (reide, ovo, evento ou pesquisa)' };
  // pvpoke marca explicitamente `released` e é atualizado com frequência: confirma sozinho (inclui espécies sem ícone no Game Master, como Minior).
  if (l.third.has(dex)) return { status: 'released', overridden: false, reason: 'Lançada segundo o pvpoke' };
  const api = l.species.get(dex);
  if (l.second === null) return api?.a ? { status: 'released', overridden: false, reason: 'Ícone no Game Master (segunda fonte indisponível)' } : { status: 'unreleased', overridden: false, reason: api ? 'Sem ícone no Game Master' : 'Fora do Game Master' };
  const second = l.second.has(dex);
  if (api?.a && second) return { status: 'released', overridden: false, reason: 'Ícone no Game Master e lista do pogoapi.net' };
  // O Game Master traz ícones de Míticos antes do lançamento (Arceus, Phione, Manaphy…); sozinho, não confirma. Aparição em reide/ovo/evento ou correção manual prevalecem.
  if (api?.a && api.m) return { status: 'unreleased', overridden: false, reason: 'Mítico com ícone no Game Master, sem confirmação de lançamento (pogoapi.net não lista)' };
  if (api?.a || second) return { status: 'likely', overridden: false, reason: api?.a ? 'Só o Game Master indica lançamento (pogoapi.net pode estar defasado)' : 'Só o pogoapi.net indica lançamento' };
  return { status: 'unreleased', overridden: false, reason: 'Nenhuma fonte indica lançamento' };
}
/** Disponível para enviar ao HOME: lançado (ou provável) e não bloqueado pelo GO. */
export const isAvailable = (r: ReleaseInfo) => (r.status !== 'unreleased' || r.viaEvolution !== undefined) && !r.blocked;

/** Situação de uma espécie na coleção: cada uma está em exatamente uma. O que já foi enviado conta como enviado, mesmo que as fontes digam outra coisa. */
export type GoSituation = 'sent' | 'missing' | 'unreleased' | 'blocked';
export const situationOf = (r: ReleaseInfo, sent: boolean): GoSituation => (sent ? 'sent' : r.blocked ? 'blocked' : isAvailable(r) ? 'missing' : 'unreleased');

export const chunkBoxes = <T>(list: readonly T[], size = GO_BOX_SIZE): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

/**
 * Busca do Pokémon GO com os números nacionais das espécies que faltam, separados por vírgula, em ordem crescente (o GO aceita `1,4,7`
 * na caixa de busca). Quem só evolui fora do GO entra com o número da pré-evolução, que é o que existe no jogo. Vazia se não falta nenhuma.
 */
export function goMissingSearch(entries: readonly GoEntry[], data: GoData, state: GoState, evo?: EvoMap): string {
  const sent = new Set(state.sent);
  const out = new Set<number>();
  for (const e of entries) { const r = releaseOf(e.dex, data, state, evo); if (situationOf(r, sent.has(e.dex)) === 'missing') out.add(r.viaEvolution ?? e.dex); }
  return [...out].sort((a, b) => a - b).join(',');
}

export interface GoProgress { sent: number; available: number; total: number; missing: number; unreleased: number; blocked: number }
/** `available` = o que conta para a coleção: já enviado ou possível de enviar. */
export function goProgress(entries: readonly GoEntry[], data: GoData, state: GoState, evo?: EvoMap): GoProgress {
  const sent = new Set(state.sent);
  const n = { sent: 0, missing: 0, unreleased: 0, blocked: 0 };
  for (const e of entries) n[situationOf(releaseOf(e.dex, data, state, evo), sent.has(e.dex))]++;
  return { ...n, available: n.sent + n.missing, total: entries.length };
}

// ------------------------------------------------------------------ edição em massa

export type GoBulkOp = { kind: "sent"; on: boolean } | { kind: "release"; value: GoOverride | null };
export interface GoBulkResult { state: GoState; changed: number; skipped: number }
/**
 * Aplica uma operação a várias espécies (chaves = número nacional). Marcar no HOME ignora (não altera) as não lançadas,
 * como a Origin Living Dex ignora itens não elegíveis; o restante é idempotente. Função pura.
 */
export function planGoBulk(state: GoState, data: GoData, op: GoBulkOp, dexes: readonly number[], evo?: EvoMap): GoBulkResult {
  const sent = new Set(state.sent);
  const overrides = { ...state.overrides };
  let changed = 0, skipped = 0;
  for (const d of new Set(dexes)) {
    if (op.kind === "sent") {
      if (op.on) {
        if (sent.has(d)) continue;
        if (!isAvailable(releaseOf(d, data, state, evo))) { skipped++; continue; }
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

// ------------------------------------------------------------------ oportunidades, notificações e «como obter»

/** Evolução que depende da forma e não consta no Game Master: Basculegion só vem de Basculin White-Striped. */
const OUTSIDE_FORM: Readonly<Record<number, FormKey>> = { 902: 'WHITE_STRIPED' };
export const requiredForm = (dex: number): FormKey => OUTSIDE_FORM[dex] ?? '';
/** Evoluções que só existem fora do GO (a evoluída não foi lançada nele): Duraludon → Archaludon. */
export const outsideEdges = (info: ReadonlyMap<number, ReleaseInfo>, evo: EvoMap): EvoEdge[] =>
  [...evo].filter(([child]) => info.get(child)?.status === 'unreleased').map(([child, parent]) => [parent, requiredForm(child), child, '']);

/**
 * Considera a linha evolutiva: uma aparição de S na forma f vale para toda espécie alcançável por evolução a partir de (S, f).
 * Ex.: Clobbopus em ovo conta para Grapploct; Wooper de Paldea leva a Clodsire, não a Quagsire. Sem as arestas (cache antigo), só vale a espécie vista.
 * O que não vai ao HOME (fantasia, forma bloqueada) não serve a nenhuma: a evolução mantém a fantasia.
 */
export function expandHits(spots: readonly Spot[], edges: readonly EvoEdge[] | null, outside: readonly EvoEdge[] = []): Hit[] {
  const idx = new Map<string, { to: number; form: FormKey; outside: boolean }[]>();
  const add = (list: readonly EvoEdge[], out: boolean) => { for (const [a, af, b, bf] of list) { const k = `${a}:${af}`; (idx.get(k) ?? idx.set(k, []).get(k)!).push({ to: b, form: bf, outside: out }); } };
  add(edges ?? [], false); add(outside, true);
  const out: Hit[] = [];
  for (const it of spots) {
    if (it.noHome) continue;
    out.push(it);
    const seen = new Set<string>([`${it.dex}:${it.form ?? ''}`]), given = new Set<number>([it.dex]);
    const queue: { dex: number; form: FormKey; outside: boolean }[] = [{ dex: it.dex, form: it.form ?? '', outside: false }];
    for (let q = queue.shift(); q; q = queue.shift()) {
      for (const e of idx.get(`${q.dex}:${q.form}`) ?? []) {
        const k = `${e.to}:${e.form}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const far = q.outside || e.outside;
        queue.push({ dex: e.to, form: e.form, outside: far });
        if (!given.has(e.to)) { given.add(e.to); out.push({ ...it, dex: e.to, via: it.dex, ...(far ? { outside: true as const } : {}) }); }
      }
    }
  }
  return out;
}
export interface HitIndex { now: ReadonlyMap<number, Hit[]>; soon: ReadonlyMap<number, Hit[]> }
const byDex = (list: readonly Hit[]) => { const m = new Map<number, Hit[]>(); for (const x of list) (m.get(x.dex) ?? m.set(x.dex, []).get(x.dex)!).push(x); return m; };
/** Aparições que servem a cada espécie (própria ou por pré-evolução). */
export function hitIndex(data: GoData, info: ReadonlyMap<number, ReleaseInfo>, evo: EvoMap): HitIndex {
  const outside = outsideEdges(info, evo);
  return { now: byDex(expandHits(data.now, data.edges, outside)), soon: byDex(expandHits(data.soon, data.edges, outside)) };
}

/** Aparição atual da linha da espécie que NÃO serve: fantasia, forma bloqueada ou forma que evolui para outra espécie. */
export interface Useless { dex: number; form: FormKey; why: 'costume' | 'form' | 'branch' }
export function uselessFor(dex: number, data: GoData, evo: EvoMap): Useless[] {
  const line = new Set([dex, ...evolutionChain(dex, evo)]);
  const reaches = (from: number, form: FormKey) => expandHits([{ dex: from, src: 'event', detail: '', form }], data.edges).some((h) => h.dex === dex);
  const need = requiredForm(dex);
  const out = new Map<string, Useless>();
  for (const s of data.now) {
    if (!line.has(s.dex)) continue;
    const form = s.form ?? '';
    // Só afirma "não evolui" quando outra forma da mesma espécie comprovadamente chega lá; sem essa aresta, a fonte apenas não informa.
    const other = need ? s.dex === evo.get(dex) && form !== need : ['' as FormKey, ...FORMS].some((f) => f !== form && reaches(s.dex, f));
    const why = s.noHome ?? (s.dex !== dex && !reaches(s.dex, form) && other ? 'branch' : null);
    if (why) out.set(`${s.dex}|${form}|${why}`, { dex: s.dex, form, why });
  }
  return [...out.values()];
}

/** Uma forma de obter. `direct` = a própria espécie aparece; `via` = pré-evoluções que também servem. */
export interface WayVia { dex: number; form: FormKey; outside: boolean }
export interface Way { src: SeenSource; label: string; start?: string; end?: string; shadow: boolean; direct: boolean; via: WayVia[]; /** pesquisa: recompensas possíveis da tarefa */ pool?: number }
/** Texto curto de uma aparição: «Reide 5★», «Ovo de 10 km», «Pesquisa: Make 3 Great Throws» ou o nome do evento. */
export function wayLabel(s: Pick<Spot, 'src' | 'detail'>): string {
  if (s.src === 'research') return `Pesquisa: ${s.detail}`;
  if (s.src !== 'raid') return s.detail;
  const tier = s.detail.replace(/^Reide:\s*/, '').replace(/\s*Raids?$/i, '').replace(/(\d+)-Star/i, '$1★').replace(/^Tier\s+(\d+)/i, '$1★');
  return tier.startsWith('nível não informado') ? `Reide${/shadow/i.test(tier) ? ' Shadow' : ''}` : `Reide ${tier}`;
}
/**
 * Junta aparições repetidas (própria e por pré-evolução, ou a mesma reide listada por forma) numa linha só.
 * Ordem: a que começa antes; empatadas, primeiro a própria espécie, depois as que não exigem purificar e as pesquisas com menos recompensas possíveis.
 */
export function waysOf(hits: readonly Hit[]): Way[] {
  const by = new Map<string, Way>();
  const at = (x?: string) => (x ? Date.parse(x) : 0);
  for (const h of hits) {
    const label = wayLabel(h), key = `${h.src}|${label}|${h.start ?? ''}`;
    const w = by.get(key) ?? by.set(key, { src: h.src, label, ...(h.start ? { start: h.start } : {}), ...(h.end ? { end: h.end } : {}), shadow: !!h.shadow, direct: false, via: [], ...(h.pool ? { pool: h.pool } : {}) }).get(key)!;
    if (h.end && at(h.end) > at(w.end)) w.end = h.end;
    if (h.via === undefined) w.direct = true;
    else if (!w.via.some((v) => v.dex === h.via && v.form === (h.form ?? ''))) w.via.push({ dex: h.via, form: h.form ?? '', outside: !!h.outside });
  }
  return [...by.values()];
}
const PLACE: Record<SeenSource, number> = { event: 0, raid: 1, research: 2, egg: 3 };
const rank = (a: Way, b: Way) => Number(b.direct) - Number(a.direct) || Number(a.shadow) - Number(b.shadow) || PLACE[a.src] - PLACE[b.src] || (a.pool ?? 0) - (b.pool ?? 0);
export const waysNow = (hits: readonly Hit[]): Way[] => waysOf(hits).sort(rank);
export const waysSoon = (hits: readonly Hit[]): Way[] => waysOf(hits).sort((a, b) => Date.parse(a.start!) - Date.parse(b.start!) || rank(a, b));

/** Como `whenText`, dentro de uma frase: «chega hoje, 18h», «chega em 05/01». */
export const onText = (iso: string, now: Date) => { const w = whenText(iso, now); return /^\d/.test(w) ? `em ${w}` : w; };

export interface Opportunities { now: { dex: number; way: Way }[]; soon: { dex: number; way: Way; /** ainda não lançada: a aparição é a estreia no GO */ debut: boolean }[] }
/** Mais urgente primeiro: a própria espécie antes das que exigem evoluir, o que tem prazo mais curto e, por fim, pesquisas e ovos. */
const urgency = (a: { dex: number; way: Way }, b: { dex: number; way: Way }) => {
  const until = (w: Way) => (w.end ? Date.parse(w.end) : Number.MAX_SAFE_INTEGER);
  return Number(b.way.direct) - Number(a.way.direct) || until(a.way) - until(b.way) || PLACE[a.way.src] - PLACE[b.way.src] || Number(a.way.shadow) - Number(b.way.shadow) || (a.way.pool ?? 0) - (b.way.pool ?? 0) || a.dex - b.dex;
};
/** O que falta e dá para pegar agora ou em breve. Em breve inclui estreias: espécie ainda não lançada com data anunciada. */
export function opportunities(hits: HitIndex, info: ReadonlyMap<number, ReleaseInfo>, sent: ReadonlySet<number>): Opportunities {
  const is = (d: number) => { const r = info.get(d); return r ? situationOf(r, sent.has(d)) : null; };
  const now = [...hits.now].filter(([d]) => is(d) === 'missing').map(([dex, h]) => ({ dex, way: waysNow(h)[0]! })).sort(urgency);
  const soon = [...hits.soon].filter(([d]) => (is(d) === 'missing' && !hits.now.has(d)) || (is(d) === 'unreleased' && !info.get(d)!.overridden))
    .map(([dex, h]) => ({ dex, way: waysSoon(h)[0]!, debut: is(dex) === 'unreleased' })).sort((a, b) => Date.parse(a.way.start!) - Date.parse(b.way.start!) || a.dex - b.dex);
  return { now, soon };
}

export interface NotifyMemory { keys: string[]; /** lançadas na última avaliação; `null` = ainda sem linha de base (primeira vez, sem avisar "novos"). */ available: number[] | null }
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
 * Avisos, um por espécie: faltante agora em reide/ovo/evento/pesquisa, faltante com data anunciada e espécie nova no jogo. O que já está no HOME nunca avisa.
 * A memória guarda só as aparições ainda válidas: enquanto duram não se repetem; se a espécie sair e voltar, avisa de novo.
 */
export function planNotifications(hits: HitIndex, info: ReadonlyMap<number, ReleaseInfo>, sent: ReadonlySet<number>, memory: NotifyMemory, names: ReadonlyMap<number, string>, now: Date): NotifyPlan {
  const known = new Set(memory.keys);
  const keys: string[] = [];
  const lines: string[] = [];
  const nm = (d: number) => names.get(d) ?? `#${d}`;
  const text = (w: Way) => w.label + (w.direct || !w.via.length ? '' : ` (evolua ${w.via.map((v) => nm(v.dex)).join(' ou ')}${w.via.every((v) => v.outside) ? ' fora do GO' : ''})`);
  // Pesquisa: uma chave por espécie, porque trocar a tarefa não é novidade.
  const fresh = (dex: number, kind: string, ways: Way[]) => ways.filter((w) => { const k = w.src === 'research' ? `${kind}:${dex}:research` : `${kind}:${dex}:${w.src}:${w.label}:${w.start ?? ''}`; keys.push(k); return !known.has(k); });
  // Lançamento é fato das fontes: correção manual e evolução fora do GO não são "novidade no jogo".
  const released = [...info].filter(([, r]) => r.status !== 'unreleased' && !r.overridden).map(([d]) => d).sort((a, b) => a - b);
  if (memory.available) {
    const before = new Set(memory.available);
    for (const d of released) if (!before.has(d) && situationOf(info.get(d)!, sent.has(d)) === 'missing') lines.push(`${nm(d)} (#${d}) foi adicionado ao jogo`);
  }
  const { now: live, soon } = opportunities(hits, info, sent);
  for (const { dex } of live) { const w = fresh(dex, 'now', waysNow(hits.now.get(dex)!)); if (w.length) lines.push(`${nm(dex)} está disponível agora — ${w.map(text).join(', ')}`); }
  for (const { dex, debut } of soon) { const w = fresh(dex, 'soon', waysSoon(hits.soon.get(dex)!)); if (w.length) lines.push(`${nm(dex)} ${debut ? 'estreia' : 'chega'} ${onText(w[0]!.start!, now)} — ${text(w[0]!)}`); }
  return { lines, memory: { keys, available: released } };
}

/** Pré-evoluções (da espécie para trás) a partir do mapa do catálogo. */
export function evolutionChain(dex: number, evo: EvoMap): number[] {
  const out: number[] = [];
  for (let p = evo.get(dex), i = 0; p && i < 8; p = evo.get(p), i++) out.push(p);
  return out;
}

const flat = (t: string) => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** Custo de evolução do pokemon-go-api (`/api/pokedex/id/{pré-evolução}.json`), por forma de partida: Wooper de Paldea → Clodsire só aparece em `regionForms`. */
export interface EvoCost { form: FormKey; candies: number | null; item: string | null; quests: string[] }
export function evolutionCosts(parentJson: unknown, childName: string): EvoCost[] {
  if (!isObj(parentJson)) return [];
  const read = (form: FormKey, list: unknown): EvoCost[] => (Array.isArray(list) ? list : []).filter((e): e is Record<string, unknown> => isObj(e) && typeof e.id === 'string' && flat(e.id) === flat(childName)).map((e) => ({
    form,
    candies: typeof e.candies === 'number' ? e.candies : null,
    item: typeof e.item === 'string' ? e.item : isObj(e.item) && isObj(e.item.names) && typeof e.item.names.English === 'string' ? e.item.names.English : isObj(e.item) && typeof e.item.id === 'string' ? e.item.id : null,
    quests: Array.isArray(e.quests) ? e.quests.map((q) => (isObj(q) && isObj(q.names) && typeof q.names.English === 'string' ? q.names.English : null)).filter((x): x is string => !!x) : [],
  }));
  const all = [...read('', parentJson.evolutions), ...(isObj(parentJson.regionForms) ? Object.values(parentJson.regionForms) : []).flatMap((f) => (isObj(f) ? read(formOf(f.formId), f.evolutions) : []))];
  return all.filter((c, i) => all.findIndex((x) => JSON.stringify(x) === JSON.stringify(c)) === i);
}
