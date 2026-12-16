# Pokémon Bank Legacy — pesquisa inicial para implementação

Data de consulta: 2026-12-16. Versão 0.1. Este arquivo é uma pauta de dados e evidências, não um catálogo exaustivo nem um schema definitivo. Não transformar uma hipótese em fato nem marcar o progresso pessoal como concluído. Nomes próprios de jogos, espécies e movimentos são identificadores factuais; não importar descrições, imagens ou tabelas de terceiros em massa sem verificar direitos.

## Fontes

- S1 — Nintendo Brasil, [fim do Bank](https://pt-americas-support.nintendo.com/app/answers/detail/a_id/61585/~/fim-de-servi%C3%A7o-de-pok%C3%A9mon-bank), oficial.
- S2 — Pokémon, [fim do Bank em UTC](https://www.pokemon.com/uk/pokemon-video-games/pokemon-bank?lang=en_GB), oficial.
- S3 — Nintendo, [histórico de atualizações do HOME](https://en-americas-support.nintendo.com/app/answers/detail/a_id/49104/p/1076), oficial.
- S4 — Bulbapedia, [game of origin](https://bulbapedia.bulbagarden.net/wiki/Game_of_origin), [Poké Transporter](https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9_Transporter), [Time Capsule](https://bulbapedia.bulbagarden.net/wiki/Time_Capsule), [Virtual Console](https://bulbapedia.bulbagarden.net/wiki/Virtual_Console), documentação comunitária.
- S5 — Smogon, [Transfer Guide](https://www.smogon.com/ingame/guides/pokemon_transfer_guide), fonte especializada.
- S6 — Altissimo, [Bank-Exclusive Entities](https://altissimo1.github.io/General/bank-exclusives.html), levantamento comunitário em atualização; seção de movimentos revisada em dezembro de 2026. A publicação não equivale a validação individual de todas as entradas.
- S7 — Serebii, [HOME Challenges](https://www.serebii.net/pokemonhome/challenges.shtml), catálogo comunitário.
- S8 — Bulbapedia, [HOME Pokédex](https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9dex_(HOME)), documentação comunitária.
- S9 — Pokémon, [Vivillon em Legends: Z-A](https://www.pokemon.com/br/noticias/receba-vivillon-com-padrao-poke-ball-no-pokemon-legends-z-a), anúncio oficial.
- S10 — Pokémon GO, [GO Tour Alola](https://pokemongo.com/pt-BR/gotour/global), anúncio oficial.
- S11 — Pokémon Support, [mudanças de movimentos](https://support.pokemon.com/hc/en-us/articles/6372731346452-Why-did-my-Pok%C3%A9mon-s-moves-change), oficial.
- S12 — Pokémon, [comunicado sobre a demo de Sun/Moon](https://press.pokemon.com/es-MX/NEW-Z-MOVE-DETAILS-AND-NEW-POKEMON-ANNOUNCED-FOR-POKEMON-SUN-AND-88494), oficial.
- S13 — GitHub, [limites do Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), oficial.
- S14 — PokéAPI, [documentação](https://pokeapi.co/docs/v2), [licença dos sprites](https://github.com/PokeAPI/sprites/blob/master/LICENCE.txt), [licença do código](https://github.com/PokeAPI/pokeapi/blob/master/LICENSE.md).

## Regras transversais

- Prazo: 2027-02-26T03:00:00Z (26/02 às 00h em Brasília). A transferência Bank → HOME termina; não inferir data independente de encerramento do Transporter ou política de exclusão dos Pokémon remanescentes. S1–S2.
- HOME 4.1.0 passou a aceitar FRLG de Switch em outubro de 2026. Não confundir com versões GBA. S3.
- Classificar evidência (oficial, corroborada, documentada, inferida, não verificada, conflitante) independentemente da disponibilidade (executável, condicional, evento encerrado, alternativa anunciada, impossível, desconhecida).
- Separar obtenção de novos exemplares, aquisição por troca, registro e posse. Uma rota que deixa de produzir novos exemplares não implica que exemplares existentes desapareçam.

## Origin Living Dex

Modelar as versões VC de Gen I/II como jogos distintos dos cartuchos. O Transporter atribui o jogo de origem a partir do jogo VC de saída. Time Capsule permite uma rota indireta de Gen II para I com restrições. Assim, Caterpie de Crystal VC pode adquirir Red VC como origem registrada se cumprir todas as condições de troca e transferência. S4–S5. Preservar a origem nas evoluções posteriores; validar elegibilidade individual, sobretudo Sylveon e Annihilape. Mew de VC exige verificação de distribuição legítima (incluindo OT japonês); Celebi de Crystal VC tem requisito de nível mínimo 30 para Transporter. S4. Não generalizar o comportamento do VC para outras gerações.

## Pokémon especiais — candidatos prioritários

| Entrada | Natureza da meta | Evidência / ressalva |
|---|---|---|
| Spinda | exemplar | S6; bloqueio de transferências GO/BDSP; revisar compatibilidade atual antes da publicação |
| Battle Bond Greninja | exemplar e habilidade | S6, S12; demo SM, disponibilidade depende do acesso existente |
| Partner Cap Pikachu shiny | exemplar | S6; peculiaridade de USUM; validar condições de obtenção |
| Poké Ball Vivillon | exemplar | S9; Mystery Gift em Z-A até 2027-02-26T01:59:00Z; origem antiga é meta distinta |
| Type: Null / Silvally shiny | exemplares | S6, S10; alternativa GO anunciada, não presumir transferência já testada |
| Poipole / Naganadel shiny | exemplares | S6, S10; pesquisa paga anunciada para Poipole; evolução e transferência a validar |
| Celebi shiny de Crystal | exemplar com origem | S4; alternativas de outras origens não satisfazem a mesma meta |

Investigar separadamente registros shiny (não exemplares) via QR/Bank: Ash-Greninja, Eternal Flower Floette, Hoopa Confined, Hoopa Unbound, Victini. Evidência inicial S6; confirmar códigos e registro no HOME individualmente. Não incluir Poké Ball Vivillon shiny como confirmado. QR não cria exemplar shiny.

N's Pokémon, Shadow Pokémon purificados, eventos antigos e outras formas especiais são filas de pesquisa, não listas completas neste documento.

## Move Dex

S6 sinaliza 28 candidatos que ainda exigem Bank ou investigação de outras rotas, considerando sua revisão de dezembro. Lista de trabalho alfabética, não afirmação de exclusividade permanente individual: Assist; Bestow; Camouflage; Captivate; Chip Away; Embargo; Feint Attack; Frustration; Grass Whistle; Heal Order; Heart Stamp; Lucky Chant; Mat Block; Me First; Miracle Eye; Mirror Shot; Needle Arm; Powder; Return; Secret Power; Sky Drop; Sky Uppercut; Smelling Salts; Spotlight; Synchronoise; Telekinesis; Trump Card; Wring Out.

Não presumir que lançamentos futuros de RSE ocorrerão. Testar separadamente rotas por FRLG Switch e GO com movimentos atribuídos na transferência, por exemplo Pursuit e Flame Burst (FRLG) e Nightmare e Refresh (GO), com níveis e espécies verificados antes de recomendar. S6, S11. Não classificar todos os movimentos legados como dependentes do Bank. Para cada movimento, consultar learnsets por version group e validar o moveset recebido no HOME.

S8 lista categorias não registráveis, incluindo Struggle, Nihil Light, movimentos exclusivos dos parceiros Let's Go, movimentos dos Starmobiles, Z-Moves e Max/G-Max Moves. Não incluir automaticamente todos os endpoints da PokéAPI no denominador da Move Dex.

## Ability Dex

- Battle Bond: candidato prioritário, vinculado à forma especial de Greninja. S6, S12.
- Shadow Tag: exemplo de registro indireto ao depositar Gengar, por Mega Evolução. S8.
- Neuroforce: registro condicionado à forma Ultra Necrozma e aos registros correspondentes de Necrozma e Solgaleo ou Lunala. S8.
- Embody Aspect: excluído da lista registrável descrita por S8.
- Distinguir habilidade atual, habilidade oculta, habilidade atribuída na transferência e registro por transformação. Não há levantamento exaustivo de habilidades exclusivas neste arquivo.

## HOME Challenges

Priorizar os seguintes grupos de origens: Kanto VC (iniciais finais e Pikachu); Johto VC (Suicune, Ho-Oh, Lugia); RSE (Groudon, Kyogre, Rayquaza); DPPt (iniciais e trio lendário); HGSS (Ho-Oh/Lugia); BW (Reshiram/Zekrom); B2W2 (pares com Kyurem); XY (Xerneas/Yveltal/Diancie); ORAS (iniciais e lendários); SM/USUM (Cosmog e evoluções, Necrozma). S6–S7. Não converter grupos em desafios únicos: há requisitos individuais e combinados. Conferir cada desafio em S7 ou na aplicação.

Desafios legados prioritários: realizar transferência do Bank; registrar Eevee e Litwick via Transporter; Diancie de XY; Pulverizing Snorlax. S7 indica que podem estar ocultos. Diferenciar ação pessoal de transferência (prazo definitivo) de registros potencialmente cumpridos com exemplares já transferidos. Não presumir que uma troca satisfaz todo desafio sem verificar suas condições.

## Validação técnica

GitHub Free exige repositório público para Pages. Limites: site publicado 1 GB, tráfego flexível 100 GB/mês. S13. Não publicar progresso, backups, credenciais ou dados pessoais. Prefixos de armazenamento e escopo do Service Worker não isolam completamente aplicações de mesma origem. Migrações devem preservar dados de maneira transacional e recuperável, sem proibir alterações legítimas de schema.

A licença do software PokéAPI não licencia automaticamente a arte Pokémon. S14 atribui direitos das imagens à The Pokémon Company. Antes de distribuir recursos offline em massa, verificar permissões. Cache de respostas conforme política da API, créditos, aviso de projeto de fã independente e fallback de imagem. Não considerar link remoto uma licença.

## Escopo da primeira implementação

Este material não é autorização para declarar catálogo completo. Criar tipos e validação de schema, regras testáveis, fontes e estado de evidência; usar conjunto de teste pequeno, com os casos acima. Importação determinística posterior. Preservar progresso independentemente do catálogo. Não importar páginas completas nem copiar descrições de terceiros. Dados faltantes devem aparecer como não verificados, nunca como probabilidades ou encontros fictícios.
