/** Baixa e destila o `pokedex.json` do pokemon-go-api (~15 MB descomprimidos) fora da thread principal; devolve ~1000 pares pequenos + linhas evolutivas por forma. */
import { distillEdges, distillPokedex } from '../../domain/go-dex';

self.onmessage = async (ev: MessageEvent<{ url: string }>) => {
  try {
    const res = await fetch(ev.data.url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`pokemon-go-api respondeu HTTP ${res.status}`);
    const raw: unknown = await res.json();
    (self as unknown as Worker).postMessage({ ok: true, species: distillPokedex(raw), edges: distillEdges(raw) });
  } catch (e) {
    (self as unknown as Worker).postMessage({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
};
