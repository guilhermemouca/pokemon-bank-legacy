# ROADMAP — Desenvolvimento incremental

Cada fase tem entrada, saída verificável e não inicia sem a anterior concluída, salvo indicação. Escopo detalhado: PRODUCT.md. Alterações de plano entram em DECISIONS.md.

| # | Fase | Saída verificável | Depende de |
|---|---|---|---|
| 1 | Validação das regras de origem e transferência | Regras de ORIGIN_RULES.md com fonte e data; casos Caterpie e Mew resolvidos (confirmado, hipótese ou conflitante); termos de uso das fontes | — |
| 2 | Levantamento das oportunidades afetadas pelo encerramento do Bank | Lista de itens com dependência do Bank (`required/optional/unknown`) e fonte oficial do encerramento | 1 |
| 3 | Modelagem e validação dos dados | Tipos e validadores conforme DATA_SCHEMA.md; migrações IndexedDB; separação progresso × cache (DATA_SCHEMA §7); backup/restauração especificados; testes de invariantes | 1, 2 |
| 4 | Importação automatizada dos catálogos | Scripts determinísticos (PokéAPI + complementar), shards versionados, relatório de lacunas e conflitos | 3 |
| 5 | Estrutura da interface | Projeto Vite/React/TS, shell Spectrum 2 (navegação lateral, painel retrátil, temas), `base` de subdiretório, manifesto + Service Worker (shell offline), roteamento por hash, orçamento de bundle no build | 3 |
| 6 | Origin Living Dex | RF-OLD-01..10, painel contextual, seletor de origens | 4, 5 |
| 7 | HOME Challenges | RF-HC-01..03 | 4, 5 |
| 8 | Move Dex | RF-MV-01..04 | 4, 5 |
| 9 | Ability Dex | RF-AB-01..03 | 4, 5 |
| 10 | Special Pokémon | categorias de PRODUCT.md §1.5 (primeira versão funcional: Tarefa 011, ver DECISIONS) | 4, 5 |
| 11 | Integração, testes e publicação | Funcionalidades transversais (RF-TR), E2E, auditoria de acessibilidade e desempenho, teste offline/PWA, medições de PERFORMANCE.md §4, workflow GitHub Actions + GitHub Pages; publicação só com autorização | 6–10 |

Estado da fase 3 (Tarefa 003): tipos, schemas, regras de domínio, catálogo semente e testes de invariantes implementados (ver DECISIONS D-013–D-016). **Pendentes**: migrações e store IndexedDB, backup/restauração, testes de migração.

Observações:
- Fases 3 e 5 podem avançar em paralelo após a fase 2, desde que não alterem contratos de dados sem registro em DECISIONS.md.
- Fases 7–10 podem ser reordenadas conforme o resultado da fase 2 (prioridade pelo encerramento do Bank).
- Funcionalidades transversais entram incrementalmente desde a fase 6; a fase 11 as consolida.
- Extensões futuras (Ribbons, combinações de Poké Balls) ficam fora deste roadmap.

- Tarefa 004 (importação PokéAPI CSV, candidatos de origem, cobertura): implementada; sem interface. Comandos: `npm run data:fetch`, `npm run data:build [-- --check]`.
- Tarefa 005 (interface e Origin Living Dex): implementada — shell responsivo, tema, rota por hash, persistência IndexedDB, backup/restauração. Demais módulos: "Em breve". Sem PWA/Service Worker. Comandos: `npm run dev`, `npm run build`, `npm run preview`, `node scripts/measure-bundle.mjs`.
- Tarefa 006-B: recuperada e validada na 007 (grupos de origem, guia, métodos, marcas textuais, revisão de formas).
- Futuro (não implementado): presets regionais, National Dex Order, layouts personalizados, importar/exportar layouts, favoritas, nomes/cores de caixas, Shiny/Alpha/Poké Ball, Capture Planner, agrupamento por jogo/local.
- Tarefa 008 (HOME Challenges, primeira versão funcional: 68 desafios, painel, confirmação manual, backups): implementada; ver D-029.
- Tarefa 009 (Move Dex primeira versão + preenchimento reutilizável para Move Dex/HOME Challenges/Ability Dex futura): implementada; ver D-030.
- Tarefa 010 (Ability Dex primeira versão): implementada; ver D-031.
- Tarefa 013 (Capture Planner, v0.2.0, redução do JS inicial): implementada; ver D-032.
- Tarefa 014 (Pokémon Radio, v0.2.1): implementada; ver D-033.
- Tarefa 014-B (Pokémon Radio: cobertura, simplificação e aba externa, v0.2.2): implementada; ver D-034.
- Tarefa 015 (v0.3.0): Radio desativado (`docs/RADIO.md`); reprodução/evoluções no guia; candidatos para objetivos abertos no Capture Planner; ver D-035.
- Tarefa 016 (v0.3.1): reprodução/OT separados por cenário, compatibilidade preliminar de movimentos, Planner em lotes, sprites de formas e símbolos das Origin Marks, seleção múltipla na List e nos HOME Challenges; ver D-036.
- Tarefa 017 (v0.9.0 beta): consolidação — cadeia de evolução e herança no guia, presença por Pokédex regional (PokéAPI), planner com tarefa manual, editor de caixas e presets, visão geral, PWA/offline, backup com prévia e lembrete; ver D-037–D-039 e docs/TASK_017_STATUS.md. Pendências: cobertura de locais SV/Z-A, métodos extras (Pokéwalker, Dream Radar etc.), Web Worker do Planner, revisão ampla de UX, QR codes.
