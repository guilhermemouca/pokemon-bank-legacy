# PRODUCT — Requisitos funcionais

Aplicação pessoal para planejar, obter e gerenciar coleções Pokémon HOME, priorizando oportunidades afetadas pelo encerramento do Pokémon Bank.
Status do documento: requisitos iniciais (Tarefa 001). Nenhum requisito abaixo está implementado.

Convenção de evidência (usada em todos os docs): **Confirmado** (fonte + data), **Hipótese**, **Ausente**, **Conflitante**. Ver DATA_SOURCES.md.

## 1. Módulos

### 1.1 Origin Living Dex
Coleção que prioriza a origem histórica mais antiga válida, preferencialmente na região de introdução.

Requisitos:
- RF-OLD-01 Checklist por espécie e forma pertinente (critério de "forma pertinente" em ORIGIN_RULES.md).
- RF-OLD-02 Organização por geração e região de introdução.
- RF-OLD-03 Visualização em grade e em lista.
- RF-OLD-04 Pesquisa e filtros (nome, número, geração, região, tipo, estado, jogos possuídos).
- RF-OLD-05 Progresso geral e por região.
- RF-OLD-06 Painel contextual ao selecionar um Pokémon.
- RF-OLD-07 Botões "origem anterior" e "próxima origem" e seletor direto de origens alternativas.
- RF-OLD-08 Persistência individual da origem desejada, distinta da efetivamente obtida.
- RF-OLD-09 Filtro por jogos que o usuário possui.
- RF-OLD-10 Alterar a origem desejada atualiza os métodos de obtenção exibidos e **não** altera a geração de introdução da espécie.

Painel contextual — seções: jogos válidos; locais de captura; probabilidades de encontro; níveis, métodos e condições; exclusividades de versão; evolução, reprodução, presentes, trocas, fósseis e eventos; requisitos de acesso e progresso; rotas de transferência ao HOME; dependência do Pokémon Bank; fontes. Cada seção exibe o estado de evidência quando não for Confirmado.

Regras de escopo:
- Considerar rotas indiretas de obtenção (ORIGIN_RULES.md §5).
- Distinguir jogos originais, remakes, Virtual Console e relançamentos.
- Não existem módulos independentes de Living Dex convencional nem de Origin Mark Living Dex.

Casos de referência obrigatórios (critérios de aceitação de dados, não de código):
- **Caterpie / Crystal VC → Time Capsule → Gen I**: tratar o comportamento descrito no requisito como **Hipótese** até verificação; documentar restrições e fontes; não generalizar para outras gerações. Ver ORIGIN_RULES.md §6.1.
- **Mew**: permitir selecionar origens alternativas por geração e versão; classificar cada opção como evento histórico, método disponível atualmente ou impossível; não presumir encontros regulares em FireRed/LeafGreen. Ver ORIGIN_RULES.md §6.2.

### 1.2 HOME Challenges
- RF-HC-01 Checklist das conquistas reais do HOME com nome oficial, requisitos, recompensas, níveis, progresso, jogos e origens exigidas.
- RF-HC-02 Marcar desafios afetados pelo encerramento do Bank.
- RF-HC-03 Distinguir estados do desafio: ativo, oculto, descontinuado, não verificado.

### 1.3 Move Dex
- RF-MV-01 Checklist de movimentos efetivamente registráveis no HOME.
- RF-MV-02 Por movimento: Pokémon que o aprendem, jogos, níveis, métodos, condições, rotas de transferência.
- RF-MV-03 Diferenciar três conceitos: **existência** do movimento, **possibilidade de aprendizagem**, **possibilidade de registro**.
- RF-MV-04 Priorizar movimentos cuja obtenção ou registro é afetado pelo encerramento do Bank.

### 1.4 Ability Dex
- RF-AB-01 Checklist de habilidades efetivamente registráveis no HOME.
- RF-AB-02 Por habilidade: Pokémon e formas compatíveis, jogos, habilidade comum/oculta, métodos de obtenção, regras de registro.
- RF-AB-03 Considerar registros indiretos (transformações e outras exceções verificadas).

### 1.5 Special Pokémon
Checklist de exemplares e registros especiais: formas exclusivas; Battle Bond Greninja; Pikachu com bonés especiais; Pokémon de eventos; Pokémon de N; Shadow Pokémon purificados; registros shiny especiais; registros possíveis sem posse efetiva; outras oportunidades afetadas pelo Bank.
Ribbons e combinações de Poké Balls: extensões futuras, fora da prioridade dos cinco módulos.

## 2. Funcionalidades transversais
- RF-TR-01 Visão geral do progresso.
- RF-TR-02 Prioridades relacionadas ao encerramento do Bank.
- RF-TR-03 Configuração dos jogos possuídos (plataforma e edição: original, remake, VC, relançamento).
- RF-TR-04 Tarefas pessoais e anotações.
- RF-TR-05 Planejamento de capturas por jogo e localização.
- RF-TR-06 Identificar capturas que contribuem para múltiplos objetivos.
- RF-TR-07 Backup e restauração dos dados pessoais (arquivo local, sem backend).

## 3. Estados de progresso
`pendente` → `planejado` → `obtido` → `transferido` → `registro confirmado`.
- Estados são **por objetivo**, não por captura. Uma captura **não** conclui automaticamente todos os objetivos relacionados (RF-TR-06 apenas os sinaliza).
- Transições não precisam ser lineares (ex.: registro confirmado sem posse efetiva, no módulo Special Pokémon).
- Definição formal e invariantes: DATA_SCHEMA.md §5.

## 4. Fora de escopo
Backend, contas, sincronização em nuvem, serviços pagos, Living Dex convencional e Origin Mark Living Dex como módulos independentes, Ribbons e combinações de Poké Balls (futuro).

## 5. Perguntas em aberto
Registradas em DECISIONS.md (seção "Pendências").
