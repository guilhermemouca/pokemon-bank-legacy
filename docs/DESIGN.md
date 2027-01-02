# DESIGN — Diretrizes de interface

Único design system: **Adobe Spectrum 2** via **React Spectrum S2** (`@react-spectrum/s2`). Não misturar outros sistemas. Consultar a Skill `react-spectrum-s2` (instalada em `.agents/skills/`, vinculada em `.claude/skills/`) e os tokens/style macro oficiais antes de criar ou customizar componentes.

## 1. Princípios
Compacta, visual, funcional, responsiva; temas claro e escuro; sprites como principal elemento ilustrativo; densidade equilibrada. Evitar: aparência de landing page, excesso de cartões, gradientes fora dos cenários da Visão geral (D-066), títulos gigantes, espaço desperdiçado, animações gratuitas.

## 2. Layout
- **Navegação**: lateral com grupos no computador; no celular, barra inferior com dois atalhos e Menu em blocos com todas as telas.
- **Área central**: barra de ferramentas (busca, filtros, alternância grade/lista, progresso) + coleção.
- **Painel contextual retrátil** (direita no desktop; sheet/dialog em telas estreitas).
- Breakpoints a definir na implementação com tokens do Spectrum; critério: sem rolagem horizontal a 320 CSS px (WCAG 1.4.10).

## 3. Componentes (preferência a oficiais)
Coleções: `TableView`/`ListView`/`CardView` ou grade acessível; seleção por `Picker`, `ComboBox`, `SegmentedControl`, `ToggleButtonGroup`; progresso: `Meter`/`ProgressBar`; estado: `StatusLight`/`Badge`; ajuda: `ContextualHelp`/`Tooltip`; feedback: `Toast`/`InlineAlert`. Componente customizado só quando não houver oficial, construído sobre React Aria Components e tokens.

## 4. Critérios verificáveis
Cada critério é testável (automático = A, manual = M).

| ID | Critério | Base | Verif. |
|---|---|---|---|
| D-01 | Contraste de texto ≥ 4,5:1 (≥ 3:1 texto grande e componentes de UI) nos dois temas | WCAG 1.4.3, 1.4.11 | A |
| D-02 | Informação nunca só por cor (estado de evidência/progresso tem texto ou ícone) | WCAG 1.4.1 | M |
| D-03 | Todo fluxo operável por teclado; sem armadilha de foco | WCAG 2.1.1, 2.1.2 | A+M |
| D-04 | Foco visível e não obscurecido pelo painel/cabeçalho fixos | WCAG 2.4.7, 2.4.11 | M |
| D-05 | Alvos de ponteiro ≥ 24×24 CSS px | WCAG 2.5.8 | A |
| D-06 | Sem rolagem bidirecional a 320 px; zoom 200% sem perda | WCAG 1.4.4, 1.4.10 | M |
| D-07 | Nomes acessíveis em controles; sprites com alt significativo ou `alt=""` se decorativos | WCAG 1.1.1, 4.1.2 | A |
| D-08 | Padrões de widget conforme WAI-ARIA APG (grid, listbox, tabs, dialog, disclosure) | APG | A+M |
| D-09 | Mudanças de estado (filtros, progresso) anunciadas a leitores de tela sem roubar foco | WCAG 4.1.3 | M |
| D-10 | Respeitar `prefers-reduced-motion` e `prefers-color-scheme` (com escolha manual) | MDN | A |
| D-11 | Mensagens de erro identificam o problema e como corrigir; ações destrutivas pedem confirmação ou são desfazíveis | Nielsen 5, 9; WCAG 3.3 | M |
| D-12 | Consistência: mesmo padrão para o mesmo tipo de ação em todos os módulos | Nielsen 4; ISO 9241-110 | M |
| D-13 | Estado do sistema visível (carregando, offline, dados desatualizados, evidência não verificada) | Nielsen 1 | M |
| D-14 | Tarefas frequentes em ≤ 2 interações a partir da coleção (ex.: marcar estado; trocar origem) | ISO 9241-11 (eficiência) | M |
| D-15 | Atalhos de teclado não conflitam com tecnologias assistivas e são descobertáveis | Nielsen 7; WCAG 2.1.4 | M |

| D-16 | Indicar de forma textual o estado offline e o que não está disponível offline (por seção); nunca falha silenciosa | Nielsen 1, 9; WCAG 4.1.3 | M |
| D-17 | Tela de Configurações com armazenamento (progresso, pacotes offline, cache), limite, limpar cache (declara que o progresso não é afetado), backup e persistência; ações destrutivas com confirmação | Nielsen 3, 5; WCAG 3.3 | M |
| D-18 | Convite de instalação e aviso de nova versão não intrusivos, dispensáveis e acessíveis (não roubam foco) | WCAG 2.2.1, 4.1.3 | M |

## 5. Estados de evidência na UI
`Confirmado`, `Hipótese`, `Ausente`, `Conflitante` com rótulo textual + ícone/StatusLight; fonte acessível em ≤ 1 interação.

## 6. Referências normativas
WCAG 2.2 AA; WAI-ARIA APG; heurísticas de Nielsen; MDN; ISO 9241-11/-110/-112/-115 como referência complementar (princípios convertidos nos critérios acima; as normas ISO são pagas e **não** foram lidas — a conversão é interpretação de princípios, a revisar).

## 7. Linguagem comum das coleções
Há um só visual, claro e escuro (D-066). Todo item de lista tem uma figura do que trata, sem substituir o texto.

| Elemento | Padrão |
|---|---|
| Cabeçalho | `CollectionHeader`: título; "N itens · N faltantes"; progresso "x de y · z%"; setas de desfazer/refazer |
| Ferramentas | `Toolbox`: no computador, uma linha com busca, recortes e ferramentas, com um painel aberto por vez; até 599 px, busca no topo, o resto na barra inferior e cada ferramenta em janela. O conteúdo só é calculado ao abrir. Painel com cabeçalho e "Recolher"; Esc fecha e devolve o foco |
| Título de tela | `PageTitle` (telas sem coleção); no celular traz o acesso às dicas |
| Auxiliares | `GuideCard` (recado na página) e `AssistantButton` (dicas da tela). Textos em `domain/assistant.ts`, sempre a partir de dados do app; nunca são a única via de uma informação ou ação |
| Página longa | `SectionIndex` ao lado do texto a partir de 1240 px |
| Configurações | Lista de seções com ícone e situação; ajustes em `SettingRow`/`SwitchRow` dentro de `SettingCard` |
| Recorte rápido | `MissingToggle` "Só faltantes" (`ToggleButton`); outros recortes de um toque também são `ToggleButton`. `BankToggle` "Só Bank" fica em "Filtros" no celular |
| Linha da lista | `ToggleList`: com `opens`, a caixa marca e o resto da linha abre os detalhes (Move e Ability Dex) |
| Sugestão de Pokémon | `PickCard`: sprite, jogo, forma de obter e etiquetas do que ele resolve; usado em `Easiest` e Combos |
| Seleção | `SelectToggle` "Selecionar (n)"; barra "N selecionados … Limpar seleção" |
| Filtros | "Filtros (n)"; `ActiveFilters` com etiquetas removíveis; uma única ação "Limpar busca e filtros" |
| Reordenar | `useSortable` + `SortHandle`; sempre com botões "Mover" como alternativa ao arraste (WCAG 2.5.7) |
| Soltar arquivo | `fileDrop` sobre a área que já tem o botão de escolher arquivo; nunca é a única via |
| Superfícies | Página em `--page` (`layer-1`); barras, cartões e células em `--surface` (`layer-2`) |
| Tipo | `TypeTag`: cor sempre junto do nome; `TypeTile`: símbolo do tipo em azulejo |
| Azulejo | `Tile`; `RouteTile` usa o ícone e a cor da tela no menu |
| Rostos | `Faces` (até três espécies sobrepostas) e `useFace`; `MissingFaces` para o que falta |
| Fonte do GO | `SourceGlyph`: símbolo com nome |
| Visão geral | `Hero` na abertura; `Card` com `foot` para as ações; cenários com cor literal só dentro do próprio cartão |
| Vazio | `EmptyState`: título "Nenhum …", motivo e saída |
| Retorno | Aviso com "Desfazer" após marcar; "Desfeito: …" / "Refeito: …" |
| Listas | `ToggleList`: setas andam, Shift + clique seleciona intervalo, título do grupo fixo com "x de y", trecho buscado em `<mark>`, item aberto com contorno; `hidden` oferece ver o que os filtros escondem |
| Guia | `GuideBar`: anterior, próximo e "Próx. faltante" (`pending`) |
| Busca global | `Finder` (Ctrl K); tela que abre um item por endereço usa `useOpenParam` |
| Espera longa | `ProgressBar` com contagem e "Cancelar"; o lugar do resultado fica reservado |
| Recortes prontos | `FocusBar`: `ToggleButton` com contagem, um por vez; também no painel de filtros do celular |
| Ficha da Dex | `HuntCard` e `FamilyRows` à vista; detalhes em `Section` recolhida e lembrada (D-071) |
| Atalhos | `useCollectionShortcuts`; o campo de busca mostra "(/)" onde há mouse |

**Termos:** *Obtido* = você tem o exemplar (Origin). *Registrado* = consta no HOME (Move, Ability, Special). *Concluído* = nível de desafio. *No HOME* = enviado do GO. *Faltante* = qualquer item que conta e ainda não chegou ao estado acima. *Pendente* = conferido e ausente. *Não avaliado* = sem informação. *Switch* fica para preferências; contagens usam `plural()`, nunca "(s)".
