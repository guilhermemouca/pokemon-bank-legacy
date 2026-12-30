# DATA_SCHEMA — Contratos de dados

Contratos implementados em `src/schema` (DSL de validação sem dependências), `src/catalog/schema.ts` e `src/progress/schema.ts`; os tipos TypeScript são **inferidos dos schemas** (fonte única). Este documento descreve o contrato; em divergência, vale o código testado. **Catálogo** (somente leitura, versionado) é separado de **progresso pessoal** (IndexedDB).

## 1. Camadas
| Camada | Origem | Mutável pelo usuário | Local |
|---|---|---|---|
| Catálogo base | PokéAPI processada por script determinístico | não | arquivos estáticos em `public/data` (shards) |
| Catálogo complementar | Dados próprios verificáveis | não (via PR/versão) | arquivos estáticos versionados |
| Progresso pessoal | Usuário | sim | IndexedDB |
| Cache | Respostas externas | automático | IndexedDB/Cache Storage |

IDs de catálogo são estáveis e legíveis (`species:caterpie`, `form:...`, `game:crystal-vc`). O progresso referencia IDs; nunca copia dados do catálogo.

## 2. Evidência, disponibilidade e impacto do Bank (três eixos independentes)
Implementado em `src/catalog/schema.ts`. Nenhum eixo é derivado de outro.
```ts
type EvidenceGrade = 'official' | 'corroborated' | 'documented' | 'inferred' | 'unverified' | 'conflicting';
interface Evidence { grade; sources: SourceId[]; verifiedAt?: ISODate; conflicts?: { sourceId; claim }[]; note? }
type Availability = 'executable' | 'conditional' | 'event-ended' | 'announced-alternative' | 'impossible' | 'unknown'; // + asOf
type BankDependency = 'none' | 'required' | 'optional' | 'unknown';   // por salto; combinada ao longo da rota
type BankEndStatus = 'unaffected' | 'open-until-deadline' | 'closed' | 'unknown'; // calculado, não armazenado
```
Invariantes (validador): `official|corroborated|documented` exigem ≥1 fonte e `verifiedAt`; `official` exige fonte `kind: official`; `corroborated` exige ≥2 fontes distintas de ≥2 publicadores; `conflicting` exige `conflicts[]`; `inferred` exige `note` com a base. Rótulos de UI: official/corroborated = Confirmado; documented = Documentado; inferred = Hipótese; unverified = Não verificado; conflicting = Conflitante; dado ausente = Ausente (`evidenceLabel`).
**Dado ausente**: `Claimed<T> = { value, evidence } | { missing: true, note? }`; campos opcionais ausentes significam "não conhecido". Nunca há valor padrão inventado.
Equivalência com o contrato anterior (`confirmed|hypothesis|missing|conflicting`): confirmed → official/corroborated/documented; hypothesis → inferred; missing → `{ missing: true }`/unverified; conflicting inalterado.

## 3. Catálogo (entidades implementadas)
IDs `<tipo>:<slug>` (prefixos: `src game service species form ability move method rule path regrule challenge action special`), únicos, imutáveis e nunca reutilizados. Referências à PokéAPI em `pokeapi: { resource, id, name }` (opcional).
- `Source { id, title, url, publisher, kind: official|specialized|community|open-data|press, consultedAt, license? }`
- `Game { id, titleFamily, title, generation?, edition: original|remake|virtual-console|relaunch|demo, platform, variantOf?, originMark: Claimed }` — cartucho, VC e relançamento são jogos distintos ligados por `titleFamily`/`variantOf`. `Service { bank|transporter|home|time-capsule }`.
- `Species`, `Form` (`relevantForLivingDex: Claimed`), `Ability`/`Move` (`registrable: Claimed`; `Move.bankCandidate: Claimed` = lista de trabalho). Existência ≠ aprendizagem ≠ registro.
- `AcquisitionMethod { subjectId, gameId, kind, location?: Claimed, level?, conditions[] }` — **como obter**, independente da rota.
- `TransferRule { from, to, via?, conditions[], metadataChanges[], bankDependency, closesAt?, evidence }` — **salto** entre nós (jogo/serviço). Condições: `species-only | species-blocked | fact | min-level` (`appliesTo` restringe a espécies). Efeitos: `recorded-origin | origin-mark | held-item-removed | note`. `closesAt` só existe quando há data declarada.
- `ObtainPath { subjectId, rank, recordedOriginGameId?, methodId?, hopRuleIds[], availability, window?, evidence }` — **alternativa ordenada** (`rank` contíguo a partir de 1 por sujeito) que separa origem registrada (resultado), método de obtenção, rota de transferência (saltos ordenados), disponibilidade e evidência. Origem/método ausentes = não conhecidos.
- `RegistrationRule { kind: dex|origin|move|ability|shiny-registration, subjectId, requirement?, requiresPossession: Claimed, requiresBank: Claimed, indirectVia[], evidence }`; `Requirement` é árvore `all | any | registered | action | unverified`.
- `Challenge { workingLabel, officialName: Claimed, requirement, status: Claimed, bankAffected: Claimed }` (rótulo de trabalho ≠ nome oficial); `PersonalActionDef { deadline? }`; `SpecialEntry { goalKind: specimen|registration|achievement|personal-action, category, subjectIds, pathIds, registrationRuleIds, requiresShiny? }`.
- Montagem: `Catalog { manifest{schemaVersion,catalogVersion}, sources, games, services, species, forms, abilities, moves, methods, transferRules, paths, registrationRules, challenges, actions, specials }`; shards por coleção em `src/catalog/seed/*.json` (conjunto de teste; shards de produção na fase 4).
- Determinismo: `canonicalize` (coleções ordenadas por `id`, chaves ordenadas, ordem semântica de rotas/condições preservada) e `catalogDigest` (SHA-256).

## 4. Progresso pessoal (IndexedDB)
Stores (v1, proposta):
| Store | Chave | Conteúdo |
|---|---|---|
| `settings` | `key` | tema, visualização, filtros persistidos; `planner-tasks` (lista pessoal do Capture Planner) e `planner-prefs` (D-032); `hall:<id>` (um save por registro; `profileId?` = treinador de `trainer-profiles`, D-064) e `hall-view` = `{sort, reverse, ids[]}` (D-063) |
| `ownedGames` | `gameId` | possuído, plataforma, notas |
| `goals` | `id` | `{ module, kind, subjectId, desiredOriginId?, obtainedOriginId?, shiny?, state, transferGameId?, transferRouteRuleIds?, updatedAt }` — `kind` ∈ specimen\|registration\|achievement\|personal-action |
| `specimens` | `id` | **exemplares** (posse): `{ subjectId, captureGameId?, methodId?, routeRuleIds?, recordedOriginGameId?, originMark?, recordedRegion?, shiny?, currentLocation?, notes }` |
| `goalLinks` | `specimenId+goalId` | vínculo N:N obtenção ↔ objetivos; não altera estado de nenhum objetivo |
| `registrations` | `id` | **registros** declarados: `{ kind, subjectId, originGameId?, viaServiceId?, specimenId?, ruleId? }`; sem `specimenId` = registro sem posse (só onde a `RegistrationRule` permitir) |
| `personalActions` | `id` | **ações pessoais** concluídas (`actionId`, `doneAt`) |
| `tasks` | `id` | tarefas e anotações, vínculo opcional a objetivos |
| `plans` | `id` | planejamento de captura por jogo/localização |
| `meta` | `key` | `schemaVersion`, `catalogVersion`, datas |

Regras:
- Migrações versionadas e idempotentes (`meta.schemaVersion`).
- Backup = JSON exportado `{ app, schemaVersion, catalogVersion, exportedAt, data, settings }`; restauração valida versão e esquema antes de gravar e nunca sobrescreve sem confirmação.
- Dados do usuário nunca são apagados por atualização de catálogo.

## 5. Estados e invariantes de progresso
`state ∈ { pending, planned, obtained, transferred, registration_confirmed }`.
- Estado é **por objetivo** (`goal`). Um `specimen` pode alimentar vários goals (RF-TR-06), mas cada goal só muda por ação explícita.
- `desiredOriginId` e `obtainedOriginId` aceitam `game:` ou `version:` (D-020) e são independentes; `desiredOriginId` não altera `introGeneration`.
- `transferred` exige `transferGameId` ou rota informada; `registration_confirmed` é declaração do usuário.
- Exceções (ex.: registro sem posse) devem ser permitidas apenas onde a `RegistrationRule` indicar com `requiresPossession = false` e evidência ≥ documented (`checkRegistrationRecord`).
- Distinções: exemplar (posse) ≠ registro (HOME) ≠ conquista (requisito sobre registros/ações) ≠ ação pessoal. O app não infere registro a partir de captura; candidatos indiretos (ex.: Shadow Tag por Gengar) são apenas sugeridos.
- Atualização de catálogo devolve o mesmo progresso e relata referências órfãs (`reconcileWithCatalog`); nunca reescreve.

## 6. Convenções
Datas ISO 8601; idiomas de nomes oficiais preservados em inglês; campos desconhecidos são `null`/ausentes, nunca valores padrão inventados; geração de dados por script com saída ordenada e hash (determinismo).

## 7. Armazenamento: progresso × pacotes offline × cache descartável
Todos os nomes usam o prefixo `pbl-` (a origem `github.io` é compartilhada com outros repositórios do usuário e as cotas valem por origem). Nenhum código de cache, Service Worker ou limpeza pode ler, listar ou apagar algo fora do prefixo, nem tocar `pbl-progress`.

| Classe | Conteúdo | Local | Reconstruível? | Apagável pelo app |
|---|---|---|---|---|
| A. Progresso pessoal | stores do §4 (`settings`, `ownedGames`, `goals`, `specimens`, `tasks`, `plans`, `meta`) | IndexedDB `pbl-progress` | **não** | **nunca** automaticamente; só por ação explícita do usuário, com confirmação e backup oferecido |
| B. Pacotes offline | shards de catálogo e dados de obtenção escolhidos pelo usuário | IndexedDB `pbl-catalog` (dados estruturados) + Cache API `pbl-shell-<v>` (app shell) | sim, por download | por pacote, ação do usuário; shell substituído a cada versão (arquivos com hash em `pbl-assets`; dados idênticos são mantidos, D-054) |
| C. Cache descartável | sprites e respostas da PokéAPI | Cache API `pbl-cache-<v>` + índice `cacheIndex` em `pbl-catalog` (`url`, `kind`, `bytes`, `lastUsed`) | sim | automático por LRU ao exceder o limite (padrão **100 MB**, configurável) e por "Limpar cache" |

Regras:
- O limite de 100 MB aplica-se à classe C; B é exibido à parte; A é sempre exibido e nunca é contado como cache. A tela de armazenamento mostra A, B, C e a estimativa total do navegador (`storage.estimate()`, aproximada).
- **Service Worker**: pré-cacheia apenas o app shell (assets com hash); dados via estratégia de cache explícita e versionada. Na ativação remove só caches `pbl-*` de versões antigas. Atualização: nova versão aguarda confirmação do usuário (aviso "nova versão disponível") em vez de recarregar durante o uso.
- **Migrações** (`meta.schemaVersion`): idempotentes e aditivas; antes de migração destrutiva, exigir exportação. Tratar `versionchange` fechando a conexão (várias abas). Atualizar catálogo/SW não executa migração de A.
- **Persistência**: chamar `navigator.storage.persist()` após ação do usuário (ex.: ao baixar o primeiro pacote ou salvar progresso relevante); exibir estado (concedida/negada/não suportada); negar **não** bloqueia uso, mas o app lembra de exportar backups.
- **Backup**: contém apenas classe A (+ `schemaVersion`, `catalogVersion`, `exportedAt`); nunca B/C. Restaurar valida versão/esquema, mostra resumo e exige confirmação (substituir ou mesclar) antes de gravar; falha não altera dados.
- **Indisponível offline**: cada consulta a B/C retorna `{ status: 'available' | 'not-downloaded' | 'offline-unavailable' }`; a UI usa isso para avisar (DESIGN.md D-16).
- Configurações de sprites (`settings`): `spriteStyle`, `spriteQuality` (valores dependem da disponibilidade verificada em DATA_SOURCES.md — fonte de sprites **ainda não verificada**).
- Catálogo de cache é descartável por definição: seu esquema é versionado por `catalogVersion`; troca de versão invalida B/C, nunca A.

## 8. Dados importados (Tarefa 004)
Camada separada do catálogo complementar, em `public/data/v1/` (gerada, reproduzível): `manifest.json` (fonte, hashes, contagens, bytes/gzip/sha256), `core.json`, `index.json` (colunas+linhas), `species/sNN.json`, `encounters/gN.json`, `learnsets/gN.json`, `moves|abilities|locations|sprites.json`, `origins/sNN.json` (candidatos, colunas declaradas), `coverage.json`. IDs de espécie: `species:<identificador PokéAPI>`. Catálogo complementar ganhou `ruleTemplates` (`ruletpl:`), `TransferRule.scope` (`generic|case`) e a condição `intro-generation`. Progresso pessoal não é lido nem escrito pela importação.

## 9. Objetivos por forma e esquema v2 (Tarefa 006)
- `meta.schemaVersion` = 2: mudança só de versão (registros intocados; ver D-021). Subjects aceitos: `species:<id>` e `form:<espécie>:<forma>`; sexo = forma `female`. Goal id: `goal:old-<espécie>[:<forma>]`.
- Um objetivo existe por chave única; aparecer em duas caixas (alias) não cria objetivo nem progresso extra. Progresso por espécie/forma/origem/preenchimento/cobertura é derivado dos objetivos, nunca armazenado duplicado.
- O layout das caixas é derivado (não persistido): plano do usuário, não leitura do HOME. Preferências persistidas em `settings` (`pbl-progress`): modo, caixa, nº de caixas, filtros.
- Shard `forms.json` (`{d, f:[[chave, pokemonId, 'm'|'b'|'o']]}` por espécie com formas + `genderDifferences`), gerado por `npm run data:build`.

## Adendo (Tarefa 007-B): declaração de exemplar e perfis
Goal ganha campos opcionais `obtainedOriginSource`, `obtainedMarkId`, `obtainedDate`, `obtainedNote`, `otKind`, `otName`, `otProfileId`, `otAccepted`. `settings['trainer-profiles']` = `{version:1, nickname?, homeId?, friendCode?, avatar?, profiles:[{id,name,games[],trainerId?,gender?,notes?}]}`; `method-prefs.preferOwnOt`. IDs como texto, avatar local em data URL de imagem, gênero male/female opcional. Os registros anteriores continuam válidos. Ver D-025.

## Adendo (Tarefa 008): HOME Challenges
`src/catalog/hc.ts` (`hcChallengeSchema`, carregamento dinâmico de `src/catalog/hc/challenges.json`). Progresso: `Goal.tier` opcional; conclusões em `goals` (`module: home-challenges`, `kind: achievement`, `state: registration_confirmed`) e ações em `personalActions`. Ver D-029.

## Adendo (Tarefa 009): Move Dex e preenchimento
`src/catalog/mv.ts` (`mvCatalogSchema`, carregamento dinâmico de `src/catalog/mv/moves.json`): `entries[{move, bank: bank-required|alt-frlg-switch|alt-go, routes[{source, species, formNote?, minLevel, maxLevel?}], evidence}]`, `movesets[]` (preserved|replaced|replaced-change-moves), `registration`, `sketch`. Importado: `moves.json` (+`typeId, classId, vgMask, methodMask`), `movelearn/mNN.json` (move → grupo de versões → método → pokémon; level-up `[pokemonId, nível]`), `pokemon.json`. Progresso: `schemaVersion` 3; goals `move-dex` (`goal:md-<slug>`, `subjectId move:<slug>`) e `home-challenges` com `state: pending` explícito; `settings['fill-prefs'] = {version:1, modules:{'move-dex'|'home-challenges'|'ability-dex': {mode, onlyMissing}}}`. Ver D-030.

## Adendo (Tarefa 010): Ability Dex
`src/catalog/ab.ts` (`abCatalogSchema`, `src/catalog/ab/abilities.json`, carregamento dinâmico): `registration.general`, `items[ability-capsule|ability-patch]{grants, games[], returnToNormalGames?}`, `methods[]`, `specials[{ability, kind: event-exclusive|variant|form-bound|fused-form, forbids[], routes[]}]`, `hiddenBank.rows[{target, species, formNote?, methods[]}]`; toda entrada com `Evidence`. Importado: `abilitymap.json` (`holders[abilityId] = [pokemonId, oculta, untilGeneration]`, `presence[pokemonId]` = máscara de grupos de versões de Switch com aprendizado) e `speciesbank.json` (espécie → `n|r|u`). Registro: `goal:ab-<identificador>` / `ability:<identificador>` (módulo `ability-dex`).

**Special Pokémon (Tarefa 011):** catálogo `src/catalog/sp/special.json` (`manifest`, `categories[]`, `entries[]`: `id`, `category`, `kind`, `acquisition`, `availability{status,asOf,opensOn?,closesAt?}`, `bank`, `verification`, `optional`, `requires{shiny?,ball?,level?,ribbon?,name?,ability?,move?,nature?,originGameIds?}`, `ot{policy,name?,tid?}`, `qr?{status,url?,infoUrl?}`, `howTo`, `conditions`, `links`, `gaps`, `evidence`). Registro: `goal:sp-<id>` / `special:<id>` (módulo `special-pokemon`; tipo `registration` se `dex-shiny-*`). Associação: `specimen:sp-<chave>` + `goalLinks`. Preferência: `settings['special-prefs']`.

### Tarefa 015 — `breeding.json` e candidatos por reprodução
`public/data/v1/breeding.json` (gerado, sob demanda): `{columns:[genderRate,hatchCounter,eggGroups,baby,evolvesFrom], groups:{id→identificador}, breedingVersionGroups:[ids], species:{identificador:[gênero(-1 sem gênero; oitavos de fêmea), ciclos, [grupos], bebê 0|1, pré-evolução|null]}}`. `breedingVersionGroups` = grupos de versões com golpes de ovo importados. Candidatos de origem ganharam `acquisition: 'breeding'` (notas `breeding-via-ditto|partner`, `breeding-origin-assumed-game-where-egg-received`, `breeding-exceptions-not-modeled`, `baby-incense-or-item-unverified`); `ImportedView.breeding` é opcional. `coverage.json` ganhou `acquisition` (por tipo, reprodução, variantes sem encontro próprio, habilidades ocultas).

**breeding.json (v0.3.1):** `breedingVersionGroups` = lista explícita de jogos com reprodução (não derivada de golpes de ovo); `eggMoveVersionGroups` = verificação cruzada. Candidatos `acquisition: 'breeding'` carregam notas de cenário (`breeding-scenario-*`, `breeding-requires-incense:*`, `breeding-exception:*`).
