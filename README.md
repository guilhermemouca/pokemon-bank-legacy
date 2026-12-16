# Pokémon Bank Legacy

Aplicação web pessoal para planejar, obter e gerenciar coleções Pokémon HOME, priorizando oportunidades afetadas pelo encerramento do Pokémon Bank.

**Status:** dados importados (Tarefa 004) e primeira interface (Tarefa 005): Origin Living Dex funcional sobre 1.025 espécies, com progresso local e backup. Demais módulos "em breve". Sem PWA. Comandos: `npm run dev` (http://localhost:5173), `npm run build`, `npm run preview`, `npm test`, `npm run typecheck`.

**Estrutura:** `src/schema` (DSL de validação) · `src/catalog` (schema, validação, forma canônica, `seed/`) · `src/domain` (evidência, transferência, rotas, registro) · `src/progress` (schema e regras do progresso pessoal) · `tests/`. Comandos: `npm test`, `npm run typecheck`.

**Distribuição prevista:** site estático e PWA instalável no GitHub Pages (gratuito, HTTPS, subdiretório), com uso offline e dados pessoais apenas no navegador. Nada foi publicado.

## Documentação
| Arquivo | Conteúdo |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Instruções permanentes do projeto |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Módulos e requisitos funcionais |
| [docs/ORIGIN_RULES.md](docs/ORIGIN_RULES.md) | Origens, transferências, motor de regras, casos de referência |
| [docs/HOME_REGISTRATION.md](docs/HOME_REGISTRATION.md) | Registros do HOME |
| [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md) | Contratos de dados e IndexedDB |
| [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md) | Fontes, verificações e conflitos |
| [docs/DESIGN.md](docs/DESIGN.md) | Diretrizes e critérios de interface (Spectrum 2) |
| [docs/PERFORMANCE.md](docs/PERFORMANCE.md) | Orçamentos, hospedagem, PWA e validação |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Decisões e pendências |
| [docs/REFERENCES.md](docs/REFERENCES.md) | Referências de design, acessibilidade e desenvolvimento |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Desenvolvimento incremental |

Regras por escopo de arquivo: `.claude/rules/` (ui, data, testing, performance).

## Skill local
`react-spectrum-s2` em `.agents/skills/` (link em `.claude/skills/`), registrada em `skills-lock.json`.
