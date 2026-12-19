/** Baixa e destila o `pokedex.json` do pokemon-go-api (~15 MB descomprimidos) fora da thread principal; devolve só ~1000 pares pequenos. */
import { distillPokedex } from '../../domain/go-dex';

self.onmessage = async (ev: MessageEvent<{ url: string }>) => {
  try {
    const res = await fetch(ev.data.url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`pokemon-go-api respondeu HTTP ${res.status}`);
    (self as unknown as Worker).postMessage({ ok: true, species: distillPokedex(await res.json()) });
  } catch (e) {
    (self as unknown as Worker).postMessage({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
};
