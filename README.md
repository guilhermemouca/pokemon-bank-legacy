# Pokémon Bank Legacy

Aplicação web pessoal para planejar, obter e gerenciar coleções Pokémon HOME, priorizando oportunidades afetadas pelo encerramento do Pokémon Bank.

**Versão:** v0.2.2 (beta) · **Endereço público:** https://guilhermemouca.github.io/pokemon-bank-legacy/ · **Repositório:** https://github.com/guilhermemouca/pokemon-bank-legacy

Ferramenta **não oficial**, sem afiliação com Nintendo, Game Freak ou The Pokémon Company.

## Funcionalidades (v0.2.2)
Origin OT Living Dex · HOME Challenges · Move Dex · Ability Dex · Special Pokémon (categorias, QR de registro, associação de exemplares) · Capture Planner (cruza os cinco módulos; lista pessoal de tarefas) · Pokémon Radio (opcional; trilhas oficiais do YouTube, no cabeçalho ou em outra aba) · Configurações (método, treinador, atalhos, backup, rádio). Sem PWA/offline nesta versão.

## Execução local
Requer Node 22 ou superior (CI usa 24).
```
npm ci
npm run dev        # http://localhost:5173
npm run typecheck && npm test && npm run build
```
Build para subdiretório: `PBL_BASE=/pokemon-bank-legacy/ npm run build`. Navegação por hash (`#/...`), sem fallback 404.

## Privacidade e armazenamento
Sem backend, contas, analytics ou telemetria. O **Pokémon Radio** é opcional: nada é pedido ao YouTube/Google até você clicar nele e aceitar o aviso (cookies e dados técnicos podem ser coletados por eles); pode ser desligado em Configurações. O progresso fica só no IndexedDB do navegador (`pbl-progress`, schemaVersion 3), separado por endereço: **localhost e a versão publicada não compartilham dados**. Limpar os dados do site apaga o progresso; atualizações do aplicativo não. Os sprites são pedidos diretamente ao GitHub (raw.githubusercontent.com), que recebe o IP do navegador.

## Backups
Configurações → **Exportar backup** gera um JSON só com progresso e preferências. Para migrar do ambiente local para o publicado: exporte em localhost e use **Restaurar de arquivo…** no endereço público. Faça backups periódicos e guarde o arquivo fora do navegador.

## Fontes e licenças
Dados derivados da PokéAPI (BSD-3-Clause; revisão em `public/data/v1/manifest.json`). Sprites: PokeAPI/sprites (repositório CC0, porém as imagens são © The Pokémon Company); **não são redistribuídos** por este site, apenas referenciados, com fallback textual. Demais fontes e lacunas: [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md). O código do projeto ainda não tem licença própria declarada. Pokémon e nomes relacionados são marcas dos respectivos titulares.

## Limitações conhecidas
Sem encontros de Gen IX (SV, Z-A); sprites dependem de rede; sem sincronização entre dispositivos; sem PWA; dados do HOME e de transferência seguem as hipóteses/lacunas documentadas em docs/.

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
