# TASK_017 — Status (v0.9.0 beta)

Spec: docs/TASK_017_SPEC.md. Baseline (v0.3.1): tsc OK · 391 testes OK · data:build --check OK.

| Fase | Estado | Commit | Pendências |
|---|---|---|---|
| 1 Domínio | parcial (concluída o essencial) | ver git log | Cadeia completa de evolução no guia; nota de herança (Everstone/HA/golpes de ovo ≠ origem). Reprodução/OT por cenário e regionais já vinham da v0.3.1 |
| 2 Dados de obtenção | parcial | ver git log | Pokédex regionais da PokéAPI (pokedexes, dex_numbers, version_groups) → presença em jogos de Switch substitui learnsets p/ variedade padrão; 123 espécies sem encontro agora com presença confirmada. Pendente: locais SV/Z-A, eventos, Pokéwalker, Dream Radar etc. (sem fonte estruturada acessível verificada) |
| 3 Capture Planner | parcial | ver git log | Lotes/cancelamento/andamento já vinham da v0.3.1 (sem limite silencioso). Novo: tarefa manual, ocultar concluídas (persistido). Pendente: Web Worker (sem medição que o justifique), sessão por jogo/localização dedicada |
| 4 Editor de caixas | concluída (verificada no navegador isolado: troca por teclado e persistência) | ver git log | Presets Classic/Optimized/National/Custom, criar/excluir/renomear/reordenar, favoritas, cores, mover/trocar/múltiplos, DnD + teclado, desfazer/refazer, exportar/importar layout, restaurar preset, recuperação de objetivos. Pendente: cor/favoritas na navegação de caixas do modo normal |
| 5 Módulos | pendente (só itens colaterais) | — | Não feito: Sketch, Ability Patch/Capsule, eventos de Special Pokémon, ampliação de HOME Challenges, registro Shiny/Alpha/Ball |
| 6 Origin Marks/sprites | pendente (v0.3.1 já trouxe símbolos e sprites de formas) | — | Sem novo trabalho nesta tarefa |
| 7 UX/UI | parcial mínimo | ver git log | Termos internos (motor/shard) traduzidos; editor oculta filtros. Revisão transversal não feita |
| 8 Visão geral | parcial | ver git log | Contagem regressiva/encerrado, contagens por módulo (sem percentual; catálogo parcial), próximas tarefas do Planner. Pendente: correspondência de origem/OT, links filtrados por estatística, dependência direta vs. transferida |
| 9 PWA/offline | concluída (verificada em build de produção local: SW ativo, caches `pbl-*`, download seletivo) | ver git log | Manifest, SW por versão, ícones próprios, atualização controlada, downloads seletivos, limite/limpeza, indicador offline. Não testado: atualização real entre versões (será no deploy), instalação em iOS/Firefox |
| 10 Integridade | parcial (concluída o essencial) | ver git log | Prévia detalhada, data do último backup, lembrete configurável; validação/atomicidade/migração já existiam e têm testes |
| 11 Desempenho/a11y | parcial | ver git log | Medições registradas em PERFORMANCE.md (bundle, planner, DCL, heap). Não medidos: Lighthouse, RAM incremental, CPU ociosa, auditoria completa de a11y |
| 12 Publicação | concluída com ressalva | 086389a | v0.9.0 publicada; Actions OK (58 s); site carrega v0.9.0, manifest/ícones/sw.js 200. **Registro do Service Worker falhou no painel de navegador do Claude** ("unknown error fetching the script", script servido 200 e MIME correto; funciona em localhost). Não verificado no Chrome/Edge reais nem a atualização 0.3.1→0.9.0 |

Ponto de retomada: confirmar SW no Chrome real do usuário; depois fases 5, 6, 7 (pendentes) e fase 2 (eventos/métodos).
