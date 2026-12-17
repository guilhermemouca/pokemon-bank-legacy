// Gera src/catalog/radio/radio.json a partir dos capítulos OFICIAIS (descrições dos vídeos do canal oficial Pokémon, copiados em scripts/radio/*.txt).
// Determinístico, sem rede. Uso: node scripts/radio-catalog.mjs [--check]
// Nada é inventado: início = timestamp oficial; fim = início da faixa seguinte (a última termina na duração do vídeo, lida da página oficial do vídeo).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = new URL('./radio/', import.meta.url);
const out = new URL('../src/catalog/radio/radio.json', import.meta.url);
/** Faixas com menos de 30 s (jingles, fanfarras, efeitos) ficam fora do embaralhamento padrão. */
const SHORT_BELOW = 30;
const GAMES = [
  { id: 'rg', file: 'rg.txt', name: 'Red & Green', gen: 1, videoId: 'Q53CDIGPJ58', duration: 3433, lang: 'en', note: 'Títulos em inglês da descrição oficial (45 faixas; as numeradas 8 e 16 conforme a correção oficial).' },
  { id: 'rs', file: 'rs.txt', name: 'Ruby & Sapphire', gen: 3, videoId: 'DzFlPk2UnQg', duration: 6834, lang: 'ja', note: 'A descrição oficial lista os títulos apenas em japonês.' },
  { id: 'frlg', file: 'frlg.txt', name: 'FireRed & LeafGreen', gen: 3, videoId: 'YLzt-WYPqsc', duration: 4994, lang: 'ja', note: 'A descrição oficial lista os títulos apenas em japonês.' },
  { id: 'dp', file: 'dp.txt', name: 'Diamond & Pearl', gen: 4, videoId: 'XDg0T0hsJkc', duration: 8873, lang: 'en', note: 'Títulos em inglês da descrição oficial (149 faixas).' },
];
const secs = (t) => t.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);

export function build() {
  const tracks = [];
  const games = GAMES.map((g, gi) => {
    const rows = readFileSync(new URL(g.file, dir), 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));
    const starts = rows.map((r) => secs(r[0]));
    rows.forEach((r, i) => {
      const start = starts[i], end = i + 1 < rows.length ? starts[i + 1] : g.duration;
      if (!(end > start) || (i > 0 && start <= starts[i - 1])) throw new Error(`${g.id}: timestamps fora de ordem em "${r[1]}"`);
      const title = r[1].replace(/\s+/g, ' ').trim();
      tracks.push(end - start < SHORT_BELOW ? [gi, start, end, title, 1] : [gi, start, end, title]);
    });
    return { id: g.id, name: g.name, gen: g.gen, videoId: g.videoId, duration: g.duration, lang: g.lang, count: rows.length, note: g.note };
  });
  const cov = JSON.parse(readFileSync(new URL('coverage.json', dir), 'utf8'));
  const coverage = cov.items.map((c) => (c.game ? { name: c.name, gen: c.gen, game: c.game, ...(c.note ? { note: c.note } : {}) } : { name: c.name, ...(c.gen ? { gen: c.gen } : {}), ...(c.note ? { note: c.note } : {}) }));
  return { version: 2, verifiedOn: cov.verifiedOn, noSource: cov.noSource, coverage, source: 'Pokémon Game Sound Library — vídeos oficiais do canal Pokémon (descrições/capítulos)', games, tracks };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = JSON.stringify(build()) + '\n';
  if (process.argv.includes('--check')) {
    const cur = readFileSync(out, 'utf8').replace(/\r\n/g, '\n'); // tolera CRLF do checkout (autocrlf)
    if (cur !== text) { console.error('radio.json desatualizado: rode node scripts/radio-catalog.mjs'); process.exit(1); }
    console.log('radio.json íntegro');
  } else { writeFileSync(out, text); console.log('radio.json gerado:', text.length, 'bytes'); }
}
