/**
 * Mini DSL de schemas: sem dependências, determinístico, com inferência de tipos.
 * Fonte única de verdade: o tipo TypeScript é inferido do schema (`Infer<S>`).
 * Objetos são estritos: chaves desconhecidas geram issue (detecta typos em importações).
 */

export interface Issue {
  path: string;
  code: string;
  message: string;
}

export interface Schema<T> {
  /** Só para inferência de tipo; nunca lido em runtime. */
  readonly _type?: T;
  check(value: unknown, path: string, out: Issue[]): void;
}

export type Infer<S> = S extends Schema<infer T> ? T : never;

const issue = (out: Issue[], path: string, code: string, message: string): void => {
  out.push({ path, code, message });
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function str(opts: { pattern?: RegExp; min?: number } = {}): Schema<string> {
  return {
    check(v, path, out) {
      if (typeof v !== 'string') return issue(out, path, 'type', 'esperado string');
      if (opts.min !== undefined && v.length < opts.min) {
        issue(out, path, 'too-short', `mínimo de ${opts.min} caractere(s)`);
      }
      if (opts.pattern && !opts.pattern.test(v)) {
        issue(out, path, 'pattern', `formato inválido (${opts.pattern})`);
      }
    },
  };
}

export function num(opts: { int?: boolean; min?: number; max?: number } = {}): Schema<number> {
  return {
    check(v, path, out) {
      if (typeof v !== 'number' || !Number.isFinite(v)) return issue(out, path, 'type', 'esperado número');
      if (opts.int && !Number.isInteger(v)) issue(out, path, 'int', 'esperado inteiro');
      if (opts.min !== undefined && v < opts.min) issue(out, path, 'min', `mínimo ${opts.min}`);
      if (opts.max !== undefined && v > opts.max) issue(out, path, 'max', `máximo ${opts.max}`);
    },
  };
}

export function bool(): Schema<boolean> {
  return {
    check(v, path, out) {
      if (typeof v !== 'boolean') issue(out, path, 'type', 'esperado booleano');
    },
  };
}

export function lit<const V extends readonly (string | number | boolean)[]>(
  ...values: V
): Schema<V[number]> & { readonly values: V } {
  return {
    values,
    check(v, path, out) {
      if (!values.includes(v as V[number])) {
        issue(out, path, 'enum', `valor fora do conjunto: ${values.map(String).join(' | ')}`);
      }
    },
  };
}

export function arr<T>(item: Schema<T>, opts: { min?: number } = {}): Schema<T[]> {
  return {
    check(v, path, out) {
      if (!Array.isArray(v)) return issue(out, path, 'type', 'esperado array');
      if (opts.min !== undefined && v.length < opts.min) {
        issue(out, path, 'too-short', `mínimo de ${opts.min} item(ns)`);
      }
      v.forEach((x, i) => item.check(x, `${path}[${i}]`, out));
    },
  };
}

export function record<T>(item: Schema<T>): Schema<Record<string, T>> {
  return {
    check(v, path, out) {
      if (!isRecord(v)) return issue(out, path, 'type', 'esperado objeto');
      for (const [k, x] of Object.entries(v)) item.check(x, `${path}.${k}`, out);
    },
  };
}

export type OptionalSchema<T> = Schema<T | undefined> & { readonly optional: true; readonly inner: Schema<T> };

/** Chave opcional (ausente é válido; `undefined` explícito também). `null` não é aceito. */
export function opt<T>(inner: Schema<T>): OptionalSchema<T> {
  return {
    optional: true,
    inner,
    check(v, path, out) {
      if (v !== undefined) inner.check(v, path, out);
    },
  };
}

/** Aceita `null` além do tipo interno. */
export function nullable<T>(inner: Schema<T>): Schema<T | null> {
  return {
    check(v, path, out) {
      if (v !== null) inner.check(v, path, out);
    },
  };
}

type Shape = Record<string, Schema<unknown>>;
type OptKeys<S extends Shape> = { [K in keyof S]: S[K] extends OptionalSchema<unknown> ? K : never }[keyof S];
type ReqKeys<S extends Shape> = Exclude<keyof S, OptKeys<S>>;
type Flatten<T> = { [K in keyof T]: T[K] };
export type ObjOut<S extends Shape> = Flatten<
  { [K in ReqKeys<S>]: Infer<S[K]> } & { [K in OptKeys<S>]?: Exclude<Infer<S[K]>, undefined> }
>;

export interface ObjSchema<S extends Shape> extends Schema<ObjOut<S>> {
  readonly shape: S;
}

export function obj<S extends Shape>(shape: S): ObjSchema<S> {
  return {
    shape,
    check(v, path, out) {
      if (!isRecord(v)) return issue(out, path, 'type', 'esperado objeto');
      for (const [k, s] of Object.entries(shape)) {
        const here = path ? `${path}.${k}` : k;
        if (!(k in v) || v[k] === undefined) {
          if (!(s as { optional?: boolean }).optional) issue(out, here, 'required', 'campo obrigatório ausente');
          continue;
        }
        s.check(v[k], here, out);
      }
      for (const k of Object.keys(v)) {
        if (!(k in shape)) issue(out, path ? `${path}.${k}` : k, 'unknown-key', 'chave desconhecida');
      }
    },
  };
}

/** União discriminada por `tag`; cada variante deve ser `obj` com `lit` na chave `tag`. */
export function tagged<const Tag extends string, V extends ObjSchema<Shape>[]>(
  tag: Tag,
  variants: V,
): Schema<Infer<V[number]>> {
  const byValue = new Map<unknown, ObjSchema<Shape>>();
  for (const variant of variants) {
    const t = variant.shape[tag] as unknown as { values?: readonly unknown[] };
    for (const value of t.values ?? []) byValue.set(value, variant);
  }
  return {
    check(v, path, out) {
      if (!isRecord(v)) return issue(out, path, 'type', 'esperado objeto');
      const variant = byValue.get(v[tag]);
      if (!variant) {
        const here = path ? `${path}.${tag}` : tag;
        return issue(out, here, 'enum', `discriminador inválido: ${[...byValue.keys()].map(String).join(' | ')}`);
      }
      variant.check(v, path, out);
    },
  };
}

/** Invariante entre campos; roda somente se o schema base passou sem issues. */
export function refine<T>(
  base: Schema<T>,
  fn: (value: T, path: string, out: Issue[]) => void,
): Schema<T> {
  return {
    check(v, path, out) {
      const before = out.length;
      base.check(v, path, out);
      if (out.length === before) fn(v as T, path, out);
    },
  };
}

export function validate<T>(schema: Schema<T>, value: unknown): { ok: true; value: T } | { ok: false; issues: Issue[] } {
  const issues: Issue[] = [];
  schema.check(value, '', issues);
  return issues.length === 0 ? { ok: true, value: value as T } : { ok: false, issues };
}

/** Referência tardia, para estruturas recursivas (o tipo deve ser declarado manualmente). */
export function lazy<T>(get: () => Schema<T>): Schema<T> {
  return { check: (v, path, out) => get().check(v, path, out) };
}
