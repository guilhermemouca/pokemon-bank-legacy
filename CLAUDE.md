# Pokémon Bank Legacy — Instruções permanentes

## Objetivo

Desenvolver e manter uma aplicação web pessoal, leve, acessível e responsiva para gerenciamento de coleções Pokémon HOME, priorizando oportunidades afetadas pelo encerramento do Pokémon Bank.

## Regras fundamentais

- Implemente exclusivamente o escopo solicitado.
- Preserve funcionalidades, decisões e dados existentes.
- Não invente informações sobre Pokémon, encontros, origens, eventos, transferências ou registros.
- Diferencie fatos confirmados, hipóteses, dados ausentes e informações conflitantes.
- Não modifique arquivos externos ao projeto ou configurações globais.
- Não introduza serviços pagos, dependências desnecessárias ou complexidade injustificada.
- Autorização permanente (concedida na Tarefa 013): commits, push e publicação das versões validadas no repositório existente (GitHub Pages, mesmo endereço, identificadores de armazenamento e dados pessoais). Só publicar após TypeScript, suíte de testes, `data:build --check` e build de produção; confirmar o deploy e relatar limitações. Qualquer outro destino ou serviço continua exigindo autorização.

## Arquitetura

- React, TypeScript e Vite.
- Adobe React Spectrum 2 como biblioteca principal de interface.
- IndexedDB para persistência dos dados pessoais.
- PokéAPI e catálogo complementar verificável.
- Separação entre interface, lógica de domínio, catálogo e progresso pessoal.
- Processamento determinístico de dados em massa.
- Carregamento sob demanda, cache e divisão de código.
- Hospedagem estática gratuita (GitHub Pages, subdiretório, HTTPS), PWA instalável e uso offline, sem backend (docs/PERFORMANCE.md §3, docs/DATA_SCHEMA.md §7).

## Interface

- Adobe Spectrum 2 é o único design system autorizado.
- Utilize componentes oficiais e design tokens.
- Consulte a Skill react-spectrum-s2 quando pertinente.
- Siga WCAG 2.2 AA, WAI-ARIA APG, princípios da ISO 9241, heurísticas de Nielsen e boas práticas da MDN.
- Priorize ergonomia, legibilidade, consistência e eficiência.
- Não misture design systems.
- Garanta temas claro e escuro, responsividade, foco visível e navegação por teclado.
- Consulte docs/DESIGN.md antes de tomar decisões visuais relevantes.

## Desempenho

- Desempenho é requisito projetual.
- Evite carregar catálogos, sprites e módulos desnecessariamente.
- Utilize virtualização quando apropriada, preservando acessibilidade.
- Evite requisições duplicadas e renderizações desnecessárias.
- Não introduza bibliotecas adicionais sem justificativa.
- Consulte docs/PERFORMANCE.md para métricas, memória e procedimentos de validação.

## Dados e coleções

- Consulte docs/PRODUCT.md para requisitos funcionais.
- Consulte docs/ORIGIN_RULES.md para origens e transferências.
- Consulte docs/HOME_REGISTRATION.md para registros do HOME.
- Consulte docs/DATA_SCHEMA.md para contratos de dados.
- Consulte docs/DATA_SOURCES.md para fontes.
- Progresso pessoal nunca é apagado por atualização, migração ou limpeza de cache.
- Não confunda captura, transferência, posse e registro.
- Não confunda geração de introdução, jogo de captura, jogo de origem e Origin Mark.

## Economia de contexto

- Leia somente os arquivos pertinentes à tarefa.
- Não carregue toda a documentação automaticamente.
- Utilize buscas direcionadas em arquivos extensos.
- Não reproduza arquivos completos nas respostas.
- Evite pesquisas, comandos e agentes paralelos desnecessários.
- Utilize scripts para processar grandes volumes de dados.
- Mantenha a documentação concisa e sem redundâncias.

## Validação

- Execute os testes pertinentes após alterações.
- Verifique compilação, integridade dos dados e regressões.
- Registre decisões relevantes em docs/DECISIONS.md.
- Informe limitações, testes não realizados e problemas identificados.
- Nunca alegue uma verificação que não ocorreu.

## Comunicação

Responda em português brasileiro, de maneira objetiva. Preserve nomes oficiais em inglês de Pokémon, jogos, movimentos, habilidades e registros.

Ao concluir uma tarefa, apresente alterações realizadas, validações, limitações e pendências, sem reproduzir desnecessariamente o código.

## Fontes externas
- Não faça consultas automatizadas à Bulbapedia (403 recorrente); não repita requisições bloqueadas nem contorne proteções contra bots.
- Use dados já documentados e fontes estruturadas acessíveis (PokéAPI, PokéPC, Serebii, PKHeX como referência técnica, sem integrá-lo); verifique licenças; registre lacunas.
