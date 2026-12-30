import { describe, expect, it } from 'vitest';
import index from '../public/data/v1/index.json';
import pokemon from '../public/data/v1/pokemon.json';
import { fullCatalog } from '../src/catalog/hc/full';
import { challengeArtist, natureStats, type ArtDex } from '../src/domain/challenge-art';
import { covers } from '../src/ui/gameArt';

const dex: ArtDex = { species: (index.rows as unknown as [number, string, string][]).map(([id, identifier, name]) => ({ id, identifier, name })), pokemon: pokemon.rows as unknown as ArtDex['pokemon'] };
const artist = challengeArtist(dex);
const art = (id: string) => artist(fullCatalog.challenges.find((c) => c.id === `challenge:${id}`)!);
const faces = (id: string) => { const p = art(id).picture; return p.kind === 'faces' ? p.faces.map((f) => f.id) : p.kind; };

describe('Imagem dos HOME Challenges', () => {
  it('mostra os Pokémon citados, na ordem do texto, sem confundir com o título do jogo', () => {
    expect(faces('oras-treecko-line')).toEqual([252, 253, 254]);
    expect(faces('register-eevee-let-s-go-pikachu-eevee')).toEqual([133]);
    expect(art('register-eevee-let-s-go-pikachu-eevee').games).toEqual(['letsgopikachu', 'letsgoeevee']);
    expect(faces('bdsp-dialga')).toEqual([483]);
  });
  it('usa a forma regional ou o sexo citado', () => {
    expect(faces('trade-arcanine-hisuian-arcanine')).toEqual([59, 10230]);
    expect(faces('trade-darmanitan-galarian-darmanitan')).toEqual([555, 10177]);
    expect(faces('trade-male-meowstic-female-meowstic')).toEqual([678, 10025]);
    expect(faces('register-ursaluna-bloodmoon-ursaluna')).toEqual([901, 10272]);
  });
  it('separa títulos parecidos', () => {
    expect(art('bdsp-dialga').games).toEqual(['brilliantdiamond', 'shiningpearl']);
    expect(art('dppt-dialga').games).toEqual(['diamond', 'pearl', 'platinum']);
    expect(art('b2w2-zekrom-kyurem').games).toEqual(['black2', 'white2']);
    expect(art('xy-xerneas').games).toEqual(['x', 'y']);
    expect(art('frlg-switch-lapras').games).toEqual(['fireredswitch', 'leafgreenswitch']);
    expect(art('kanto-vc-pikachu').games).toEqual(['red', 'blue', 'yellow']);
  });
  it('reconhece Poké Balls, tipos e natures', () => {
    expect(art('deposit-pokemon-great-ball').picture).toEqual({ kind: 'ball', item: 'great-ball' });
    expect(art('deposit-pokemon-great-ball-hisui').picture).toEqual({ kind: 'ball', item: 'lagreat-ball' });
    expect(art('register-fairy-type-pokemon').picture).toEqual({ kind: 'type', typeId: 18 });
    expect(art('deposit-10-pokemon-adamant-nature').picture).toEqual({ kind: 'nature', up: 'Atk', down: 'SpA' });
  });
  it('mostra as capas quando a tarefa só cita jogos', () => {
    expect(art('complete-the-paldea-pokedex-scarlet-violet')).toEqual({ picture: { kind: 'games' }, games: ['scarlet', 'violet'] });
    expect(art('bdsp-to-pla').games).toEqual(['brilliantdiamond', 'shiningpearl', 'legendsarceus']);
  });
  it('confere as natures com a PokéAPI', () => {
    expect(natureStats('timid')).toEqual({ up: 'Spe', down: 'Atk' });
    expect(natureStats('sassy')).toEqual({ up: 'SpD', down: 'Spe' });
    expect(natureStats('modest')).toEqual({ up: 'SpA', down: 'Atk' });
    expect(natureStats('lax')).toEqual({ up: 'Def', down: 'SpD' });
    for (const n of ['hardy', 'docile', 'serious', 'bashful', 'quirky']) expect(natureStats(n)).toEqual({ up: null, down: null });
  });
  it('ilustra todos os desafios e só cita capas que existem', () => {
    const generic = fullCatalog.challenges.filter((c) => { const p = artist(c).picture; return p.kind === 'symbol' && p.symbol === 'ball'; }).map((c) => c.id);
    expect(generic).toEqual(['challenge:deposit-pokemon']);
    for (const c of fullCatalog.challenges) for (const g of artist(c).games) expect(covers[g], `${c.id}: ${g}`).toBeTruthy();
  });
});
