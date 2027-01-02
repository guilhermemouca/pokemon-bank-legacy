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

## D-030 — Move Dex e preenchimento reutilizável (Tarefa 009)
- **Rigor:** existência (linha em `moves.json`) ≠ aprendizado (shards `movelearn`) ≠ transferência/Bank ≠ preservação do moveset ≠ possibilidade de registro (elegibilidade) ≠ registro confirmado (declaração do usuário). Nenhum movimento é registrável por existir na PokéAPI.
- **Elegibilidade (denominador):** só movimentos *comuns* com aprendizes nos dados, cobertos pela regra geral da fonte comunitária (Altissimo, seção Moves: "o HOME permite registrar todos os movimentos já existentes"), evidência `documented` (única fonte, não oficial; nenhuma fonte oficial confirma a lista). Z-Moves, Max Moves, Shadow, de parceiro (Let's Go), exclusivos de forma e movimentos sem aprendizes (eventos/temporários) ficam `unverified`: consultáveis, **fora do denominador**, nunca alterados em massa. Struggle: `not-registrable` (dado já existente no catálogo). Resultado: 834 elegíveis / 104 fora (938 movimentos).
- **Bank:** `bank-documented` (lista "unobtainable without Bank", 28 movimentos incluindo os que só seriam obtíveis por relançamentos hipotéticos de RSE — **não tratados como alternativa**), `alt-frlg-switch` e `alt-go` (exemplos de espécie/nível, amostra não exaustiva, rotulada *documentado pela comunidade, não oficial*), `switch` (aprendível em Switch pelos dados; hipótese), `historical`, `unknown`. Moveset: FRLG Switch e GO **substituem** (4 level-ups mais recentes segundo SwSh ou USUM); Sword/Shield preserva; BDSP substitui com Change Moves; demais: "não presumido".
- **Casos de validação:** Magnitude/Geodude 12–23 e Pursuit/Rattata 13–24 são **reproduzidos exatamente** pela regra "4 mais recentes" sobre o level-up de Ultra Sun/Ultra Moon da PokéAPI (`recentWindow`); Ion Deluge/Zebstrika 58+ (GO) **não** é reproduzível (Zebstrika não aprende o golpe nos dados) e permanece apenas como documentação comunitária. A verificação cruzada é informativa e não altera evidência.
- **Dados:** `moves.json` ganhou `typeId`, `classId`, `vgMask`, `methodMask`; novos `movelearn/mNN.json` (índice invertido por movimento, blocos de 25 ids, ≤ 30 KB gzip cada) e `pokemon.json`. Catálogo complementar `src/catalog/mv/moves.json` (46 entradas, chunk ≈2,5 KB gzip) com `Evidence`. Busca por Pokémon baixa o aprendizado só quando o texto casa com o início de um nome de espécie (≥ 3 letras, até 3 espécies).
- **Preenchimento (`domain/fill.ts`, `progress/registry-store.ts`, `ui/FillControls.tsx`):** três estados por item — `registered`, `pending` (falta confirmada) e `unassessed` (sem registro persistido; ausência de informação ≠ ausência de registro). Modo `registered`/`missing` é só apresentação (rótulo e alvo do controle); o controle alterna alvo ⇄ não avaliado. Operações: marcar registrados/pendentes, inverter marcação (registrado ⇄ pendente; não avaliados intocados), inverter seleção, escopo selecionados/filtrados, somente faltantes (pendentes + não avaliados), desfazer/refazer (ação em massa = 1 entrada). Toda operação mostra a contagem antes de aplicar. Inicialização marca só elegíveis **não avaliados**, preservando pendências; itens novos do catálogo chegam não avaliados.
- **Persistência:** sem novo object store — `goals` (`move-dex`/`registration`; `home-challenges`/`achievement` com `tier`): `registration_confirmed` = registrado, `pending` = pendente. `meta.schemaVersion` 2 → 3 (só versão; backups v3 não abrem em builds antigos, o que evita ler pendências como confirmações). Preferências por módulo em `settings['fill-prefs']` (backups incluem). `ChallengeStore` passou a usar o `RegistryStore` (API anterior mantida; `setConfirmed(false)` só remove registrado). HOME Challenges: unidade = nível; elegível = ciclo de vida `active|legacy`; sem seleção múltipla (escopo "resultados filtrados"). Ability Dex: molde `ABILITY_DEX_CONFIG` reservado, não implementado.
- **Orçamento:** `method-prefs.ts` separado de `method-visibility.ts` para o catálogo de métodos (≈2 KB gzip) sair do JS inicial; efeito líquido 198,1 → 198,2 KB.
- **Agrupar até 4 movimentos por exemplar:** apenas o modelo (`planMoveGroups`), sem interface.
- **Lacunas:** seções por jogo (Sword/Shield, BDSP, Scarlet/Violet) e a planilha ShinkoNet da fonte não foram transcritas; Serebii (changemoves/nationalpokedex) e a página oficial de recursos não listam a Move Dex; PokémonDB (Sketch) só descreve o efeito — exceções de Sketch não verificadas; `routeTier`/dependência por jogo reutiliza as regras de transferência existentes (gerações 1–2 por VC).

## D-031 — Ability Dex (Tarefa 010)
- **Rigor:** existência (`abilities.json`) ≠ associação a espécie/forma (`abilitymap.json`: variedade, comum/oculta, `untilGeneration` para habilidades substituídas) ≠ exclusividade de evento/variante ≠ temporária de batalha/Mega ≠ possibilidade de registro (elegibilidade) ≠ rota de obtenção/alteração ≠ registro confirmado (declaração do usuário). Registrar a habilidade não exige possuir os Pokémon que a têm nem OT próprio. Identidade = identificador PokéAPI (`as-one-glastrier` e `as-one-spectrier` independentes; rótulo desambiguado).
- **Elegibilidade (hipótese `inferred`):** nenhuma fonte consultada lista habilidades registráveis (a página oficial do HOME só diz que a versão mobile mostra as habilidades de cada Pokémon). Elegível = série principal + ao menos uma variedade ARMAZENÁVEL (não Mega nem forma só de batalha, via `forms.json`) com a habilidade. 375 importadas: 297 elegíveis, 18 não verificadas (Mega/batalha/sem Pokémon), 60 fora da série principal.
- **Motor de obtenção (`domain/abilitydex.ts`):** rotas derivadas por variedade — captura/evolução (Switch, só SwSh/BDSP/SV com presença nos dados; Let's Go, Legends: Arceus e Z-A **nunca** presumidos), Capsule (só entre duas comuns; nunca Hidden), Patch → Hidden (SwSh, BDSP, SV), Patch → comum (só SV), Max Raid (SwSh, documentado como parcial), legado via Bank (inferido). Habilidades de evento/forma fundida só têm rotas do catálogo (Battle Bond: demo de Sun/Moon + Bank + troca; Capsule/Patch proibidos; Ash-Greninja não armazenável, habilidade registrável pela forma Battle Bond). `untilGeneration` bloqueia rotas em jogos mais novos. A presença em jogos de Switch é um PROXY (aprendizado nos dados da PokéAPI), por isso a classe "Switch" é sempre hipótese.
- **Bank:** `bank-documented` só Battle Bond (1). A tabela de Hidden Abilities do Altissimo (172 linhas, só jogos de 3DS) é exibida como contexto e NÃO classifica a habilidade (o Patch pode conceder a Hidden Ability no Switch). Resumo por espécie do motor de transferência em `speciesbank.json` (n/r/u), usado só para rotas sem presença em Switch.
- **Dados:** importador gera `abilitymap.json` (≈14 KB gzip) e `speciesbank.json` (≈5 KB); catálogo `src/catalog/ab/abilities.json` (≈46 KB bruto, chunk dinâmico). Sem novo object store nem dependência; `ABILITY_DEX_CONFIG` reutilizado (`goal:ab-`), backups já cobertos.
- **Lacunas:** Own Tempo Rockruff, rotas de Power Construct/As One (fusão), Hidden Ability em Tera Raids, listas por espécie de habilidades novas/alteradas em SV e de Max Raid em SwSh não transcritas; obtenção de Capsule/Patch em cada jogo não detalhada além da grade da Serebii; Bulbapedia não consultada.

## D-0xx — Special Pokémon (Tarefa 011)
- **Modelo:** cada objetivo separa `kind` (exemplar físico · registro exclusivo da Pokédex · forma temporária), `acquisition` (distribuição histórica · ainda obtenível · depende de troca · alternativa anunciada · teórica), `availability` temporal (disponível/encerrado/anunciado/não verificado, com `opensOn`/`closesAt`) e `bank`. Existir na PokéAPI não prova armazenabilidade. Método encerrado não impede registrar exemplar já obtido.
- **Grupos (exclusivos):** não verificado > registro exclusivo da Pokédex > opcional > principal. Só verificados, não opcionais e armazenáveis entram no denominador e nas operações em massa; opcionais podem ser marcados individualmente.
- **Alternativas anunciadas (GO Tour: Alola – Global, 27–28/02/2027, após o fim do Bank):** `announced` antes da data e `unverified` depois; nunca `available` por derivação, sem presumir compatibilidade com o HOME e sem substituir a origem histórica (objetivos separados, opcionais).
- **OT:** política `any` (padrão), `fixed` (N's Pokémon: OT N, ID 00002; preservar) ou `unknown`; nenhum objetivo exige OT próprio. `checkOt` aponta divergência, não bloqueia.
- **QR Code:** 5 registros funcionais documentados (Altissimo) e 11 teóricos (sem código conhecido, fora do denominador). Nenhuma fonte acessível e verificável do QR foi localizada ⇒ nenhum código/imagem/link de QR é exibido (`qr.url` ausente; invariante testada). Só `infoUrl` genérica (Serebii, leitor de QR de Sun/Moon).
- **Purificados de Orre:** origem real (Colosseum/XD) e National Ribbon como critério (indicado pelo projeto; a fita não foi lida nas fontes); Shadow do GO não satisfaz. Linhas que a fonte marca como não Shadow ou gift foram excluídas; dúvidas ficam em `gaps`.
- **Persistência (sem novo store/migração):** `RegistryStore` ganhou `kindOf` opcional; `SPECIAL_CONFIG` (`goal:sp-<id>` / `special:<id>`, módulo `special-pokemon`; ids `dex-shiny-*` ⇒ goal `registration`, demais `specimen`). Associação exemplar↔objetivos em `specimens` + `goalLinks` (`SpecialLinks`, `specimen:sp-<chave>`), sempre explícita; um exemplar serve vários objetivos. Categorias ativas em `settings['special-prefs']` (módulo mínimo `progress/special-prefs.ts` para não pesar no JS inicial). `FILL_MODULES` inclui `special-pokemon`.
- **Catálogo:** `src/catalog/sp/special.json`, gerado de forma determinística por `scripts/import/special.mjs` (dados Serebii transcritos no script; sem rede). Chunk dinâmico (≈12 KB gzip).
- **Lacunas:** não é catálogo exaustivo de eventos; Ribbons, Poké Balls em geral, Hidden Abilities e sub-nivelados fora; Serebii events, National Pokédex/depositable do HOME e EventsGallery não consultados nesta tarefa; Memory Link de B2W2 (obrigatoriedade) e Let's Go Partner Pikachu não verificados; padrões de Vivillon conforme nomes de jogo + nota da Altissimo; Bulbapedia não consultada.

## D-032 — Capture Planner e redução do JS inicial (Tarefa 013, v0.2.0)
- **Arquitetura:** domínio puro `src/domain/planner.ts` (objetivos normalizados, compatibilidade, exemplares, urgência, ordenação, agrupamento, filtros); adaptadores por módulo `src/planner/adapters.ts` (só os módulos selecionados são lidos; reutilizam o domínio de cada módulo); rotas `src/planner/route.ts` reutilizam `buildGuide`/`sortGuide`/`encounterLines` (guia de obtenção existente); UI `src/modules/planner/*` (chunk dinâmico ≈18 KB gzip). Nada é calculado na inicialização nem em segundo plano: cálculo único ao abrir a rota e por "Atualizar plano".
- **Pendência confirmada × não avaliado:** Dex = objetivo persistido (pending/planned/obtained sem transferência); HC/Move/Ability/Special = estado `pending` explícito. `unassessed` só entra com o interruptor "Incluir não avaliados" e é rotulado.
- **Compartilhar exemplar:** só mesma espécie e mesma forma; origem (interseção de grupos / jogo exato do HC), OT (`own` só vem da Living Dex; `fixed` do Special conflita com `own`), uma habilidade, ≤ 4 movimentos **com grupo de versões de aprendizado em comum** (simultaneidade além disso não verificada: ordem/nível/método). Sem dados de aprendizado ⇒ exemplares distintos. Regras do Dex não vazam para os demais módulos.
- **Movimentos/habilidades:** só hospedados por espécies-âncora (objetivos de espécie) ou possuídas; senão ficam em "sem Pokémon definido" (o planejador não escolhe espécie). Cada um conta em um único exemplar.
- **Urgência (Bank):** rota atual (disponível/condicional) vale; se exige Bank mas há rota atual sem Bank ⇒ "Bank opcional". Rotas futuras/históricas/não verificadas e alternativas anunciadas **nunca** reduzem a urgência. Após 2027-02-26 o que exige o Bank vira "prazo encerrado" (rank 4). Sem estimativas de tempo/dificuldade; chance só de encontros selvagens com % conhecido.
- **Persistência:** `settings['planner-tasks']` e `settings['planner-prefs']` (classe A; entram em backups sem novo store nem migração; backups antigos restauram com padrões). Tarefas guardam resumo textual, nunca alteram progresso.
- **JS inicial:** 199,9 → 149,1 KB gzip. `Toast` (≈9 KB) e o seletor de tema (`Picker` ⇒ Select/Menu/Checkbox/ListBox, ≈50 KB) passaram a chunks sob demanda (`lazy-toast`, `ThemePicker`); o shell renderiza antes e o seletor carrega logo em seguida (o total transferido após o shell não diminui; o JS crítico sim). Sem dependências novas.
- **Limitações:** formas (≠ espécie-base) ficam sem rota (lacuna, sem herança verificada); preservação de movimentos ao longo da rota não verificada; encontros só para rotas de encontro; filtros de jogo/geração/método dependem da rota calculada.

## D-033 — Pokémon Radio (Tarefa 014, v0.2.1)
- **Escopo/privacidade:** recurso opcional, desligável (Configurações). Ligado, só existe um botão no cabeçalho: **nenhuma requisição ao YouTube/Google** até o clique (verificado no navegador: zero recursos `youtube/google/ytimg` e nenhum `<script>` do YouTube antes do clique). O 1º clique mostra o aviso (conexão com o YouTube, cookies, dados técnicos, links de Termos do YouTube, Termos dos Serviços de API e Política de Privacidade do Google); o aceite (`consent`) evita repeti-lo, mas **cada sessão exige novo clique** para carregar o player. Player em `youtube-nocookie.com` (privacidade aprimorada; reduz, não elimina, o acompanhamento). Sem dependência, chave de API ou backend; a IFrame API é carregada por `<script>` do próprio YouTube só após a ativação.
- **Fontes musicais:** os 4 vídeos oficiais do canal Pokémon informados (Red & Green, Ruby & Sapphire, FireRed & LeafGreen, Diamond & Pearl; `playableInEmbed: true` nas páginas em 2026-12-17). Capítulos/timestamps copiados das **descrições oficiais** para `scripts/radio/*.txt` e compilados de forma determinística por `scripts/radio-catalog.mjs` (`--check` ⇒ `radio.json` íntegro; teste compara) em `src/catalog/radio/radio.json` (375 faixas: 45+106+75+149; ≈6 KB gzip, chunk dinâmico). Início = timestamp oficial; fim = início da faixa seguinte; a última termina na duração do vídeo. Nenhum timestamp inventado. Red & Green: títulos em inglês da descrição oficial (as faixas 8 e 16 seguem a correção publicada: 08:17 e 18:40). **Ruby & Sapphire e FireRed & LeafGreen: a descrição oficial só lista títulos em japonês**; o site soundlibrary.pokemon.co.jp/en responde 403 a clientes automatizados (não contornado), então os títulos permanecem em japonês, sem tradução própria. Faixas < 30 s (jingles, fanfarras, efeitos; 86) ficam fora do embaralhamento padrão e entram com "Incluir jingles e faixas curtas".
- **Reprodução:** instância única (`createPlayer`), criada só no clique e **destruída** ao desligar, ao "Descarregar o rádio" ou ao desmontar; sempre inicia **pausada** (`cueVideoById`, `autoplay: 0`); nada de reprodução/faixa/posição é persistido (`radio-prefs` guarda só `enabled`, `consent`, `volume`, `shuffle`, `game`, `gen`, `includeShort`; classe A, entra em backups; backups antigos restauram com padrões). Aleatório ativado por padrão: baralho sem repetição por ciclo e o novo ciclo nunca abre com a última faixa (`Playlist`, testado). Faixa = `loadVideoById` com `startSeconds/endSeconds`; ao terminar avança. O estado (`radioOn`) vive no `Shell`, que não remonta entre módulos: a reprodução continua ao navegar (verificado: mesmo iframe, 1 iframe).
- **Requisitos do YouTube:** o vídeo fica num painel de 360×200 (≥ 200×200; 100% da largura em telas estreitas) com controles oficiais e atribuição; reproduzir com o painel recolhido o abre antes; **recolher o painel (botão, Esc) e ocultar a página (`visibilitychange`) pausam**. Vídeo não incorporável/removido (erros 101/150/100): mensagem, jogo marcado indisponível (faixas puladas/desabilitadas) e link "Abrir no YouTube" no instante da faixa; falha de carregamento da API (offline/bloqueio) mostra erro com o mesmo link. Sem extração de áudio, cópia local ou contorno de restrições.
- **Interface:** cabeçalho global, à esquerda do seletor de tema: faixa, jogo, anterior/play/próxima, aleatório, volume (≥ 1280 px) e expandir; < 768 px só play, próxima e expandir (a largura do seletor de tema cai de 168 para 128 px). Painel: vídeo, controles completos, volume, filtros por jogo e geração, `ListView` virtualizada (seleção por destaque), aviso de privacidade/atribuição. Tooltips e rótulos acessíveis; botões nativos navegáveis por teclado.
- **Desempenho:** ver PERFORMANCE.md (rádio desligado: sem chunk do rádio; ligado e inativo: ≈9 KB gzip de launcher sob demanda; ativado: player ≈32 KB + catálogo ≈6 KB gzip, reaproveitando o `Picker` do seletor de tema). Custo permanente: +≈2,7 KB gzip de JS e +≈1,2 KB gzip de CSS inicial (estilos atômicos do rádio no pacote único do S2).
- **Limitações:** reprodução real verificada apenas no navegador do Claude (desktop, 1 vídeo); tratamento de vídeo indisponível testado só por classificação dos códigos de erro e testes unitários (o caminho de interface não foi exercitado com um vídeo real bloqueado); Safari/iOS e leitores de tela não testados; o iframe do YouTube tem acessibilidade própria; autoplay depende da política do navegador (a 1ª reprodução parte de gesto do usuário); o rádio pausa ao ocultar a aba (não toca em segundo plano); capítulos podem diferir de edições futuras dos vídeos; sem PWA/offline para o rádio.

## D-034 — Pokémon Radio: cobertura, simplificação e aba externa (Tarefa 014-B, v0.2.2)
- **Pesquisa de provedores (2026-12-17):** (1) **Pokémon Game Sound Library** (soundlibrary.pokemon.co.jp): o site responde 403 a clientes automatizados/regiões não permitidas, não oferece player incorporável e seu foco é download; só serve como referência. Seu conteúdo oficial reproduzível aparece como **vídeos do canal oficial no YouTube**, e só existem para Red & Green, Ruby & Sapphire, FireRed & LeafGreen e Diamond & Pearl (as descrições do canal confirmam "BGM adicionada" apenas para RSE/FRLG; as demais publicações oficiais — playlists "151 memórias", "Registro de aventura", "Sing", DP "Relax/…" — reempacotam as mesmas faixas; trailers de trilha de B2W2/XY são promocionais curtos, não trilhas). (2) **YouTube oficial:** 4 vídeos verificados (`playableInEmbed`, status OK, sem restrição regional listada, canais oficiais UC_SI1j1d8vJo_rYMV5o_dRg e UCFctpiB_Hnlk3ejWfHqSm6Q). Para Gold/Silver/Crystal, Emerald, Platinum, HGSS, BW/B2W2, XY, ORAS, SM/USUM, Let's Go, Sword/Shield, BDSP, Legends: Arceus, Scarlet/Violet, Legends: Z-A, Colosseum/XD, Mystery Dungeon, Ranger, GO e HOME **não localizei publicação oficial incorporável**: os resultados são gravações de terceiros (direitos não verificados), excluídas; o canal oficial do Pokémon GO publica versões vocais/remix (fora do escopo "originais"). (3) **Nintendo Music:** exige assinatura (Nintendo Switch Online) e app — excluído pela regra de não exigir pagamento. (4) Spotify/Apple Music e similares: reprodução completa exige conta/assinatura e IDs não verificados — não incluídos. Nada foi inventado: jogos sem fonte aparecem na cobertura como "sem fonte oficial reproduzível".
- **Catálogo:** `scripts/radio/coverage.json` (24 itens pedidos; 4 com fonte, 20 sem) + capítulos oficiais; `radio.json` v2 (`coverage`, `verifiedOn`, `noSource`). Reproduzíveis: **375 faixas** nos 4 vídeos, das quais **289 originais (≥ 30 s)** formam a playlist padrão (86 jingles/fanfarras/efeitos curtos excluídos); gerações **1, 3 e 4**.
- **Simplificação:** playlist por **jogos habilitados** (`disabledGames`; ao menos um) em vez de filtros de jogo/geração/"incluir curtas" (campos antigos ignorados na leitura); sem painel permanente; escolher faixa específica ficou recolhido. Continua: iniciar sempre descarregado e pausado; aleatório sem repetição por ciclo abrangendo todos os jogos habilitados e não indisponíveis.
- **Segundo plano:** o player incorporado do YouTube precisa estar visível e **pausa ao ocultar a página** (política do YouTube; sem players ocultos ou contorno) — por isso o app avisa ("Pausado ao ocultar a página") e oferece **«Ouvir em outra aba»**: link comum (`window.open`) para um vídeo oficial no instante de uma faixa sorteada entre os jogos habilitados, disponível já antes de ativar o player (nada do YouTube é carregado neste site; sem consentimento prévio por ser navegação iniciada pelo usuário). O app não exibe controles para essa aba (não pode controlá-la); o vídeo segue sequencialmente no YouTube. Se o navegador bloquear a aba, o link é mostrado.
- **Limitações:** só 4 dos 24 itens têm fonte; reprodução contínua entre abas só no modo externo (sem aleatório por faixa depois da primeira); autoplay da aba externa depende da política do navegador; popups bloqueados; títulos de RS/FRLG em japonês; apenas verificação em navegador desktop do Claude; a cobertura reflete a pesquisa de 2026-12-17 e pode mudar se novas publicações oficiais surgirem.

## D-035 — Complementação dos métodos de obtenção e desativação do Radio (Tarefa 015, v0.3.0)
- **Radio:** removido do cabeçalho e das Configurações; código/catálogo/testes preservados; preferências salvas intocadas (nada as lê). Como reativar: `docs/RADIO.md`. Sem novas pesquisas musicais.
- **Reprodução (novo, derivado de dados estruturados):** `egg_groups` e `pokemon_egg_groups` (PokéAPI, mesma revisão fixada; hashes no lock) + `gender_rate`/`hatch_counter`/`is_baby` de `pokemon_species` ⇒ `public/data/v1/breeding.json` (≈ 6 KB gzip, **sob demanda**: só o Capture Planner o carrega). Grupos de versões com reprodução são **derivados** dos golpes de ovo importados (ausência ≠ impossibilidade). Regra geral (`src/domain/breeding.ts`, sem exceção por espécie): o ovo gera a espécie-raiz da linhagem do genitor não-Ditto; exige um membro da linhagem obtenível na versão + Ditto, ou fêmea da linhagem + macho do mesmo grupo; linhagem sem gênero/só macho exige Ditto; `no-eggs` e Ditto não geram ovos. Candidato `acquisition: 'breeding'`, categoria «Reprodução», `grade: inferred`.
- **Hipóteses declaradas (não verificadas):** origem do chocado = jogo onde o ovo foi recebido; OT = treinador que recebeu o ovo. Exceções (Manaphy/Phione, Nidoran, Volbeat/Illumise, itens de herança/incenso de bebês) e pais vindos de outros jogos/HOME **não** são modeladas — notas no candidato.
- **Evoluções:** os requisitos já importados (691 arestas condicionais) passaram a ser exibidos no Guia (`describeEvolution`), só com os campos presentes.
- **Capture Planner:** objetivos abertos (movimento/habilidade sem Pokémon) ganham candidatos (`src/domain/planner-candidates.ts`, `src/planner/candidates.ts`): espécies com candidato de obtenção nos dados, ordenadas por objetivos satisfeitos (≤ 4 movimentos + 1 habilidade), posse, dependência do Bank. Simultaneidade «verificada» = grupo de versões comum a todos os movimentos nos dados importados; senão «não verificada»; golpes só por ovo exigem linhagem que se reproduz. Preservação em transferências (Pal Park, Poké Transfer, Bank, HOME) **nunca** é afirmada (ressalva fixa). Limite: 150 objetivos abertos por execução.
- **Métodos (catálogo):** receptores/jogos estruturais para Colosseum, XD, Pokéwalker e Dream Radar (definicionais; evidência continua `unverified` quanto a regras e origem).
- **Variantes:** nenhum dado da espécie-base é herdado por variantes; a cobertura agora mede variantes armazenáveis sem encontro próprio (115 de 171).
- **Fontes (ver DATA_SOURCES.md §Tarefa 015):** apenas PokéAPI foi **incorporada** (BSD-3). PKHeX (licença não identificada pela API: `NOASSERTION`; GPL no repositório — não integrado, só referência), EventsGallery e pokemon-data (sem licença declarada) **não foram incorporados**. Serebii (Dream Radar) e Dragonfly Cave (locais, só até X/Y e redundante com a PokéAPI) consultados superficialmente, sem dados transcritos. pokepc, catchdex e altissimo1 **não consultados**.
- **Cobertura antes → depois (candidatos):** total 18048 → 18599 (+551); engine-inferred 18033 → 18584; por reprodução 0 → 507; rule-backed 15051 → 15557; gap 2993 → 3025; blocked 3 → 16; dependem do Bank 13959 → 14465; espécies sem dados de obtenção 124 → 124 (as lacunas restantes são de espécies Gen IX/Legends sem encontros na PokéAPI); espécies com candidato por ovo: 133.
- **NÃO resolvido nesta tarefa (sem dado estruturado e licenciado; nada foi inventado):** preservação de origem/OT/movimentos em Pal Park e Poké Transfer; Own Tempo Rockruff e Power Construct Zygarde (a PokéAPI trata como variedades com seus próprios ids e encontros importados; métodos/regras de obtenção específicos não importados); As One (habilidade por variedade de Calyrex já importada; método não); métodos de Hidden Ability (Dream World/Dream Radar/Patch); Pokéwalker, Dream Radar, Ranger, Colosseum/XD (apenas estrutura de receptores); presentes e trocas com NPC além do que a PokéAPI traz como encontro; compatibilidade real de espécies com jogos Switch (continua baseada nos dados importados); registros especiais por QR; eventos históricos com OT próprio. Todos permanecem como lacunas comunicadas.

## D-036 — Revisão de obtenção, desempenho e interface (Tarefa 016, v0.3.1)
- **Reprodução (corrige D-035):** (1) jogos com reprodução = lista explícita `BREEDING_GAME_GROUPS` (Day Care/Nursery/Piquenique; Red/Blue/Yellow, Colosseum, XD, Let's Go, Legends: Arceus e Z-A fora); golpes de ovo importados são só verificação cruzada (`eggMoveVersionGroups` ⊆ lista; teste), nunca única evidência. (2) Produção, recebimento e eclosão do ovo, treinador que choca e origem/OT resultantes são separados em `eggOutcome`: só quando tudo coincide (mesmo jogo, mesmo treinador, sem troca) a origem é esse jogo e o OT é o do jogador; caso contrário **condicional**, listando candidatos. O OT **não** é presumido como o de quem recebeu o ovo (`otOutcomeOf('breeding')` passou de `own` a `conditional`). Os candidatos do motor modelam só esse cenário (`breeding-scenario-same-game-same-trainer`) e declaram os demais como condicionais. (3) Compatibilidade: `pairCompatibility` (Ditto, sexo, sem gênero, grupos, indescobertos) e `breedingFor` (exceções + incenso + linhagem). Exceções condicionais, **sem fonte estruturada verificada** (conhecimento de jogo; PKHeX só como referência): Manaphy não nasce de reprodução, Phione via Manaphy + Ditto, Nidoran♂ via linhagem de Nidoran♀, Volbeat via Illumise; bebês de incenso (Azurill, Wynaut, Budew, Chingling, Bonsly, Mime Jr., Happiny, Munchlax, Mantyke) exigem o incenso entre a geração de estreia e a VI (sem incenso nasce o 1º estágio); a partir da VII, sem exigência (não verificado). (4) Formas regionais: presença para reprodução usa só a forma-base (`pokemon.id < 10000`); nota `breeding-regional-form-follows-mother`; formas regionais seguem sem rota própria. Candidatos por reprodução: 507 → 783 (espécies com candidato 133 → 208), por a lista explícita incluir DLCs e o 1º estágio sem incenso. Evoluções: a cadeia continua exibida no Guia (`describeEvolution`).
- **Capture Planner — movimentos:** «grupo de versões em comum» virou **compatibilidade preliminar** (`simultaneity: 'preliminary'`), com ressalva fixa de que não confirma moveset legal nem preservável até o HOME (também nos exemplares compartilhados, `PRELIMINARY_MOVESET`). Seleção por espécie: para cada grupo de versões, os movimentos aprendidos nele; vence o grupo com mais objetivos, depois maior urgência (`urgencyWeight`: Bank > opcional > desconhecido > sem Bank, +1 com prazo), depois o mais recente — não a ordem alfabética. Objetivos sem candidato multi-movimento recebem candidatos de objetivo único (cobertura 95 → 100% no benchmark). `combinedTotal` informa o total quando a lista é truncada.
- **Capture Planner — desempenho:** a causa dominante era reler e parsear o mesmo shard `movelearn/mNN.json` uma vez por movimento (Move Dex e candidatos). Agora `loadMoveLearnMany` agrupa por shard (cada um lido uma vez, 3 em paralelo, cancelável) e há LRU de 3 shards parseados. `OpenAnalyzer` analisa em **lotes de 150** (mais urgentes primeiro), mantém o pool entre lotes, informa andamento, cede o laço de eventos antes do cálculo e é acionado só por «Atualizar plano»/«Analisar mais N». O limite não omite mais nada: a interface mostra analisados/total, pendentes, falhas de shard e tempo. Índices por espécie e ressalvas montadas só para candidatos exibidos. Sem processamento em segundo plano. Medições: PERFORMANCE.md.
- **Sprites:** das 236 formas que usavam o sprite da espécie, 188 têm arquivo `{espécie}-{forma}.png` no commit fixado do PokeAPI/sprites (Unown, Arceus, Silvally, Burmy, Deerling, Vivillon, Alcremie etc.; `NAMED_FORM_SPRITES`); 48 (Scatterbug/Spewpa, Mothim, Paradox) seguem com substituto rotulado. Sprites femininos conferidos na árvore do mesmo commit (105 ids, iguais). Regionais já usavam id próprio. pokesprite (msikma) consultado: sprites de caixa, imagens © Nintendo; não adotado para Pokémon (segunda fonte sem ganho).
- **Origin Marks:** o repositório msikma/pokesprite tem `misc/origin-marks/home` (código MIT; imagens © Nintendo/Creatures/GAME FREAK) com 8 símbolos do HOME (Game Boy, Pentágono, Trevo, Let's Go, Galar, Sinnoh, Hisui, GO). São **referenciados por URL no commit fixado** e carregados sob demanda (`loading="lazy"`), nunca copiados ao repositório, como os sprites. Paldea, Lumiose e GBA não têm imagem verificada: fallback textual. Sem marca (`none`) e marca desejada desconhecida não exibem selo. Bulbagarden Archives não consultada (política de Bulbapedia; sem licença livre).
- **Seleção múltipla:** List (Origin Living Dex) e HOME Challenges usam `TableView` `selectionMode="multiple"` (Ctrl/Shift/Cmd, Ctrl+A). Com painel lateral, 1 linha abre o painel e 2+ viram seleção; em tela estreita (painel modal) qualquer seleção alimenta a edição em massa e Enter/duplo clique/toque abre o painel. List reutiliza `BulkBar` e o histórico do `ProgressStore`; HC reutiliza `FillControls` (escopo «Selecionados» = todos os níveis dos desafios escolhidos) e o histórico do `RegistryStore`. Itens não elegíveis nunca são alterados e não avaliados são preservados na inversão; posições das caixas não mudam (teste).
- **Fontes:** PKHeX declara GPLv3 (LICENSE; a API do GitHub devolve `NOASSERTION`); permanece só referência técnica, sem código/dados incorporados. Bulbapedia não consultada.
- **Limitações:** exceções de reprodução e incensos não verificados em fonte estruturada; só o cenário mesmo-jogo/mesmo-treinador é modelado; itens de herança, pais de outros jogos/HOME e eclosão em outro jogo não; preservação de movimentos em transferências continua não verificada; `speciesbank`/`preferred` mudaram marginalmente com os novos candidatos; símbolos das marcas dependem de `raw.githubusercontent.com` (offline mostra o texto); medição no navegador só da carga de shards (não do plano completo com progresso real).

## D-037 — Editor de caixas e layouts (Tarefa 017, fase 4)
- Layout = só posição dos objetivos (chaves estáveis); salvo em `settings['box-layout']` (classe A, entra nos backups; também exportável/importável em arquivo próprio `pokemon-bank-legacy-layout`). Presets Classic (catálogo atual), Optimized (por região, sem preenchimento entre dex/sexo/formas), National Dex Order e Custom (cópia editável de um preset).
- Excluir caixa ou retirar objetivo nunca apaga progresso: vão para "Objetivos sem posição"; objetivos novos do catálogo caem em caixas de recuperação ao final; chaves desconhecidas são preservadas.
- Cores de caixa são escolha do usuário (decorativas, sempre acompanhadas do nome da cor): `style` inline com hex é a justificativa registrada para a regra de cores literais.

## D-038 — PWA e uso offline (Tarefa 017, fase 9)
- Service Worker em `public/sw.js`, escopo = diretório do app; versão pela query (`sw.js?v=X`): caches `pbl-shell-X`, `pbl-data-X` (catálogo, cache-first) e `pbl-sprites` (limite de 600 itens). Só caches com prefixo `pbl-`; nunca IndexedDB nem caches de outros projetos.
- Nova versão fica em espera; o usuário aceita ("Nova versão: atualizar"), após `flush` das gravações pendentes. Navegação é network-first (sem ficar preso em versão antiga).
- Download seletivo por grupo (catálogos, encontros, movimentos/habilidades, Planner) a partir de `manifest.json`; sprites só os já exibidos (CORS, mensuráveis). Limite configurável em `localStorage['pbl-offline-limit-mb']`. Sem Service Worker em desenvolvimento.
- Ícones gerados por `scripts/make-icons.mjs` (identidade própria: grade de caixa 6×5).

## D-039 — Consolidação v0.9.0 (Tarefa 017, fases 1, 2, 3, 8, 10)
- Evolução: o guia mostra a cadeia completa (raiz → estágios finais) com os requisitos importados; obter por evolução ≠ pré-evolução transferida (mantém a origem dela). Herança (Everstone, habilidade oculta, golpes de ovo) não altera espécie/origem/OT e golpes de ovo isolados não provam reprodução (lista de jogos explícita).
- Fonte nova estruturada: Pokédex regionais da PokéAPI (`pokedexes`, `pokedex_version_groups`, `pokemon_dex_numbers`, mesma revisão fixada). Presença na Pokédex do jogo alimenta `abilitymap.presence` da variedade padrão (substitui o aprendizado como indicador, mantido para as demais variedades) e o relatório de cobertura. Não prova obtenibilidade nem registro no HOME. Os 123 sem encontro continuam sem local: lacuna registrada.
- Capture Planner: tarefa manual e `hideDone` (prefs). Lotes/cancelamento da v0.3.1 já eliminam o limite silencioso; Web Worker não adotado (cálculo medido: 235 ms para 150 objetivos).
- Visão geral: contagens por módulo sem percentual (catálogo parcial) e sem somar módulos sobrepostos. Backup: prévia detalhada, data do último backup e lembrete em localStorage (preferência do dispositivo, fora do backup).
- Não consultado nesta tarefa (sem fonte estruturada acessível verificada, sem invenção): eventos de distribuição, Pokéwalker, Dream Radar, Ranger, Friend Safari, DexNav, SOS, Island Scan, Max/Tera Raid, Own Tempo Rockruff, Power Construct, As One, Battle Bond, Mew, Spinda. Permanecem como lacunas em COVERAGE.md.

## D-040 — Origin OT Living Dex, v0.10.0

- Layout clássico v3 com 65 caixas. Fator Gigantamax é um objetivo de exemplar sem forma de batalha armazenada. Greninja Battle Bond usa chave independente de Greninja e de Ash em batalha. Layouts personalizados seguem o fluxo de reconciliação existente.
- A meta por estreia é calculada em dex-target.ts, independentemente da cobertura de encontros. preferred.json continua sendo índice de candidatos, sem autoridade para definir o alvo da Dex. Seleção manual tem precedência.
- Registro direto no HOME usa registration_confirmed, que já inclui posse e transferência. Não preenche origem efetiva, rota ou OT ausentes.
- Imagem de Paldea referenciada em PKHeX.WinForms/Resources/img/Markings/gen_sv.png (kwsch/PKHeX, 64cacb5). Hoenn III, Sinnoh IV e Unova V são rótulos internos.
- own-ot.ts é guia editorial parcial, sem promover o nível de evidência das rotas. Referências comunitárias de consulta em 18/12/2026: Serebii, páginas Legendary Pokémon de Ruby/Sapphire, Diamond/Pearl, Black/White, X/Y, Sun/Moon, Sword/Shield, Legends: Arceus, Scarlet/Violet e Legends: Z-A, Eventdex, Old Sea Map, QR Scanner e missões de Mega Dimension. Métodos sem validação individual, acesso a eventos antigos e OT após GO exigem conferência do exemplar.

## D-041 — Sprites e lista do vídeo JmashTV no Special Pokémon
- Cada linha do Special Pokémon exibe o sprite da espécie (56 px, `alt=""`, carregamento sob demanda), reutilizando `Sprite` da Origin Living Dex. Formas usam o id do `forms.json` quando houver imagem própria; senão, o sprite da espécie. Teste garante sprite para toda espécie do catálogo.
- Nova categoria `jmashtv-checklist` (52 objetivos): espécies nomeadas no vídeo "100% Pokémon HOME: Everything To Do Before Pokémon Bank Shuts Down" (JmashTV, 16/03/2024), lidas uma vez da transcrição automática do YouTube em 18/12/2026 (nenhum conteúdo do vídeo é redistribuído). Fonte única comunitária: grau `documented`, `optional` (marcável, fora do denominador), disponibilidade `unverified`.
- Fora da lista por não serem nomeados de forma legível: iniciais de Sinnoh/Hoenn e evoluções, cinco Ultra Beasts, "MCA" e "furu" (transcrição ambígua). Spinda, Diancie, Hoopa e Shiny Genesect já existiam em outras categorias.
- Gerado por `scripts/import/special.mjs` (catalogVersion `sp-2026-12-18`).

## D-042 — Pokémon GO Living Dex (rota `#/go-living-dex`)
- Módulo próprio: uma vaga por espécie nacional (sem sexo/formas), caixas de 30 (6×5), marcação «já enviado ao HOME» por clique. Lançamento no GO, reides/ovos/eventos vêm de APIs lidas **em tempo de execução** (exceção deliberada à regra «sem rede no app», pedida pelo usuário para a lista se atualizar sozinha): pokemon-go-api (Game Master; `pokedex.json`, ~1 MB gzip, baixado e destilado em Web Worker, 1×/24 h), pogoapi.net `released_pokemon` (segunda fonte; **defasada** — arquivo de jan/2026, comunidade encerrada em CD 80) e ScrapedDuck/LeekDuck (`raids`, `eggs`, `events`, 1×/h). Sem polling: só ao abrir a página ou em «Atualizar dados». Falhas mantêm o cache e são exibidas.
- «Lançado» é **inferido** (não há campo de lançamento nas fontes): ícone no Game Master + pogoapi = lançado; só um = «provável» (exibido como lançado); aparição em reide/ovo/evento = lançado; nenhum = cinza. Sem a segunda fonte, o ícone basta. A correção manual por espécie (automático → lançado → não lançado) sempre prevalece e fica em `settings['go-dex']`.
- «Última vez visto»: nenhuma fonte tem histórico; o app registra a data em que **ele** observou a espécie (reide/ovo/evento em andamento = hoje; evento encerrado = data de término) e nunca regride a data. Vale só desde a primeira visita; o painel diz isso. Eventos futuros viram «em breve».
- Persistência: progresso, correções e «visto» em `settings['go-dex']` (classe A, entra nos backups, sem migração de esquema). Cache das fontes em `localStorage['pbl-go-cache']` (só do dispositivo, fora dos backups).
- Limitações: Arceus, Phione e Manaphy etc. podem aparecer como lançados por terem ícone no Game Master sem confirmação oficial (ajuste manual); nomes de eventos vêm do LeekDuck em inglês; reides só mostram o que está ativo agora. Sem dependência nova.
- **Revisão (mesma sessão):** a interação passou a espelhar a Origin Living Dex — `SelectionContext`/`useSelection` e as funções puras de `domain/selection` (Ctrl/Cmd+clique, Shift+clique, Shift+setas, Seleção rápida, Ctrl/Cmd+A, Esc, Espaço), grade `role="grid"`, navegação de caixas, «Selecionar caixa(s)», «Selecionar intervalo até aqui», barra de edição em massa e Desfazer/Refazer (Ctrl/Cmd+Z/Y, até 100 ações). Diferença: o histórico é próprio do módulo (não o `ProgressStore`) e é zerado ao sair da página; o estado continua em `settings["go-dex"]`, sem novo esquema. «Marcar no HOME» em lote ignora (e informa) espécies não lançadas; corrigir o lançamento também funciona em lote.
- **Atualização:** substitui o critério 24 h/1 h por **uma vez por dia a partir das 10h01 locais** (`isDue`): ao abrir a página ou voltar à aba depois desse horário, se a última atualização for anterior ao último 10h01. Não há agendador em segundo plano (o navegador não executa nada com o app fechado) nem polling; «Atualizar agora» força. Falha mantém o cache e tenta de novo ao reabrir/voltar à aba. Efeito colateral: reides/ovos só são vistos na leitura diária, então aparições curtas entre duas leituras podem não ser registradas.

## Drive: reconexão sem novo login
- **Revisto por D-067:** a renovação silenciosa descrita abaixo abria janelas do Google.
- Problema: o token OAuth (1 h, sem refresh token em página estática) vive só na memória; ao reabrir o site ou expirar, exigia seletor de conta e dois cliques.
- Decisão: lembrar **apenas** o e-mail da conta e se a sincronização estava ativa (`localStorage['pbl-drive-account-v1']`; nunca o token — exceção temporária por aba em D-068). Ao abrir Configurações, carrega o Google Identity e tenta `prompt: 'none'` com `login_hint`; a expiração de 1 h também é renovada em silêncio. Se o Google exigir interação (sessão fechada, cookies de terceiros bloqueados), cai em "Reconectar" com um clique, sem seletor de conta. "Desconectar" esquece a conta.
- Limitação: a renovação silenciosa depende do navegador permitir o fluxo sem interação; não foi testada contra o Google real nesta sessão.

## GO Living Dex: Míticos só com ícone
- Dados reais (2026-12-19): o Game Master (pokemon-go-api) traz ícone de Arceus, Phione, Manaphy e Zeraora sem que o pogoapi.net os liste; nos demais Míticos as duas fontes concordam. O ícone sozinho passava como "provável" (disponível).
- Decisão: Mítico (`pokemonClass` MYTHIC, guardado como `m` no cache) com ícone e fora do pogoapi.net → `unreleased`. Aparição em reide/ovo/evento ou correção manual continuam prevalecendo. Cache sem nenhuma marca `m` é baixado de novo.
- Limitação aberta: as fontes também omitem espécies já lançadas (sem ícone e fora do pogoapi.net, p. ex. Magearna; Basculegion #902 nem consta no Game Master). Ficam como "não lançado" até aparecerem em evento ou serem corrigidas por espécie. Não há fonte estruturada gratuita adicional verificada.

## GO Living Dex: pvpoke como fonte principal de lançamento
- O pogoapi.net está defasado (omite Minior, Mimikyu, Toxel, Pyukumuku, Blipbug e ~20 outras já lançadas). O gamemaster do pvpoke (MIT, atualizado em 09/12/2026) traz `released` explícito e cobre as 1025 espécies; comparado com as demais fontes em 2026-12-19: +23 espécies lançadas e Arceus/Phione/Manaphy corretamente fora.
- Decisão: pvpoke indica lançada → `released` (cache `released3`, baixado junto do catálogo ou sozinho se faltar). A regra anterior (ícone + pogoapi; Mítico só com ícone = não lançado) continua para o que o pvpoke marca como não lançado (Ditto, Shedinja, Spewpa, Cosmog, Cosmoem). Aparição e correção manual prevalecem. Sem a fonte, volta ao comportamento anterior.
- Custo: +1,4 MB por dia (JSON bruto, sem dependência nova); só os números nacionais lançados ficam no cache.

## GO Living Dex: espécies bloqueadas na transferência GO → HOME
- Spinda, Zygarde (todas as formas do GO) e Eternatus não transferem (Serebii, 2026-12-19; ver DATA_SOURCES.md). `releaseOf` devolve `blocked: true`; `isAvailable` os exclui da contagem de disponíveis, da visão «Faltam», da marcação «No HOME» (inclusive em massa, contada como ignorada) e da leitura de leitor de tela («Bloqueado»). Desmarcar o que já estava marcado continua permitido; o progresso salvo nunca é apagado.
- Bloqueios de forma/exemplar e formas que mudam ao transferir ficam só como texto informativo (`GO_HOME_NOTES`), pois a Living Dex guarda uma espécie por vaga. Lista estática: revisar se o GO mudar a regra.

## GO Living Dex: exceção por pré-evolução
- Espécie não lançada no GO é **disponível** se alguma pré-evolução (`evolvesFromId` do catálogo, qualquer profundidade) está lançada e não bloqueada: envia-se a forma inicial e evolui-se em outro jogo. `ReleaseInfo.viaEvolution` guarda a pré-evolução; `status` continua `unreleased` (o fato de lançamento não muda), mas `isAvailable` passa a ser verdadeiro. Rótulo «evolui fora do GO»; entra em «Faltam», nas contagens e na marcação (em massa também).
- Correção manual «não lançado» prevalece; espécie bloqueada nunca é liberada. Com os dados de 2026-12-19 vale para Archaludon (← Duraludon), Farigiraf (← Girafarig) e Basculegion (← Basculin).
- Limitação: o catálogo não distingue forma da pré-evolução. Basculegion evolui da forma Basculin-White-Striped; se ela não existir no GO, a exceção não vale e o ajuste manual é necessário. Não verificado nesta sessão.

## Aviso "Nova versão: atualizar"
- O Service Worker é registrado como `sw.js?v=<version do package.json>`; sem mudar a versão a URL não muda e o navegador não detecta atualização (o aviso não aparece, embora a navegação já traga o JS novo). **Toda publicação com mudança de código deve incrementar `version` em package.json** (0.14.1: mobile, Drive, GO).

## Histórico de versões e revisão de interface (v0.16.0)

- Ao incrementar a versão em `package.json`, adicione no topo de `CHANGELOG.md` uma seção `## vX.Y.Z` com uma mudança visível por `- item`. A página `#/changelog` usa o mesmo arquivo, carregado sob demanda. A suíte verifica a correspondência da primeira entrada com a versão do aplicativo.
- O menu no celular usa o diálogo modal do Spectrum 2 e deixa o tema em Configurações. Backup e oportunidades do GO aparecem antes das seções longas que antes os precediam.

## Busca e localização nas Living Dex (v0.17.0)

- Origin e GO usam o mesmo índice local de nomes, identificadores disponíveis e números da Pokédex. A busca textual prioriza nome exato, depois prefixo e ocorrência parcial. Consultas numéricas aceitam listas e intervalos inclusivos, sem duplicar resultados em intervalos sobrepostos.
- Nas caixas, a mesma busca filtra o destaque e os atalhos de localização. Grade e Lista exibem os resultados da consulta. O filtro aplicado e o texto são independentes para facilitar a recuperação de uma busca vazia.
- O filtro «Em jogo agora» no GO usa aparições diretas do cache. A seção «Faltantes em jogo» também considera oportunidades por evolução compatível.

## Navegação e progresso na Origin Living Dex (v0.18.0)

- As caixas preservam suas posições e pulam vagas reservadas ao mover o foco. O salto para a próxima caixa com resultados ou faltantes procura fora do conjunto visível e pode retomar no início do layout.
- O botão «Ver resultados na grade» usa a consulta atual. «Ver na caixa» encerra o painel e posiciona o foco na entrada. Links de outros módulos continuam abrindo os detalhes.
- Ações de progresso usam o registro local durante o carregamento ou uma falha do guia. Marcar transferência continua exigindo a rota conhecida usada pelo fluxo existente.

## Planejamento e lista pessoal (v0.19.0)

- A lista pessoal abre pelo endereço `#/capture-planner?tab=list` e funciona sem carregar o catálogo. O plano mantém os parâmetros do último cálculo para sinalizar alterações pendentes na configuração.
- Os filtros de coleção usam o jogo inicial da rota calculada e a compatibilidade da origem declarada de exemplares possuídos. Outras condições do objetivo continuam sujeitas a verificação.
- Candidatos e encontros consultados vão para resumos e etapas da estrutura de tarefas atual. Tarefas de candidatos preservam as ressalvas e identificam duplicatas por espécie e conjunto de objetivos. Os links da Origin Living Dex preferem a chave explícita do objetivo e recorrem à busca quando a entrada não está no layout.

## Interface e construção da Origin Living Dex (v0.19.0)

- Os filtros ativos são removíveis e usam as preferências existentes. A Grade reinicia a janela progressiva ao mudar a consulta, o filtro ou o preset. Mudanças de progresso que alteram a lista de resultados preservam a janela carregada.
- Planejar é uma transição explícita de pendente para planejado. A lista copiável deduplica objetivos da visualização e usa apenas posições do layout atual. As variantes exibem seus próprios estados.
- Criar tarefa a partir de um objetivo abre um rascunho editável. Somente a ação de salvar grava a tarefa com a chave `dex:` do objetivo, sem atualização paralela de progresso ou mudança no esquema de backup.

## GO Living Dex: «Em jogo agora e em breve» só com faltantes, «como obter» e notificações
- A seção lista apenas espécies disponíveis e ainda não enviadas ao HOME (`missingDexes`). Clicar numa espécie (aqui ou na grade/boxes) abre `ObtainPanel`: aparições atuais (`GoCache.sources`: nível da reide, tipo de ovo ou evento, do ScrapedDuck/LeekDuck), eventos futuros e, se evolui, o custo (pokemon-go-api `pokedex/id/{pré-evolução}.json` → `evolutions`, consultado sob demanda e deduplicado). Nenhuma API consultada informa aparições selvagens, pesquisas ou trocas: o painel diz isso em vez de inferir. `GoCache` ganhou `sources` (cache do dispositivo; ausente = relê as fontes).
- Notificações (opt-in, Notification API; `showNotification` pelo Service Worker quando existir): avisam faltante em jogo agora, faltante em evento futuro e espécie nova no jogo. Avaliadas ao abrir o app/atualização diária, sem polling nem servidor; **não avisam com o app fechado**. Memória de avisos em `localStorage` (`pbl-go-notify`, `pbl-go-notify-mem`), fora dos dados pessoais; a 1ª avaliação cria a linha de base de «novos no jogo» sem avisá-los.

## GO Living Dex: linha evolutiva e formas regionais em «em jogo» e «como obter»
- Aparição de uma pré-evolução vale para a espécie faltante da mesma linha (Clobbopus em ovo → Grapploct), via `expandHits` sobre `GoCache.edges` (pokemon-go-api: `evolutions` de cada entrada e de suas `regionForms`; Alola, Galar, Hisui e Paldea). A forma regional vem do nome do ícone do ScrapedDuck (`pm194.fPALDEA`); Wooper de Paldea leva a Clodsire, nunca a Quagsire; Growlithe de Hisui leva a Arcanine. O painel «Como obter» lista como «Desconsiderado» as aparições de pré-evoluções cuja forma não evolui para a espécie.
- Limitações: só as quatro formas regionais afetam a evolução; outras (ex.: Basculin de Listras Brancas → Basculegion) são tratadas como forma normal. Cache sem `edges` (versões antigas) relê o catálogo e as aparições uma vez.

## Interface da Origin Living Dex: espaço vertical e navegação (v0.20.0)

- O tamanho do sprite nas Caixas é derivado da altura da área rolável (ResizeObserver no contêiner, degraus 72/56/48/40/32 px) para que as 5 linhas da caixa caibam sem rolagem. A estimativa de altura fixa (`CHROME_HEIGHT`) é aproximada; abaixo de 32 px a área volta a rolar.
- Ocultar controles é preferência de dispositivo em `localStorage` (`pbl-dex-focus`), fora dos dados pessoais. A tecla `/` é documentada em Atalhos e ignorada em campos editáveis (D-15).
- A troca de entrada pelo painel (`[`, `]`, setas, Próx. faltante) só move as caixas quando a seleção muda, para não anular a navegação manual por caixa.

## Linguagem visual da Origin Living Dex (v0.21.0)

- Superfícies em camadas com tokens do Spectrum (`layer-1`, `layer-2`, `base`) e cantos `xl`; estado obtido tem borda `green-700` além do texto e do ícone (D-02: nunca só cor). Destaque da caixa atual por contorno, não por preenchimento, para manter o contraste.
- As ações de seleção em massa ficam em `MenuTrigger`/`Menu` do S2. As ações de progresso do painel ficam no cartão do cabeçalho; «Ajustar etapa» e a criação de tarefa permanecem em «Meu progresso».
- `ROW_EXTRA` e `CHROME_HEIGHT` (BoxesView) acompanham o espaço do desenho da célula; revisar quando o desenho mudar.
- v0.21.1: cantos voltam a `default`/`lg` (consistência com os chips de marca); Filtros e opções passou de `Disclosure` para `DialogTrigger` + `Popover` S2, poupando uma linha vertical. `CHROME_HEIGHT` reduzido para 190.
- v0.21.2: no celular (`max-width: 599px`) a barra de controles move Seleção rápida, Somente faltantes e Etapa para o popover Filtros, troca o SegmentedControl por Picker (rótulos truncavam) e leva «Próxima caixa com faltantes» ao menu Mais; região e categoria somem (o seletor de caixas já cobre todas). A borda da barra fixa foi removida: `borderBottomWidth` do style macro desenhava as quatro bordas.
- v0.21.3: o painel navega na ordem dos resultados, separada da ordem de seleção em massa. Se o objetivo aberto sair do recorte ao registrar progresso, a ordem anterior mantém a posição de referência. No celular, busca, visualização, filtros e ações de caixa ficam em uma barra fora da área rolável da coleção.

- v0.22.0: Faltantes por área usa os encontros selvagens do recorte por edição e variedade. Agrupa condições sem somar chances e sem confirmar sexo, forma ou origem.
- v0.22.1: a vista Por área compartilha os filtros e a navegação da Dex e mantém a edição e a busca ao abrir detalhes. O progresso filtra cada objetivo por chave, sem recarregar encontros. A contagem deduplica variedades visíveis por pokemonId.
- v0.23.0: Por área reutiliza EntryCell. O filtro temporal age por método e condição, preservando encontros sem restrição registrada. O relógio local é reavaliado nas transições e ao retomar a aba.
- v0.23.1: no celular, a navegação global ocupa o rodapé. A Origin Living Dex compartilha a barra com a navegação por portal e reserva a linha acima para os controles da vista.
- v0.24.0: instalação compartilhada entre o menu móvel e Configurações. Consumir cada convite uma vez e guardar sua referência local durante a confirmação. Ícones gerados por scripts/make-icons.mjs com margem segura para máscaras.
- v0.24.1: usar o convite nativo quando disponível. No Firefox, explicar o fluxo do sistema em uso conforme a Mozilla ([Android](https://support.mozilla.org/en-US/kb/use-web-apps-firefox-android), [iOS](https://support.mozilla.org/en-US/kb/add-website-shortcut-your-home-screen-ios), [Windows](https://support.mozilla.org/en-US/kb/web-apps-firefox-windows)).
- v0.25.0: Perfil reutiliza trainer-profiles. Para OT próprio, o perfil escolhido tem prioridade, seguido da edição exata sem ambiguidade e do HOME informado manualmente. GO aceita os dois identificadores históricos. A visão geral usa o filtro de espécies da Dex para manter os totais por geração.
- v0.25.0: links Spectrum independentes compartilham os ícones e a seleção da rota entre a barra retrátil e o menu móvel ancorado à direita. O perfil fica fora da rolagem, com a contagem do prazo compartilhado do Bank.
- v0.25.2: a janela usa a altura dinâmica limitada à área visível sem zoom. No Firefox, a instalação é confirmada pelo navegador e pelo sistema.
- v0.25.1: a visão geral abre a primeira geração incompleta, mantém a escolha na sessão e ordena os faltantes por planejamento e número nacional.
- v0.26.0: no celular, os títulos permanecem acessíveis sem ocupar uma linha. A barra reúne Visão geral, Origin Living Dex, Capture Planner, menu e perfil. A inicial reutiliza Sprite das caixas.
- v0.26.1: os metadados do navegador usam as cores literais da base Spectrum (#111111 e #ffffff), pois não aceitam tokens CSS. O manifesto estático usa o fundo escuro durante a abertura. A propriedade color-scheme no documento segue o Provider para incluir as áreas do sistema fora dele.
- v0.27.0: a página estende a base Spectrum até as bordas com viewport-fit=cover. O documento recebe a mesma cor dos metadados fora do Provider. O menu protege a área inferior e a raiz protege as demais. No GO, seleção e histórico só aparecem quando aplicáveis.
- v0.28.0 — prefs.appearance é opcional e independente do modo de cores. Sem escolha, mantém o visual original. Atributos do shell e tokens S2 permitem variar superfícies, navegação e caixas sem alterar sprites, medidas de virtualização ou estados de progresso.
- v0.29.0 — prefs.widgets guarda a seleção por dispositivo. Sem preferência, só o contador aparece. A seleção vazia é válida. O contador usa BANK_DEADLINE e atualiza na virada do minuto enquanto a aba está visível. Backup permanece acessível e as opções avançadas ficam em Disclosure S2.
- v0.33.0 — Navegação principal: prefs.navOrder guarda IDs por dispositivo. Rotas novas entram no fim. Os links S2 preservam o clique curto e a rolagem nativa. Segurar por 500 ms ativa a reordenação, também disponível com Alt + ↑/↓. Os atalhos móveis permanecem fixos.
- v0.30.0 — Os anéis SVG decorativos usam tokens S2 e acompanham os números do contador. A escala é de 100 dias (ampliada em blocos de 100 se necessário), 24 horas e 60 minutos. O widget collection mantém o resumo. Capturas, gerações e as cinco espécies com edição mais recente são independentes e compartilham o índice.
- v0.33.0 — O botão Tema reúne modo de cor e estilo visual em um Popover S2. As duas escolhas continuam independentes e são aplicadas imediatamente. No celular o botão permanece em Configurações.
- v0.31.0 — Os estilos usam tokens do Spectrum no shell e preservam os estados das coleções. As regiões têm siglas decorativas de 20 px e as edições usam imagens externas de 24 px com nome acessível e carregamento sob demanda. O contador atualiza a cada segundo na aba visível e só anima os algarismos alterados, respeitando movimento reduzido.
- v0.32.0 — A ordem de prefs.widgets define a ordem visual e de teclado. Os cartões flexíveis crescem por linha. No Bank, o marcador percorre os últimos 100 dias, com ondas SVG no trecho restante. A animação respeita movimento reduzido e pode ser pausada sem interromper o relógio.
- v0.41.0: o filtro de origem desejada usa o grupo (não a marca, que une origens como Kanto VC e Johto VC) e conta faltantes por grupo. O treinador exibido segue applicableProfiles.
- v0.41.0: o progresso por jogo usa o rótulo de jogo do catálogo (Special; intervalos não são expandidos). Nas demais ferramentas um item conta em cada jogo que o cita.

- v0.42.0 · Menu de contexto: um único `MenuTrigger`/`Menu` S2 ancorado no ponto do clique (`ui/context-menu.tsx`); `contextmenu` cobre botão direito e teclado, temporizador de 500 ms cobre o toque (iOS). Toda ação do menu também existe por outro caminho na tela ou na ficha, exceto cópias e atalhos de filtro. “Caça” é o estado `planned` existente, sem mudança de esquema.
- v0.43.0 · Raridade por chance de encontro: verde ≥30%, amarelo 10–29%, vermelho <10% (faixas de exibição, não são dados do jogo). O número acompanha sempre a cor. Ícones de método são próprios (S2 não os oferece) e decorativos.
- v0.44.0 · Temas GO, HOME e 3DS mantidos a pedido do usuário: lembram os aplicativos originais sobre componentes Spectrum 2 (cores e superfícies próprias são exceção registrada). Restam fora do padrão: seções `details` nativas (Famílias, Planner, Drive, Radio), botões próprios em listas, cartões e editor de caixas e cores fixas em parte do CSS.
- v0.45.0 · Tela de abertura estática no `index.html` (sem JS nem dependência), removida no primeiro render, sem tempo mínimo. Usa cores literais iguais à base S2 porque os tokens ainda não existem; segue o tema do sistema, não a preferência salva. “Caça” não foi levada ao GO: exigiria novo estado no esquema.
- v0.45.1 · Rótulos de componentes S2 com interpolação devem ser uma única string (template literal): com vários nós o componente não os envolve em `Text` e o texto sobe.
- v0.46.0 · Vínculos entre módulos (`domain/cross-links.ts`): sugestões derivadas, nunca gravadas nem aplicadas sozinhas; só a recusa persiste (`settings['cross-link-dismissed']`, entra nos backups). Há vínculo apenas por forma com caixa própria, origem exigida pelo objetivo, par HOME Challenge de mesma espécie e origem, ou Battle Bond. Ficam fora: registro Shiny Ash-Greninja por QR (não é exemplar), forma temporária Ash-Greninja, conjuntos parciais de desafios, movimentos, Move Dex e GO Living Dex.
- v0.46.0 · Temas GO, HOME e 3DS em `themes.css`: superfícies, molduras e formas próprias sobre componentes Spectrum 2, com cores em `light-dark()` (mesma exceção da v0.44.0); nenhuma arte dos jogos é incluída.
- v0.47.0 · Pokémon GO: nomes de fontes e critérios de inferência saem do fluxo de uso e ficam só em “Ajuda, avisos e dados”. “Como obter” agrupa aparições iguais (própria e por pré-evolução); o painel é lateral a partir de 1100 px e diálogo abaixo disso; com ele aberto, o modo Caixas mostra uma caixa. Selvagens, pesquisas e trocas seguem declarados como não acompanhados.

## D-048 — Hall da Fama e leitura de arquivos de Pokémon (v0.48.0)

- **PKHeX (GPLv3):** não integrado. Incorporar código ou tabelas exigiria distribuir o app inteiro sob GPLv3 (decisão do usuário, não tomada). `src/domain/pkfile.ts` é leitor próprio; o PKHeX serviu de referência do formato (posições, cifragem, tabelas numéricas de índice interno e de caracteres). Os arquivos de exemplo dele foram usados só localmente.
- **Dados:** um registro `hall:<id>` em `settings` por save (backup e Drive sem migração de esquema). Nada aqui marca posse ou registro em outros módulos.
- **Não preenchidos:** nomes de item e de local (sem fonte no app), nome da forma alternativa, nature de arquivos Gen I/II. Habilidade de `.pk3` é deduzida pela posição. Arquivos japoneses de Gen I/II não são lidos. Legalidade não é verificada.
- **Derivados:** `species-traits.ts` (curva de experiência e proporção de sexo, PokéAPI) para nível e sexo quando o arquivo não os grava.
- **Auditoria:** removidos `ComingSoon`, `rowCompletion` e `useHashRoute` (sem uso); busca e formatação unificadas em `domain/text.ts`; `flushAll` único.

## D-049 — Uso da Origin Living Dex no celular (v0.49.0)

- View Transitions dos avisos não capturam a raiz (`:root { view-transition-name: none }`): a página continua recebendo toques durante a animação.
- O “Desfazer” de um aviso só age se nenhuma outra alteração ocorreu depois; caso contrário, orienta a usar o histórico.
- O progresso conta o recorte da coleção; “Somente faltantes” e o filtro de etapa não reduzem o total.
- No celular, ficha e busca ganham uma entrada no histórico do navegador para o botão voltar fechá-las. Gestos horizontais são atalhos; os botões continuam disponíveis.
- “Próximo faltante” recomeça do início da ordem quando não há pendências adiante.

## D-050 — Cartões da Visão geral (v0.50.0)

- Conteúdo de jogos restrito ao conferido em serebii.net (ribbons, eventos diários de HeartGold/SoulSilver, estações de Unova, Pokéarth) e PokéBase (climas de rotas). Clima diário da Wild Area e outras tabelas sem fonte verificável ficam de fora.
- Tudo é calculado localmente pela data do aparelho; não há notícias de rede nem clima em tempo real.
- Faixa de cor sólida e ícone reforçam o título; a cor nunca é a única informação. Sem gradientes decorativos.
- `prefs.widgetsSeen` faz cartões novos aparecerem uma vez para quem já tinha uma seleção salva, sem alterar a ordem anterior.

## D-051 — Widgets compactos e clima por data (v0.51.0; substitui o clima de D-050)

- Grade de 2 colunas (4 em telas largas) com widgets pequenos e médios; pequenos sem par ocupam a largura do par, sem reordenar o DOM.
- Clima mostra somente o que muda com a data. Dias de chuva de Unova: PokéBase (pokemondb.net/pokebase/299707). Neve e granizo de inverno: trecho exibido pelo buscador da página de granizo da Bulbapedia (a página não foi consultada automaticamente). Lake of Rage sem chuva às quartas: PokéBase. Tabelas não conferidas no jogo; locais com tabela incompleta (Icirrus City, Virbank, Floccesy, Route 8 no inverno) ficaram de fora.

## D-052 — Widgets temáticos, rotação e marcação rápida (v0.52.0)

- Widgets com setas passam sozinhos, com botão de pausa (WCAG 2.2.2); pausam com mouse/foco e começam parados com movimento reduzido.
- As formas com cores sólidas em degradê (Poké Ball, grama, anel de insígnia) são ilustração funcional, não gradiente decorativo.
- O contador do Bank perde a animação de fluxo e vira uma Poké Ball.
- "Toque para marcar" é um modo explícito, com faixa visível e saída; desliga ao sair da tela.

## D-053 — Datas de calendário no fuso do aparelho (2026-12-22)

`domain/local-date.ts` substitui `toISOString().slice(0, 10)` onde a data é a do usuário (registro obtido, nomes de arquivo). Dados já gravados não são reescritos.

## D-054 — Caches que atravessam versões (2026-12-23)

`pbl-assets` guarda os arquivos com hash no nome (até 250) em todas as versões. Na ativação, os dados offline da versão anterior só passam à nova se o SHA-256 bater com o manifest novo (sem manifest, sem cópia). Navegação: rede primeiro, com a cópia guardada após 3,5 s. Verificado no Chrome com Service Worker real; a espera em rede lenta não foi simulada.

## D-055 — Densidade visual da Origin Living Dex

Ordem, dados e progresso não mudam. A marca de origem fica discreta no canto da célula; o esmaecimento de faltantes é reforço (o estado segue indicado pelo controle de marcação e pelo texto). No celular o aviso permanece no topo, para não cobrir as células durante a marcação.

- v0.56.0 · Estilo visual "Pokémon Scarlet" (`data-look="scarlet"`, `src/themes.css`): mesmas regras dos demais estilos — só superfícies, molduras e formas em CSS, sem arte do jogo; componentes, foco e tipografia do S2. Texto branco do título fica só sobre o vermelho (contraste AA); em `forced-colors` a faixa é removida.

## D-056 — Correções gerais de interface (v0.57.0)

- `--page-top` define a posição do título em todas as telas; `.page-card` dá a painéis avulsos a moldura do estilo ativo; `.page-sticky` só recebe fundo do tema fora do estilo Original (que não define `--page`).
- "Somente faltantes" saiu da barra de preenchimento: gravava a mesma preferência de "Só faltantes", já visível na página.
- O texto "Caixas 1–2 de N" saiu da navegação; a posição continua na placa de cada caixa.

## D-057 — Linguagem única de interface (v0.58.0)

- Peças comuns em `src/ui/Collection.tsx` (cabeçalho, histórico, "Só faltantes", "Selecionar", filtros ativos, estado vazio), `SelectionBar.tsx`, `shortcuts.ts` e `undoable.ts`; os módulos não criam variações próprias. Glossário e padrões: docs/DESIGN.md §7.
- O estilo Original é a base de projeto e conferência; os outros estilos só mudam superfícies e molduras.
- "Pendente" (conferido e ausente) substitui "Falta" no controle de marcação dos registros, porque "faltante" inclui também os não avaliados. Dados e contagens não mudam.
- Desfazer pelo aviso só age se nada mudou depois (antes só na Origin; agora também nos registros).
- "Limpar busca e filtros" preserva a ordem escolhida; ordem não conta como filtro ativo.

## D-058 — Primeira versão pública (v1.0.0)

- **Imagens pela jsDelivr.** Em 2026-12-29 o `raw.githubusercontent.com` respondeu HTTP 429 após 5 a 10 s (60 de 126 imagens da Origin Living Dex sem carregar). A CDN entregou 30 arquivos nunca pedidos em até 0,74 s, com cache imutável. `domain/mirror.ts` converte os endereços na exibição (o pipeline de dados não muda); se a CDN falhar, `app/image-mirror.ts` usa o GitHub. O Service Worker reaproveita imagens guardadas pelo endereço antigo. Os dados do GO fazem o inverso (GitHub primeiro, por serem mais recentes).
- **`ErrorBoundary`** por tela e na raiz, em HTML e CSS próprios: precisa funcionar quando o Spectrum é a causa. As cores literais repetem as do Spectrum, como na tela de abertura.
- **Google sob demanda.** `DriveSettings` só é montado com a seção aberta; antes, abrir Configurações baixava o script de login do Google para qualquer visitante.
- **Boas-vindas** só sem progresso e sem dispensa (`prefs.welcomed`). Ajuda, privacidade e créditos ficam em uma única tela (`#/about`).
- **Sem Content-Security-Policy por ora:** o GitHub Pages só permite `<meta>`, e o login do Google não pode ser testado fora do endereço publicado; uma regra errada quebraria a sincronização.
- Em aberto, por decisão do mantenedor: licença do código.

## D-059 — PokéBridge, auxiliares e revisão de interface (v1.1.0)

- **Nome.** Muda só o que se lê (página, app instalado, ícone, textos, nome do arquivo de backup). Endereço, repositório, prefixo `pbl-`, `BACKUP_APP` e arquivo do Drive ficam: trocá-los perderia o progresso salvo ou quebraria backups antigos.
- **Auxiliares.** Brigette é a anfitriã do Pokémon Bank nos jogos, sem título de professora; a interface usa só o nome. Willow aparece como "Professor Willow", apenas na tela do GO. Os recados são textos do site, montados com dados já calculados, e podem ser desligados (`prefs.assistant`). Com eles desligados, o aviso de backup e o carrossel do GO continuam.
- **Retratos** do Pokémon Showdown, por referência. Sem conexão, a inicial do nome ocupa o lugar.
- **`Toolbox`** substitui os painéis recolhíveis empilhados: no celular, a lista da Move Dex começava perto do meio da tela.
- **Menu do celular** mostra todas as telas em blocos e deixa de repetir "Recentes" (que segue na busca do computador). Os títulos dos grupos somem se a ordem escolhida pela pessoa misturar os grupos.

## D-060 — Configurações em seções e "Baixar tudo" (v1.2.0)

- **Lista e detalhe** no lugar de painéis recolhíveis: ao lado do conteúdo a partir de 1200 px, em telas separadas abaixo disso. A seção continua no endereço (`#/settings?section=`), então os links antigos valem. Cada linha mostra a situação atual, para resolver a dúvida sem abrir.
- **Tons por grupo** (`settings.css`) são cores próprias em `light-dark()`, sempre com nome ao lado. As miniaturas dos estilos usam as variáveis do próprio tema (`data-look`), sem cor repetida, exceto o fundo do Original.
- **`offline.json`**, gerado no build, lista os arquivos do app: os nomes têm hash e uma tela nunca aberta não estava em cache algum. O endereço leva a versão, para o Service Worker antigo não entregar a lista anterior.
- **Ordem:** app, catálogos e, por último, imagens. Se parar no meio, o essencial já funciona. São 16 arquivos por vez, porque o tempo vem da espera por resposta.
- **O download não é cancelado ao trocar de tela.** É exceção à regra de cancelar `fetch` no desmonte: foi pedido pela pessoa, mostra progresso e pode ser cancelado.
- **Bloqueado com atualização pendente:** o Service Worker antigo entregaria arquivos da versão anterior, que ficariam no cache da nova.
- **`SPRITE_MAX`** passou de 600 para 2.500; com 600, o Service Worker apagaria mais da metade do que o "Baixar tudo" guarda.
- **Fora do pacote:** capas dos jogos, retratos, Google Drive e agenda do Pokémon GO.

## D-061 — GO Living Dex: revisão das lógicas

Conferida contra as respostas reais das fontes em 30/12/2026. Substitui o que as seções «GO Living Dex» acima dizem sobre aparições, contagens e avisos.

- **Aparições com hora.** `GoCache.spots` guarda início e fim como a fonte manda (sem `Z` = hora local; com `Z` = UTC) e `goAt(cache, instante)` separa «agora» de «em breve». Antes valia só o dia, gravado no download: evento das 18h aparecia como atual de manhã, UTC virava o dia errado e evento encerrado seguia ativo até a leitura seguinte. Um único agendamento, para o próximo início ou fim, atualiza a tela aberta (sem polling).
- **Reide da lista × evento.** A lista de reides não tem prazo; ela assume a janela do evento da mesma reide (espécie, forma, Shadow, Mega) e some quando ele termina. Com vários chefes, o ScrapedDuck deixa `bosses` vazio e só preenche `shinies`, usado então como reserva; fora disso `shinies` é ignorado, pois lista evoluções que não aparecem.
- **O que não serve para o HOME.** Fantasia de evento e formas bloqueadas capturáveis (Mewtwo Armored, Dialga e Palkia Origin Forme) não contam como oportunidade, nem para as evoluções. Shadow conta com o aviso «purifique antes de enviar»: a informação vem do nome do chefe, não do nível. Fusões de Kyurem e Necrozma e formas Crowned não são filtradas, por falta de fonte sobre qual forma fica com o jogador.
- **Evolução.** Formas sem efeito na evolução contam como a normal (Deerling → Sawsbuck tinha se perdido). `WHITE_STRIPED` passa a ser forma própria: só ela leva a Basculegion. Espécie que só evolui fora do GO aproveita as aparições da pré-evolução. A tela só diz «não evolui» quando outra forma da mesma espécie comprovadamente evolui; sem aresta, a fonte apenas não informa.
- **Situação única.** `situationOf` põe cada espécie em exatamente uma: no HOME, falta, não lançada ou bloqueada; filtros, contagens e caixas usam a mesma regra. O que já foi enviado conta mesmo que as fontes o deem como não lançado. «Agora» lista só faltantes, como a contagem já fazia.
- **Busca do GO.** Quem só evolui fora do GO entra com o número da pré-evolução.
- **Estreias.** Espécie não lançada com data anunciada aparece em «Em breve».
- **Avisos.** Um por espécie. A memória guarda só aparições em curso, então a volta de uma reide avisa de novo; correção manual e evolução externa não são «adicionado ao jogo».
- **Progresso.** Se a leitura de `settings['go-dex']` falhar, a tela mostra o erro e não grava; antes seguia com o estado vazio e a data de aparição podia sobrescrevê-lo. Ao voltar à aba, o estado é relido antes de gravar. O formato salvo e os backups não mudam.
- **Cache.** `pbl-go-cache` passa ao formato 2; o 1 é convertido, mantém os lançamentos e relê o resto.
- **Limitações.** Reides e ovos dependem da leitura diária; eventos sem Pokémon na fonte (vários Raid Days e Max Mondays) não aparecem; pesquisas, Rocket e selvagens continuam fora.

## D-062 — GO Living Dex: pesquisas de campo (v1.2.1)

- **Fonte:** `research.min.json` do ScrapedDuck, já usado para reides, ovos e eventos. Em 30/12/2026 tinha 36 tarefas e 187 recompensas. O texto da tarefa fica em inglês, como publicado, sem a marcação HTML.
- **Uma entre várias:** `Spot.pool` guarda quantas recompensas a tarefa pode dar, e o painel informa. As chances não são publicadas, então nenhuma é estimada.
- **Sem prazo:** a fonte não informa quando a lista muda. Valem enquanto estão nela, como ovos, e ficam depois de eventos e reides na ordem.
- **Avisos:** uma chave por espécie; trocar a tarefa não é novidade.
- **Falha isolada:** se só esta lista falhar, o resto é atualizado, ficam as pesquisas da leitura anterior e a tela oferece tentar de novo. Fora isso, nova tentativa só na atualização diária.
- **Cache.** `pbl-go-cache` passa ao formato 3; o 2 é mantido e só as aparições são relidas. `seen` aceita a origem `research`; o resto do progresso não muda.
- Substitui a limitação da D-061 sobre pesquisas. Pesquisas especiais, Rocket e selvagens continuam fora.

## D-063 — Arrastar para reordenar e soltar arquivos (v1.3.0)

- **Um mecanismo de reordenação** (`ui/sortable.tsx`), por eventos de ponteiro, como já era o menu. O arraste do S2 só existe dentro das coleções dele (`ListView`, `TableView`), que não comportam cartões com botões, painéis e campos; e o arraste nativo do navegador é irregular no toque.
- **Duas formas de pegar.** Alça dedicada: começa na hora e usa as setas. Item inteiro (Pokémon do Hall, cartões da Visão geral): no toque exige segurar 350 ms, para não disputar com a rolagem; botões e links internos não iniciam o arraste.
- **Regra na camada de domínio:** `placeNear` posiciona em relação ao item vizinho, não a um índice, e por isso vale em listas filtradas e entre listas.
- **Alternativas:** toda lista mantém botões "Mover" ou "Subir/Descer". A posição nova é anunciada a leitores de tela.
- **Ordem dos saves:** `settings['hall-view']`. Arrastar um save muda a ordenação para "Manual". Save fora da lista salva fica no fim. O esquema não muda.
- **Entre saves:** o destino é gravado antes da origem; uma falha no meio duplicaria o Pokémon, mas não o perderia.
- **Arquivos:** `ui/file-drop.ts` com eventos nativos; a `DropZone` do S2 é uma área vazia ilustrada, não um cartão com conteúdo. O envio relê o save antes de gravar. Arquivo fora de uma área é recusado.
- **Caixas:** favoritas continuam no topo; o arraste não cruza essa divisão.
- **Fora:** o menu lateral mantém `useNavOrder`, e as posições dentro da caixa mantêm o arraste anterior.

## D-064 — Save do Hall da Fama vinculado a um treinador do Perfil (v1.4.0)

- **`HallSave.profileId`**, opcional. A tela usa os dados atuais do Perfil; `trainer` e `trainerId` ficam no save como cópia, para ele continuar legível sem o Perfil. O esquema não muda.
- **Remoção do treinador:** antes, os saves dele recebem o nome e o ID atuais e perdem o vínculo.
- **Jogo:** o Hall não separa Virtual Console nem edições japonesas, então Red aceita treinadores de Red, Red VC e Red Japan. Treinador sem jogo vale para todos; "Outro jogo" aceita qualquer um. Trocar o jogo do save solta um treinador que não serve mais.
- **Sugestão automática** só em save novo, com nada preenchido e um único treinador do jogo.
- **ID ausente no Perfil:** vale o do save, editável. O Trainer ID do HOME não é usado, pois não é o do jogo. O ID secreto só existe no save.
- **Limite:** o Perfil aceita um treinador por edição; dois saves do mesmo jogo com treinadores diferentes exigem digitar um deles.

## D-065 — Camadas, cor e cartões da Visão geral (v1.5.0)

- **Superfícies:** a página usa `layer-1` e as barras, os cartões e as células usam `layer-2` (`--page` e `--surface` no `Shell`). Antes, cartão e barra tinham o mesmo cinza. O estilo Original passa a definir `--page`, então `.page-sticky` vale para todos os estilos (revê D-056).
- **Tipo do movimento:** `TypeTag` usa os matizes do Spectrum mais próximos dos jogos, sempre com o nome do tipo (D-02). Não são as cores oficiais. Normal e Dark usam cinzas; quem os distingue é o nome.
- **Faltantes menos apagados** (revê a intensidade de D-055): dessaturação de 85% para 55%. O estado segue indicado pelo contorno verde e pela Poké Ball do obtido.
- **Gigantamax** vai para o canto inferior esquerdo nas caixas compactas do computador, para não cobrir o sprite.
- **Visão geral** (revê D-052): ícones em azulejo, como em Configurações, e a mesma moldura em todos os cartões. A Pokédex perde a borda vermelha; a tela e as luzes ficam. Cartão vazio usa o pontilhado das posições reservadas.

## D-066 — Só o visual original e telas mais visuais (v1.6.0)

- **Estilos removidos** a pedido (GO, HOME, 3DS e Scarlet). Restam claro, escuro e sistema (`ModeChoice`). Cópia do código em `docs/arquivo/temas-v1.5.0/`, fora do build. A preferência de estilo já gravada no aparelho é ignorada; nenhum dado pessoal é tocado.
- **Imagem com significado:** cada item ganha a figura do que trata: espécie, Poké Ball, tipo, Nature, jogo ou fonte do GO. A regra de escolha para desafios fica em `domain/challenge-art.ts`, com testes; sem figura segura, usa o ícone da categoria. O texto permanece (D-02) e a figura repetida é decorativa para leitores de tela.
- **Peças comuns:** `Tile`/`RouteTile`, `TypeTile`, `Faces`, `useFace`, `SourceGlyph`, `MissingFaces` (DESIGN §7).
- **Visão geral** (revê a moldura única de D-065): abertura `Hero` e widgets com cenário próprio. Continuam os mesmos dados, a ordem, a escolha de cartões e o arraste.
- **Cores literais** só em cenários (céu, Bank, Pokédex, gramado, ponte), que retratam objetos e não têm token equivalente. Texto, superfícies e controles usam tokens e componentes do S2.
- **Contraste** medido na Visão geral, claro e escuro: nenhum texto abaixo de 4,5:1 contra a pior cor do gradiente do cartão.

## D-067 — Google Drive só abre janela por toque (v1.6.1)

- **Problema:** o cliente de token do Google Identity abre uma janela em todo pedido, mesmo com `prompt: 'none'`. A reconexão "silenciosa" abria uma aba ao carregar o site, em Configurações e a cada expiração de 1 h.
- **Decisão:** `authorize` só é chamado por toque: ícone da nuvem, "Reconectar" ou "Sincronizar agora". Ao abrir, o site apenas carrega o script do Google; ao expirar, mostra "Reconectar" e mantém as alterações no aparelho, que se combinam na reconexão.
- **Custo:** a sincronização não começa sozinha ao abrir o site. O token continua só na memória; renovar sem janela pediria backend.

## D-068 — Autorização do Google na aba por até 1 h (v1.7.0)

- **Revê D-067** ("o token continua só na memória"), a pedido do dono do site.
- **Decisão:** o token de acesso (1 h, escopo só dos arquivos do app) fica em `sessionStorage['pbl-drive-session-v1']` com validade, client ID e conta. Recarregar retoma a sincronização sem janela. É apagado ao desconectar, ao vencer, em resposta 401 e quando o client ID ou a conta não conferem; fechar a aba também o descarta.
- **Risco aceito:** um script malicioso na mesma origem poderia ler o token durante essa hora. Continua fora do `localStorage`, dos backups e do IndexedDB.
- **Limite:** nova aba ou autorização vencida ainda pedem um toque em "Reconectar".

## D-069 — Busca global e rolagem por visita (v1.7.0)

- **Busca:** `Finder` (carregado ao abrir) procura telas, espécies, movimentos e habilidades; os nomes só são lidos na primeira digitação. Abre por `#/tela?open=<chave>` (`useOpenParam`).
- **Rolagem:** `useScroll` marca cada visita em `history.state.pbl` e guarda as posições na memória: Voltar restaura, link começa no topo. Quem usa `replaceState` deve preservar `history.state`.
- **Estado por aba:** busca e filtros de HOME Challenges, Move Dex e Ability Dex em `sessionStorage` (`useSessionState`); últimas telas em `localStorage['pbl-recent-pages']`. Nada disso é progresso nem entra em backup.
- **"Tema"** substitui "Modo de cor" na interface: só existem claro, escuro e sistema (D-066).
- **Mantido:** os recortes do GO continuam quebrando linha no celular, para não ficarem escondidos na rolagem lateral.

## D-070 — Sexo no modo Por área (v1.7.1)

- **Regra:** `sexNeeds` lista as evoluções com sexo definido que faltam, estão no recorte da Dex e podem vir daquele exemplar (mesma linha de evolução e sexo compatível). O cartão mostra ♂/♀ e "Para evoluir".
- **Recorte:** quem os filtros esconderiam (já obtido, por exemplo) aparece na área se atender a uma dessas evoluções, mas fica fora da contagem de obtidos e da navegação da ficha.
- **Limite:** o catálogo não informa a chance de cada sexo por encontro; nada é estimado. Nos jogos da geração 1, a tela avisa que o sexo não é mostrado.

## D-071 — Ficha por tarefa e recortes da living dex (v1.8.0)

- **Ficha:** responde na ordem do uso: onde guardar, como pegar, onde aparece, quem mais falta ali, família. O resto (exemplar, guia completo, origem, tarefas) continua disponível em seções recolhidas e lembradas.
- **Sugestão principal:** jogos que a pessoa tem; depois captura direta com chance de 10% ou mais; depois a maior chance. Evoluir vem primeiro quando não há captura ou ela fica abaixo de 10%. Chances nunca são somadas; para fêmeas o percentual não aparece, porque o catálogo não informa a chance por sexo.
- **Recortes:** `dex-focus.ts`, um por vez, fora do progresso e das metas. "Passa pelo Bank" cobre GBA a 3DS e Virtual Console e usa a origem obtida ou, sem ela, a desejada.
- **Ritmo:** pendentes que passam pelo Bank divididos pelos dias inteiros até `BANK_DEADLINE`; é conta simples, não previsão.
- **Hoje:** diferença para o total na primeira abertura do dia, limitada aos registros alterados no dia, só neste aparelho.
- **Por área:** a ordem "Mais faltantes" é calculada ao abrir ou filtrar; marcar não move os cartões.
- **Teclas de uma letra:** valem só na Origin Living Dex e podem ser desligadas (WCAG 2.1.4). Na Lista, as letras continuam na busca por digitação da tabela.
- **Condições de encontro:** traduzidas em `condition-text.ts`; sem tradução certa, fica o nome da fonte.

## D-072 — Eixo da navegação e marcação única (v1.8.1)

- **Eixo:** no computador, logo, ícones do menu e foto têm o mesmo centro horizontal (34 px), com o menu aberto ou recolhido; os textos começam em 60 px. Mudar um deles exige conferir os outros.
- **Marcar como obtido:** a mesma forma (círculo vazio, Poké Ball quando obtido) nas células e na família da ficha. Com cores forçadas, a ficha volta à caixa nativa.

## D-073 — Mais fáceis de obter, Combos e "Só Bank" (v1.9.0)

- **Painéis da `Toolbox`:** já fechavam, mas nada indicava isso. Agora há seta, estado ativo, botão "Recolher" e Esc, com o foco de volta no botão.
- **Clique na linha** (Move e Ability Dex): abre os detalhes; só a caixa marca. HOME Challenges continua marcando pela linha, pois ali o detalhe é secundário.
- **Facilidade** (`domain/easiest.ts`): é uma estimativa do app, não um dado da fonte. Pesam, nesta ordem, transferências até o HOME, encontro, forma de aprender, raridade e estágio evolutivo; jogos e espécies que a pessoa tem contam a favor. Rotas documentadas (`mv`, D-030) vêm antes da estimativa.
- **Encontros:** Max Raid e Dynamax Adventure, presente, encontro fixo e troca são informados à parte de "selvagem". Distribuições encerradas não contam.
- **Combos:** cobertura gulosa, com até 4 movimentos e 1 habilidade por exemplar. Um jogo antigo só entra com o que não tem aprendiz no Switch. Não garante o menor número possível de Pokémon.
- **Limites:** os dados não dizem se dois Egg Moves podem ser herdados juntos, nem se todos os movimentos seguem com o Pokémon após a transferência; a tela avisa. Smeargle fica fora. O que não tem Pokémon nos dados (Z-Moves, movimentos de evento como Happy Hour) aparece como "Fora dos dados" ou fora da contagem.
- **"Só Bank":** mostra o que não tem caminho sem o Bank, inclusive o que já não pode mais ser obtido. Na Ability Dex, inclui os casos inferidos. `onlyBank` é opcional em `fill-prefs`; o esquema não muda.
