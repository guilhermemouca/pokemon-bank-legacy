import { describe, expect, it } from 'vitest';
import { findItems, type FinderItem } from '../src/domain/finder';
import { matchParts, rangeOf } from '../src/domain/list-range';
import { ROUTES } from '../src/app/routes';
import { menuName } from '../src/app/quick-nav';

const dex: FinderItem[] = [['charmander', 'Charmander', 4], ['pikachu', 'Pikachu', 25], ['mewtwo', 'Mewtwo', 150], ['mew', 'Mew', 151], ['tapu-koko', 'Tapu Koko', 785], ['flabebe', 'Flabébé', 669]]
  .map(([key, name, n]) => ({ key: key as string, name: name as string, dex: n as number }));
const names = (q: string, limit = 9) => findItems(dex, q, limit).map((i) => i.name);

describe('Busca global', () => {
  it('encontra a espécie pelo número exato, com ou sem # e zeros', () => {
    expect(names('25')).toEqual(['Pikachu']);
    expect(names('#0151')).toEqual(['Mew']);
    expect(names('15')).toEqual([]);
  });
  it('quem começa com o texto vem antes de quem só o contém', () => {
    expect(names('ko')).toEqual(['Tapu Koko']);
    expect(names('mew')).toEqual(['Mewtwo', 'Mew']);
    expect(names('chu')).toEqual(['Pikachu']);
  });
  it('ignora acentos e maiúsculas e respeita o limite', () => {
    expect(names('FLABEBE')).toEqual(['Flabébé']);
    expect(names('mew', 1)).toEqual(['Mewtwo']);
  });
  it('não lista tudo com campo vazio ou uma letra só', () => {
    expect(names('')).toEqual([]);
    expect(names('m')).toEqual([]);
  });
});

describe('Listas', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('seleciona o intervalo nos dois sentidos, na ordem exibida', () => {
    expect(rangeOf(ids, 'b', 'd')).toEqual(['b', 'c', 'd']);
    expect(rangeOf(ids, 'd', 'b')).toEqual(['b', 'c', 'd']);
  });
  it('sem início visível, só o item tocado; item fora da lista não seleciona nada', () => {
    expect(rangeOf(ids, null, 'c')).toEqual(['c']);
    expect(rangeOf(ids, 'x', 'c')).toEqual(['c']);
    expect(rangeOf(ids, 'a', 'x')).toEqual([]);
  });
  it('destaca o trecho encontrado sem mudar o texto', () => {
    expect(matchParts('Thunder Punch', 'PUN')).toEqual(['Thunder ', 'Pun', 'ch']);
    expect(matchParts('Flabébé', 'bebe')).toEqual(['Fla', 'bébé', '']);
    expect(matchParts('Pound', 'kick')).toBeNull();
    expect(matchParts('Pound', '  ')).toBeNull();
  });
  it('só a tela do GO usa nome curto no menu', () => {
    expect(ROUTES.filter((r) => menuName(r) !== r.title).map(menuName)).toEqual(['GO Living Dex']);
  });
});
