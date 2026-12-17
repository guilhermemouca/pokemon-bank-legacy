# COVERAGE — Cobertura dos dados importados

> Arquivo **gerado** por `npm run data:build` (revisão PokéAPI CSV `8ad646541e`, 2026-12-13). Não editar à mão.
> Cobertura de dados importados e do catálogo complementar; NÃO implica que a coleção esteja completa nem que os itens sejam registráveis no HOME.

**Coleção: PARCIAL.** Nenhum percentual de progresso deve ser exibido como conclusão integral enquanto houver lacunas abaixo.

## Espécies, variedades e formas
- Espécies (Pokédex Nacional): **1025** (g1: 151 · g2: 100 · g3: 135 · g4: 107 · g5: 156 · g6: 72 · g7: 88 · g8: 96 · g9: 120); bebês 19, lendários 71, míticos 23.
- Variedades (`pokemon`): **1351** (326 não padrão); com sprite padrão referenciável: 1343.
- Formas (`pokemon_forms`): **1579** (battle-only: 60 · default: 1188 · mega: 97 · other: 234); armazenáveis 1422, transformações temporárias (Mega/batalha) 157. Armazenável **não** implica registrável no HOME.

## Jogos
9 gerações · 11 regiões · 32 grupos de versões · **53** versões importadas; 40 com jogo no catálogo complementar (origens, VC e relançamentos só existem no complementar: demo: 1 · original: 32 · relaunch: 2 · remake: 9 · virtual-console: 6).

## Encontros importados
| Geração | Linhas | Espécies | Versões |
|---|---|---|---|
| g1 | 3964 | 119 | 6 |
| g2 | 6588 | 177 | 3 |
| g3 | 7780 | 300 | 7 |
| g4 | 18825 | 361 | 5 |
| g5 | 8641 | 350 | 4 |
| g6 | 3669 | 441 | 4 |
| g7 | 5444 | 465 | 6 |
| g8 | 45932 | 629 | 6 |

Espécies com ao menos um encontro: 847; sem encontro importado: 178. Linhas condicionais: 61832; linhas sem probabilidade: 0. Locais 1104, áreas 1541. Ausência de encontro **não** significa obtenção impossível.

## Evoluções
457 espécies com evolução, 702 arestas (691 com condição).

## Movimentos e habilidades
- Movimentos importados: **938**; registráveis no HOME confirmados 0, não registráveis confirmados 1, compatibilidade desconhecida **937**. Aprendizagem por grupo de versões em 9 gerações.
- Habilidades importadas: **375**; confirmadas registráveis 2, não registráveis 1, desconhecidas **372**.

## Registro no HOME
4 regras de registro no catálogo complementar (3 com evidência utilizável). Nenhuma espécie/forma tem registro no HOME confirmado por fonte; PokéAPI não é evidência de registrabilidade.

## Candidatos de obtenção (Origin Living Dex)
Total 18895. Proveniência: complementary: 15 · engine-inferred: 18880. Rota: blocked: 16 · gap: 3318 · rule-backed: 15560 · rule-unverified: 1. Veredito: allowed: 4665 · denied: 16 · unverified: 14214. Dependem do Bank: 14468. Espécies com rota amparada por regra: 894.

## Métodos de obtenção derivados (Tarefa 015)
- Candidatos por tipo de obtenção: breeding: 783 · complementary: 15 · encounter: 12710 · evolution: 5387.
- Reprodução (grupos de ovos importados): 1025 espécies com dados; 21 grupos de versões com reprodução (lista explícita de jogos; golpes de ovo só verificam); 418 linhagens que se reproduzem; 208 espécies com candidato por ovo (cenário único: ovo produzido, recebido e chocado no mesmo jogo pelo mesmo treinador; demais cenários condicionais).
- Variantes armazenáveis não padrão: 171; com encontro próprio importado 56; **sem encontro próprio 115** (não herdam a rota da espécie-base). Específicas: rockruff-own-tempo: encontro próprio; zygarde-10-power-construct: sem encontro próprio importado; zygarde-50-power-construct: encontro próprio; zygarde-complete: ausente; calyrex-ice: sem encontro próprio importado; calyrex-shadow: sem encontro próprio importado.
- Variedades com habilidade oculta: 988. Habilidade oculta vem da PokéAPI por variedade; o MÉTODO que a concede (Dream World, Patch etc.) não está nos dados importados. Espécies com diferença visual de gênero: 102.

## Lacunas que exigem complementação
- **123 espécies sem dados de obtenção** (nenhum encontro importado, evolução herdável nem caminho complementar): meloetta, genesect, diancie, hoopa, volcanion, marshadow, zeraora, meltan, melmetal, zarude, enamorus, sprigatito, …. Predominam espécies da Gen IX: a tabela de encontros da PokéAPI não cobre Scarlet/Violet nem Legends: Z-A.
- Pokédex regionais (PokéAPI): 1025 espécies constam em ao menos uma; 123 das espécies sem dados de obtenção têm presença confirmada em jogo (sem local de obtenção). Presença na Pokédex não prova obtenibilidade nem registro.
- 13 versões importadas sem jogo no catálogo complementar (sem Origin Mark nem regras de rota).
- Rotas ao HOME só existem para Gen I/II VC (Time Capsule/Transporter/Bank), BDSP e GO; demais jogos ficam como *sem regra conhecida* (`gap`).
- Registrabilidade no HOME de movimentos, habilidades, espécies e formas: ver seções acima (quase tudo desconhecido).
- Encontros de VC assumidos iguais aos do cartucho (inferência marcada em `notes`).
