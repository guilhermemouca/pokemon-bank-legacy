import { describe, expect, it } from 'vitest';
import { APP_NAME, ICON_URL, SITE_URL } from '../src/app/links';
import { groupTitles } from '../src/app/nav-groups';
import { ROUTES } from '../src/app/routes';
import { nearest } from '../src/app/useNavOrder';
import { settingDestination } from '../src/app/quick-nav';
import { BACKUP_APP } from '../src/progress/backup';
import { TIPS, goMessage, guideOf, homeMessage, tipsFor } from '../src/domain/assistant';
import html from '../index.html?raw';
import sw from '../public/sw.js?raw';
import manifest from '../public/manifest.webmanifest?raw';

const DAY = 86_400_000;

describe('Nome do site', () => {
  it('é o mesmo na página, no app instalado e no título', () => {
    expect(JSON.parse(manifest)).toMatchObject({ name: APP_NAME, short_name: APP_NAME });
    expect(html).toContain(`<title>${APP_NAME}</title>`);
    expect(html + sw + manifest).not.toContain('Bank Legacy');
  });
  it('endereço e identificador do backup continuam os mesmos, para não perder progresso', () => {
    expect(SITE_URL).toBe('https://guilhermemouca.github.io/pokemon-bank-legacy/');
    expect(BACKUP_APP).toBe('pokemon-bank-legacy');
  });
  it('todos usam a mesma versão do ícone', () => {
    const version = ICON_URL.split('?')[1]!;
    const found = [...(html + sw).matchAll(/icons\/[\w-]+\.png\?(v=\d+)/g)].map((m) => m[1]);
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found)).toEqual(new Set([version]));
  });
});

describe('Auxiliares', () => {
  it('Willow cuida do GO; Brigette, do resto', () => {
    for (const r of ROUTES) expect(guideOf(r.id).id).toBe(r.id === 'go-living-dex' ? 'willow' : 'brigette');
  });
  it('toda tela tem dicas no computador e no celular, e os links abrem telas que existem', () => {
    const paths = ROUTES.map((r) => '#' + r.path);
    for (const r of ROUTES) {
      expect(tipsFor(r.id, true).length, r.id).toBeGreaterThan(0);
      expect(tipsFor(r.id, false).length, r.id).toBeGreaterThan(0);
      for (const t of TIPS[r.id]) if (t.action) expect(paths).toContain(t.action.href.split('?')[0]);
    }
  });
  it('o backup atrasado vem antes do prazo do Bank', () => {
    const m = homeMessage({ nickname: ' Ana ', obtained: 3, backupDue: true, left: DAY });
    expect(m.title).toBe('Oi, Ana!');
    expect(m.text).toContain('backup');
  });
  it('conta o prazo no singular, no plural, no último dia e depois do fim', () => {
    const text = (left: number, obtained = 0) => homeMessage({ obtained, backupDue: false, left }).text;
    expect(text(57 * DAY)).toContain('Faltam 57 dias');
    expect(text(DAY)).toContain('Falta 1 dia ');
    expect(text(DAY / 2)).toContain('menos de 24 horas');
    expect(text(0)).toContain('já encerrou');
    expect(text(DAY, 1)).toContain('1 objetivo obtido ');
  });
  it('o recado do GO segue os dados e se cala sem eles', () => {
    expect(goMessage({ available: 0, missing: 0, now: 0, soon: 0 })).toBeNull();
    expect(goMessage({ available: 9, missing: 0, now: 0, soon: 0 })).toContain('já foi enviado');
    expect(goMessage({ available: 9, missing: 5, now: 1, soon: 2 })).toBe('1 espécie que falta para você está disponível agora e 2 chegam em breve.');
    expect(goMessage({ available: 9, missing: 5, now: 0, soon: 1 })).toContain('1 chega em breve');
  });
  it('a busca leva à opção de esconder as dicas', () => {
    expect(settingDestination('brigette')?.id).toBe('navigation');
    expect(settingDestination('dicas')?.id).toBe('navigation');
  });
});

describe('Navegação', () => {
  it('mostra os grupos na ordem padrão e os esconde se a pessoa misturou as telas', () => {
    expect([...groupTitles(ROUTES).values()]).toEqual(['Início', 'Coleções', 'Planejar', 'Site']);
    expect(groupTitles([ROUTES[2]!, ROUTES[0]!, ...ROUTES.slice(3), ROUTES[1]!]).size).toBe(0);
  });
  it('ao arrastar, acha o item sob o dedo ou o mais próximo, em lista e em grade', () => {
    const box = (left: number, top: number) => ({ left, top, right: left + 100, bottom: top + 40 });
    const grid = [box(0, 0), box(110, 0), box(0, 50), box(110, 50)];
    expect(nearest(grid, 150, 20)).toBe(1);
    expect(nearest(grid, 20, 70)).toBe(2);
    expect(nearest(grid, 400, 400)).toBe(3);
    expect(nearest([box(0, 0), box(0, 50)], 300, 60)).toBe(1);
  });
});
