import {buildFamilies,breakdown,needNames,sexNeeds} from '../src/domain/families';
import { dexTarget, candidateFits } from '../src/domain/dex-target';
import { ownOtNotes } from '../src/domain/own-ot';
import { groupOf } from '../src/domain/origin-equivalence';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOX_SIZE, REGIONS, UNKNOWN_ORIGIN_SPECIES } from '../src/catalog/boxspec';
import { boxProgress, buildLayout, orphanedKeys, primaryLocation, regionOfSpecies, searchEntries, type FormsIndex, type SpeciesRef } from '../src/domain/boxes';
import { normalizeText } from '../src/data/origins-view';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../public/data/v1/${p}`, import.meta.url), 'utf8'));
const index = read('index.json') as { rows: [number, string, string, number][] };
const species: SpeciesRef[] = index.rows.map(([id, identifier, name]) => ({ id, identifier, name }));
const generationOf = new Map(index.rows.map((r) => [r[0], r[3]]));
const forms = read('forms.json') as FormsIndex;
const layout = buildLayout(species, forms);
const boxesOf = (group: string) => layout.boxes.filter((b) => b.groupId === group);
const filled = (b: { slots: unknown[] }) => b.slots.filter(Boolean).length;

describe('Caixas: estrutura', () => {
  it('toda caixa tem exatamente 30 posições (6×5), preenchidas em ordem; o resto é reservado', () => {
    for (const b of layout.boxes) {
      expect(b.slots).toHaveLength(BOX_SIZE);
      const n = filled(b);
      expect(b.slots.slice(0, n).every(Boolean), b.id).toBe(true);
      expect(b.slots.slice(n).every((s) => s === null), b.id).toBe(true);
    }
    expect(layout.boxes.map((b) => b.index)).toEqual(layout.boxes.map((_, i) => i));
  });

  it('cada região começa em caixa nova, sem aproveitar posições sobrantes', () => {
    for (const r of REGIONS) {
      const first = boxesOf(`${r.id}-dex`)[0]!;
      expect(first.slots[0]!.speciesId).toBe(r.from);
      const last = boxesOf(`${r.id}-dex`).at(-1)!;
      expect(last.slots.filter(Boolean).at(-1)!.speciesId).toBe(r.to);
      // nenhuma caixa mistura regiões nem categorias
      for (const b of boxesOf(`${r.id}-dex`)) for (const e of b.slots) if (e) expect(e.speciesId).toBeGreaterThanOrEqual(r.from), expect(e!.speciesId).toBeLessThanOrEqual(r.to);
    }
  });

  it('preset regional clássico: número de caixas por região e nomes', () => {
    const count = (g: string) => boxesOf(g).length;
    expect(['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'hisui', 'paldea'].map((r) => count(`${r}-dex`))).toEqual([6, 4, 5, 4, 6, 3, 3, 3, 1, 4]);
    const names = layout.boxes.map((b) => b.name);
    for (const n of ['Kanto 1', 'Kanto 6', 'Kanto Females', 'Cap Pikachu', 'Johto 4', 'Johto Females', 'Unown Dex', 'Hoenn 5', 'Hoenn Females', 'Hoenn Alternates', 'Vivillon Patt.', 'Alcremie 1', 'Alcremie 3', 'Unknown Origin']) expect(names, n).toContain(n);
    expect(names.indexOf('Kanto Females')).toBeGreaterThan(names.indexOf('Kanto 6'));
    expect(names.indexOf('Cap Pikachu')).toBeGreaterThan(names.indexOf('Kanto Females'));
    expect(names.indexOf('Unown Dex')).toBeGreaterThan(names.indexOf('Johto Females'));
    expect(names.indexOf('Hoenn Alternates')).toBeGreaterThan(names.indexOf('Hoenn Females'));
    const order = layout.boxes.map((b) => b.region).filter((r, i, a) => i === 0 || r !== a[i - 1]);
    expect(order).toEqual(['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'unknown', 'galar', 'hisui', 'paldea']);
    // Unknown Origin vem imediatamente após a última caixa de Alola e antes da primeira de Galar
    const u = names.indexOf('Unknown Origin');
    expect(layout.boxes[u - 1]!.region).toBe('alola');
    expect(layout.boxes[u + 1]!.region).toBe('galar');
  });

  it('as faixas regionais coincidem com a geração do catálogo; exceções são só as documentadas', () => {
    for (const s of species) {
      const r = regionOfSpecies(s.id);
      if (r === 'unknown') { expect(UNKNOWN_ORIGIN_SPECIES).toContain(s.id); continue; }
      expect(generationOf.get(s.id), s.identifier).toBe(REGIONS.find((x) => x.id === r)!.generation);
    }
    expect(species).toHaveLength(1025);
    const dex = layout.boxes.filter((b) => b.category === 'dex').flatMap((b) => b.slots.filter(e => e?.kind === 'species'));
    expect(dex.length + UNKNOWN_ORIGIN_SPECIES.length).toBe(1025);
    expect(new Set(dex.map((e) => e!.key)).size).toBe(dex.length);
  });

  it('Unknown Origin contém só espécies sem região convencional (Meltan e Melmetal)', () => {
    expect(boxesOf('unknown-origin')[0]!.slots.filter(Boolean).map((e) => e!.speciesIdentifier)).toEqual(['meltan', 'melmetal']);
  });
});

describe('Caixas: formas, variantes e sexo', () => {
  const keys = (g: string) => boxesOf(g).flatMap((b) => b.slots.filter(Boolean).map((e) => e!.key));
  it('formas regionais ficam na região de introdução da forma', () => {
    expect(keys('alola-forms')).toContain('rattata/alola');
    expect(keys('galar-forms')).toContain('meowth/galar');
    expect(keys('galar-forms')).toContain('darmanitan/galar-standard');
    expect(keys('hisui-forms')).toContain('growlithe/hisui');
    expect(keys('paldea-forms')).toEqual(expect.arrayContaining(['wooper/paldea', 'tauros/paldea-combat-breed']));
    expect(keys('kanto-forms')).toEqual([]);
    expect(keys('alola-forms')).not.toContain('pikachu/alola-cap');
  });
  it('coleções com contagens esperadas e forma padrão como alias', () => {
    const count = (g: string) => keys(g).length;
    expect(count('johto-unown')).toBe(28);
    expect(count('kalos-vivillon')).toBe(20);
    expect(count('galar-alcremie')).toBe(63);
    expect(count('kanto-cap-pikachu')).toBe(8);
    expect(boxesOf('galar-alcremie').map((b) => filled(b))).toEqual([30, 30, 3]);
    const unownA = layout.locations.get('unown')!;
    expect(unownA).toHaveLength(2); // caixa regional + Unown Dex
    expect(unownA.filter((l) => l.alias)).toHaveLength(1);
    expect(layout.locations.get('unown/b')).toHaveLength(1);
  });
  it('diferenças de sexo viram entradas independentes na caixa Females da região da espécie', () => {
    expect(keys('kanto-females')).toEqual(expect.arrayContaining(['pikachu/female', 'venusaur/female']));
    expect(keys('johto-females')).toContain('meganium/female');
    expect(keys('kalos-alternates')).toContain('meowstic/female');
    expect(keys('hisui-dex')).toContain('basculegion/female');
    expect(layout.entries.get('pikachu/female')!.key).not.toBe('pikachu');
  });
  it('Mega, Gigantamax e formas só de batalha nunca ocupam posição', () => {
    const forms = [...layout.entries.values()].filter((e) => e.formKey);
    expect(forms.filter((e) => /(^|-)(mega|gmax|primal|totem|zen|eternamax)(-|$)/.test(e.formKey))).toEqual([]);
  });
  it('objetivos são únicos: aliases não criam entrada nem progresso extra', () => {
    const slots = layout.boxes.flatMap((b) => b.slots.filter(Boolean));
    const aliases = slots.filter((e) => e!.alias);
    expect(aliases.length).toBeGreaterThan(0);
    expect(layout.entries.size).toBe(slots.length - aliases.length);
    for (const a of aliases) expect(layout.entries.get(a!.key)!.alias).toBe(false);
  });
});

describe('Caixas: estabilidade e lacunas', () => {
  it('o layout é determinístico e independente da ordem de entrada', () => {
    const shuffled = buildLayout([...species].reverse(), forms);
    const sig = (l: typeof layout) => l.boxes.map((b) => `${b.id}|${b.slots.map((e) => e?.key ?? '-').join(',')}`);
    expect(sig(shuffled)).toEqual(sig(layout));
  });
  it('filtros e alterações de origem não alteram posições (o layout é função só do catálogo)', () => {
    const before = [...layout.locations].map(([k, v]) => `${k}:${v.map((l) => `${l.boxIndex}.${l.slot}`)}`);
    const visible = species.filter((s) => s.name.startsWith('A')); // "filtro": nada do layout depende dele
    expect(visible.length).toBeGreaterThan(0);
    expect([...buildLayout(species, forms).locations].map(([k, v]) => `${k}:${v.map((l) => `${l.boxIndex}.${l.slot}`)}`)).toEqual(before);
  });
  it('adicionar espécie ao fim do catálogo não desloca posições existentes', () => {
    const extra = buildLayout([...species, { id: 1026, identifier: 'novamon', name: 'Novamon' }], forms);
    for (const [k, locs] of layout.locations) expect(extra.locations.get(k)!.map((l) => `${l.boxId}.${l.slot}`)).toEqual(locs.map((l) => `${l.boxId}.${l.slot}`));
  });
  it('lacunas de dados: formas sem classificação são reportadas, nunca presumidas', () => {
    const un = layout.unclassified.map((u) => `${u.speciesIdentifier}/${u.formKey}`);
    expect(un).toContain('floette/eternal');
    expect(un).not.toContain('greninja/battle-bond');
    expect(layout.entries.has('greninja/battle-bond')).toBe(true);
    for (const k of un) expect(layout.entries.has(k)).toBe(false);
    const missing = buildLayout(species, { genderDifferences: [], species: {} });
    expect(missing.boxes.some((b) => b.category === 'females')).toBe(false);
    expect(missing.unclassified).toEqual([]);
  });
  it('localiza espécie por caixa, linha e coluna e a pesquisa encontra a caixa', () => {
    const l = primaryLocation(layout, 'pikachu')!;
    expect([l.boxName, l.row, l.column]).toEqual(['Kanto 1', 5, 1]); // #25 → posição 24 (0-based) = linha 5, coluna 1
    const hit = searchEntries(layout, 'pikachu', normalizeText);
    expect(hit.map((e) => e.key)).toEqual(expect.arrayContaining(['pikachu', 'pikachu/female']));
  });
  it('progresso por caixa usa objetivos únicos', () => {
    const b = layout.boxes[0]!;
    expect(boxProgress(b, (k) => k === 'bulbasaur' || k === 'ivysaur')).toEqual({ done: 2, total: 30 });
    const unown = boxesOf('johto-unown')[0]!;
    expect(boxProgress(unown, () => true)).toEqual({ done: 28, total: 28 });
  });
});

describe('Elegibilidade no HOME e formas por região de introdução (006-B)', () => {
  const placedKeys = new Set(layout.entries.keys());
  const excluded = (k: string) => layout.review.excluded.some((r) => `${r.speciesIdentifier}/${r.formKey}` === k);
  it('formas não armazenáveis ficam fora das caixas e do denominador, mas são preservadas na revisão com motivo', () => {
    for (const k of ['pichu/spiky-eared', 'pikachu/starter', 'eevee/starter', 'pikachu/cosplay', 'arceus/fire', 'genesect/douse', 'silvally/fire', 'kyurem/black', 'necrozma/dusk', 'calyrex/ice', 'dialga/origin', 'ogerpon/wellspring-mask']) {
      expect(placedKeys.has(k), k).toBe(false);
      expect(excluded(k), k).toBe(true);
    }
    const why = Object.fromEntries(layout.review.excluded.map((r) => [`${r.speciesIdentifier}/${r.formKey}`, r.home.status]));
    expect(why['arceus/fire']).toBe('reverts');
    expect(why['kyurem/black']).toBe('combined');
    expect(why['pichu/spiky-eared']).toBe('not-transferable');
    expect(why['castform/sunny']).toBe('temporary');
    expect(why['venusaur/mega']).toBe('temporary');
  });
  it('não exclui todas as formas alternativas de uma espécie: espécies base e formas não bloqueadas permanecem', () => {
    for (const k of ['pikachu', 'eevee', 'pichu', 'arceus', 'silvally', 'kyurem', 'necrozma', 'deoxys/attack', 'rotom/heat', 'oricorio/pom-pom', 'lycanroc/midnight']) expect(placedKeys.has(k), k).toBe(true);
  });
  it('formas de compatibilidade desconhecida ficam só na revisão (incluindo as não classificadas), com status unknown', () => {
    const un = layout.review.unknown.map((r) => `${r.speciesIdentifier}/${r.formKey}`);
    expect(un).toContain('floette/eternal');
    expect(un).not.toContain('greninja/battle-bond');
    expect(layout.entries.has('greninja/battle-bond')).toBe(true);
    expect(layout.review.unknown.every((r) => r.home.status === 'unknown' && !placedKeys.has(`${r.speciesIdentifier}/${r.formKey}`))).toBe(true);
    expect(layout.unclassified.length).toBe(layout.review.unknown.length);
  });
  it('White-Striped Basculin integra Hisui Regional, não Unova Alternates', () => {
    const loc = primaryLocation(layout, 'basculin/white-striped')!;
    expect(loc.boxName).toMatch(/^Hisui Regional/);
    expect(layout.boxes[loc.boxIndex]!.groupId).toBe('hisui-forms');
    expect(boxesOf('unova-alternates').flatMap((b) => b.slots).some((e) => e?.key === 'basculin/white-striped')).toBe(false);
    expect(primaryLocation(layout, 'ursaluna/bloodmoon')!.boxName).toMatch(/^Paldea Alternates/);
  });
  it('nenhuma chave física aparece como objetivo duplicado; alias não conta duas vezes', () => {
    const seen = new Set<string>();
    for (const b of layout.boxes) for (const e of b.slots) if (e && !e.alias) { expect(seen.has(e.key), e.key).toBe(false); seen.add(e.key); }
    expect(seen.size).toBe(layout.entries.size);
  });
  it('posições são estáveis entre reconstruções e objetivos removidos são recuperáveis (nunca descartados)', () => {
    const again = buildLayout(species, forms);
    expect([...again.locations].map(([k, l]) => `${k}@${l[0]!.boxId}:${l[0]!.slot}`)).toEqual([...layout.locations].map(([k, l]) => `${k}@${l[0]!.boxId}:${l[0]!.slot}`));
    // objetivo da v1 (Arceus Fire, antes na caixa) com progresso: órfão listado, não removido
    expect(orphanedKeys(layout, ['bulbasaur', 'arceus/fire', 'pichu/spiky-eared'])).toEqual(['arceus/fire', 'pichu/spiky-eared']);
  });
});

describe('Origem de estreia e organização visual', () => {
  it('cobre os 63 grupos físicos e as posições de referência', () => {
    expect(layout.boxes).toHaveLength(63);
    expect(layout.boxes[39]!.slots[1]?.key).toBe('greninja/battle-bond');
    expect(layout.boxes.some(b=>b.groupId==='galar-factor')).toBe(false);
    const eligible = layout.boxes.flatMap(b => b.slots.filter(e=>e?.gigantamaxEligible));
    expect(eligible).toHaveLength(32);
    expect(eligible.every(e=>e?.kind==='species' && !e.alias)).toBe(true);
    expect(layout.entries.get('venusaur')?.gigantamaxEligible).toBe(true);
    expect(layout.boxes[55]!.name).toBe('Hisui');
    expect(layout.boxes[62]!.name).toBe('Paldea Regional');
  });
  it('audita todas as linhagens com exceções por forma e bebês', () => {
    const expected = { dipplin:'galar',hydrapple:'galar',archaludon:'galar',wyrdeer:'johto-vc',kleavor:'kanto-vc',ursaluna:'johto-vc','ursaluna/bloodmoon':'paldea','unown/exclamation':'kanto-gba','unown/question':'kanto-gba','typhlosion/hisui':'johto-vc','samurott/hisui':'unova-gen5','lilligant/hisui':'unova-gen5','braviary/hisui':'unova-gen5','sliggoo/hisui':'kalos','goodra/hisui':'kalos','avalugg/hisui':'kalos','decidueye/hisui':'alola','mr-rime':'sinnoh-gen4',clodsire:'paldea','mime-jr':'sinnoh-gen4',happiny:'sinnoh-gen4',bonsly:'sinnoh-gen4','pikachu/female':'kanto-vc','deoxys/attack':'hoenn-gen3','wooper/paldea':'paldea','greninja/battle-bond':'alola','basculin/white-striped':'hisui',emolga:'unova-gen5' };
    for (const [key, target] of Object.entries(expected)) expect(dexTarget(layout.entries.get(key)!)).toBe('group:' + target);
    const all = read('index.json').rows;
    for (const [id, key, , , , , flags] of all) {
      let root = all[id-1];
      if (![862,863,864,865,867,902,903,904,980].includes(id)) {
        while (root[4] && all[root[4]-1][3] <= root[3]) root = all[root[4]-1];
      }
      const generation = id === 866 ? 4 : root[3];
      const entry = layout.entries.get(key)!;
      if (id !== 808 && id !== 809) expect(groupOf(dexTarget(entry)).generation, key).toBe(generation);
      if (flags & 6) expect(ownOtNotes(entry, dexTarget(entry)).length, key).toBeGreaterThan(0);
    }
    expect(candidateFits(layout.entries.get('clodsire')!, 'game:gold-vc',null)).toBe(false);
    expect(candidateFits(layout.entries.get('caterpie')!, 'game:red-vc',null)).toBe(true);
  });
});

describe('Famílias · planejamento nacional',()=>{
  const all=read('index.json').rows.map(([id,identifier,name,generationId,evolvesFromId]:[number,string,string,number,number])=>({id,identifier,name,generationId,evolvesFromId}));
  const indexFor=(done='',custom='')=>buildFamilies(all,[...layout.entries.values()],k=>k===done,k=>k===custom?'group:hisui':undefined);
  const ix=indexFor();
  it('cobre todas as caixas sem duplicar aliases e mantém as nove gerações',()=>{
    expect(ix.byKey.size).toBe(layout.entries.size);
    const members=ix.families.flatMap(f=>f.plans.flatMap(p=>p.members));
    expect(members).toHaveLength(layout.entries.size);
    expect(new Set(members.map(m=>m.generation)).size).toBe(9);
    expect(ix.byKey.get('bellossom')).toBe(ix.byKey.get('oddish'));
  });
  it('separa machos, fêmeas e destinos livres e desconta apenas o objetivo obtido',()=>{
    expect(breakdown(ix.counters.get('scyther')!)).toBe('2 ♂ · 2 ♀ · 1 qualquer');
    expect(breakdown(indexFor('scizor/female').counters.get('scyther')!)).toBe('2 ♂ · 1 ♀ · 1 qualquer');
    expect(indexFor('','kleavor').counters.get('scyther')?.count).toBe(4);
    expect(breakdown(ix.counters.get('combee')!)).toBe('1 ♂ · 2 ♀');
    expect(breakdown(ix.counters.get('ralts')!)).toBe('1 ♂ · 3 qualquer');
    expect(breakdown(ix.counters.get('snorunt')!)).toBe('1 ♀ · 2 qualquer');
  });
  it('aponta as evoluções com sexo definido que cada exemplar capturado pode atender',()=>{
    const needs=(key:string,index=ix,wanted:(k:string)=>boolean=()=>true)=>sexNeeds(index,key,wanted).map(m=>m.entry.key);
    expect(needs('ralts')).toEqual(['gallade']);
    expect(needs('kirlia')).toEqual(['gallade']);
    expect(needs('gardevoir')).toEqual([]);
    expect(needs('snorunt')).toEqual(['froslass']);
    expect(needs('combee')).toEqual([]);
    expect(needs('combee/female')).toEqual(['vespiquen']);
    expect(needs('starly')).toEqual(['staravia','staraptor']);
    expect(needs('starly/female')).toEqual(['staravia/female','staraptor/female']);
    expect(needs('starly/female',indexFor('staravia/female'))).toEqual(['staraptor/female']);
    expect(needs('starly/female',ix,k=>k!=='staraptor/female')).toEqual(['staravia/female']);
    expect(needNames(sexNeeds(ix,'budew',()=>true))).toEqual([{name:'Roselia',sexes:['male','female']},{name:'Roserade',sexes:['male','female']}]);
  });
  it('mantém pares regionais independentes mesmo com origem manual idêntica',()=>{
    for(const data of [ix, indexFor('','growlithe')]){
      expect(data.byKey.get('growlithe')?.members.map(m=>m.entry.key)).toEqual(['growlithe','arcanine']);
      expect(data.byKey.get('arcanine/hisui')?.members.map(m=>m.entry.key)).toEqual(['growlithe/hisui','arcanine/hisui']);
      expect(data.byKey.get('arcanine/hisui')?.members.every(m=>m.generation===8)).toBe(true);
      expect(data.counters.has('growlithe')).toBe(false);
      expect(data.counters.has('growlithe/hisui')).toBe(false);
    }
  });
  it('distingue raízes regionais de pré-evoluções realmente compartilhadas',()=>{
    for(const [a,b,c] of [['meowth','meowth/galar','perrserker'],['wooper','wooper/paldea','clodsire'],['sneasel','sneasel/hisui','sneasler'],['zigzagoon','zigzagoon/galar','obstagoon'],['basculin','basculin/white-striped','basculegion'],['darumaka','darumaka/galar','darmanitan/galar-standard']] as const){
      expect(ix.byKey.get(a)).not.toBe(ix.byKey.get(b));
      expect(ix.byKey.get(b)).toBe(ix.byKey.get(c));
    }
    expect(ix.byKey.get('cyndaquil')).toBe(ix.byKey.get('typhlosion/hisui'));
    expect(ix.byKey.get('goomy')).toBe(ix.byKey.get('goodra/hisui'));
    expect(ix.byKey.get('meowth/alola')).not.toBe(ix.byKey.get('meowth/galar'));
  });
  it('atravessa vários estágios e separa origens incompatíveis e formas',()=>{
    expect(ix.counters.get('applin')?.count).toBe(5);
    expect(ix.counters.get('porygon')?.count).toBe(3);
    expect(ix.byKey.get('wooper/paldea')?.plans[0]?.count).toBe(2);
    expect(ix.counters.get('wooper')?.count).toBe(4);
    expect(ix.counters.get('basculin/white-striped')?.count).toBe(3);
    expect(ix.counters.get('teddiursa')?.members.map(m=>m.entry.key)).not.toContain('ursaluna/bloodmoon');
  });
});
