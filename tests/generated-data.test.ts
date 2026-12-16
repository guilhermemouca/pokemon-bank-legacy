import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseCsv } from '../src/importer/csv';
import { normalize } from '../src/importer/normalize';
import { buildFiles, spriteRefs } from '../src/importer/shards';
import type { Tables } from '../src/importer/types';
import { allRules } from '../src/catalog/templates';
import { reconcileWithCatalog } from '../src/progress/rules';
import { catalog } from './helpers';

const OUT = new URL('../public/data/v1/', import.meta.url);
const cache = new Map<string, unknown>();
// Memoizado: os mesmos shards (~12 MB) eram relidos e reanalisados a cada teste.
const read = <T = any>(p: string): T => {
  const key = new URL(p, OUT).href;
  if (!cache.has(key)) cache.set(key, JSON.parse(readFileSync(new URL(p, OUT), 'utf8')));
  return cache.get(key) as T;
};
const sha = (s: string | Uint8Array) => createHash('sha256').update(s).digest('hex');

vi.setConfig({ testTimeout: 30_000 });
const manifest = read('manifest.json');
const core = read('core.json');
const index: { columns: string[]; rows: [number, string, string, number, number, number, number][] } = read('index.json');
const idx = new Map(index.rows.map((r) => [r[1], r]));
const bucket = (id: number) => `s${String(Math.floor((id - 1) / 100)).padStart(2, '0')}`;
const speciesShard = (id: number) => read(`species/${bucket(id)}.json`);
const originRows = (identifier: string) => {
  const id = idx.get(identifier)![0];
  const f = read(`origins/${bucket(id)}.json`);
  const cols: string[] = f.columns;
  return (f.species[identifier] as unknown[][]).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]]))) as Record<string, any>[];
};
const gens = [1, 2, 3, 4, 5, 6, 7, 8];

describe('Manifesto, fonte e licença', () => {
  const source = read<any>('../../../scripts/import/source.json');
  const lock = read<any>('../../../scripts/import/source.lock.json');
  it('registra revisão, hashes das tabelas e atribuição', () => {
    expect(manifest.source.revision).toBe(source.revision);
    expect(lock.revision).toBe(source.revision);
    expect(manifest.source.tables).toEqual(lock.files);
    expect(manifest.source.license).toMatch(/BSD-3-Clause/);
    expect(manifest.notice).toMatch(/Paul Hallett/);
    expect(manifest.notice).toMatch(/NÃO .{0,5}evidência/);
    expect(manifest.source.sprites.license).toMatch(/Pokémon Company/);
  });
  it('hash e tamanho de cada arquivo gerado conferem com o manifesto', () => {
    for (const [p, meta] of Object.entries<any>(manifest.files)) {
      const bytes = readFileSync(new URL(p, OUT));
      expect(bytes.length, p).toBe(meta.bytes);
      expect(sha(bytes), p).toBe(meta.sha256);
    }
  });
  it('não há imagens nem sprites distribuídos; só JSON de dados', () => {
    const files = readdirSync(new URL('../', OUT), { recursive: true });
    expect(files.filter((f) => /\.(png|gif|webp|jpg|svg)$/i.test(f))).toEqual([]);
    const sprites = read('sprites.json');
    expect(sprites.urlTemplate).toContain('{id}');
    expect(sprites.defaultFront.every((n: unknown) => Number.isInteger(n))).toBe(true);
  });
  it('orçamento: índice e núcleo leves; nenhum shard enorme; detalhes fora do carregamento inicial', () => {
    expect(manifest.files['index.json'].gzip + manifest.files['core.json'].gzip).toBeLessThan(30_000);
    for (const [p, m] of Object.entries<any>(manifest.files)) expect(m.bytes, p).toBeLessThan(2_000_000);
    expect(Object.keys(index)).toEqual(['columns', 'rows']);
    expect(JSON.stringify(index.rows[0])).not.toMatch(/encounter|learn/);
  });
});

describe('Integridade referencial dos dados importados', () => {
  const versionGen = new Map<number, number>(core.versions.map((v: any) => [v.id, core.versionGroups.find((g: any) => g.id === v.versionGroupId).generationId]));
  const locations = read('locations.json');
  const areaIds = new Set(locations.areas.map((a: number[]) => a[0]));
  const moveIds = new Set(read('moves.json').rows.map((r: number[]) => r[0]));
  const abilityIds = new Set(read('abilities.json').rows.map((r: number[]) => r[0]));
  const methodIds = new Set(core.encounterMethods.map((m: any) => m.id));
  const condIds = new Set(core.encounterConditionValues.map((m: any) => m.id));
  const learnMethodIds = new Set(core.learnMethods.map((m: any) => String(m.id)));
  const vgIds = new Map<string, number>(core.versionGroups.map((g: any) => [String(g.id), g.generationId]));

  it('núcleo: versões → grupos → gerações', () => {
    expect(core.generations).toHaveLength(9);
    for (const v of core.versions) expect(versionGen.has(v.id)).toBe(true);
    expect(new Set(core.versions.map((v: any) => v.identifier)).size).toBe(core.versions.length);
  });
  it('espécies: índice completo, variedades e formas coerentes, evoluções apontam para espécies reais', () => {
    expect(index.rows).toHaveLength(1025);
    for (const row of index.rows) {
      const s = speciesShard(row[0])[row[0]];
      expect(s, row[1]).toBeDefined();
      expect(s.varieties.filter((v: any) => v.isDefault)).toHaveLength(1);
      expect(s.varieties).toHaveLength(row[5]);
      for (const e of s.evolvesTo) expect(speciesShard(e.to)[e.to].evolvesFrom).toBe(row[0]);
      for (const v of s.varieties) for (const f of v.forms) {
        if (f.kind === 'mega' || f.kind === 'battle-only') expect(f.storable, f.identifier).toBe(false);
        else expect(f.storable, f.identifier).toBe(true);
        for (const [a] of v.abilities) expect(abilityIds.has(a), f.identifier).toBe(true);
      }
    }
  });
  it('encontros: espécies, variedades, versões, áreas, métodos e condições existem; versão pertence à geração do arquivo', () => {
    for (const g of gens) {
      const file = read<Record<string, number[][]>>(`encounters/g${g}.json`);
      for (const [sid, rows] of Object.entries(file)) {
        const varieties = new Set(speciesShard(+sid)[sid].varieties.map((v: any) => v.id));
        for (const [pid, ver, area, method, min, max, chance, conds] of rows as any[]) {
          expect(varieties.has(pid)).toBe(true);
          expect(versionGen.get(ver)).toBe(g);
          expect(areaIds.has(area) && methodIds.has(method)).toBe(true);
          expect(min <= max).toBe(true);
          expect(chance === null || (chance >= 0 && chance <= 100)).toBe(true);
          for (const c of conds) expect(condIds.has(c)).toBe(true);
        }
      }
    }
  });
  it('aprendizagem: variedades, grupos de versões (da geração do arquivo), métodos e movimentos existem', () => {
    for (const g of gens.concat(9)) {
      const file = read<Record<string, any>>(`learnsets/g${g}.json`);
      for (const [pid, byVg] of Object.entries(file)) {
        expect(Number(pid)).toBeGreaterThan(0);
        for (const [vg, byMethod] of Object.entries<any>(byVg)) {
          expect(vgIds.get(vg)).toBe(g);
          for (const [m, list] of Object.entries<any[]>(byMethod)) {
            expect(learnMethodIds.has(m)).toBe(true);
            for (const x of list) expect(moveIds.has(Array.isArray(x) ? x[0] : x)).toBe(true);
          }
        }
      }
    }
  });
  it('candidatos: espécies do índice e regras existentes no catálogo complementar', () => {
    const ruleIds = new Set(allRules(catalog).map((r) => r.id));
    const gamesAndVersions = new Set([...catalog.games.map((x) => x.id), ...core.versions.map((v: any) => `version:${v.identifier}`), 'unknown']);
    for (const row of index.rows) {
      for (const c of originRows(row[1])) {
        for (const h of c.hops) expect(ruleIds.has(h), h).toBe(true);
        expect(gamesAndVersions.has(c.origin), c.origin).toBe(true);
      }
    }
  });
});

describe('Casos de referência (dados reais importados + complementares)', () => {
  const encounters = (identifier: string) => {
    const [id] = idx.get(identifier)!;
    return gens.flatMap((g) => (read<Record<string, any[][]>>(`encounters/g${g}.json`)[id] ?? []).map((r) => ({ g, row: r })));
  };
  const methodName = (id: number) => core.encounterMethods.find((m: any) => m.id === id).identifier as string;

  it('Caterpie: origens alternativas ordenadas, inclusive indireta por Time Capsule', () => {
    const c = originRows('caterpie');
    expect(c.map((x) => x.rank)).toEqual(c.map((_, i) => i + 1));
    expect(c[0]).toMatchObject({ origin: 'game:red-vc', routeStatus: 'rule-backed' });
    const viaCrystal = c.find((x) => x.origin === 'game:red-vc' && x.start === 'game:crystal-vc')!;
    expect(viaCrystal).toMatchObject({ provenance: 'complementary', pathId: 'path:caterpie:red-vc' });
    const indirect = c.find((x) => x.provenance === 'engine-inferred' && x.hops[0]?.startsWith('rule:time-capsule-gen'));
    expect(indirect).toBeDefined();
    expect(indirect!.pendingFacts.length).toBeGreaterThan(0);
    expect(c.some((x) => x.origin === 'game:red' || x.start === 'game:red')).toBe(true); // cartucho aparece, mas...
    expect(c.find((x) => x.start === 'game:red')!.routeStatus).toBe('gap'); // ...sem rota documentada
    expect(encounters('caterpie').some((e) => methodName(e.row[3]) === 'walk')).toBe(true);
  });
  it('Mew: sem encontros convencionais; origens por eventos complementares; marcado mítico', () => {
    const conventional = ['walk', 'surf', 'old-rod', 'good-rod', 'super-rod', 'rock-smash', 'headbutt', 'dark-grass', 'horde'];
    const enc = encounters('mew');
    expect(enc.length).toBeLessThanOrEqual(2);
    expect(enc.filter((e) => conventional.includes(methodName(e.row[3])))).toEqual([]);
    expect(idx.get('mew')![6] & 4).toBe(4);
    const c = originRows('mew');
    expect(c.filter((x) => x.provenance === 'complementary').length).toBeGreaterThanOrEqual(6);
    expect(c.find((x) => x.origin === 'game:red-vc')).toMatchObject({ availability: 'event-ended', bank: 'required' });
  });
  it('Celebi: origem Crystal VC via evento (complementar) com exigência de distribuição/nível pendente', () => {
    const c = originRows('celebi').find((x) => x.pathId === 'path:celebi:crystal-vc')!;
    expect(c).toMatchObject({ origin: 'game:crystal-vc', provenance: 'complementary', bank: 'required' });
    expect(c.hops.at(-1)).toBe('rule:bank-to-home');
  });
  it('Spinda: bloqueios documentados; nenhuma rota "permitida" por BDSP/GO', () => {
    const c = originRows('spinda');
    const blocked = c.filter((x) => x.routeStatus === 'blocked');
    expect(blocked.map((x) => x.origin).sort()).toEqual(['game:brilliant-diamond', 'game:pokemon-go', 'game:shining-pearl']);
    expect(blocked.every((x) => x.verdict === 'denied' && x.availability === 'impossible')).toBe(true);
  });
  it('Battle Bond Greninja: variedade própria, origem desconhecida e rota não verificada', () => {
    const s = speciesShard(658)[658];
    const bb = s.varieties.find((v: any) => v.identifier === 'greninja-battle-bond');
    expect(bb).toMatchObject({ id: 10116 });
    expect(bb.forms[0].storable).toBe(true);
    expect(s.varieties.find((v: any) => v.identifier === 'greninja-ash').forms[0]).toMatchObject({ kind: 'battle-only', storable: false });
    const c = originRows('greninja').find((x) => x.pathId === 'path:greninja-battle-bond:sun')!;
    expect(c).toMatchObject({ origin: 'unknown', routeStatus: 'rule-unverified', verdict: 'unverified' });
  });
  it('evoluções de espécies introduzidas em gerações anteriores: condições e origem herdada (inferida)', () => {
    const eevee = speciesShard(133)[133];
    const toSylveon = eevee.evolvesTo.filter((e: any) => e.to === 700);
    expect(toSylveon.length).toBeGreaterThan(0);
    expect(toSylveon.every((e: any) => e.trigger === 'level-up' && (e.condition.minAffection || e.condition.minHappiness))).toBe(true);
    expect(idx.get('sylveon')![3]).toBe(6);
    const syl = originRows('sylveon');
    const inherited = syl.find((x) => x.acquisition === 'evolution' && x.origin === 'game:red-vc')!;
    expect(inherited).toMatchObject({ viaSpecies: 'eevee', grade: 'inferred', provenance: 'engine-inferred' });
    expect(inherited.notes).toContain('evolution-inherits-origin-inferred');
    // Crobat (Gen II) evolui de Golbat (Gen I) por felicidade
    expect(speciesShard(42)[42].evolvesTo.some((e: any) => e.to === 169 && e.condition.minHappiness)).toBe(true);
  });
  it('probabilidades condicionais: linhas com condição e chance, referenciando valores de condição reais', () => {
    const rows = read<Record<string, any[][]>>('encounters/g2.json');
    const conditional = Object.values(rows).flat().filter((r) => r[7].length > 0 && r[6] !== null && r[6] > 0);
    expect(conditional.length).toBeGreaterThan(0);
    const names = new Map<number, string>(core.encounterConditionValues.map((c: any) => [c.id, c.identifier]));
    expect(conditional.some((r) => r[7].some((c: number) => /^time-/.test(names.get(c)!)))).toBe(true);
  });
  it('existência de movimento/habilidade não implica registro no HOME', () => {
    const moves = read('moves.json');
    expect(moves.columns).not.toContain('registrable');
    expect(read('abilities.json').columns).not.toContain('registrable');
    const assist = moves.rows.find((r: any[]) => r[1] === 'assist');
    expect(assist[0]).toBe(274);
    const learns = Object.values(read<Record<string, any>>('learnsets/g3.json')).some((byVg: any) => Object.values<any>(byVg).some((byM: any) => Object.values<any[]>(byM).some((l) => l.some((x) => (Array.isArray(x) ? x[0] : x) === 274))));
    expect(learns).toBe(true); // aprende...
    expect(catalog.moves.find((m) => m.id === 'move:assist')!.registrable).toMatchObject({ missing: true }); // ...mas registro desconhecido
    const cov = read('coverage.json');
    expect(cov.moves.confirmedRegistrable).toBe(0);
    expect(cov.moves.compatibilityUnknown).toBe(cov.moves.imported - 1);
    expect(cov.abilities.compatibilityUnknown).toBeGreaterThan(300);
  });
  it('ausência de dados de encontro nunca vira impossibilidade', () => {
    for (const row of index.rows) for (const c of originRows(row[1])) {
      if (c.availability === 'impossible') expect(c.provenance).toBe('complementary');
    }
    const none = (read('coverage.json').gaps.speciesWithoutAcquisitionData as string[]);
    expect(none.length).toBeGreaterThan(0);
    for (const id of none) expect(originRows(id)).toEqual([]);
  });
});

describe('Cobertura', () => {
  const cov = read('coverage.json');
  it('números coerentes com os arquivos e coleção marcada como parcial', () => {
    expect(cov.completeness).toBe('partial');
    expect(cov.species.total).toBe(index.rows.length);
    expect(cov.originCandidates.total).toBe(manifest.counts.originCandidates);
    expect(cov.originCandidates.speciesWithoutCandidates).toBe(cov.gaps.speciesWithoutAcquisitionData.length);
    expect(cov.homeRegistration.speciesRegistrationConfirmed).toBe(0);
    expect(cov.forms.storable + cov.forms.transient).toBe(cov.forms.total);
    const md = readFileSync(new URL('../docs/COVERAGE.md', import.meta.url), 'utf8');
    expect(md).toContain('PARCIAL');
    expect(md).toContain(manifest.source.revision.slice(0, 10));
  });
});

describe('Preservação entre importações', () => {
  it('progresso e exceções manuais independem da importação: IDs estáveis por identificador', () => {
    const progress: any = { meta: { schemaVersion: 1, catalogVersion: 'x' }, ownedGames: [], goalLinks: [], registrations: [], personalActions: [], specimens: [],
      goals: [{ id: 'goal:1', module: 'origin-living-dex', kind: 'specimen', subjectId: 'species:caterpie', desiredOriginId: 'game:red-vc', state: 'pending', updatedAt: '2026-12-16T00:00:00Z' }] };
    const before = JSON.stringify(progress);
    const r = reconcileWithCatalog(progress, catalog);
    expect(r.progress).toBe(progress);
    expect(JSON.stringify(r.progress)).toBe(before);
    expect(r.orphans).toEqual([]);
    for (const s of catalog.species) expect(idx.has(s.id.slice(8)), s.id).toBe(true); // IDs complementares = identificadores da PokéAPI importada
    for (const s of catalog.species) expect(idx.get(s.id.slice(8))![0], s.id).toBe(s.pokeapi!.id);
  });
});

const rawDir = new URL('../data-raw/pokeapi-csv/8ad646541e6b13fd4a51734ea7444bfd4da224be/', import.meta.url);
describe.skipIf(!existsSync(new URL('pokemon.csv', rawDir)))('Reprodutibilidade a partir dos CSV brutos', () => {
  it('normalizar os CSV da revisão fixada reproduz exatamente os arquivos importados do manifesto', () => {
    const source = read<any>('../../../scripts/import/source.json');
    const tables: Tables = {};
    for (const name of source.files as string[]) tables[name] = parseCsv(readFileSync(new URL(`${name}.csv`, rawDir), 'utf8'));
    const files = buildFiles(normalize(tables), spriteRefs(JSON.parse(readFileSync(new URL('sprites-pokemon-tree.json', rawDir), 'utf8')), {
      revision: source.sprites.revision, urlTemplate: source.sprites.urlTemplate, license: source.sprites.license,
    }));
    expect(files.size).toBeGreaterThan(30);
    for (const [p, c] of files) expect(manifest.files[p].sha256, p).toBe(sha(c));
  }, 60_000);
});
