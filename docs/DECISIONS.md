# DECISIONS — Registro de decisões

Formato: ID, data, decisão, motivo, consequências. Decisões novas entram no fim da seção.

## Decisões

### D-001 — Stack (2026-12-16)
React + TypeScript + Vite; React Spectrum S2 como único design system; IndexedDB para dados pessoais; hospedagem estática (GitHub Pages); Vitest e Playwright como candidatos de teste.
Motivo: requisitos do CLAUDE.md e da Tarefa 001. Excluídos sem necessidade comprovada: backend, Next.js, Redux, Tailwind.
Consequência: `base` do Vite configurável para subcaminho do GitHub Pages; roteamento compatível com hospedagem estática (hash ou fallback 404).

### D-002 — Separação de camadas (2026-12-16)
Interface / domínio (motor de regras) / catálogo / progresso pessoal em módulos distintos; catálogo imutável e versionado, progresso referencia IDs. Ver DATA_SCHEMA.md.

### D-003 — Sem módulos Living Dex convencional e Origin Mark Living Dex (2026-12-16)
Origin Living Dex é o único módulo de coleção por espécie/forma.

### D-004 — Evidência explícita (2026-12-16)
Todo fato do catálogo complementar carrega `status` (confirmed/hypothesis/missing/conflicting), fontes e data. Regras de transferência sem verificação resultam em `nao-verificado`, nunca `permitido`.

### D-005 — Skill React Spectrum S2 instalada localmente (2026-12-16)
Instalada via `npx skills add https://react-spectrum.adobe.com --skill react-spectrum-s2` em `.agents/skills/react-spectrum-s2`, com link em `.claude/skills/`; hash em `skills-lock.json`. Nada fora do projeto foi alterado.
Observação: o `.claude/skills/react-spectrum-s2` é um link simbólico com caminho absoluto; pode precisar ser recriado se o projeto for movido.

### D-006 — Orçamentos de desempenho (2026-12-16)
Adotados como orçamentos iniciais a validar (PERFORMANCE.md).

### D-007 — Regras com escopo e repositório local (2026-12-16)
Regras específicas em `.claude/rules/*.md` com `paths`, sem duplicar o CLAUDE.md; roadmap em ROADMAP.md; referências em REFERENCES.md. Repositório Git inicializado apenas localmente, sem remoto, sem commits e sem push.

### D-008 — Regras documentais de origem/transferência (2026-12-16)
Tarefa 002 registrou regras R-ORG/R-TC/R-PT em ORIGIN_RULES.md com evidência classificada (C-oficial, C-sec, H, P). Regras baseadas em uma única fonte comunitária permanecem **hipótese** (não executáveis pelo motor, per D-004). Data oficial do fim do Bank: 2027-02-25 19:00 PST. Evolução preservando origem é inferência (H) até 2ª fonte. Sem código nem catálogos importados.

### D-009 — Hospedagem gratuita em GitHub Pages (2026-12-16)
`https://<usuario>.github.io/<repo>/` com HTTPS; sem domínio próprio, servidor, backend ou pago. Build com `base` de subdiretório; publicação futura por GitHub Actions (workflow **não** criado). Nenhum repositório remoto criado e nada publicado nesta etapa.
Consequências: origem `github.io` compartilhada → prefixo `pbl-` e escopo do SW restrito; sem cabeçalhos HTTP customizáveis (sem COOP/COEP). Pendente: confirmar limites e exigência de repositório público (docs.github.com não consultada).

### D-010 — PWA instalável, sem wrappers (2026-12-16)
Website convencional **e** PWA (Web App Manifest + Service Worker, `display: standalone`), sem Electron, Tauri ou wrappers; sem Node.js/servidor após publicação. **Roteamento por hash** (resolve a pendência de roteamento de D-001). Caminhos relativos ao `base`. Atualização do SW com confirmação do usuário.

### D-011 — Offline e separação progresso × cache (2026-12-16)
Três classes de armazenamento (A progresso, B pacotes offline, C cache descartável) em DATA_SCHEMA.md §7. Progresso em IndexedDB `pbl-progress` nunca é tocado por SW, atualização, migração ou limpeza de cache. Cache descartável limitado a 100 MB (configurável), LRU. Download seletivo; `storage.persist()` solicitado quando suportado; backup/restauração manuais como salvaguarda; sem sincronização nem autenticação.

### D-012 — Eficiência de recursos e orçamentos ampliados (2026-12-16)
PERFORMANCE.md passa a incluir RAM incremental (≤ 100 MB; ≤ 150 MB em consulta complexa), CPU ociosa ≈ 0, cache 100 MB, e procedimentos reproduzíveis sobre build de produção (bundle por script próprio, Lighthouse, Task Manager/DevTools). Distinção entre RAM da app, base do navegador e disco. Medição de campo descartada (sem backend). Metas, não garantias; D-006 mantida.

### D-013 — Três eixos e veredito do motor (2026-12-16)
Evidência (`official|corroborated|documented|inferred|unverified|conflicting`), disponibilidade (`Availability` + `asOf`) e impacto do Bank (`BankDependency` por salto, `BankEndStatus` calculado) são independentes. O motor devolve `allowed|denied|unverified` + `chainGrade` (elo mais fraco). `documented` (1 fonte) basta para `allowed`, com a evidência visível; `inferred|unverified|conflicting` ⇒ `unverified`. Substitui `confirmed|hypothesis|missing|conflicting` (equivalência em DATA_SCHEMA §2). Motivo: a seed exige separar qualidade, disponibilidade e impacto; a regra anterior ("uma fonte comunitária não é executável") impediria qualquer veredito sobre Caterpie.

### D-014 — Origem, método, rota e alternativas (2026-12-16)
`ObtainPath` separa origem registrada, método (`AcquisitionMethod`) e rota (saltos `TransferRule`), com `rank` ordenado por sujeito; campos desconhecidos ficam ausentes. Regras de salto valem só para as condições/espécies declaradas (Time Capsule do seed é restrita a Caterpie). Jogos distintos para cartucho, VC, relançamento e demo (`titleFamily`/`variantOf`).

### D-015 — Progresso: exemplar, registro, conquista, ação pessoal (2026-12-16)
Stores novos `goalLinks`, `registrations`, `personalActions`; `Goal.kind`. Uma obtenção serve a vários objetivos por vínculo explícito. Registro sem posse só onde a regra permitir. Atualização de catálogo devolve o progresso intacto e relata órfãos. Não houve migração (schema v1 ainda não gravado em IndexedDB).

### D-016 — Validação sem dependência de runtime; ferramentas de desenvolvimento (2026-12-16)
Schemas por DSL própria (`src/schema/core.ts`, ~190 linhas, tipos inferidos) em vez de zod: custo 0 KB no bundle e controle dos invariantes de evidência. Instaladas apenas devDependencies com versão fixa: `typescript@7.0.2` e `vitest@5.1.2` (autorizadas pelo usuário em 2026-12-16; custo de bundle: 0 KB, não entram no build). Catálogo semente em JSON sob `src/catalog/seed` (não é catálogo completo; substituído por shards gerados na fase 4). Globs das regras revisados: `src/schema/**` em data.md; `package.json` e `tsconfig*.json` em performance.md.

## Pendências (perguntas em aberto)
1. Caso Caterpie: mecânica documentada (ORIGIN_RULES §8.1), mas com uma só fonte comunitária; buscar 2ª fonte.
2. Origens de Mew por geração/versão.
3. Fonte oficial da lista de HOME Challenges e dos critérios de registro de movimentos/habilidades.
4. Termos de uso e licenças das fontes (PokéAPI, Bulbapedia, Serebii, PokémonDB, altissimo1) antes de gerar catálogo.
5. Encerramento do Bank: data oficial obtida (ORIGIN_RULES §7); faltam destino dos dados, fim do Poké Transporter e anúncio FRLG/HOME.
6. ~~Roteamento no GitHub Pages~~: hash (D-010). Novas: limites/plano do GitHub Pages (repositório público?); fonte, termos e formatos de sprites; comportamento de eviction no Safari/iOS; leitura de MDN Service Worker/Cache/IndexedDB; versão do Lighthouse e categoria PWA.
7. Biblioteca de virtualização compatível com acessibilidade (ou a nativa do React Spectrum/React Aria `Virtualizer`).
8. Gerenciador de pacotes e versões fixas do React Spectrum S2.
9. Controle de versão: repositório local inicializado (D-007); falta decidir o primeiro commit e a convenção de branches.
10. Texto da tarefa 001 terminava em "Solicite" (aparentemente truncado); nenhuma solicitação adicional foi assumida.

## Limitações conhecidas desta etapa
Tarefa 003: catálogo semente pequeno (13 espécies, 15 caminhos), sem importação completa; várias fontes do seed não foram relidas (DATA_SOURCES §2.1); sem IndexedDB, interface, build Vite/PWA nem testes de migração/E2E. Pendências 1–2 desta lista: Caterpie e Mew parcialmente resolvidos (ORIGIN_RULES §8, §9.1).

### D-017 — Importação PokéAPI CSV: fonte pinada, shards e scripts sem dependência nova (2026-12-16)
Fonte: CSV de `PokeAPI/pokeapi` na revisão `8ad646541e6b13fd4a51734ea7444bfd4da224be` (BSD-3-Clause), 33 tabelas, hash SHA-256 de cada uma em `scripts/import/source.lock.json`; CSV brutos em `data-raw/` (gitignored, só local). Sprites: apenas ids/URL (repo `PokeAPI/sprites`, arte © The Pokémon Company; nada baixado). `npm run data:fetch` baixa e confere o lock; `npm run data:build` gera `public/data/v1/` (JSON estável, chaves ordenadas; `--check` prova reprodutibilidade). Scripts TS rodam via Vite SSR (`scripts/run.mjs`), sem dependência nova. Shards: índice+núcleo no carregamento inicial (~20 KB gzip); espécies/origens em buckets de 100 ids; encontros e aprendizagem por geração; movimentos/habilidades/locais/sprites sob demanda. Dados importados nunca são evidência de legalidade/registro.

### D-018 — Geração de candidatos de origem pelo motor (2026-12-16)
`src/domain/origin-candidates.ts`: para cada espécie e cada versão com encontro importado, menor caminho no grafo de regras até `service:home` (BFS; regras `scope:'case'` ignoradas se há genérica na aresta), avaliado pelo motor; elo mais fraco define o grau (`inferred`). Evolução herda origens da pré-evolução como `inferred`. Caminhos complementares verificados prevalecem sobre o equivalente do motor. Ordem: faixa (regra verificada → não verificada → sem regra → bloqueada/impossível), geração, região de introdução, versão, saltos. Sem regra = `gap`, nunca impossibilidade. Regras comuns viram `ruleTemplates` (4 modelos → 22 regras), exceções ficam no seed. Nova condição `intro-generation`. Efeitos de metadados valem para saltos `unverified` só por fatos ausentes.

### D-019 — Probabilidade de encontro agregada (2026-12-16)
Raridade somada por slots distintos do mesmo grupo (versão/área/método/níveis/condições); linhas duplicadas do mesmo slot não somam; soma >100 vale 100 só com slot garantido, senão `null` (desconhecida).

### D-020 — Interface inicial, dependências e contrato de origem no progresso (2026-12-16)
- **Dependências (versões exatas, autorizadas pelo usuário):** runtime `react`/`react-dom` 19.3.1 e `@react-spectrum/s2` 1.9.0; dev `vite` 8.4.4, `@vitejs/plugin-react` 6.3.1, `unplugin-parcel-macros` 0.2.0 (macros de estilo do S2), `@react-aria/optimize-locales-plugin` 2.1.1 (só pt-BR e en-US), `lightningcss` 1.33.0, `@types/react` 19.3.4, `@types/react-dom` 19.3.0, `fake-indexeddb` 6.2.9 (testes). Custo medido: JS inicial 195,4 KB gzip (meta 200), CSS 16,3 KB gzip. Aviso do npm: script de instalação do `@swc/core` (dependência transitiva de `@parcel/macros`) não aprovado; o build funciona sem ele.
- **Contrato:** `Goal.desiredOriginId`/`obtainedOriginId` passam a aceitar `game:` **ou** `version:` (`originRef`). Motivo: o motor de candidatos (D-018) produz origens `version:` para versões importadas sem jogo no catálogo complementar (maioria das origens a partir da Gen III); sem isso a escolha do usuário não poderia ser persistida. Não altera regras de transferência nem o veredito. `reconcileWithCatalog` continua listando `version:` como órfão do catálogo complementar (não usado pela UI nesta etapa).
- **Semântica na UI:** *preferencial* = 1ª origem na ordem do motor (não é conclusão de legalidade); *selecionada* = `desiredOriginId` (padrão: preferencial; persistida só por escolha explícita); *obtida* = `obtainedOriginId`, declarada pelo usuário (padrão ao marcar estado ≥ obtido: a selecionada, editável). Selecionar um Pokémon nunca altera estado. `transferred` só com rota conhecida (hops do candidato); sem regra, bloqueado com explicação.
- **Persistência:** IndexedDB `pbl-progress` v1 (stores de DATA_SCHEMA §4 + `settings`/`meta`), gravação serial validada por `goalSchema`; backup JSON `{app, schemaVersion, catalogVersion, exportedAt, data, settings}` (campo `settings` acrescentado ao envelope), restauração só por substituição com confirmação e validação prévia. Sem mesclagem.
- **Dados:** carregamento inicial = `index`+`core`+`sprites` (≈23 KB gzip); origens (bucket ≈46 KB gzip), espécie, encontros (g8 ≈175 KB gzip), locais (≈24 KB gzip) e catálogo complementar (chunk próprio) sob demanda; só o recorte da espécie fica em LRU. Sprites vêm de `raw.githubusercontent.com` (revisão fixada), `loading=lazy`, virtualizados pelo CardView/ListView do S2.
- **Instabilidade dos testes de dados:** os shards (~12 MB) eram relidos e reanalisados em cada teste (7,6 s → 4,5 s com memoização, mesmo timeout de 30 s). Causa confirmada por medição por teste; não foi tratada aumentando o timeout.

**Lacunas registradas (Tarefa 005):** movimentos e habilidades não são exibidos no painel (carregamento sob demanda previsto, sem tela ainda); filtro por jogos possuídos, por tipo e progresso por região no módulo (só na Visão geral, por geração) não implementados; filtros e seleção não persistem entre sessões (só tema, visão e painel); restauração só substitui; sem E2E automatizado (Playwright não instalado) — navegação, seleção, persistência e temas verificados manualmente no navegador do app; sprites dependem de rede (sem PWA); 124 espécies sem dados de obtenção e 38 versões sem jogo complementar (ver COVERAGE.md) aparecem como lacuna, nunca como impossibilidade.

### D-021 — Origin Living Dex em caixas: layout gerado, objetivos e migração v2 (Tarefa 006, 2026-12-16)
- **Layout:** `src/domain/boxes.ts` gera as caixas de 30 posições (6×5) de forma determinística a partir do índice de espécies, de `forms.json` (novo shard, ≈4 KB gzip, carregado só com a Origin Living Dex) e da especificação curada `src/catalog/boxspec.ts`. Cada região começa em caixa nova; ordem: Pokédex regional, fêmeas, coleções (Cap Pikachu, Unown, Vivillon, Alcremie), formas alternativas, formas regionais (pela região de introdução da forma); *Unknown Origin* = espécies sem região de introdução convencional (≠ exemplar de origem desconhecida). 71 caixas, 1.431 objetivos únicos. `null` = posição reservada. `LAYOUT_VERSION = 1` prepara personalização futura (sem editor).
- **Fonte do preset (limitação):** Bulbapedia respondeu HTTP 403 e **não foi verificada**; pokepc.net foi lido só parcialmente (30 por caixa, região inicia caixa, Kanto 1–6, Cap Pikachu, Johto, Unown, Hoenn). O restante da classificação é planejamento curado; armazenabilidade no HOME **não confirmada**. Formas sem classificação ficam em `layout.unclassified` (ex.: greninja/battle-bond, floette/eternal, minior), nunca inventadas; Mega, Gigantamax, Totem, Primal, Eternamax e Pikachu cosplay são excluídos.
- **Chaves e IDs:** chave `espécie`, `espécie/forma` ou `espécie/female`; subject `species:x` / `form:x:forma`; goal id `goal:old-x[:forma]`. Aliases (Unown "a", Vivillon meadow, Alcremie padrão) ocupam duas posições com o mesmo objetivo (sem duplicar progresso). Posições são estáveis: filtros só esmaecem em Boxes; trocar a origem desejada nunca move o Pokémon.
- **Migração:** `SCHEMA_VERSION` 1→2 altera apenas `meta.schemaVersion`; os 1.025 objetivos permanecem intactos (testado, idempotente). Backup v1 é aceito e é reexportado como v2.
- **Dependência declarada:** `react-aria-components` 1.23.0 (já presente como transitiva do S2; **custo adicional 0 KB**) para a célula da grade (`Button` com estados de hover/foco). `<img>` nativo no lugar do `Image` do S2 nos sprites (o `Image` pintava fundo cinza quadrado, contrariando o requisito de sprite sem fundo); dimensões fixas, `alt` significativo, `loading=lazy`.
- **Sprites de forma/sexo:** só há `defaultFront` por id; formas usam o sprite da espécie (fallback). Origens e encontros de forma/sexo herdam os da espécie (sem dados próprios).
- **Painel:** origens agrupadas por família de jogos (original / Virtual Console / relançamento) com anterior/próxima entre grupos e seleção de jogo exato; chance só para encontros selvagens (presentes/eventos: "Não se aplica").

### D-022 a D-024 — Tarefa 006-B (parcial, 2026-12-16)
- **D-022 Elegibilidade no HOME** (`src/catalog/home-forms.ts`): estados storable / not-transferable / reverts / combined / temporary / unknown. Fonte consultada: PokéPC "not storable in HOME" (verificada pela fonte em 2026-09-24). Bulbapedia NÃO consultada (acesso negado/403). Formas bloqueadas saem das caixas e do denominador e vão à área de revisão; desconhecidas (incl. `unclassified`) também. Layout v2: 67 caixas / 1.380 objetivos (antes 71 / 1.431); Unknown Origin após Alola; Basculin Listrado Branco em Hisui Forms (`FORM_INTRO_REGION`).
- **D-023 Grupos de origem e métodos**: origem desejada = grupo (`group:*`, ex. Kanto VC = Red/Blue/Yellow VC), no domínio (`origin-equivalence.ts`); valores legados `game:*` normalizados na leitura. Equivalência opcional Colosseum/XD ≈ Hoenn Gen III (presentes/distribuições à parte). Catálogo estrutural de métodos (`acquisition-methods.ts`, detalhes `unverified`) e preferências globais (`settings['method-prefs']`, incluídas nos backups). Guia por origem resultante (`guide.ts`): Gen II → Time Capsule → Gen I VC → Transporter → Bank → HOME.
- **D-024 Formas não herdam** encontros/origem da espécie (só sexo, com ressalva; variedade própria mostra só suas linhas). Probabilidade de aparição soma slots de níveis do mesmo grupo (Caterpie Viridian: 5/45/50%). Origin Marks como identificadores textuais (Bulbapedia "Origin mark" não consultada; todas `unverified`). Novo shard `preferred.json` (~6 KB gzip).

### D-025 — Origem histórica, OT e declaração de exemplar (Tarefa 007, fase B)
- A origem preferencial (rank 1) é HISTÓRICA: ordena por geração e região de introdução; a cobertura de regras de rota só desempata depois (só rotas `impossible/blocked` vão ao fim). Antes, rotas verificadas (Alola) superavam a região de introdução (Emolga). `preferred.json` regenerado.
- Origem desejada só é gravada por escolha manual (`selectOrigin`); "Voltar à preferencial" a remove. `obtainedOriginSource` distingue `auto` (preenchida ao marcar obtido) de `declared`; dados legados sem campo são preservados.
- Campos opcionais do objetivo (sem mudança de schemaVersion): `obtainedMarkId`, `obtainedDate`, `obtainedNote`, `otKind` (own/third-party/event-fixed/unknown), `otName`, `otProfileId`, `otAccepted`. A declaração não exige rota atual nem implica legalidade verificada. Perfis de treinador em `settings['trainer-profiles']`; `preferOwnOt` em `method-prefs`.
- `evaluateObjective` avalia posse, transferência, origem, OT, exceção e conclusão integral separadamente (não altera contadores de caixas). `otOutcomeOf` é regra geral por categoria de método (não verificada por jogo/geração); o OT de exemplares existentes nunca é presumido.

### D-026 — Marcas, sprites e refinamento visual (Tarefa 007, fase C)
- Símbolos reais das Origin Marks NÃO incorporados: a categoria do Bulbagarden Archives não foi consultada e disponibilidade pública não é licença de redistribuição (imagens © Nintendo/The Pokémon Company). Mantido identificador textual discreto com nome completo em tooltip/`aria-label`; ausência legítima de marca (`none`) não gera selo; `unknown` mostra "?". Resolução centralizada em `MarkChip` (knowledge.tsx).
- Sprites femininos: `src/catalog/sprite-variants.ts` (105 ids; listagem do diretório `sprites/pokemon/female` de PokeAPI/sprites, 1 consulta em 2026-12-17, ramo principal). Sem sprite próprio ⇒ substituto da espécie, sempre rotulado. Carregamento continua sob demanda (`loading="lazy"`).
- UI: bordas tracejadas removidas das células (estado por fundo + texto), sprites faltantes com opacidade 0,7, cabeçalho de caixa com número, nome e Meter de progresso, filtros com nomes distintos ("Marca desejada: todas"/"Marca obtida: todas"), removido "1ª do motor", texto explicativo do guia movido ao fim. Basculin Listrado Branco confirmado em Hisui Regional (teste existente).

### D-027 — Seleção múltipla, edição em massa e histórico (Tarefa 007, fase D)
- Seleção (`domain/selection.ts`) é por chaves estáveis de objetivo, separada de foco, painel aberto e estado; ordem física sem posições reservadas. Ctrl/Cmd+clique alterna, Shift+clique/Shift+setas dão intervalo (inclusive entre caixas), Espaço alterna com seleção ativa, Ctrl/Cmd+A seleciona as caixas visíveis (ou a lista filtrada), Esc limpa/fecha. Atalhos globais ignoram campos editáveis, comboboxes, listas e diálogos. Implementado em Boxes e Grid; List não tem seleção múltipla (limitação).
- Edição em massa (`domain/bulk.ts`, `BulkBar`): plano puro por item (alterar/ignorar/incompatível); metadados existentes não são sobrescritos sem opt-in; origem desejada valida candidatos por espécie (`loadCandidateOrigins`, 1 leitura por shard).
- Histórico em memória no `ProgressStore` (diferenças antes/depois por objetivo, máx. 100 ações; lote = 1 ação; refazer limpo por nova edição; restauração de backup zera o histórico). Desfazer/refazer regravam no IndexedDB.

### D-028 — Regras de transferência generalizadas (Tarefa 007, fase E)
- Fonte: guia de transferência da Smogon (1 consulta, 2026-12-17) ⇒ evidência `documented` (fonte única; nunca `corroborated`). Modelos: Pal Park (III→IV), Poké Transfer (IV→V), Transporter (V→Bank), depósito Gen VI→Bank, Switch (Let's Go/Sword/Shield)→HOME e cabo GCN–GBA (Colosseum/XD ↔ Gen III, bidirecional). Todos de sentido único exceto o cabo; condições de jogador viram fatos pendentes (`hasGenIVNationalDex`, `knowsHMMove`, `inFirstPcBox`, `meetsOrreLinkRequirements`) ⇒ veredito `nao-verificado`.
- Permanecem `unverified` (sem fonte nesta sessão): Gen VII→Bank (incl. `rule:sun-to-bank`), Scarlet/Violet/Legends Arceus/Legends Z-A→HOME. A preservação do jogo de origem em Pal Park/Poké Transfer não está verificada; por padrão a origem resultante = jogo de início.
- 25 jogos adicionados ao catálogo semente (metadados `unverified`, marca ausente); 3 novos tipos de serviço. O prazo Bank→HOME (2027-02-26T03:00:00Z) não foi alterado e nenhum outro serviço recebeu data de encerramento. Rotas sem regra: 11.863 → 2.993 candidatos; `rule-unverified` 358 → 1.711; `rule-backed` 5.824 → 13.341 (de 18.048).

### D-029 — Compatibilidade oficial e HOME Challenges (Tarefa 008)
- **Fontes oficiais registradas (2026-12-17):** Nintendo a_id 17576 (Sun/Moon ↔ Bank ≥ 1.3), 27912 (Ultra Sun/Ultra Moon ↔ Bank ≥ 1.4) e 46070 (PT; jogos compatíveis com o HOME). Regras atualizadas: `ruletpl:direct-gen7-to-bank` e `rule:sun-to-bank` → `official`; SV e Legends: Arceus → HOME em novo modelo `ruletpl:switch-sv-pla-to-home` → `official`. **Legends: Z-A não consta na lista oficial**: permanece `unverified` (IDs `rule:switch-other-to-home:legends-za-home` preservados; os de SV/PLA passaram a `rule:switch-sv-pla-to-home:*`). Restrições por espécie/condição seguem não modeladas (as páginas avisam que podem existir). O caso Greninja Battle Bond ganhou regra `scope:'case'` própria (`rule:battle-bond-greninja-sun-to-bank`, `unverified`) para não herdar a confirmação geral. Shards `origins/*` regenerados (`data:build`, reprodutível).
- **Catálogo de desafios** (`src/catalog/hc/challenges.json`, importação dinâmica, chunk próprio ≈5 KB gzip): 68 desafios priorizando jogos antigos, Bank e Transporter; fontes Serebii (lista) + Altissimo (seção "HOME Achievements", que corrobora e indica quais só dependem de exemplares já transferidos). Guarda rótulo de trabalho, texto curto da tarefa (identificação), requisitos factuais e níveis (alvos). **Não** guarda nome oficial no app, recompensas, imagens nem os demais desafios (depósito por natureza/bola, tipos, trocas, Pokédex modernas): fora da prioridade desta versão. Termos de uso das fontes não localizados/verificados: armazenamento mínimo e atribuição.
- **Modelo:** reutiliza `Requirement`, `Evidence`, `Claimed`, `evaluateRequirement`. Novo schema `hcChallengeSchema` (seção, categoria, status active/legacy/hidden/unavailable ou ausente = não verificado, `bankContinuity` opcional, níveis). Ciclo de vida ≠ disponibilidade: oculto/legacy NÃO implicam impossível; só prazo declarado vencido e não cumprido fecha uma ação direta (Bank).
- **Posse × requisito × conclusão:** posse = objetivo da Living Dex `obtained|transferred|registration_confirmed`; requisito satisfeito = `registration_confirmed` com a origem EXATA (`game:`/`version:`; grupo, desconhecida ou ausente não satisfazem); conclusão = confirmação manual por nível (goal `module home-challenges`, `kind achievement`, id `goal:hc-<slug>-t<n>`, novo campo opcional `tier`; sem alteração de `schemaVersion`). Sem equivalências personalizadas nem OT. Via serviço (`viaServiceId`) só vale com rota declarada no objetivo. Ações pessoais (transferência do Bank) em `personalActions`. Tudo já está nos backups (`goals`/`personalActions`).
- **Bank:** continuidade `direct-bank-action` (exige o Bank) × `existing-specimens` (segue com exemplares já transferidos) × `independent`; declarada (Altissimo) ou derivada das regras (DFS jogo → HOME, rótulo "hipótese").
- **Interface:** `#/home-challenges` (lazy), checklist em TableView, filtros, progresso geral/por categoria (níveis = unidades), painel/diálogo com folhas, guia de obtenção reutilizado (origens exatas, preferências de recursos, sem equivalências), link `#/origin-living-dex?open=<espécie>`.
- **Testes de interface:** sempre com banco isolado (fake-indexeddb em Vitest; no navegador, origem separada via `dev-isolated`, porta 5199). Progresso real nunca é usado.
- **Limitações:** "good ol' Kanto/Johto" interpretado como R/B/Y e G/S/C VC (Altissimo); FRLG sem distinção GBA × Switch (não verificado); `game:leafgreen-switch` adicionado ao catálogo (metadados não verificados); Zekrom B/W só consta no Altissimo; Pulverizing Snorlax e contagens têm requisito não verificado; sem E2E automatizado; cobertura de código não medida (sem dependência instalada).
