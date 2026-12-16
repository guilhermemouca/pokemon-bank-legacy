import { validate, type Issue } from '../schema/core';
import { catalogSchema, ID_PATTERN, type Catalog, type Source } from './schema';
import { catalogIds } from './ids';

/** Chaves cujos valores (string ou array de strings) são referências a IDs do catálogo. */
const REF_KEYS = new Set([
  'sources', 'sourceId', 'gameId', 'recordedOriginGameId', 'originGameIds', 'from', 'to', 'via', 'viaServiceId',
  'speciesId', 'speciesIds', 'subjectId', 'subjectIds', 'methodId', 'hopRuleIds', 'pathIds', 'registrationRuleIds',
  'viaSubjectId', 'actionId', 'variantOf', 'appliesTo',
]);

function* walk(v: unknown, path: string): Generator<[string, string, unknown]> {
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) yield* walk(v[i], `${path}[${i}]`); return; }
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      yield [path ? `${path}.${k}` : k, k, x];
      yield* walk(x, path ? `${path}.${k}` : k);
    }
  }
}

export function validateCatalog(raw: unknown): { issues: Issue[]; catalog?: Catalog } {
  const r = validate(catalogSchema, raw);
  if (!r.ok) return { issues: r.issues };
  const c = r.value;
  const issues: Issue[] = [];
  const push = (path: string, code: string, message: string) => issues.push({ path, code, message });

  // IDs únicos e prefixo coerente com o tipo da coleção.
  const prefixes: Record<string, string> = {
    sources: 'src', games: 'game', services: 'service', species: 'species', forms: 'form', abilities: 'ability',
    moves: 'move', methods: 'method', transferRules: 'rule', ruleTemplates: 'ruletpl', paths: 'path', registrationRules: 'regrule',
    challenges: 'challenge', actions: 'action', specials: 'special',
  };
  const seen = new Set<string>();
  for (const [coll, prefix] of Object.entries(prefixes)) {
    (c as unknown as Record<string, { id: string }[]>)[coll]!.forEach((e, i) => {
      if (!e.id.startsWith(`${prefix}:`)) push(`${coll}[${i}].id`, 'id-prefix', `esperado prefixo ${prefix}:`);
      if (seen.has(e.id)) push(`${coll}[${i}].id`, 'duplicate-id', `id duplicado: ${e.id}`);
      seen.add(e.id);
    });
  }

  // Integridade referencial.
  const ids = catalogIds(c);
  for (const [path, key, value] of walk(c, '')) {
    if (!REF_KEYS.has(key)) continue;
    const refs = Array.isArray(value) ? value : [value];
    for (const ref of refs) {
      if (typeof ref === 'string' && ID_PATTERN.test(ref) && !ids.has(ref)) push(path, 'dangling-ref', `referência inexistente: ${ref}`);
    }
  }

  // Evidência × registro de fontes.
  const sources = new Map<string, Source>(c.sources.map((s) => [s.id, s]));
  for (const [path, , value] of walk(c, '')) {
    const e = value as { grade?: string; sources?: string[] } | null;
    if (!e || typeof e !== 'object' || !('grade' in e) || !Array.isArray(e.sources)) continue;
    const list = e.sources.map((id) => sources.get(id)).filter((s): s is Source => !!s);
    if (e.grade === 'official' && !list.some((s) => s.kind === 'official')) {
      push(path, 'evidence-official', 'grade official exige ao menos uma fonte de kind official');
    }
    if (e.grade === 'corroborated' && new Set(list.map((s) => s.publisher)).size < 2) {
      push(path, 'evidence-corroborated', 'grade corroborated exige fontes de ao menos 2 publicadores distintos');
    }
  }

  // Rotas: nós, continuidade, ordem das alternativas.
  const nodes = new Set([...c.games.map((g) => g.id), ...c.services.map((s) => s.id)]);
  c.transferRules.forEach((r2, i) => {
    for (const k of ['from', 'to'] as const) if (!nodes.has(r2[k])) push(`transferRules[${i}].${k}`, 'not-a-node', 'deve ser jogo ou serviço');
  });
  c.ruleTemplates.forEach((t, i) => {
    for (const k of ['from', 'to'] as const) t[k].forEach((n, j) => { if (!nodes.has(n)) push(`ruleTemplates[${i}].${k}[${j}]`, 'not-a-node', 'deve ser jogo ou serviço'); });
  });
  const rules = new Map(c.transferRules.map((x) => [x.id, x]));
  const methods = new Map(c.methods.map((m) => [m.id, m]));
  const bySubject = new Map<string, number[]>();
  c.paths.forEach((p, i) => {
    bySubject.set(p.subjectId, [...(bySubject.get(p.subjectId) ?? []), p.rank]);
    const m = p.methodId ? methods.get(p.methodId) : undefined;
    if (m && m.subjectId !== p.subjectId) push(`paths[${i}].methodId`, 'method-subject', 'método de outro sujeito');
    const hops = p.hopRuleIds.map((id) => rules.get(id));
    if (hops[0] && m && hops[0].from !== m.gameId) push(`paths[${i}].hopRuleIds`, 'route-start', 'primeiro salto deve partir do jogo do método');
    for (let h = 1; h < hops.length; h++) {
      if (hops[h] && hops[h - 1] && hops[h]!.from !== hops[h - 1]!.to) push(`paths[${i}].hopRuleIds[${h}]`, 'route-discontinuous', 'salto não continua o anterior');
    }
  });
  for (const [subject, ranks] of bySubject) {
    const sorted = [...ranks].sort((a, b) => a - b);
    if (sorted.some((r2, i) => r2 !== i + 1)) push(`paths(${subject})`, 'rank-order', 'ranks devem ser únicos e contíguos a partir de 1');
  }
  return { issues, catalog: issues.length ? undefined : c };
}
