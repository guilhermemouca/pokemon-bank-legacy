/** Gera os ícones do PWA (identidade própria: uma caixa de 6×5 posições). Determinístico, sem dependências. Uso: node scripts/make-icons.mjs */
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };

function png(size, maskable) {
  const px = Buffer.alloc(size * size * 4);
  const BG = [31, 58, 95], FG = [226, 234, 245], ACC = [255, 190, 70];
  const pad = maskable ? 0 : size * 0.06, radius = maskable ? 0 : size * 0.22;
  const inner = maskable ? size * 0.2 : size * 0.16; // margem da grade (maskable precisa de zona segura)
  const cols = 6, rows = 5;
  const cw = (size - 2 * inner) / cols, ch = (size - 2 * inner) / rows, dot = Math.min(cw, ch) * 0.32;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    // máscara de canto arredondado
    const dx = Math.max(pad + radius - x - 0.5, x + 0.5 - (size - pad - radius), 0), dy = Math.max(pad + radius - y - 0.5, y + 0.5 - (size - pad - radius), 0);
    const inside = x >= pad && x < size - pad && y >= pad && y < size - pad && dx * dx + dy * dy <= radius * radius;
    if (!inside) { px[i + 3] = 0; continue; }
    let col = BG;
    const gx = (x - inner) / cw, gy = (y - inner) / ch;
    if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
      const cx = inner + (Math.floor(gx) + 0.5) * cw, cy = inner + (Math.floor(gy) + 0.5) * ch;
      if ((x - cx) ** 2 + (y - cy) ** 2 <= dot * dot) col = Math.floor(gx) === 2 && Math.floor(gy) === 2 ? ACC : FG;
    }
    px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
  }
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const out = new URL('../public/icons/', import.meta.url);
writeFileSync(new URL('icon-192.png', out), png(192, false));
writeFileSync(new URL('icon-512.png', out), png(512, false));
writeFileSync(new URL('icon-maskable-512.png', out), png(512, true));
writeFileSync(new URL('apple-touch-icon.png', out), png(180, true));
console.log('ícones gerados');
