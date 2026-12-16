import { describe, expect, it } from 'vitest';
import { validate } from '../src/schema/core';
import { evidenceSchema } from '../src/catalog/schema';
import { validateCatalog } from '../src/catalog/validate';
import { canonicalize, catalogDigest } from '../src/catalog/canonical';
import { catalog, cloneRaw } from './helpers';

const codes = (raw: unknown) => validateCatalog(raw).issues.map((i) => i.code);

describe('Evidence (invariantes)', () => {
  const ok = (e: unknown) => validate(evidenceSchema, e).ok;
  it('official/corroborated/documented exigem fonte e verifiedAt', () => {
    expect(ok({ grade: 'documented', sources: ['src:a'], verifiedAt: '2026-12-16' })).toBe(true);
    expect(ok({ grade: 'documented', sources: [], verifiedAt: '2026-12-16' })).toBe(false);
    expect(ok({ grade: 'official', sources: ['src:a'] })).toBe(false);
  });
  it('corroborated exige 2 fontes distintas', () => {
    expect(ok({ grade: 'corroborated', sources: ['src:a', 'src:a'], verifiedAt: '2026-12-16' })).toBe(false);
    expect(ok({ grade: 'corroborated', sources: ['src:a', 'src:b'], verifiedAt: '2026-12-16' })).toBe(true);
  });
  it('conflicting exige conflitos; inferred exige a base da dedução; unverified não exige nada', () => {
    expect(ok({ grade: 'conflicting', sources: ['src:a'] })).toBe(false);
    expect(ok({ grade: 'conflicting', sources: ['src:a'], conflicts: [{ sourceId: 'src:a', claim: 'x' }] })).toBe(true);
    expect(ok({ grade: 'inferred', sources: [] })).toBe(false);
    expect(ok({ grade: 'inferred', sources: [], note: 'por exclusão' })).toBe(true);
    expect(ok({ grade: 'unverified', sources: [] })).toBe(true);
  });
});

describe('Catálogo semente', () => {
  it('é válido e pequeno (não é o catálogo completo)', () => {
    expect(catalog.species.length).toBeLessThan(30);
    expect(catalog.manifest.catalogVersion).toBe('seed-0.1.0');
  });
  it('registra dados ausentes explicitamente, sem valor inventado', () => {
    const bb = catalog.abilities.find((a) => a.id === 'ability:battle-bond')!;
    expect(bb.registrable).toMatchObject({ missing: true });
    const viv = catalog.forms.find((f) => f.id === 'form:vivillon:poke-ball')!;
    expect(viv.pokeapi).toBeUndefined();
    const ch = catalog.challenges[0]!;
    expect(ch.officialName).toMatchObject({ missing: true });
    const bbPath = catalog.paths.find((p) => p.id === 'path:greninja-battle-bond:sun')!;
    expect(bbPath.recordedOriginGameId).toBeUndefined();
  });
  it('distingue edições: cartucho, VC, relançamento e demo', () => {
    const ed = (id: string) => catalog.games.find((g) => g.id === id)!.edition;
    expect([ed('game:red'), ed('game:red-vc'), ed('game:firered-switch'), ed('game:sun-moon-demo')])
      .toEqual(['original', 'virtual-console', 'relaunch', 'demo']);
    expect(catalog.games.find((g) => g.id === 'game:crystal-vc')!.variantOf).toBe('game:crystal');
    expect(catalog.games.find((g) => g.id === 'game:firered-switch')!.variantOf).toBe('game:firered');
  });
  it('referências à PokéAPI conferidas (IDs estáveis)', () => {
    const ref = (id: string) => catalog.species.find((s) => s.id === id)!.pokeapi;
    expect(ref('species:caterpie')).toEqual({ resource: 'pokemon-species', id: 10, name: 'caterpie' });
    expect(ref('species:spinda')?.id).toBe(327);
  });
});

describe('Validação do catálogo (casos negativos)', () => {
  it('rejeita chave desconhecida e ID malformado', () => {
    const raw = cloneRaw();
    raw.games![0]!.tipo = 'x';
    raw.species![0]!.id = 'Species:Caterpie';
    expect(codes(raw)).toEqual(expect.arrayContaining(['unknown-key', 'pattern']));
  });
  it('rejeita ID duplicado e prefixo incoerente com o tipo', () => {
    const dup = cloneRaw();
    dup.species![1]!.id = dup.species![0]!.id;
    expect(codes(dup)).toContain('duplicate-id');
    const wrong = cloneRaw();
    wrong.moves![0]!.id = 'ability:assist';
    expect(codes(wrong)).toContain('pattern');
  });
  it('rejeita referência inexistente', () => {
    const raw = cloneRaw();
    raw.paths!.find((p) => p.id === 'path:caterpie:red-vc')!.hopRuleIds.push('rule:inexistente');
    expect(codes(raw)).toContain('dangling-ref');
  });
  it('official exige fonte oficial; corroborated exige publicadores distintos', () => {
    const raw = cloneRaw();
    raw.games![0]!.evidence = { grade: 'official', sources: ['src:bulbapedia-game-of-origin'], verifiedAt: '2026-12-16' };
    raw.games![1]!.evidence = { grade: 'corroborated', sources: ['src:bulbapedia-game-of-origin', 'src:bulbapedia-origin-mark'], verifiedAt: '2026-12-16' };
    expect(codes(raw)).toEqual(expect.arrayContaining(['evidence-official', 'evidence-corroborated']));
  });
  it('rejeita alternativas fora de ordem e rotas descontínuas', () => {
    const raw = cloneRaw();
    raw.paths!.find((p) => p.id === 'path:mew:red-vc')!.rank = 9;
    raw.paths!.find((p) => p.id === 'path:caterpie:red-vc')!.hopRuleIds.reverse();
    expect(codes(raw)).toEqual(expect.arrayContaining(['rank-order', 'route-discontinuous']));
  });
});

describe('Determinismo / preparação para importação', () => {
  it('forma canônica independe da ordem de entidades e de chaves', async () => {
    const raw = cloneRaw();
    for (const k of Object.keys(raw)) if (Array.isArray(raw[k])) raw[k]!.reverse();
    const shuffled = validateCatalog(raw).catalog!;
    expect(canonicalize(shuffled)).toBe(canonicalize(catalog));
    const d1 = await catalogDigest(catalog);
    expect(d1).toMatch(/^[0-9a-f]{64}$/);
    expect(await catalogDigest(shuffled)).toBe(d1);
  });
  it('preserva a ordem semântica das rotas e muda o hash com o conteúdo', async () => {
    const raw = cloneRaw();
    raw.moves![0]!.generation = 9;
    expect(await catalogDigest(validateCatalog(raw).catalog!)).not.toBe(await catalogDigest(catalog));
    expect(catalog.paths.find((p) => p.id === 'path:caterpie:red-vc')!.hopRuleIds[0]).toBe('rule:time-capsule-crystal-vc-to-red-vc');
  });
  it('IDs do seed seguem o padrão estável e legível', () => {
    for (const c of Object.values(catalog).filter(Array.isArray)) for (const e of c as { id: string }[]) expect(e.id).toMatch(/^[a-z]+:[a-z0-9]+([-:][a-z0-9]+)*$/);
  });
});
