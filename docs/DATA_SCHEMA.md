# DATA_SCHEMA — Contratos de dados

Contratos conceituais em TypeScript-like. Serão convertidos em tipos e validadores (ex.: schema JSON) na fase de implementação. **Catálogo** (somente leitura, versionado) é separado de **progresso pessoal** (IndexedDB).

## 1. Camadas
| Camada | Origem | Mutável pelo usuário | Local |
|---|---|---|---|
| Catálogo base | PokéAPI processada por script determinístico | não | arquivos estáticos em `public/data` (shards) |
| Catálogo complementar | Dados próprios verificáveis | não (via PR/versão) | arquivos estáticos versionados |
| Progresso pessoal | Usuário | sim | IndexedDB |
| Cache | Respostas externas | automático | IndexedDB/Cache Storage |

IDs de catálogo são estáveis e legíveis (`species:caterpie`, `form:...`, `game:crystal-vc`). O progresso referencia IDs; nunca copia dados do catálogo.

## 2. Evidência (comum a todo fato do catálogo complementar)
```ts
type EvidenceStatus = 'confirmed' | 'hypothesis' | 'missing' | 'conflicting';
interface Evidence {
  status: EvidenceStatus;
  sources: SourceRef[];        // ids de DATA_SOURCES
  verifiedAt?: string;         // ISO date; obrigatório se confirmed
  conflicts?: { sourceId: string; claim: string }[];
  note?: string;
}
```
Invariante: `confirmed` exige ≥1 fonte e `verifiedAt`. `missing` nunca é preenchido por inferência.

## 3. Catálogo (entidades)
- `Species { id, dexNumber, introGeneration, introRegion, forms[] }`
- `Form { id, speciesId, kind, relevantForLivingDex: boolean+Evidence }`
- `Game { id, title, generation, platformKind: 'original'|'remake'|'virtual-console'|'relaunch', platform, hasHomePath, ... }`
- `OriginOption { id, speciesOrFormId, gameId, viability: 'available-now'|'historical-event'|'impossible'|'unverified', methods[], evidence }`
- `AcquisitionMethod { id, kind: 'wild'|'static'|'evolution'|'breeding'|'gift'|'trade'|'fossil'|'event'|'other', gameId, location?, level?, rate?, conditions[], access[], versionExclusive?, evidence }`
- `TransferRule` e grafo de rotas: ver ORIGIN_RULES.md §4 (`from`, `to`, `conditions`, `restrictions`, `metadataChanges`, `bankDependency`, `evidence`).
- `RegistrationRule`: ver HOME_REGISTRATION.md §3.
- `Challenge { id, officialName, requirements, rewards, tiers[], gamesRequired[], originsRequired[], status: 'active'|'hidden'|'discontinued'|'unverified', bankAffected, evidence }`
- `Move`, `Ability`: dados gerais da PokéAPI + `registrable: boolean+Evidence` (existência ≠ aprendizagem ≠ registro).
- `SpecialEntry { id, category, subject, criteria, evidence }`

## 4. Progresso pessoal (IndexedDB)
Stores (v1, proposta):
| Store | Chave | Conteúdo |
|---|---|---|
| `settings` | `key` | tema, visualização, filtros persistidos |
| `ownedGames` | `gameId` | possuído, plataforma, notas |
| `goals` | `goalId` | `{ module, subjectId, desiredOriginId?, obtainedOriginId?, state, updatedAt }` |
| `specimens` | `id` | exemplares informados: `{ subjectId, captureGameId?, recordedOriginGameId?, originMark?, recordedRegion?, transferGameId?, currentLocation?, notes }` |
| `tasks` | `id` | tarefas e anotações, vínculo opcional a objetivos |
| `plans` | `id` | planejamento de captura por jogo/localização |
| `meta` | `key` | `schemaVersion`, `catalogVersion`, datas |

Regras:
- Migrações versionadas e idempotentes (`meta.schemaVersion`).
- Backup = JSON exportado `{ app, schemaVersion, catalogVersion, exportedAt, data }`; restauração valida versão e esquema antes de gravar e nunca sobrescreve sem confirmação.
- Dados do usuário nunca são apagados por atualização de catálogo.

## 5. Estados e invariantes de progresso
`state ∈ { pending, planned, obtained, transferred, registration_confirmed }`.
- Estado é **por objetivo** (`goal`). Um `specimen` pode alimentar vários goals (RF-TR-06), mas cada goal só muda por ação explícita.
- `desiredOriginId` e `obtainedOriginId` são independentes; `desiredOriginId` não altera `introGeneration`.
- `transferred` exige `transferGameId` ou rota informada; `registration_confirmed` é declaração do usuário.
- Exceções (ex.: registro sem posse) devem ser permitidas apenas onde a `RegistrationRule` indicar.

## 6. Convenções
Datas ISO 8601; idiomas de nomes oficiais preservados em inglês; campos desconhecidos são `null`/ausentes, nunca valores padrão inventados; geração de dados por script com saída ordenada e hash (determinismo).
