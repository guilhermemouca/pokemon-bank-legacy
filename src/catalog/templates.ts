import type { Catalog, RuleTemplate, TransferRule } from './schema';

const slug = (nodeId: string) => nodeId.slice(nodeId.indexOf(':') + 1);

/** Expande modelos em regras concretas: ordem determinística, IDs `rule:<modelo>:<de>-<para>`. */
export function expandRuleTemplates(templates: readonly RuleTemplate[]): TransferRule[] {
  const out: TransferRule[] = [];
  for (const t of [...templates].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    for (const from of t.from) {
      for (const to of t.to) {
        if (from === to) continue;
        const { id: _id, from: _f, to: _t, ...body } = t;
        out.push({ ...body, id: `rule:${slug(t.id)}:${slug(from)}-${slug(to)}`, from, to });
      }
    }
  }
  return out;
}

/** Todas as regras utilizáveis na busca de rotas: explícitas + expandidas. */
export function allRules(c: Catalog): TransferRule[] {
  return [...c.transferRules, ...expandRuleTemplates(c.ruleTemplates)];
}
