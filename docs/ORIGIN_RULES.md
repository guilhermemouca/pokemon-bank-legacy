# ORIGIN_RULES — Origens e transferências

Regras de domínio. **Este arquivo define estrutura e conceitos; fatos específicos de jogos só entram com fonte e data (DATA_SOURCES.md).** Itens marcados *a verificar* não devem ser tratados como verdade pelo motor de regras.

## 1. Conceitos que não devem ser confundidos

| Conceito | Definição | Campo (DATA_SCHEMA) |
|---|---|---|
| Geração de introdução | Geração em que a espécie/forma surge. Invariável. | `species.introGeneration` |
| Região de introdução | Região da geração de introdução. | `species.introRegion` |
| Jogo de captura | Jogo em que o exemplar foi efetivamente obtido. | `acquisition.captureGame` |
| Plataforma de obtenção | Original, remake, Virtual Console, relançamento. | `game.platformKind` |
| Jogo de origem registrado | "Jogo de origem" gravado nos metadados do exemplar. Pode diferir do jogo de captura. | `specimen.recordedOriginGame` |
| Origin Mark | Marca de origem exibida/gravada. Conceito distinto do jogo de origem. | `specimen.originMark` |
| Região registrada | Região associada ao registro. | `specimen.recordedRegion` |
| Jogo de transferência | Jogo/app pelo qual o exemplar chegou ao HOME. | `transfer.viaGame` |
| Posse | Exemplar existe hoje em alguma localização. | `specimen.currentLocation` |
| Registro | Entrada no Pokédex/desafio do HOME. Pode ocorrer sem posse efetiva (*a verificar* por caso). | `registration.*` |

Captura ≠ transferência ≠ posse ≠ registro. Geração de introdução ≠ jogo de captura ≠ jogo de origem ≠ Origin Mark.

## 2. Origem desejada × efetivamente obtida
- **Origem desejada**: escolha do usuário por objetivo (persistida individualmente).
- **Origem obtida**: o que o exemplar realmente tem, informado pelo usuário e, quando houver regra confiável, validado pelo motor.
- Alterar a origem desejada recalcula **métodos de obtenção** e **rotas**; nunca altera `introGeneration`.
- Divergência desejada ≠ obtida é um estado válido e visível (ex.: "obtido com origem diferente da desejada").

## 3. Origem histórica mais antiga válida
Para cada espécie/forma, o catálogo lista **opções de origem** ordenadas por geração/jogo. A "mais antiga válida" é a primeira opção cuja viabilidade seja `disponível` ou `histórica-possível` segundo o critério do usuário (jogos possuídos, disponibilidade atual). Preferência: região de introdução.

Viabilidade de cada opção de origem (enum):
`disponivel-agora` · `evento-historico` (já não obtível ou dependente de distribuição passada) · `indisponivel-por-regra` (impossível) · `nao-verificada`.

## 4. Motor de regras de transferência
Modelo declarativo, determinístico, sem efeitos colaterais.

Entrada: exemplar (espécie, forma, jogo de origem, Origin Mark, nível, moves, habilidade, itens, flags) + rota (grafo de jogos/apps).
Saída: `{permitido, motivos[], metadadosResultantes, avisos[], dependeDoBank}`.

Cada **regra de transferência** (`TransferRule`) contém: nó de origem, nó de destino, condições de elegibilidade, restrições, alterações de metadados (ex.: jogo de origem, Origin Mark, moves, itens), direção, status de evidência, fontes, data de verificação, dependência do Bank (`none` | `required` | `optional` | `unknown`).

Princípios:
1. Regras são dados versionados, não condicionais espalhadas no código.
2. Sem regra verificada ⇒ resultado `nao-verificado`, nunca `permitido`.
3. Cada regra vale **somente** para o par de nós e condições declarados; é proibido generalizar por geração.
4. Rotas indiretas = caminho no grafo com múltiplos saltos; metadados são recalculados salto a salto.
5. O resultado explica a cadeia (para exibição no painel contextual).

## 5. Rotas indiretas de obtenção
Evolução, reprodução, presentes, trocas, fósseis, eventos e transferências em múltiplos saltos. Cada método de obtenção declara pré-requisitos (acesso, progresso, versão) e é independente da rota de transferência.

## 6. Casos de referência obrigatórios

### 6.1 Caterpie — Crystal (Virtual Console) → Time Capsule → jogo de Gen I → Poké Transporter
- **Alegação do requisito (Hipótese)**: um Caterpie capturado em Crystal VC e trocado a um jogo de Gen I via Time Capsule pode, quando elegível, ter origem registrada correspondente ao jogo de Gen I usado na transferência pelo Poké Transporter.
- Status: **não verificado**. Não implementar como regra até confirmar.
- A verificar: condições de elegibilidade da Time Capsule (espécie, moves, itens, nível); quais jogos VC de Gen I participam; qual metadado muda e em que passo; papel do Poké Transporter e do Bank; fontes primárias (oficial) e secundárias (Bulbapedia/Serebii); conflitos entre fontes.
- Proibido: extrapolar para Gen II→Gen III em diante ou para outras espécies sem regra própria.

### 6.2 Mew — origens alternativas
- Requisito: seletor com origens por geração/versão, cada uma classificada (§3: `evento-historico`, `disponivel-agora`, `indisponivel-por-regra`, `nao-verificada`).
- Não presumir encontros regulares em FireRed/LeafGreen; qualquer método deve vir com fonte.
- O catálogo de Mew é preenchido manualmente a partir de fontes verificadas; a lista de opções **não** é inferida da PokéAPI.

## 7. Plataformas
`original` · `remake` · `virtual-console` · `relancamento` são valores distintos e não intercambiáveis. Um mesmo "título" pode ter vários `game` (ex.: original e VC) com regras diferentes.

## 8. Dependência do Bank
Campo por regra/rota: `none | required | optional | unknown`. Calculado pelo motor ao longo da rota; a UI destaca `required` e `unknown`. Interpretação do encerramento (datas, efeitos) exige fonte oficial — ver DATA_SOURCES.md.
