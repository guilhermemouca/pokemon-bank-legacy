# HOME_REGISTRATION — Registros do Pokémon HOME

Define como o app modela **registro** (Pokédex, desafios, movimentos, habilidades, especiais). **Nenhuma regra específica do HOME está confirmada neste documento**; tudo abaixo é estrutura e lista de verificações. Fatos entram com fonte e data.

## 1. Princípios
- Registro ≠ captura ≠ transferência ≠ posse.
- Registro pode ser possível **sem posse efetiva** em casos específicos (*a verificar* individualmente; ex.: registros via transformação ou troca).
- Cada tipo de registro tem regra própria com `status` de evidência.

## 2. Tipos de registro
| Tipo | Pergunta que a regra responde | Módulo |
|---|---|---|
| Espécie/forma no Pokédex | O que registra a entrada? Exige HOME ou depósito? | Origin Living Dex |
| Origem | Qual jogo de origem/marca o HOME exibe/valida? | Origin Living Dex |
| Movimento | Quais movimentos o HOME registra? Aprender ≠ registrar | Move Dex |
| Habilidade | Comum/oculta; registros indiretos | Ability Dex |
| Desafio | Critério oficial do desafio | HOME Challenges |
| Especial | Forma exclusiva, evento, Shadow purificado, shiny especial etc. | Special Pokémon |

## 3. Estrutura de uma regra de registro (`RegistrationRule`)
`id`, `kind`, `subject` (espécie/forma/move/habilidade/desafio), `criteria` (descrição estruturada), `requiresPossession` (`true|false|unknown`), `requiresBank` (`none|required|optional|unknown`), `indirectVia[]` (transformações/exceções), `status`, `sources[]`, `verifiedAt`, `notes`.

## 3.1 Implementação (Tarefa 003)
`RegistrationRule` está implementada em `src/catalog/schema.ts` com `requiresPossession`/`requiresBank` como `Claimed` (ausente ≠ falso). `requirement` é uma árvore (`all`/`any`/`registered`/`action`/`unverified`) que cobre requisitos individuais e combinados (ex.: Neuroforce). Registro indireto (ex.: Shadow Tag por Gengar) gera apenas **candidato** (`indirectAbilityCandidates`); o registro é sempre declarado pelo usuário. Registro sem posse só passa em `checkRegistrationRecord` se a regra declarar `requiresPossession = false` com evidência ≥ documented; caso contrário o resultado é `possession-exception-unverified` ou `possession-required`. Registro shiny (QR/Bank) é meta distinta de exemplar shiny.

## 4. Estados de progresso aplicáveis
`pendente`, `planejado`, `obtido`, `transferido`, `registro confirmado` (ver PRODUCT.md §3). "Registro confirmado" só é atribuído pelo usuário (ou por importação futura verificável); o app **não infere** registro a partir de captura.

## 5. Verificações pendentes (cada uma vira item em DATA_SOURCES.md)
- Lista oficial de desafios do HOME, nomes, níveis, recompensas e status (ativo/oculto/descontinuado). Referência inicial: Serebii (secundária) — confirmar com fonte oficial.
- Critérios de registro de movimentos e habilidades no HOME; exceções por transformação.
- Quais registros dependem do Pokémon Bank e quais são afetados pelo seu encerramento.
- Regras para Battle Bond Greninja, Pikachu com bonés, Pokémon de N, Shadow Pokémon purificados e shiny especiais.
- Existência e regra de "registro sem posse" por caso.

## 6. Conflitos
Quando duas fontes divergirem, registrar ambas em `conflicts[]` na regra, sem escolher silenciosamente; a UI mostra o estado "Conflitante".
