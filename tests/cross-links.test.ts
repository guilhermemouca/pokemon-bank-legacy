import { describe, expect, it } from 'vitest';
import sp from '../src/catalog/sp/special.json';
import core from '../public/data/v1/core.json';
import { parseSpCatalog } from '../src/catalog/sp';
import { parseHcCatalog } from '../src/catalog/hc';
import { fullCatalog } from '../src/catalog/hc/full';
import index from '../public/data/v1/index.json';
import { HC_PAIRS, buildPairs, dismissKey, suggestionsOf, type Marks } from '../src/domain/cross-links';

const entries = parseSpCatalog(sp).entries;
const hc = new Map(parseHcCatalog(fullCatalog).challenges.map((c) => [c.id, c]));
const ids: Record<number, string> = { 25: 'pikachu', 245: 'suicune', 570: 'zorua', 658: 'greninja' };
const pairs = buildPairs(entries, (d) => ids[d] ?? `dex-${d}`);
const none: Marks = { special: () => false, old: () => ({ obtained: false }), hc: () => false, ability: () => false };
const run = (m: Partial<Marks>, dismissed = new Set<string>()) => suggestionsOf(pairs, { ...none, ...m }, dismissed).map((s) => `${s.target}<${s.source}`);

describe('vínculos entre módulos', () => {
  it('todo par de HOME Challenge existe e coincide em espécie e origem', () => {
    for (const [special, challenge, origins] of HC_PAIRS) {
      const e = entries.find((x) => x.id === special)!;
      const c = hc.get(challenge)!;
      expect(e, special).toBeDefined();
      expect(c?.requirement, challenge).toMatchObject({ kind: 'registered', originGameIds: origins });
    }
  });
  it('Battle Bond Greninja: a Living Dex sugere o Special e vice-versa, sem marcar', () => {
    const got = run({ old: (k) => ({ obtained: k === 'greninja/battle-bond' }) });
    expect(got).toEqual(['sp:battle-bond-greninja<old:greninja/battle-bond']);
    expect(run({ special: (id) => id === 'battle-bond-greninja' })).toEqual(['ab:battle-bond<sp:battle-bond-greninja', 'old:greninja/battle-bond<sp:battle-bond-greninja']);
  });
  it('Suicune: HOME Challenge e Living Dex com origem de Johto', () => {
    expect(run({ hc: (id) => id === 'challenge:johto-vc-suicune' })).toEqual(['sp:video-johto-suicune<hc:challenge:johto-vc-suicune']);
    expect(run({ old: (k) => ({ obtained: k === 'suicune', origin: 'game:crystal-vc' }) })).toContain('sp:video-johto-suicune<old:suicune');
    expect(run({ old: (k) => ({ obtained: k === 'suicune' }) })).toEqual([]);
  });
  it('OT próprio não serve a um objetivo de OT fixo; recusa e marcação encerram a sugestão', () => {
    const own = run({ old: (k) => ({ obtained: k === 'zorua', origin: 'game:black-2', otKind: 'own' }) });
    expect(own).not.toContain('sp:ns-zorua<old:zorua');
    const hcOn = { hc: (id: string) => id === 'challenge:johto-vc-suicune' };
    expect(run(hcOn, new Set([dismissKey({ target: 'sp:video-johto-suicune', source: 'hc:challenge:johto-vc-suicune' })]))).toEqual([]);
    expect(run({ ...hcOn, special: (id) => id === 'video-johto-suicune' })).toEqual(['old:suicune<sp:video-johto-suicune']);
  });
  it('formas temporárias e registros de Pokédex nunca são vinculados', () => {
    expect(pairs.filter((p) => p.entry.kind !== 'physical')).toEqual([]);
  });
});
