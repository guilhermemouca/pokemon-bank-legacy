import { describe, expect, it } from 'vitest';
import { isLoadError } from '../src/app/ErrorBoundary';
import { SITE_URL } from '../src/app/links';
import { findModules } from '../src/app/quick-nav';
import { ROUTES, parseHash } from '../src/app/routes';
import { cdnUrl, rawUrl } from '../src/domain/mirror';
import html from '../index.html?raw';
import sw from '../public/sw.js?raw';
import manifest from '../public/manifest.webmanifest?raw';

describe('Endereços das imagens', () => {
  const pairs = [
    ['https://raw.githubusercontent.com/PokeAPI/sprites/d7b009d/sprites/pokemon/female/3.png', 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@d7b009d/sprites/pokemon/female/3.png'],
    ['https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_GameCube/master/Named_Boxarts/Pokemon%20Colosseum%20(USA).png', 'https://cdn.jsdelivr.net/gh/libretro-thumbnails/Nintendo_-_GameCube@master/Named_Boxarts/Pokemon%20Colosseum%20(USA).png'],
  ] as const;
  it('ida e volta mantêm repositório, revisão e caminho', () => {
    for (const [raw, cdn] of pairs) { expect(cdnUrl(raw)).toBe(cdn); expect(rawUrl(cdn)).toBe(raw); }
  });
  it('não troca outras origens nem a própria reserva (sem laço)', () => {
    for (const url of ['https://www.nintendo.com/a.png', 'data:image/png;base64,AA', pairs[0][0]]) expect(rawUrl(url)).toBeNull();
    expect(cdnUrl('https://www.nintendo.com/a.png')).toBe('https://www.nintendo.com/a.png');
  });
  it('o Service Worker reaproveita as imagens guardadas pelo endereço antigo', () => {
    const line = /const rawUrl = (.+);/.exec(sw)![1]!;
    const swRaw = new Function(`return ${line}`)() as (u: string) => string;
    for (const [raw, cdn] of pairs) expect(swRaw(cdn)).toBe(raw);
  });
});

describe('Falha de tela', () => {
  it('separa falha de carregamento de defeito', () => {
    expect(isLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/a.js'))).toBe(true);
    expect(isLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isLoadError(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true);
    expect(isLoadError(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true);
    expect(isLoadError(new TypeError("Cannot read properties of undefined (reading 'x')"))).toBe(false);
  });
});

describe('Apresentação pública', () => {
  it('ajuda, privacidade e contato são encontrados pela busca', () => {
    for (const q of ['ajuda', 'privacidade', 'contato', 'créditos']) expect(findModules(ROUTES, q)[0]?.id).toBe('about');
    expect(parseHash('#/about').id).toBe('about');
  });
  it('metadados apontam para o endereço publicado', () => {
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}" />`);
    expect(html).toContain(`content="${SITE_URL}og.png"`);
    expect(html).toMatch(/name="description" content=".{50,160}"/);
  });
  it('página e Service Worker usam a mesma versão do manifesto', () => {
    const v = /manifest\.webmanifest\?v=\d+/;
    expect(sw.match(v)?.[0]).toBe(html.match(v)?.[0]);
    expect(JSON.parse(manifest).shortcuts.every((s: { url: string }) => ROUTES.some((r) => s.url === `./#${r.path}`))).toBe(true);
  });
});
