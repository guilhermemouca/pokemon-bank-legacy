import { expect, it } from 'vitest';
import { ROUTES } from '../src/app/routes';
import { findModules, quickIds, rememberPage } from '../src/app/quick-nav';

it('encontra destinos por função, sem diferenciar acentos ou ordem dos termos', () => {
  expect(findModules(ROUTES, 'areas COLECAO').map(r => r.id)).toEqual(['origin-living-dex']);
  expect(findModules(ROUTES, 'backup')[0]?.id).toBe('settings');
  expect(findModules(ROUTES, 'habilidades')[0]?.id).toBe('ability-dex');
  expect(findModules(ROUTES, 'zzz')).toHaveLength(0);
});
it('mantém dois atalhos válidos sem duplicar o início ou perfil', () => {
  expect(quickIds(undefined)).toEqual(['origin-living-dex', 'capture-planner']);
  expect(quickIds(['overview','settings','settings','profile','bogus'])).toEqual(['settings','origin-living-dex']);
  expect(quickIds(['ability-dex','move-dex','settings'])).toEqual(['ability-dex','move-dex']);
});
it('limita o histórico à tela ativa e às três anteriores, sem repetições', () => {
  expect(rememberPage(['settings','overview','move-dex','profile'], 'ability-dex'))
    .toEqual(['ability-dex','settings','overview','move-dex']);
  expect(rememberPage(['profile','overview','settings'], 'overview')).toEqual(['overview','profile','settings']);
});
