# COVERAGE — Cobertura dos dados importados

> Arquivo **gerado** por `npm run data:build` (revisão PokéAPI CSV `8ad646541e`, 2026-12-13). Não editar à mão.
> Cobertura de dados importados e do catálogo complementar; NÃO implica que a coleção esteja completa nem que os itens sejam registráveis no HOME.

**Coleção: PARCIAL.** Nenhum percentual de progresso deve ser exibido como conclusão integral enquanto houver lacunas abaixo.

## Espécies, variedades e formas
- Espécies (Pokédex Nacional): **1025** (g1: 151 · g2: 100 · g3: 135 · g4: 107 · g5: 156 · g6: 72 · g7: 88 · g8: 96 · g9: 120); bebês 19, lendários 71, míticos 23.
- Variedades (`pokemon`): **1351** (326 não padrão); com sprite padrão referenciável: 1343.
- Formas (`pokemon_forms`): **1579** (battle-only: 60 · default: 1188 · mega: 97 · other: 234); armazenáveis 1422, transformações temporárias (Mega/batalha) 157. Armazenável **não** implica registrável no HOME.

## Jogos
9 gerações · 11 regiões · 32 grupos de versões · **53** versões importadas; 40 com jogo no catálogo complementar (origens, VC e relançamentos só existem no complementar: demo: 1 · original: 32 · relaunch: 1 · remake: 9 · virtual-console: 6).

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
Total 18048. Proveniência: complementary: 15 · engine-inferred: 18033. Rota: blocked: 3 · gap: 2993 · rule-backed: 13341 · rule-unverified: 1711. Veredito: allowed: 2672 · denied: 3 · unverified: 15373. Dependem do Bank: 13959. Espécies com rota amparada por regra: 893.

## Lacunas que exigem complementação
- **124 espécies sem dados de obtenção** (nenhum encontro importado, evolução herdável nem caminho complementar): phione, meloetta, genesect, diancie, hoopa, volcanion, marshadow, zeraora, meltan, melmetal, zarude, enamorus, …. Predominam espécies da Gen IX: a tabela de encontros da PokéAPI não cobre Scarlet/Violet nem Legends: Z-A.
- 13 versões importadas sem jogo no catálogo complementar (sem Origin Mark nem regras de rota).
- Rotas ao HOME só existem para Gen I/II VC (Time Capsule/Transporter/Bank), BDSP e GO; demais jogos ficam como *sem regra conhecida* (`gap`).
- Registrabilidade no HOME de movimentos, habilidades, espécies e formas: ver seções acima (quase tudo desconhecido).
- Encontros de VC assumidos iguais aos do cartucho (inferência marcada em `notes`).

## Tarefa 007-E — transferência
Candidatos (18.048): rule-backed 13.341 · rule-unverified 1.711 · gap 2.993 · blocked 3. Lacunas restantes: Gen VII→Bank e Scarlet/Violet/Legends→HOME sem fonte; restrições por espécie/forma não modeladas além do já existente; Dream World/Dream Radar/Pokéwalker/eventos com OT próprio continuam só estruturais; Time Capsule e Colosseum/XD já cobertos pelos modelos. Nenhum encontro, percentual ou evento foi inventado.
