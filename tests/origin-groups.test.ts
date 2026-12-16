import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeOrigin, groupByFamily, originMatch } from '../src/domain/origin-groups';
import { chanceCell } from '../src/data/origins-view';
import type { Core } from '../src/importer/types';

const core = JSON.parse(readFileSync(new URL('../public/data/v1/core.json', import.meta.url), 'utf8')) as Core;

describe('Grupos de origem (família de jogos)', () => {
  it('distingue original, Virtual Console e relançamento', () => {
    expect(describeOrigin('game:red-vc', core)).toMatchObject({ kind: 'virtual-console', family: 'Red / Blue', generation: 1, groupId: 'red-blue:vc' });
    expect(describeOrigin('version:red', core)).toMatchObject({ kind: 'original', groupId: 'red-blue' });
    expect(describeOrigin('version:firered', core)).toMatchObject({ kind: 'remake', family: 'FireRed / LeafGreen' });
    expect(describeOrigin('version:heartgold', core).kind).toBe('remake');
    expect(describeOrigin('unknown', core).kind).toBe('other');
  });
  it('versões equivalentes ficam no mesmo grupo; anterior/próxima navegam entre grupos', () => {
    const groups = groupByFamily([{ origin: 'version:red' }, { origin: 'version:blue' }, { origin: 'game:red-vc' }, { origin: 'version:gold' }, { origin: 'version:silver' }], core);
    expect(groups.map((g) => [g.id, g.options.length])).toEqual([['red-blue', 2], ['red-blue:vc', 1], ['gold-silver', 2]]);
  });
  it('origem obtida diferente da desejada nunca conta como cumprida', () => {
    expect(originMatch('game:red-vc', 'game:red-vc')).toBe('match');
    expect(originMatch('game:red-vc', 'version:ultra-sun')).toBe('differs');
    expect(originMatch('game:red-vc', undefined)).toBe('undeclared');
    expect(originMatch(undefined, 'game:red-vc')).toBe('unspecified');
  });
  it('chance de encontro só vale para encontros selvagens (presente/único não exibe %)', () => {
    expect(chanceCell({ method: 'Walk', chance: 10 })).toBe('10%');
    expect(chanceCell({ method: 'Walk', chance: null })).toBe('Desconhecida');
    expect(chanceCell({ method: 'Gift', chance: 100 })).toMatch(/Não se aplica/);
  });
});
