/** Gera os ícones do PWA (Pokébola cuja metade de baixo é uma ponte de três arcos). Determinístico, sem dependências. Uso: node scripts/make-icons.mjs */
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };

function png(size, maskable) {
  const px = Buffer.alloc(size * size * 4);
  const ink = [34, 34, 34, 255];
  const white = [255, 255, 255, 255];
  const red = [222, 44, 52, 255];
  const outside = maskable ? [235, 240, 255, 255] : [0, 0, 0, 0];
  const radius = size * (maskable ? 0.39 : 0.48);

  function colorAt(x, y) {
    const distance = Math.hypot(x, y);
    if (distance > 1) return outside;
    if (distance < 0.19) return white;
    if (distance < 0.32 || distance > 0.87 || Math.abs(y) < 0.065) return ink;
    if (y < 0) return red;
    // A faixa é o tabuleiro da ponte; o que não é arco abaixo dela é pilar.
    const arch = (cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + (Math.min(y - cy, 0) / ry) ** 2 < 1;
    return arch(0, 0.8, 0.37, 0.37) || arch(0.69, 0.52, 0.2, 0.33) || arch(-0.69, 0.52, 0.2, 0.33) ? white : ink;
  }

  // Amostragem em subpixels mantém o contorno suave nos ícones pequenos.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const color = colorAt((x + (sx + 0.5) / 4 - size / 2) / radius,
            (y + (sy + 0.5) / 4 - size / 2) / radius);
          for (let channel = 0; channel < 4; channel++) sum[channel] += color[channel];
        }
      }
      const offset = (y * size + x) * 4;
      const covered = sum[3] / 255;
      if (covered) {
        for (let channel = 0; channel < 3; channel++) px[offset + channel] = Math.round(sum[channel] / covered);
        px[offset + 3] = Math.round(sum[3] / 16);
      }
    }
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
