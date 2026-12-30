# DATA_SOURCES — Fontes, verificações e conflitos

Tarefa 001: nenhuma fonte consultada. Tarefa 002 (2026-12-16): consultadas as fontes com data na última coluna; termos de uso/licença **ainda não verificados**. Bulbapedia bloqueia busca automatizada (HTTP 403); lida via navegador do app, por página, sem cópia em massa.

## 1. Hierarquia de confiança
1. Oficial (Nintendo, The Pokémon Company, Game Freak, suporte oficial HOME/Bank).
2. Dados estruturados abertos (PokéAPI) — para dados gerais, não para regras de origem/transferência.
3. Referências comunitárias (Bulbapedia, Serebii, PokémonDB, altissimo1) — apoio; regras críticas exigem corroboração com fonte oficial ou duas fontes independentes, ou ficam como *hipótese*.

## 2. Registro de fontes
| ID | Fonte | URL | Uso previsto | Natureza | Termos/licença | Verificada em |
|---|---|---|---|---|---|---|
| S-POKEAPI | PokéAPI v2 | https://pokeapi.co/docs/v2 | espécies, formas, sprites, encontros, movimentos, habilidades | dados abertos | a verificar (política de uso, cache, atribuição) | — |
| S-HOME | Pokémon HOME (oficial) | https://home.pokemon.com/ | regras do HOME, Bank, encerramento | oficial | a verificar | — |
| S-POKEMONCOM | Pokemon.com | https://www.pokemon.com/ | anúncios oficiais, suporte | oficial | a verificar | — |
| S-SEREBII-CH | Serebii — HOME Challenges | https://www.serebii.net/pokemonhome/challenges.shtml | lista de desafios | comunitária | a verificar | — |
| S-SEREBII | Serebii | https://www.serebii.net/ | apoio geral | comunitária | a verificar | — |
| S-BULBA | Bulbapedia | https://bulbapedia.bulbagarden.net/ | mecânicas, origens, transferências | comunitária (wiki; licença própria) | a verificar (conteúdo CC; atribuição) | — |
| S-PKMNDB | PokémonDB | https://pokemondb.net/ | apoio (locais, movimentos) | comunitária | a verificar | — |
| S-ALTISSIMO | Bank exclusives | https://altissimo1.github.io/General/bank-exclusives.html | lista de exclusividades do Bank | comunitária | a verificar | — |
| S-NSUPPORT-US | Nintendo Support (EUA) — Pokémon Bank End of Service | https://en-americas-support.nintendo.com/app/answers/detail/a_id/61543/p/172 | data de encerramento do Bank | oficial | n/v | 2026-12-16 |
| S-PKSUPPORT | Pokémon Support — Pokémon Bank and Pokémon HOME (atual. 2026-08-18) | https://support.pokemon.com/hc/en-us/articles/52629477077012-Pok%C3%A9mon-Bank-and-Pok%C3%A9mon-HOME | encerramento, Bank→HOME | oficial | n/v | 2026-12-16 |
| S-POKEMONCOM-BANK | Pokemon.com — página Pokémon Bank | https://www.pokemon.com/us/pokemon-video-games/pokemon-bank | encerramento; Bank indisponível p/ download | oficial | n/v | 2026-12-16 |
| B-GOO | Bulbapedia — Game of origin | https://bulbapedia.bulbagarden.net/wiki/Game_of_origin | origem registrada; IDs; met location | comunitária | CC BY-NC-SA 2.5 (rodapé); atribuição | 2026-12-16 |
| B-MARK | Bulbapedia — Origin mark | https://bulbapedia.bulbagarden.net/wiki/Origin_mark | marcas e elegibilidade | comunitária | idem | 2026-12-16 (leitura parcial: texto truncado após a marca Scarlet/Violet) |
| B-TC | Bulbapedia — Time Capsule | https://bulbapedia.bulbagarden.net/wiki/Time_Capsule | restrições Gen I↔II | comunitária | idem | 2026-12-16 |
| B-TRANSP | Bulbapedia — Poké Transporter | https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9_Transporter | regras do Transporter | comunitária | idem | 2026-12-16 (lida até "From Generation I and II"; resto não lido) |
| B-VC | Bulbapedia — Virtual Console | https://bulbapedia.bulbagarden.net/wiki/Virtual_Console | diferenças VC | comunitária | idem | 2026-12-16 |
| B-MEW, B-CELEBI, B-SPINDA, B-GRENINJA | Bulbapedia — páginas das espécies | https://bulbapedia.bulbagarden.net/wiki/Mew_(Pok%C3%A9mon) (e análogas) | casos obrigatórios | comunitária | idem | 2026-12-16 (só trechos; tabelas de eventos ocultas não lidas; página "Ash-Greninja (Pokémon)" não existe) |
| S-GEMATSU | Gematsu — fim do Bank e FRLG no HOME | https://www.gematsu.com/2026/08/pokemon-bank-to-end-service-on-february-26-2027-pokemon-home-to-add-pokemon-firered-and-leafgreen-version-support-in-october | anúncio; FRLG no HOME | secundária (imprensa) | n/v | 2026-12-16 (só resumo de busca) |

### 2.1 Mapa da pesquisa inicial (`BANK_RESEARCH_SEED.md`) → fontes do catálogo (`src:`)
S1 `nintendo-br-bank-eos` · S2 `pokemon-bank-eos-utc` · S3 `nintendo-home-history` · S4 `bulbapedia-*` (game-of-origin, poke-transporter, time-capsule, virtual-console) · S5 `smogon-transfer-guide` · S6 `altissimo-bank-exclusives` · S7 `serebii-home-challenges` · S8 `bulbapedia-home-pokedex` · S9 `pokemon-vivillon-za` · S10 `pokemon-go-tour-alola` · S11 `pokemon-support-move-changes` · S12 `pokemon-sm-demo-notice` · S14 `pokeapi`. S13 (limites do GitHub Pages) é de infraestrutura, não do catálogo. Fontes lidas na Tarefa 002 mantêm os IDs `src:nintendo-us-bank-eos` e `src:pokemon-support-bank-home`. Na Tarefa 003 foram conferidos diretamente: PokéAPI (IDs, gerações, `main_region`) e Smogon Transfer Guide. S1, S2, S9–S12 e S3 constam como citados pela pesquisa inicial e **não foram relidos**; o campo `note` de cada fonte registra isso.

## 3. Regras de uso
- Registrar para cada fato: fonte, data de verificação, conflito, incerteza (ver `Evidence` em DATA_SCHEMA.md).
- Não reproduzir integralmente bases de terceiros sem verificar permissão; armazenar apenas fatos mínimos, com atribuição, e preferir referência por link.
- Antes de gerar dados em massa da PokéAPI: confirmar política de uso e de cache; baixar uma vez por script, versionar o resultado, respeitar limites.
- Dados de PokéAPI não definem origem registrada, rotas de transferência nem registrabilidade no HOME; esses vêm do catálogo complementar.

## 4. Verificações pendentes (prioridade)
1. Encerramento do Bank: data/hora confirmadas (T002). Pendente: destino dos Pokémon no Bank após a data; fim do Poké Transporter; texto integral do anúncio no Pokemon.com (FRLG no HOME, out/2026).
2. Regras oficiais de transferência Bank/Transporter/HOME e alterações de metadados.
3. Caterpie/Time Capsule/Transporter: **hipótese forte (uma só fonte comunitária)** — ORIGIN_RULES.md §8.1; falta 2ª fonte independente.
4. Origens de Mew por geração/versão — ORIGIN_RULES.md §8.2; eventos ocultos na fonte não lidos.
5. Lista oficial de HOME Challenges.
6. Registrabilidade de movimentos e habilidades no HOME.
7. Termos de uso da PokéAPI, Bulbapedia e demais fontes.

## 4.1 Pendências acrescentadas na Tarefa 003
- Texto integral de S1/S2/S9–S12 (não relidos); Serebii (nomes oficiais, status oculto/ativo dos desafios); Altissimo (exclusividades e registros shiny via QR); termos de uso das fontes comunitárias antes da importação em massa.
- Os 25 movimentos restantes da lista de trabalho de S6 (apenas Assist e Frustration entram no seed) e testes das rotas FRLG Switch/GO para Pursuit, Flame Burst, Nightmare e Refresh.

## 5. Registro de conflitos
| Data | Assunto | Fonte A | Fonte B | Resolução |
|---|---|---|---|---|
| 2026-12-16 | Data de fim do Bank | Oficial EUA: qui 2027-02-25 19:00 PST (= 02-26 03:00 UTC = 12:00 JST) | Gematsu/Bulbapedia: "26 fev" (sem fuso); Notebookcheck: 27 fev; Pokemon.com BR: 27 fev (**relatado por busca, não lido**) | Adotar A (oficial, com fuso); "26 fev" equivale em JST/UTC; "27 fev" não confirmado — **P** |

## 6. Fonte importada: PokéAPI CSV (Tarefa 004)
`src:pokeapi-csv` — `github.com/PokeAPI/pokeapi`, `data/v2/csv`, revisão `8ad646541e6b13fd4a51734ea7444bfd4da224be` (2026-12-13), BSD-3-Clause © 2013–2023 Paul Hallett e colaboradores; marcas Nintendo/TPC. Hashes: `scripts/import/source.lock.json`; atribuição em `public/data/v1/manifest.json`. Qualidade: dados gerais importados; **não** evidência de transferência ou registro no HOME. Sprites: `PokeAPI/sprites` rev. `d7b009d97244ac1454f6ef44ed808ad5b9f8edab`; só referências (arte protegida por direitos da TPC). Lacunas conhecidas: sem encontros de Gen IX (SV, Z-A); Spinda/Mew sem encontros convencionais em várias gerações. Cobertura: `docs/COVERAGE.md` (gerado).

## 7. Fontes não acessadas na Tarefa 006
Bulbapedia (Gender differences; Pokédex do HOME) retornou HTTP 403 a clientes automatizados: **nada foi verificado contra ela**. pokepc.net foi lido parcialmente; só os pontos citados em DECISIONS D-021 foram usados. A classificação de formas em `src/catalog/boxspec.ts` permanece curada e a revisar manualmente (armazenabilidade no HOME: hipótese).

## Adendo (Tarefa 008)
Consultadas em 2026-12-17: Nintendo a_id 17576, 27912, 46070 (oficiais; compatibilidade geral Bank/HOME), Serebii (HOME Challenges) e Altissimo (seção "HOME Achievements"). Bulbapedia não consultada. Termos de uso de Serebii/Altissimo não verificados: armazenado só o mínimo factual com atribuição.

## Adendo (Tarefa 009)
Consultadas em 2026-12-17 (uma requisição cada, sem Bulbapedia): Altissimo — seção Moves de *Bank-Exclusive Entities* (comunitária; listas de R_N/Smogon; **fonte única, não oficial**), Serebii (Changing Moves; National Pokédex — não descrevem a Move Dex), Pokémon HOME Features (oficial; nota de Change Moves), PokémonDB (efeito de Sketch). Novas fontes no catálogo: `src:serebii-home-changemoves`, `src:pokemon-home-features`, `src:pokemondb-sketch`. PokéAPI: movimentos e aprendizagem já importados (r. `8ad646541e`).

## Tarefa 010 — fontes da Ability Dex (consultadas em 2026-12-17; Bulbapedia não consultada)
Altissimo (bank-exclusives: Battle Bond; bank-impacts: tabela de Hidden Abilities, comunitária), Serebii (Ability Patch, Ability Capsule, SV habilidades novas, SwSh Hidden Ability: efeito, grade de jogos, Max Raid; listas por espécie não transcritas), HOME Features (habilidades visíveis por Pokémon), Pokémon Showdown FORMES.md (taxonomia de formas), PokéAPI (`pokemon_abilities`, `pokemon_abilities_past`). Pendência 6 (registrabilidade de habilidades no HOME) segue em aberto: o denominador é hipótese.

**Tarefa 011 (Special Pokémon, consultas de 2026-12-17):** Altissimo bank-exclusives e bank-impacts (comunitária, grau documentado); Serebii N's Pokémon B2W2, Colosseum e XD (tabelas lidas uma vez; Shadow × não Shadow inferido das colunas e anotações da página); página oficial GO Tour: Alola – Global (datas 27–28/02/2027; Type: Null em Reides e pesquisa de 22/02; Poipole shiny via Pesquisa magistral para quem tem ingresso); Serebii leitor de QR de Sun/Moon (só informativo; não traz os QR shiny). Busca web não localizou QR shiny verificável. Não consultados: Serebii events/National Pokédex/depositable, EventsGallery (apenas acesso verificado), Bulbapedia.

## Tarefa 015 — fontes (verificadas em 2026-12-17; Bulbapedia não consultada)
| Fonte | Licença (verificada) | Situação |
|---|---|---|
| PokeAPI/pokeapi (CSV, revisão fixada) | BSD-3-Clause | **Incorporada**: + `egg_groups`, `pokemon_egg_groups`; colunas `gender_rate`, `hatch_counter`, `is_baby` (já no lock) |
| kwsch/PKHeX | API do GitHub: `NOASSERTION` (licença não identificada automaticamente; o projeto é conhecido como GPL, **não confirmado aqui**) | **Não integrado**; só referência técnica |
| projectpokemon/EventsGallery | sem licença declarada | **Não incorporado** (todos os direitos reservados presumidos) |
| Scotts-Thoughts/pokemon-data | sem licença declarada | **Não incorporado** |
| serebii.net/dreamradar | comunitária; robots.txt não proíbe | consultada superficialmente; nenhum dado transcrito |
| dragonflycave.com/locations | comunitária; cobre só até X/Y | índice consultado; dados redundantes com a PokéAPI; nada transcrito |
| pokepc.net, catchdex.com, altissimo1 (nesta tarefa) | — | **não consultados** |
Regra mantida: dado de terceiro sem licença verificável não é copiado; fica como lacuna.
| msikma/pokesprite | código MIT; imagens © Nintendo/Creatures/GAME FREAK (readme) | **Só referência por URL** no commit `c5aaa61`: 8 símbolos de Origin Marks (`misc/origin-marks/home`), carregados sob demanda; nada copiado ao repositório |
| kwsch/PKHeX | GPLv3 (arquivo LICENSE; a API devolve `NOASSERTION`) | **Não integrado**; referência técnica; regras factuais reimplementadas de forma própria e marcadas condicionais. v0.48.0: referência do formato dos arquivos de Pokémon (D-048) |

## Tarefa 018 — Pokémon GO Living Dex (verificadas em 2026-12-18; Bulbapedia não consultada)
| Fonte | Uso | Observação |
|---|---|---|
| pokemon-go-api.github.io (`/api/pokedex.json`, `/api/raidboss.json`) | espécies e ícone (Game Master) | CORS aberto; atualizado diariamente (17/12/2026). Termos/licença **não verificados**; só número, nome inglês e presença de ícone são mantidos |
| pogoapi.net (`/api/v1/released_pokemon.json`) | segunda fonte de lançamento | CORS aberto; `Last-Modified` 31/01/2026 — **defasada**; só números usados |
| pvpoke (`pvpoke/pvpoke`, `src/data/gamemaster/pokemon.json`) | fonte principal de lançamento (`released` por forma) | CORS aberto (raw.githubusercontent.com); commit de 09/12/2026; licença MIT; só números usados. Cobre as 1025 espécies; marca como lançadas Minior, Mimikyu, Toxel etc. que o pogoapi.net omite, e não lista Arceus, Phione, Manaphy. Pode marcar como não lançadas espécies sem relevância em batalha (Ditto, Shedinja, Spewpa, Cosmog), cobertas pelo ícone + pogoapi.net |
| ScrapedDuck (`bigfoott/ScrapedDuck`, branch `data`: raids/eggs/research/events) | reides, ovos, pesquisas de campo e eventos atuais/futuros (LeekDuck) | CORS aberto; termos **não verificados**; só número nacional e forma (da URL do ícone), datas, nome do evento e texto da tarefa são mantidos |

## Pokémon GO → HOME: bloqueios de transferência (Serebii, consultado em 2026-12-19; Bulbapedia não consultada)
Fonte: https://www.serebii.net/pokemongo/pokemonhometransfer.shtml (página editorial, sem API/licença de dados verificada; só fatos usados). A transferência é só de ida.
- **Espécies inteiras bloqueadas:** #0327 Spinda; #0718 Zygarde (a página lista as três formas do GO: 10%, 50% e Complete); #0890 Eternatus.
- **Formas bloqueadas (a espécie base transfere):** #0150 Mewtwo (Armored Mewtwo); #0483 Dialga (Origin Forme); #0484 Palkia (Origin Forme); #0646 Kyurem (Black Kyurem e White Kyurem); #0800 Necrozma (Dusk Mane e Dawn Wings); #0888 Zacian (Crowned Sword); #0889 Zamazenta (Crowned Shield).
- **Bloqueios por condição do exemplar (não por espécie):** Mega Evoluídos, Shadow, capazes de Gigantamax (redação da página), capturados em Safari Ball do GO e com Hyper Training.
- **Mudam de forma ao transferir:** Castform (Sunny/Rainy/Snowy → Normal); Cherrim (Sunshine → Overcast); Giratina (Origin → Altered); Darmanitan (Zen, e Zen de Galar → Standard e Galar); Keldeo (Resolute → Ordinary); Meloetta (Pirouette → Aria); Genesect (drives → Normal).
- Custo de energia do GO Transporter (padrão 10; lendário 1000; Ultra Beast/Mítico 2000; adicionais por shiny e CP) não é usado pelo app.
- Relida em 30/12/2026, sem mudança nas listas acima. Não indica data de revisão por item; espécies recentes do GO podem não estar cobertas.
- **Ajuda oficial do Pokémon GO** (https://scopelyexplore.helpshift.com/hc/faq/1339-sending-pokemon-to-pokemon-home/, consultada em 30/12/2026): não vão ao HOME Spinda, favoritos, Buddy, defensores de ginásio, **com fantasia**, Shadow, Mega Evoluídos e Gigantamax; Lucky e **Purificados vão** e perdem o status. Avisa que a lista pode crescer e não cita Zygarde nem Eternatus.
- **Conflito:** Safari Ball do GO. A ajuda oficial diz que transfere (a bola vira Strange Ball); o Serebii diz que não. O app informa a divergência.

## Horários de encontros por área

Gerações II e IV, consulta em 2026-12-19. [52Poké](https://wiki.52poke.com/wiki/时间) e [Bisafans](https://www.bisafans.de/lexikon-neu/behalten/067.php). Manhã às 04h, dia às 10h, noite às 18h na II e 20h na IV. Em Omega Ruby e Alpha Sapphire, as faixas explícitas vêm dos identificadores de condição da PokéAPI. O relógio do dispositivo aproxima o relógio do jogo.

## Retratos e ilustrações da visão geral

[Pokémon Showdown](https://play.pokemonshowdown.com/sprites/trainers/) para sprites de treinadores, consultado em 2026-12-19. Ilustrações dos iniciais via PokeAPI/sprites, revisão usada pelo catálogo. Referências externas, sem redistribuir os arquivos. Os retratos da Brigette e do Willow vêm da mesma pasta (conferidos em 2026-12-30). Os demais retratos ilustram protagonistas e dependem da cobertura de edição e gênero. Na ausência de imagem, usa-se o avatar pessoal ou o ícone do app.

Capas e ícones das edições (2026-12-20) — referências externas ao [catálogo Nintendo](https://www.nintendo.com/en-gb/Games/Games-254423.html) e a [Libretro Thumbnails](https://github.com/libretro-thumbnails) para as edições japonesas de Game Boy e os jogos de GameCube. Artes dos respectivos titulares, sem licença de redistribuição confirmada. Não são empacotadas no app. Expansões usam a arte do jogo base. Os nomes continuam disponíveis offline.

## Entrega das imagens (2026-12-29)

[jsDelivr](https://www.jsdelivr.com/) (`cdn.jsdelivr.net/gh/...`): CDN gratuita que entrega os mesmos arquivos dos repositórios do GitHub já citados (PokeAPI/sprites, pokesprite, PKHeX, Libretro Thumbnails), na mesma revisão. Não é uma fonte nova de dados; as licenças e os titulares são os da origem. Ver D-058.

## Figuras dos desafios (2026-12-30)

Imagens das Poké Balls: PokeAPI/sprites (`sprites/items`), mesma fonte e entrega dos demais sprites; 35 de 35 responderam. Efeito das Natures (atributo que sobe e que desce) conferido com `natures.csv` da PokéAPI.
