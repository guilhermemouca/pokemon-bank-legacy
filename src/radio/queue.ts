import type { RadioCatalog } from './catalog';

export interface RadioFilter { game?: string | null; gen?: number | null; includeShort?: boolean; /** ids de jogos desabilitados */ disabled?: readonly string[] }

/** Ids de faixas elegíveis (ordem do catálogo). Efeitos/jingles curtos só entram se `includeShort`. */
export function eligibleTracks(c: RadioCatalog, f: RadioFilter): number[] {
  return c.tracks.filter((t) => {
    const g = c.games[t.game]!;
    return (f.game == null || g.id === f.game) && (f.gen == null || g.gen === f.gen) && (f.includeShort || !t.short) && !f.disabled?.includes(g.id);
  }).map((t) => t.id);
}

export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}

/**
 * Lista de reprodução: no modo aleatório percorre TODAS as faixas elegíveis uma vez (sem repetir) antes de reembaralhar;
 * no reinício do ciclo a primeira faixa nunca é a última tocada. Sem estado de reprodução persistido.
 */
export class Playlist {
  private order: number[] = [];
  private pos = 0;
  constructor(private ids: number[], private shuffle: boolean, private rng: () => number = Math.random, start?: number) {
    this.rebuild(start);
  }
  private rebuild(first?: number) {
    const cur = first !== undefined && this.ids.includes(first) ? first : undefined;
    if (this.shuffle) {
      const rest = shuffled(this.ids.filter((x) => x !== cur), this.rng);
      this.order = cur === undefined ? rest : [cur, ...rest];
      this.pos = 0;
    } else {
      this.order = [...this.ids].sort((a, b) => a - b);
      this.pos = cur === undefined ? 0 : this.order.indexOf(cur);
    }
  }
  get size() { return this.order.length; }
  get current(): number | undefined { return this.order[this.pos]; }
  get isShuffled() { return this.shuffle; }
  /** Ids restantes neste ciclo aleatório (para exibição/testes). */
  get remaining() { return this.order.length - this.pos - 1; }
  setShuffle(on: boolean) { if (on !== this.shuffle) { this.shuffle = on; this.rebuild(this.current); } }
  setIds(ids: number[]) { const cur = this.current; this.ids = ids; this.rebuild(cur); }
  jump(id: number): boolean { const i = this.order.indexOf(id); if (i < 0) return false; this.pos = i; return true; }
  /** Avança (e inicia novo ciclo ao esgotar). `skip` pula faixas indisponíveis; devolve `undefined` se nenhuma é tocável. */
  next(skip: (id: number) => boolean = () => false): number | undefined {
    const n = this.order.length;
    for (let tries = 0; tries < n; tries++) {
      if (this.pos + 1 >= n) {
        const last = this.order[this.pos];
        if (this.shuffle) {
          let o = shuffled(this.ids, this.rng);
          if (o.length > 1 && o[0] === last) o = [...o.slice(1), o[0]!];
          this.order = o;
        }
        this.pos = 0;
      } else this.pos++;
      const id = this.order[this.pos]!;
      if (!skip(id)) return id;
    }
    return undefined;
  }
  /** Volta uma faixa dentro do ciclo atual (no início do ciclo permanece na primeira). */
  prev(skip: (id: number) => boolean = () => false): number | undefined {
    for (let p = this.pos - 1; p >= 0; p--) if (!skip(this.order[p]!)) { this.pos = p; return this.order[p]; }
    return this.current;
  }
}
