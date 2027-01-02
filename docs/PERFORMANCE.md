# PERFORMANCE — Orçamentos, hospedagem, PWA e validação

Valores são **metas projetuais iniciais a validar**, não garantias nem resultados. Nenhuma medição existe ainda. Não relaxar acessibilidade, integridade de dados ou funcionalidades para cumprir métricas artificialmente.

## 1. Orçamentos
| Métrica | Meta | Como medir |
|---|---|---|
| JavaScript inicial | ≤ 200 KB gzip | soma gzip dos chunks de entrada do build (§4.1) |
| Transferência inicial total | ≤ 500 KB | Lighthouse/DevTools, cache frio, perfil móvel (§4.2) |
| LCP | ≤ 2,5 s | Lighthouse (lab); critério oficial é p75 em campo (web.dev) — sem coleta em campo (sem backend), logo **lab** |
| INP | ≤ 200 ms | traço do DevTools/Playwright (lab) |
| CLS | ≤ 0,1 | Lighthouse |
| Resposta visual a filtros locais | ≤ 100 ms | `performance.mark/measure` em teste Playwright com catálogo completo |
| RAM incremental, uso normal | ≤ 100 MB | §4.3 (app − linha de base do navegador) |
| RAM incremental, consulta complexa | ≤ 150 MB | §4.3 |
| CPU ociosa | ≈ 0 % | §4.4 (sem timers, polling ou trabalho contínuo) |
| Cache descartável | ≤ 100 MB (inicial, configurável) | `navigator.storage.estimate()` + índice próprio (DATA_SCHEMA.md §7) |

## 2. Estratégias
- Divisão de código por módulo (rota) e por painel; importações seletivas do React Spectrum S2; *tree shaking*.
- Catálogo em shards estáticos (geração/região), carregados sob demanda; no início, só índice leve (id, nome, dex, geração). Nunca carregar o catálogo inteiro em memória sem necessidade: consultas leem shards sob demanda e os liberam (sem referências retidas).
- Sprites estáticos leves, sob demanda (`loading=lazy`, `decoding=async`, dimensões fixas contra CLS); sem sprites no caminho crítico além do viewport; qualidade/estilo configuráveis.
- Virtualização de grade/lista com acessibilidade preservada (APG; `aria-rowcount/rowindex` quando aplicável; foco gerenciado).
- Atualizar uma entrada re-renderiza só essa entrada: estado normalizado por id, seletores, `memo` justificado por medição.
- Sem polling, sem *timers* recorrentes, sem trabalho em segundo plano; requisições com dedupe em voo e cache versionado.
- Filtros e checklists operam sobre índice local pré-computado e **não dependem da latência da PokéAPI** (a rede só enriquece, de forma assíncrona e opcional).
- Trabalho > 50 ms vai para Web Worker ou é pré-computado em build; processamento em massa só em scripts de build determinísticos.
- Liberação de recursos: cancelar `fetch` com `AbortController` ao desmontar, `URL.revokeObjectURL`, fechar conexões IndexedDB em `versionchange`, remover listeners/observers no desmonte.
- Sem animações gratuitas nem efeitos complexos (respeitar `prefers-reduced-motion`).

## 3. Hospedagem gratuita (GitHub Pages)
- Alvo: `https://<usuario>.github.io/<repo>/` (HTTPS fornecido), sem domínio próprio, servidor, backend ou hospedagem paga. Nada de repositório remoto ou publicação nesta etapa.
- **Subdiretório**: `base` do Vite = `/<repo>/` (configurável por variável de ambiente/flag de build); URLs de assets, manifesto, `start_url`, `scope` e registro do Service Worker **relativos ao base**, nunca `/` absoluto. Roteamento por **hash** (D-010): nenhuma dependência de fallback 404/rewrites.
- Publicação futura via GitHub Actions: fonte "GitHub Actions" em Settings → Pages; fluxo `npm ci` → `npm run build` → artefato `dist` → deploy de Pages (modelo na documentação do Vite). **Não criar o workflow agora**; fixar versões das *actions* por SHA ao criar. Publicar só com autorização.
- **Origem compartilhada**: o `github.io` do usuário é uma origem única para todos os seus repositórios; cotas e *eviction* do navegador valem **por origem** (MDN). Logo: prefixo `pbl-` em todos os bancos IndexedDB e caches, escopo do SW restrito ao subcaminho, e nada de ler/limpar dados de outros prefixos.
- Sem controle de cabeçalhos HTTP no Pages: sem COOP/COEP (inviabiliza `measureUserAgentSpecificMemory`), CSP só via `<meta>` (limitada); cache HTTP do Pages não é configurável → assets com hash no nome e versionamento via SW.
- **Não verificado** (docs.github.com não consultada): limites de tamanho/banda/builds do Pages, e se Pages gratuito exige repositório público (conhecimento geral sugere que sim; confirmar antes de criar o repositório). Código público ≠ dados pessoais: o progresso fica só no navegador do usuário.

## 4. Procedimentos de avaliação (build de produção, reproduzíveis)
Sempre sobre `npm run build` + `npm run preview` (nunca `vite dev`), mesmo `base` do deploy, navegador estável sem extensões, perfil limpo, máquina e versões registradas na tabela §6. Mediana de ≥ 5 execuções; anotar dispersão.

### 4.1 Bundle
Script do projeto (Node, sem dependência nova) lê `dist/` após o build, soma tamanhos brutos e gzip (`zlib`) dos chunks da entrada e dos preloads iniciais, lista os 10 maiores chunks e **falha o build acima de 200 KB gzip** de JS inicial. Para inspeção visual, ferramenta externa pontual (ex.: `npx` sem instalar no projeto) apenas sob demanda e registrada.
### 4.2 Lighthouse e transferência
Lighthouse (DevTools ou CLI via `npx`), perfis **móvel** (padrão, CPU/rede simulados) e **desktop**, cache frio e depois cache quente; relatórios JSON arquivados fora do repositório ou resumidos na tabela. Transferência inicial total = bytes transferidos até *load* + LCP, cache frio. A categoria PWA do Lighthouse foi, ao que se sabe, removida em versões recentes: **verificar a versão usada**; instalabilidade e manifesto checados em DevTools → Application.
### 4.3 Memória (RAM)
Distinguir **três grandezas**: (a) **consumo da aplicação** = heap JS e DOM da aba; (b) **consumo base do navegador** = processo do navegador, GPU, renderer vazio; (c) **armazenamento em disco** = IndexedDB/Cache (`storage.estimate()`), que **não** é RAM.
Método: Chrome/Edge Task Manager (Shift+Esc) e DevTools Memory/Performance Monitor. Linha de base = aba em branco no mesmo perfil. **RAM incremental = (memória da aba do app) − (aba em branco)**, com heap JS reportado à parte. Cenários: **S1** abrir módulo e rolar a grade; **S2** filtros sucessivos com catálogo completo; **S3** sessão longa (≈ 2 h simuladas por script Playwright: navegação entre módulos, alterações de estado, filtros) com *GC* forçado antes de cada leitura — o heap deve estabilizar, sem crescimento monotônico; **S4** consulta complexa (ex.: Move Dex cruzando aprendizado × jogos × origem). Meta ≤ 100 MB em S1–S3 e ≤ 150 MB em S4. Valores variam por navegador/SO; não comparar entre navegadores sem repetir a linha de base.
### 4.4 CPU ociosa
Após carregar e 60 s sem interação: Performance panel sem tarefas longas nem *timers* recorrentes; CPU da aba ≈ 0 % no Task Manager; abas em segundo plano sem trabalho.
### 4.5 Offline e PWA
DevTools → Network → Offline e Playwright `context.setOffline(true)`: cada módulo abre e funciona com os dados baixados; dado ausente exibe aviso explícito. Instalar como PWA (janela independente), atualizar a versão com dados já no armazenamento e verificar que o progresso permanece intacto (teste de regressão obrigatório).
### 4.6 Filtros
Teste Playwright com catálogo completo: do evento de entrada ao próximo *paint* ≤ 100 ms (p95 de 30 repetições).

## 5. Limitações técnicas conhecidas
- Resultados de lab não equivalem a campo (p75 real). Sem backend, não há coleta de campo.
- Persistência de armazenamento (`navigator.storage.persist()`) é um **pedido**; o navegador pode negar. Safari/iOS tem políticas próprias de limpeza de dados de sites; **comportamento exato não verificado** — o backup manual é a salvaguarda.
- Cotas variam por navegador/dispositivo; `storage.estimate()` é aproximado (respostas opacas ocupam mais).
- Progresso fica por navegador/dispositivo; sem sincronização, a única migração entre dispositivos é o backup exportado.

## 6. Registro de medições
| Data | Build | Ambiente (navegador/SO/versão) | JS gzip | Transf. total | LCP | INP | CLS | Filtro | RAM incr. S1–S4 | Notas |
|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-16 | Tarefa 005 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 195,4 KB (7 chunks, bruto 635,9 KB) | não medida | — | — | — | não medido | — | só bundle e dados iniciais (≈23 KB gzip); filtros sentidos fluidos, sem medição formal |
| 2026-12-16 | Tarefa 006 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 191,6 KB (JS inicial; gzip) | não medida | — | — | — | não medido | — | Boxes renderiza só 1–3 caixas (30 células cada); Grid usa renderização progressiva; `forms.json` ≈4 KB gzip sob demanda; chunk OriginLivingDex 42,9 KB gzip |

Dependência nova: registrar custo em KB gzip e justificativa em DECISIONS.md.
| 2026-12-17 | Tarefa 008 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 198,1 KB (JS inicial; gzip) | não medida | — | — | — | — | — | Módulo HOME Challenges em chunks próprios (≈6,8 + 3,9 KB gzip) + catálogo ≈5,3 KB gzip, carregados sob demanda |
| 2026-12-17 | Tarefa 009 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 198,2 KB (JS inicial; gzip) | não medida | — | — | — | — | — | Move Dex em chunks próprios (MoveDex ≈7,4 + MovePanel ≈4,6 + catálogo ≈2,5 KB gzip); `moves.json` ≈10 KB gzip, `pokemon.json` ≈8 KB, `movelearn/mNN.json` ≤ 30 KB gzip por movimento aberto; busca por Pokémon baixa até 9 shards de learnsets (~0,5 MB gzip no total) só ao digitar um nome de espécie |
| 2026-12-17 | Tarefa 010 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 198,4 KB (JS inicial; gzip) | não medida | — | — | — | — | — | Ability Dex em chunks próprios (AbilityDex ≈8,3 + AbilityPanel ≈3,9 + catálogo ≈6,9 KB gzip); `abilities.json` ≈5 KB, `abilitymap.json` ≈14 KB, `speciesbank.json` ≈5 KB gzip, carregados só com o módulo; sem busca em learnsets (índice invertido pré-computado) |
| 2026-12-17 | Tarefa 011 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 199,8 KB (JS inicial; gzip; margem de 0,2 KB) | não medida | — | — | — | — | — | Special Pokémon em chunks próprios (SpecialPokemon ≈5,7 + SpecialPanel + catálogo ≈12,8 KB gzip, 211 objetivos); prefs em módulo mínimo para caber no orçamento; renderização por categorias expansíveis sem virtualização (≤129 linhas por categoria) |
| 2026-12-17 | Tarefa 013 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | 149,1 KB (JS inicial; gzip; antes 199,9) | não medida | — | — | — | — | — | Toast e seletor de tema em chunks sob demanda; Capture Planner ≈18,4 KB gzip em chunk próprio, carregado só na rota |
| 2026-12-17 | Tarefa 014 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | **Rádio desligado:** 151,8 KB (JS inicial; gzip; antes 149,1) + CSS 17,0 KB (antes 15,8) | não medida | — | — | — | — | — | **Rádio ligado e inativo:** + ≈9,2 KB gzip (RadioLauncher + tooltip) carregados após o shell. **Rádio ativado (após clique):** + ≈32,4 KB (RadioPlayer e dependências; `Picker` já carregado pelo seletor de tema) + ≈5,9 KB (catálogo `radio.json`) + IFrame API/vídeo do YouTube (externos, não medidos). Antes do clique: 0 requisições ao YouTube/Google (verificado no navegador) |
| 2026-12-17 | Tarefa 014-B (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | **Rádio desligado:** 154,3 KB (JS inicial; gzip; v0.2.1: 151,8) + CSS 17,0 KB | não medida | — | — | — | — | — | **Ligado e inativo:** + ≈9,8 KB (launcher/tooltip) após o shell. **Ativado:** + ≈32,4 KB (player e dependências) + ≈6,5 KB (catálogo v2). «Ouvir em outra aba» carrega só `catalog`+`external` (≈1–7 KB) e abre o YouTube fora do site. Antes de qualquer clique: 0 requisições ao YouTube |
| 2026-12-17 | Tarefa 015 (`vite build`) | Node 26 / Windows 11; Lighthouse e RAM **não medidos** | **Radio desativado:** 149,3 KB (JS inicial; gzip; v0.2.2: 154,3) + CSS 15,8 KB (antes 17,0) | não medida | — | — | — | — | — | Nenhum chunk do Radio no build. `breeding.json` (≈ 6 KB gzip) só é lido pelo Capture Planner; chunk do Capture Planner 20,5 KB gzip (antes ≈ 18,4); busca de candidatos para objetivos abertos lê shards de aprendizado sob demanda (limite de 150 objetivos por execução). Dados: +1 arquivo (`breeding.json`) e candidatos por reprodução nos shards de origens |
| 2026-12-17 | Tarefa 016 (`vite build`) | Node 26 / Windows 11; navegador do Claude (desktop, localhost) | 149,1 KB (JS inicial; gzip; inalterado) + CSS 15,8 KB | não medida | — | — | — | — | — | **Candidatos do Capture Planner (mesmos 150 movimentos, `scripts/bench/planner.ts`, Node, dados reais):** antes (v0.3.0) carga 354–375 ms + cálculo 115 ms = 469–491 ms, cobertura 95/150; depois carga ≈75 ms + cálculo ≈215 ms = ≈295 ms, cobertura 150/150 (o cálculo ficou mais lento por selecionar o melhor grupo de versões e cobrir todos os objetivos). **Carga de shards no navegador (localhost, `fetch`+`json`, 150 movimentos):** 150 requisições sequenciais = 1213 ms → 7 shards (3 em paralelo) = 25 ms; em rede real o ganho é maior (≈ 1 round-trip por requisição evitada: a execução de ≈10 s observada vinha daí). Plano completo com 150+ objetivos reais não medido no navegador. Chunk do Capture Planner 22,6 KB gzip (antes 20,5). Marcas: 8 PNGs de 64×64 (< 1,3 KB cada) sob demanda |
| 2026-12-17 | Tarefa 017 (`vite build`, v0.9.0) | Node 26 / Windows 11; navegador do Claude (Chromium, localhost, `vite preview`); Lighthouse e RAM incremental **não medidos** | 151,5 KB (JS inicial; gzip; v0.3.1: 149,1) + CSS 16,1 KB | **estimada** por tamanhos gzip do build ≈ 194 KB (JS 151,5 + CSS 16,1 + dados 25 + HTML); transferência real na rede não medida (localhost não comprime) | não medido | — | — | — | heap JS 13,6 MB após o carregamento da Visão geral (não é RAM incremental do navegador) | Carregamento (localhost): DOMContentLoaded 86 ms. Planner (`scripts/bench/planner.ts`, 150 movimentos, dados reais): carga 79 ms + cálculo 235 ms = 314 ms, cobertura 150/150. PWA: SW ativo e controlando a página; grupos offline (download compactado): catálogos ≈114 KB, encontros ≈560 KB; total dos dados ≈1,7 MB gzip. Chunk Settings 23 KB gzip (inclui painel offline). CPU ociosa: sem timers (único listener novo: `visibilitychange` do SW, 1 vez) — não medida no Task Manager |
| 2026-12-19 | v0.16.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,0 KB + CSS 16,1 KB | não medida | — | — | — | — | — | Medição local com `scripts/measure-bundle.mjs`. Histórico de versões sob demanda. |
| 2026-12-19 | v0.17.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,0 KB + CSS 16,2 KB | não medida | — | — | — | não medido | — | Busca e índice local carregados com os módulos das Living Dex. |
| 2026-12-19 | v0.18.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,0 KB + CSS 16,2 KB | não medida | — | — | — | não medido | — | Origin Living Dex 14,9 KB gzip e painel de detalhes 16,6 KB gzip, sob demanda. |
| 2026-12-19 | v0.19.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,2 KB | não medida | — | — | — | não medido | — | Origin Living Dex 15,2 KB gzip e Capture Planner 19,9 KB gzip sob demanda. Minha lista carrega sem consultar o catálogo. |
| 2026-12-19 | v0.20.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,2 KB | não medida | — | — | — | não medido | — | Origin Living Dex 16,1 KB gzip e painel de detalhes 16,8 KB gzip, sob demanda. Nenhuma dependência nova. |
| 2026-12-19 | v0.21.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,3 KB | não medida | — | — | — | não medido | — | Origin Living Dex 16,7 KB gzip e painel de detalhes 17,4 KB gzip, sob demanda. Nenhuma dependência nova. |
| 2026-12-19 | v0.21.1 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,3 KB | não medida | — | — | — | não medido | — | Ajuste visual da Origin Living Dex; Popover de filtros carregado com o módulo. Nenhuma dependência nova. |
| 2026-12-19 | v0.21.2 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,3 KB | não medida | — | — | — | não medido | — | Ajuste do layout para celular da Origin Living Dex. Nenhuma dependência nova. |
| 2026-12-19 | v0.25.2 (build para GitHub Pages) | Node 26 / Windows, Firefox 162 isolado | 153,9 KB + CSS 16,1 KB | não medida | — | — | — | não medido | — | Altura visível simulada em 710, 420 e 800 px. |
| 2026-12-19 | v0.25.1 (build para GitHub Pages) | Node 26 / Windows, Firefox 162 isolado | 153,7 KB + CSS 16,0 KB | não medida | — | — | — | não medido | — | Próximas capturas por geração no painel da coleção. |
| 2026-12-19 | v0.25.0 (build para GitHub Pages) | Node 26 / Windows, Firefox 162 isolado | 153,8 KB + CSS 16,0 KB | não medida | — | — | — | não medido | — | Visão geral, Perfil, navegação e filtro de espécies da Origin Living Dex. |
| 2026-12-19 | v0.24.1 (build para GitHub Pages) | Node 26 / Windows, Firefox 162 isolado | 168,3 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Instruções de instalação no Firefox. |
| 2026-12-19 | v0.24.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 168,0 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Instalação pelo menu e ícones atualizados. |
| 2026-12-19 | v0.23.1 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 167,5 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Navegação e controles móveis no rodapé. |
| 2026-12-19 | v0.23.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Grade de sprites e filtro por horário na vista Por área. |
| 2026-12-19 | v0.22.1 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Vista Por área carregada sob demanda. |
| 2026-12-19 | v0.22.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Faltantes por área carregado ao abrir o diálogo. |
| 2026-12-19 | v0.21.3 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 170,1 KB + CSS 16,4 KB | não medida | — | — | — | não medido | — | Navegação filtrada e controles inferiores no módulo carregado sob demanda. |
| 2026-12-30 | v1.1.0 (build para GitHub Pages) | Node 26 / Windows | 197,3 KB (antes 195,2) + CSS 23,5 KB (antes 22,9) | não medida | — | — | — | não medido | — | Auxiliares e nova navegação. O conteúdo das dicas e as ferramentas das coleções carregam sob demanda. Nenhuma dependência nova. Margem até o limite: 2,7 KB. |
| 2026-12-30 | v1.2.0 (build para GitHub Pages) | Node 26 / Windows, Edge isolado | 196,8 KB + CSS 23,5 KB | não medida | — | — | — | não medido | — | Downloads offline saíram do carregamento inicial (`offline.ts`). "Baixar tudo": 1.852 arquivos em 7 a 24 s (duas medições), com o app local e as imagens pela CDN; 20,7 MB guardados. |
| 2026-12-30 | v1.6.0 (`vite build`) | Node 26 / Windows | 197,9 KB + CSS 21,7 KB | não medida | — | — | — | não medido | — | Estilos alternativos removidos; figuras das telas nos módulos sob demanda. Nenhuma dependência nova. Margem até o limite: 2,1 KB. |
| 2027-01-02 | v1.9.0 (build para GitHub Pages) | Node 26 / Windows; tempos no servidor de desenvolvimento | 197,7 KB + CSS 22,1 KB | não medida | — | — | — | não medido | — | Combos (≈3 KB) e sugestões (≈5 KB) sob demanda; encontros e learnsets só são baixados ao abrir. Abrir Combos com tudo faltando: ≈1,1 s (cálculo ≈240 ms). Nenhuma dependência nova. Margem até o limite: 2,3 KB. |
