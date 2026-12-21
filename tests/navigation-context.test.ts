import { expect, it } from 'vitest';
import { guidePosition } from '../src/ui/guide-position';
import { findModules, settingDestination, settingSection } from '../src/app/quick-nav';
import { ROUTES } from '../src/app/routes';

it('mantém a ordem da lista filtrada e respeita os extremos', () => {
  const ids = ['c', 'a', 'b'];
  expect(guidePosition(ids, 'a')).toEqual({label:'2 de 3', previous:'c', next:'b'});
  expect(guidePosition(ids, 'b').next).toBeUndefined();
  expect(guidePosition(ids, 'c').previous).toBeUndefined();
  expect(guidePosition(ids, 'x')).toEqual({label:'Fora do filtro', previous:undefined, next:undefined});
});
it.each([['backup','backup'],['sincronizacao','drive'],['Google Drive','drive'],['offline','offline'],
  ['metodos','methods'],['atalhos','navigation'],['teclado','keyboard'],['espaco','storage'],['sobre','about']])(
  'abre a seção correspondente a %s', (query, section) => {
    expect(findModules(ROUTES, query).some(route => route.id === 'settings')).toBe(true);
    expect(settingSection(settingDestination(query)!.href)).toBe(section);
  });
it('ignora destinos desconhecidos', () => {
  expect(settingSection('#/settings?section=outra')).toBeUndefined();
  expect(settingDestination('')).toBeUndefined();
});
