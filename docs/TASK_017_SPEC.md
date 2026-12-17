# Tarefa 017 — Consolidação geral do Pokémon Bank Legacy v0.9.0 beta

> Especificação salva para consulta em retomadas. NÃO incluir no contexto permanente do CLAUDE.md.
> Progresso: ver docs/TASK_017_STATUS.md.

## Objetivo

Consolidar o Pokémon Bank Legacy em uma versão funcional abrangente, contemplando as funcionalidades planejadas e preparando o produto para ciclos posteriores de refinamento.

Inspecione o estado atual do projeto, incluindo eventuais alterações posteriores à v0.3.0.

Não reimplemente funcionalidades existentes. Identifique o que está completo, parcial ou ausente antes de iniciar cada fase.

Priorize a entrega de funcionalidades utilizáveis em todas as fases. Não consuma toda a execução tentando alcançar cobertura exaustiva de uma única categoria de dados.

## Organização da execução

Execute as fases sequencialmente.

Crie docs/TASK_017_STATUS.md com uma checklist concisa das fases, resultados, commits e pendências.

Atualize esse arquivo ao concluir cada fase.

Realize commits locais intermediários após validações direcionadas. Reserve a suíte completa e as verificações gerais para os principais pontos de integração e a entrega final.

Caso uma etapa dependa de uma fonte inacessível ou informação indisponível, registre a lacuna e avance nas demais etapas independentes.

Não solicite confirmação para decisões ordinárias de implementação já abrangidas pelas autorizações do projeto.

Evite investigações extensas, leituras integrais de catálogos pelo modelo e relatórios intermediários excessivos.

---

# FASE 1 — Correção das regras de domínio

Revise as regras de obtenção, reprodução, evolução, origem, OT e transferência.

## Reprodução

Diferencie: jogo de produção do ovo; jogo de recebimento; jogo de eclosão; treinador responsável pela eclosão; origem registrada resultante.

Não presuma que o treinador que recebeu inicialmente o ovo será necessariamente o OT.

Considere as particularidades de cada geração, incluindo: compatibilidade entre grupos de ovos; sexo e ausência de sexo; Ditto; espécies incapazes de reprodução; Baby Pokémon; Incensos; Manaphy e Phione; Nidoran; Volbeat e Illumise; herança de formas regionais; Everstone; Hidden Abilities; Egg Moves.

Não utilize exclusivamente a presença de Egg Moves como evidência de reprodução possível em determinado jogo.

## Evolução

Apresente cadeias completas de evolução e seus requisitos. Considere nível, amizade, horário, itens, trocas, localização, movimentos conhecidos, sexo, formas, condições especiais e métodos específicos de cada jogo.

Diferencie obtenção direta de obtenção por evolução de uma pré-evolução transferida.

## Origens

Revise a prioridade histórica para todas as espécies e variantes.

Preserve as regras da Origin OT Living Dex, grupos equivalentes, origem manual, equivalência opcional entre Orre e Hoenn e rotas indiretas por Time Capsule.

A disponibilidade de dados nunca deve substituir silenciosamente a origem histórica preferencial.

Revise a preservação de metadados durante as transferências.

---

# FASE 2 — Ampliação dos dados de obtenção

Amplie a cobertura dos métodos de obtenção com foco em regras reutilizáveis e importadores determinísticos.

Prioridades: Pokémon Colosseum e XD; Pokéwalker; Pokémon Dream Radar; Pokémon Ranger; Pokémon Box e distribuições especiais; eventos históricos com OT próprio; presentes e trocas com NPCs; Hidden Abilities; Friend Safari; DexNav; SOS Battles; Island Scan; Ultra Warp Ride; Max Raid e Tera Raid; encontros das gerações modernas; métodos exclusivos de formas alternativas.

Investigue especialmente: Own Tempo Rockruff; Power Construct Zygarde; As One; Battle Bond Greninja; distribuições de Mew; compatibilidade de Spinda; formas especiais e regionais sem rotas próprias; compatibilidade efetiva de espécies com jogos de Switch.

Substitua progressivamente a utilização de learnsets como indicador indireto de disponibilidade de espécies.

Priorize fontes estruturadas acessíveis e documente a proveniência dos dados.

O PKHeX possui licença GPLv3 declarada (https://github.com/kwsch/PKHeX/blob/master/LICENSE). Utilize-o como referência técnica quando pertinente, sem incorporar código ou bases incompatíveis com as condições do projeto.

Não interrompa as próximas fases por ausência de cobertura integral.

Atualize quantitativamente o relatório de cobertura.

---

# FASE 3 — Capture Planner

Transforme o planejador em uma ferramenta utilizável durante as sessões de jogo.

## Desempenho

Investigue o cálculo de aproximadamente 10 segundos observado anteriormente. Implemente, conforme necessário: índices invertidos; memoização; reutilização de cálculos; processamento incremental; cancelamento; Web Worker quando houver benefício demonstrável; indicadores de andamento; invalidação seletiva de resultados.

Evite bloquear a interface.

Elimine o limite silencioso de 150 objetivos. Caso o processamento precise ser dividido, permita continuar a análise e informe a cobertura efetiva.

## Qualidade das recomendações

Priorize candidatos que satisfaçam múltiplos objetivos compatíveis.

Não selecione movimentos simplesmente pela ordem alfabética de seus identificadores.

Considere: urgência relacionada ao Bank; Pokémon já possuídos; jogos e recursos disponíveis; origem e OT exigidos; habilidades; até quatro movimentos simultaneamente compatíveis; nível, ordem e métodos de aprendizado; preservação durante transferências; quantidade de exemplares necessários; compatibilidade de formas.

Um grupo de versões em comum constitui evidência preliminar, não confirmação de compatibilidade simultânea.

## Planejamento de sessões

Permita: escolher um ou mais jogos; consultar objetivos por jogo e localização; criar uma sessão personalizada de captura; adicionar recomendações ao planejamento; reordenar tarefas; escrever anotações; marcar etapas; ocultar tarefas concluídas; retomar a última sessão.

Apresente claramente quais objetivos cada obtenção poderá satisfazer.

Uma tarefa concluída não deve confirmar automaticamente registros no HOME sem autorização do usuário.

---

# FASE 4 — Editor personalizado de caixas

Implemente um editor funcional da organização das caixas da Origin Living Dex.

Modo explícito, separado da utilização convencional da checklist, evitando alterações acidentais.

## Operações

Criar e excluir caixas; renomear; alterar ordem das caixas; mover objetivos entre posições; trocar posições; mover múltiplos objetivos; arrastar e soltar; alternativa acessível por teclado; fixar caixas favoritas; personalizar cores discretamente; reservar posições vazias; localizar rapidamente uma espécie; restaurar o preset original.

Cada caixa física continua com 30 posições, 6 colunas × 5 linhas.

## Presets

- Grouped by Regions — Classic (organização atual).
- Grouped by Regions — Optimized.
- National Dex Order.
- Custom.

Permita criar layout personalizado a partir de outro preset.

A alteração de layout não pode modificar dados dos exemplares, origens, OT ou progresso.

Exportar e importar layouts independentemente dos backups pessoais.

IDs estáveis; preservar a posição dos objetivos personalizados durante atualizações do catálogo.

Desfazer e refazer operações do editor.

Excluir uma caixa não apaga exemplares ou progresso. Objetivos deslocados permanecem recuperáveis.

Referências funcionais: https://pokepc.net/articles/pokepc-guide ; https://pokepc.net/livingdex?lang=en . Não reproduzir a identidade visual da referência.

---

# FASE 5 — Consolidação dos módulos

Priorizar consistência funcional.

## Origin OT Living Dex
Refinar grupos de origem; melhorar apresentação dos locais de encontro; consolidar recomendações entre versões equivalentes; mostrar rotas diretas e indiretas; melhorar o registro manual dos exemplares; registro opcional de Shiny, Alpha, Poké Ball, idioma e observações; estender seleção múltipla à List.

## HOME Challenges
Ampliar cobertura; incluir categorias ausentes quando houver fontes; diferenciar desafios ativos, ocultos, legacy e não verificados; seleção múltipla; revisar níveis e requisitos combinados; verificar links para a entrada correta da Living Dex.

## Move Dex
Revisar movimentos dependentes do Bank; refinar alternativas por FRLG Switch e GO; modelar exceções de Sketch; melhorar identificação dos movimentos resultantes após transferência; otimizar pesquisa por Pokémon (evitar baixar vários shards); integrar recomendações ao Capture Planner.

## Ability Dex
Revisar elegibilidade e registros indiretos; ampliar métodos de Hidden Ability; rever alternativas por Ability Patch e Ability Capsule; identificar quando exemplares já possuídos atendem uma pendência; diferenciar habilidades de formas temporárias e armazenáveis.

## Special Pokémon
Complementar eventos históricos; revisar Pokémon de N; revisar purificados de Colosseum e XD; complementar registros especiais da Pokédex; investigar QR codes verificáveis; identificar objetivos exclusivamente históricos.

## Padronização
Reutilizar controles de pesquisa, preenchimento inverso, filtros, edição em massa, progresso, estados vazios, painéis e navegação.

Preservar o significado independente dos estados registrado, pendente e não avaliado. Novos objetivos não são automaticamente concluídos.

---

# FASE 6 — Origin Marks e recursos gráficos

Resolver a apresentação das marcas de origem, evitando abreviações como TRE e identificadores textuais pouco informativos.

Priorizar símbolos correspondentes às marcas do HOME quando houver recursos autorizados.

Centralizar carregamento, identificação, dimensões e fallback em um componente reutilizável.

Diferenciar visualmente: marca desejada; marca efetivamente obtida; origem divergente; origem desconhecida; ausência legítima de marca.

Sem recursos oficiais utilizáveis: apresentação discreta com nome completo acessível, sem criar símbolos confundíveis com os oficiais.

Revisar cobertura de sprites: diferenças sexuais; formas regionais; formas alternativas; shinies; Unown; Vivillon; Alcremie; Pikachu com bonés.

Imagens estáticas, transparentes e leves. Não alterar a identidade visual geral.

---

# FASE 7 — Revisão geral de UX/UI

Revisão transversal usando a Skill React Spectrum S2 e docs/DESIGN.md.

Interface de ferramenta, compacta, profissional, neutra e eficiente.

Avaliar: hierarquia tipográfica; legibilidade; densidade; aproveitamento horizontal/vertical; alinhamentos; consistência de componentes; dimensão dos controles; estados de interação; contraste; navegação lateral; painéis contextuais; tabelas; diálogos; filtros; configurações; estados vazios, carregamento e erros.

Remover redundâncias, explicações permanentes desnecessárias, bordas excessivas, espaços desperdiçados e linguagem interna de programação.

Não expor termos como inferred, unverified, motor, shard ou identificadores técnicos. Traduzir para linguagem natural. Manter nomes oficiais em inglês de Pokémon, jogos, movimentos e habilidades.

Consistência entre temas claro e escuro. Preservar a área útil das caixas; painéis vazios não ocupam espaço.

Persistir, quando pertinente, preferências de visualização, filtros e dimensões de painéis.

Verificar desktop, notebook, tablet e celular. Sem páginas decorativas ou elementos sem função.

---

# FASE 8 — Visão geral, estatísticas e prioridades

Página inicial como painel de acompanhamento, com dados reais derivados dos dados pessoais: progresso da Origin OT Living Dex; por região; correspondência de origens; correspondência de OT próprio; progresso das caixas; HOME Challenges; Move Dex; Ability Dex; Special Pokémon; pendências confirmadas; objetivos não avaliados; oportunidades afetadas pelo encerramento do Bank; próximas tarefas do Capture Planner.

Contagem regressiva baseada no prazo oficial registrado no projeto.

Após o encerramento, adaptar para oportunidades encerradas, alternativas restantes e registros ainda possíveis.

Diferenciar dependência direta do serviço de objetivos concluíveis com exemplares anteriormente transferidos.

Selecionar uma estatística abre lista filtrada.

Não somar categorias sobrepostas como objetivos independentes.

Não apresentar porcentagem de conclusão integral quando a cobertura do catálogo for parcial.

Visualizações compactas, sem bibliotecas pesadas de gráficos.

---

# FASE 9 — Progressive Web App e funcionamento offline

## Instalação
Web App Manifest; Service Worker; ícones próprios; interface standalone; compatibilidade com o subdiretório do GitHub Pages; oferta de instalação quando suportada; orientações específicas por navegador.

## Offline
Funcionamento offline da estrutura principal, checklists, progresso, configurações e dados previamente armazenados.

Downloads seletivos de: catálogos principais; dados de encontros; movimentos e habilidades; recursos do Capture Planner; sprites, quando tecnicamente possível e permitido.

Gerenciamento de armazenamento: espaço utilizado; estimativa de espaço disponível; limite configurável de cache; limpeza seletiva; indicador de conectividade; identificação dos dados disponíveis offline.

Não baixar automaticamente toda a biblioteca de sprites.

Não confundir cache descartável com dados pessoais.

Restringir Service Worker e limpeza de caches ao escopo deste projeto. Nunca apagar dados ou caches de outros projetos em guilhermemouca.github.io.

## Atualizações
Detecção de novas versões; atualização controlada pelo usuário, preservando alterações não salvas; evitar conflitos entre caches de versões diferentes; a aplicação não pode ficar permanentemente presa em versão antiga.

---

# FASE 10 — Integridade e segurança dos dados

Revisar persistência e recuperação de dados pessoais.

Backups contemplam todos os módulos, configurações, perfis de treinador, exemplares, tarefas, layouts personalizados e preferências.

Quando necessário: migrações versionadas; validação antes da restauração; prévia resumida do backup; confirmação antes de substituir dados; recuperação em caso de falha; data do último backup; lembrete discreto e configurável.

Compatibilidade com backups anteriores.

Não enviar progresso pessoal ao GitHub ou serviços externos.

Testar restauração e migração em ambiente isolado, incluindo backups de versões anteriores e arquivos inválidos.

---

# FASE 11 — Desempenho, acessibilidade e testes

Auditoria do build de produção, considerando os orçamentos de PERFORMANCE.md.

Medir, quando possível: JS crítico; JS efetivamente carregado por módulo; CSS; transferência inicial total; consumo incremental de memória; CPU ociosa; tempo de carregamento; resposta de buscas e filtros; tempo de cálculo do Capture Planner; armazenamento offline.

Revisar operações com catálogos extensos, alternância entre módulos e sessões prolongadas. Corrigir vazamentos de memória, listeners duplicados, cálculos redundantes e carregamento excessivo.

Auditar navegação por teclado, foco, nomes acessíveis, contraste e responsividade.

Testes com múltiplas caixas, edição em massa, alteração de layout, persistência, backups e offline.

Não declarar métricas não medidas.

Evitar dependências adicionais; se indispensável, justificar antes de instalar.

---

# FASE 12 — Publicação

Validação final: TypeScript; suíte completa; data:build --check; build de produção; medição dos bundles; verificação funcional dos módulos; teste de atualização da PWA.

Atualizar README.md, ROADMAP.md, COVERAGE.md, PERFORMANCE.md e DECISIONS.md.

Publicar v0.9.0 beta em https://guilhermemouca.github.io/pokemon-bank-legacy/

Manter a versão pública anterior disponível até a nova ser validada.

Confirmar resultado do GitHub Actions e verificar o site publicado. Corrigir falhas críticas antes de considerar concluída.

## Relatório final

Conciso: fases concluídas e parciais; funcionalidades adicionadas; correções; cobertura antes/depois; testes aprovados; métricas de desempenho; limitações conhecidas; versão, commits e resultado da publicação.

Se interrompida, manter TASK_017_STATUS.md atualizado com o ponto exato de retomada.
