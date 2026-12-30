# PokéBridge

Organize sua coleção do Pokémon HOME: veja o que falta, em que jogo capturar cada Pokémon e o que depende do Pokémon Bank, que encerra em 26 de fevereiro de 2027.

**[Abrir o site](https://guilhermemouca.github.io/pokemon-bank-legacy/)** · [Novidades](CHANGELOG.md) · [Relatar um problema](https://github.com/guilhermemouca/pokemon-bank-legacy/issues/new/choose)

Antes chamado Pokémon Bank Legacy; o endereço e os dados salvos continuam os mesmos.

Gratuito, sem conta e sem anúncios. Ferramenta **não oficial**, sem afiliação com Nintendo, Game Freak, Creatures ou The Pokémon Company.

## O que faz

| Tela | Para quê |
|---|---|
| Origin Living Dex | Um exemplar de cada espécie e forma, com a origem, o local de captura e o caminho até o HOME |
| HOME Challenges | Desafios do Pokémon HOME, com requisitos e níveis |
| Move Dex · Ability Dex | Movimentos e habilidades, e quais Pokémon os têm |
| Special Pokémon | Eventos, Pokémon de N, Shadow Pokémon purificados e outros exemplares especiais |
| Hall da Fama | Times campeões, lidos dos arquivos dos seus Pokémon |
| Pokémon GO Living Dex | O que já foi do GO ao HOME e o que está disponível agora |
| Capture Planner | Próximas capturas e lista de tarefas |

Funciona no computador e no celular, pode ser instalado como aplicativo e usado sem internet para o que já foi aberto ou baixado.

## Seus dados

O progresso fica no navegador (IndexedDB, `pbl-progress`), separado por endereço. **Limpar os dados do site apaga o progresso**: exporte um backup em Configurações → Backup e guarde o arquivo fora do navegador. O mesmo arquivo leva o progresso a outro aparelho. A sincronização com o Google Drive é opcional.

Não há servidor próprio nem ferramentas de análise de uso. Os serviços externos usados (hospedagem, imagens, fonte e dados do Pokémon GO) estão listados em [Ajuda e sobre](https://guilhermemouca.github.io/pokemon-bank-legacy/#/about).

## Limitações

- Sem locais de captura de Scarlet, Violet e Legends: Z-A.
- O registro no HOME de muitos movimentos e habilidades ainda não foi confirmado por uma fonte.
- Sprites não vistos antes precisam de conexão.
- Regras de transferência sem confirmação aparecem como hipótese; ver [docs/ORIGIN_RULES.md](docs/ORIGIN_RULES.md).

## Desenvolvimento

React, TypeScript, Vite e React Spectrum 2. Requer Node 22 ou superior (o CI usa 24).

```
npm ci
npm run dev        # http://localhost:5173
npm run typecheck && npm test && npm run data:build -- --check && npm run build
```

Cada envio à `main` passa por tipos, testes, build e limite de tamanho antes de ser publicado no GitHub Pages. Para gerar o build no subdiretório: `PBL_BASE=/pokemon-bank-legacy/ npm run build`.

| Documento | Conteúdo |
|---|---|
| [PRODUCT](docs/PRODUCT.md) · [ROADMAP](docs/ROADMAP.md) | Requisitos e etapas |
| [ORIGIN_RULES](docs/ORIGIN_RULES.md) · [HOME_REGISTRATION](docs/HOME_REGISTRATION.md) | Origens, transferências e registros |
| [DATA_SCHEMA](docs/DATA_SCHEMA.md) · [DATA_SOURCES](docs/DATA_SOURCES.md) · [COVERAGE](docs/COVERAGE.md) | Contratos, fontes e cobertura dos dados |
| [DESIGN](docs/DESIGN.md) · [PERFORMANCE](docs/PERFORMANCE.md) · [REFERENCES](docs/REFERENCES.md) | Interface, desempenho e referências |
| [DECISIONS](docs/DECISIONS.md) | Registro de decisões |
| [CLAUDE.md](CLAUDE.md) | Instruções permanentes para assistentes; regras por escopo em `.claude/rules/` |

## Fontes e licenças

Dados derivados da [PokéAPI](https://pokeapi.co/) (BSD-3-Clause; revisão em `public/data/v1/manifest.json`). Sprites, símbolos e capas são referenciados por endereço, **sem cópia** neste repositório, e pertencem aos respectivos titulares. Detalhes em [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

O código ainda não tem uma licença declarada: sem ela, os direitos de uso e cópia ficam reservados. Pokémon e os nomes relacionados são marcas dos respectivos titulares.
