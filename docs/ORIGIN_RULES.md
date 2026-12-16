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

## 6. Regras validadas (Tarefa 002 — consulta em 2026-12-16)

Legenda de evidência: **C-oficial** = fonte oficial; **C-sec** = uma só fonte comunitária (Bulbapedia, página citada), sem corroboração independente — vale como *hipótese forte*, não como regra executável (princípio 2 do §4); **H** = hipótese/inferência; **P** = pendente. IDs de fonte em DATA_SOURCES.md §2. Nada abaixo foi corroborado por segunda fonte independente, salvo onde indicado.

### 6.1 Conceitos e atribuição (generalizáveis)
| ID | Regra | Cond./exceções | Evid. |
|---|---|---|---|
| R-ORG-01 | **Jogo de origem** é um valor interno (introduzido na Gen III) que indica o jogo onde o exemplar foi originalmente obtido; determina a *met location* genérica após transferência e, desde a Gen VI, a Origin Mark. Não é visível diretamente. | Captura/presente/troca in-game: jogo onde foi obtido. Ovos: Gen III–IV = jogo onde foi obtido; Gen V+ = jogo onde chocou. Mystery Gift: varia (Wonder Card fixa ou jogo receptor). | C-sec (B-GOO) |
| R-ORG-02 | **Gen I/II não registram jogo de origem.** Ao passar pelo Poké Transporter, o exemplar recebe como origem **o jogo de Gen I/II de onde foi transportado** (Red, Blue/Green, Blue JP, Yellow, Gold, Silver, Crystal). | Captura em outro jogo e troca posterior não é preservada: vale o jogo do *último save de onde saiu*. | C-sec (B-GOO, B-TRANSP) |
| R-ORG-03 | **Origin Mark** é única, derivada do jogo de origem, imutável. Pokémon de Gen III–V não têm marca; Gen I/II VC, Let's Go e FRLG Switch ganham marca ao entrar no Bank/HOME. | Marca pode ficar oculta em certos jogos (SV→BDSP/LA; Galar symbol em SwSh) e volta ao retornar ao HOME. | C-sec (B-MARK) |
| R-ORG-04 | **Marcas**: Game Boy (Gen I/II VC via Transporter); azul-pentágono (X/Y, ORAS); trevo (Sun/Moon/USUM); GO; Let's Go; Galar (SwSh e maioria dos presentes HOME); BDSP; Legends: Arceus; Escarlate/Violeta; Legends: Z-A; Game Boy Advance (FRLG Switch). | Contagens de espécies elegíveis por marca estão na página-fonte; **não importar**, derivar do catálogo verificado. | C-sec (B-MARK) |
| R-ORG-05 | **Região registrada** = região principal do jogo de origem (genérica), não onde foi capturado. Ex.: HG/SS = Johto mesmo se capturado em Kanto. Gen I/II VC: "Kanto/Johto region (good old days)". Gen III/IV: local específico perdido ("Poké Shifter"). Gen V+: local específico retido, visível só no HOME mobile. | | C-sec (B-GOO, B-TRANSP) |
| R-ORG-06 | **Jogo de introdução ≠ jogo de captura ≠ origem registrada ≠ Origin Mark** (confirma §1). Nenhum campo deve ser derivado de outro sem regra. | | — |
| R-ORG-07 | **Evolução não altera origem/marca**. Explícito para Shedinja (herda de Nincada); para os demais, é inferência a partir de a própria fonte justificar marcas de evoluções "pelas formas pré-evoluídas". **Reprodução**: marca = jogo onde nasceu o ovo, independente dos pais. | Tratar evolução geral como **H** até 2ª fonte. | C-sec/H |
| R-ORG-08 | **Plataformas**: FRLG/RSE originais mantêm valores originais, mas versões **Switch** (FireRed/LeafGreen Switch) viram valores próprios ao ir ao HOME (marca Game Boy Advance). VC ≠ original ≠ remake: origem VC é *o jogo de VC*, valor idêntico por título (ex.: Crystal), mas regras de rota diferem. | Entra no HOME FRLG-Switch: suporte anunciado para outubro/2026 (ver 7.2). | C-sec; anúncio parcial C-oficial (P-HOME-FRLG) |

### 6.2 Transferências entre gerações e serviços
Mapa (B-TC, B-TRANSP): Gen I↔II = Time Capsule (física ou VC, dentro da mesma plataforma/emulação); Gen III→IV = Pal Park/dual-slot; Gen IV→V = Poké Transfer; Gen V e Gen I/II VC → Bank = **Poké Transporter** (só ida); Bank → HOME; Gen VII/VIII ↔ HOME. Bank→HOME **termina em 2027-02-25** (7.1).

| ID | Regra | Cond./restrições | Evid. |
|---|---|---|---|
| R-TC-01 | **Time Capsule** (Gold/Silver/Crystal; também VC) permite trocar Gen II → Gen I (Red/Blue/Yellow). Gen II age como Gen I. | Não há Time Capsule em HG/SS. Libera após encontrar Bill em Ecruteak + 24h de relógio. | C-sec (B-TC); VC: C-sec (B-VC) |
| R-TC-02 | Restrições de ida (Gen II → I): sem Pokémon/Ovos de Gen II na party; sem Pokémon com Mail; **nenhum Pokémon da party pode conhecer movimento de Gen II** (Move Deleter existe para isso). | Se tipo muda na troca (exceto Magnemite/Magneton), a troca é cancelada. Itens: Pokémon vindos de Gen I recebem item pela catch rate; ao voltar a Gen I o item é perdido. | C-sec |
| R-TC-03 | Everstone/itens de evolução por troca: comportamento diferente entre Gen I e II (evolui ao ir a Gen I, não a Gen II com Everstone; evolução por item não ocorre ao ir a Gen II). | | C-sec |
| R-TC-04 | Em VC, jogos Gen I e Gen II **trocam entre si via Time Capsule** pela conexão local 3DS (menu VC); **Gold/Silver coreano e ocidental não se conectam**; não há conexão com Stadium. | | C-sec (B-VC, B-TC) |
| R-PT-01 | **Poké Transporter** envia ao Bank, em um sentido, Pokémon de **Box 1** de BW/B2W2 e de **Red/Blue(Green)/Yellow VC** e **Gold/Silver/Crystal VC**; Pokémon vão para a *Transport Box*; só transporta se ela estiver vazia. Pokémon só saem da Transport Box ao conectar a um save de jogo 3DS; **não vai direto ao HOME**. | Lotes: 30 (Gen V) / 20 (Gen I–II internacional). Inelegíveis ficam na Box 1. | C-sec (B-TRANSP) |
| R-PT-02 | Pokémon de VC Gen I/II **só são sacáveis do Bank** em Sun/Moon/USUM (ou enviáveis ao HOME). Gen V: sacável em X/Y, ORAS, SM, USUM. | | C-sec (B-TRANSP, B-VC) |
| R-PT-03 | **Gen I/II**: Pokémon com item segurado (Gen II) **não** são transportados; ovos nunca; nível >100 vira 100; nature derivada de `experiência mod 25` e XP reiniciada ao mínimo do nível; **todos os Pokémon de VC chegam com Habilidade Oculta se existir** (senão slot 1). | Transferência Gen I permite só os 151; **Gen II permite erroneamente dex 1–255** (glitch Treecko/Torchic line). | C-sec |
| R-PT-04 | **Mew** só é transportado se OT = "GF"/"ゲーフリ" e ID 22796 (distribuições VC: Festival UK, GF Japão). Celebi (Crystal VC, por evento GS Ball) só se nível ≥ 30. Mew/Celebi de VC ganham flag de *fateful encounter*. Odd Egg: só se esquecer Dizzy Punch. | Detalhe de legalidade; preservar só como restrição declarada. | C-sec |
| R-PT-05 | Gen V (via Transporter): Habilidade e gênero são recalculados em casos específicos (Basculin, Starly, Venipede, Azurill etc.); EVs >252 reduzidos; ajuste de Shiny. | Fora do escopo do Living Dex; registrar apenas como "metadados podem mudar". | C-sec |

**Viabilidade atual**: a rota Transporter exige o app **já baixado** (eShop 3DS encerrada em 2023-03-27; Bank não pode mais ser baixado — C-oficial; "passe de Bank indefinido" e redownload do Transporter por quem já o tinha — C-sec (B-TRANSP)), então a rota só é **executável por quem já possui** Bank+Transporter instalados, até 2027-02-25 19:00 PST.

### 6.3 Preservação e alteração de metadados (resumo)
| Metadado | Transporter (Gen I/II → Bank) | Observação |
|---|---|---|
| Jogo de origem | atribuído = jogo de saída (R-ORG-02) | Captura anterior é perdida |
| Origin Mark | Game Boy (ganha ao entrar no Bank/HOME) | |
| Local de encontro | genérico "good old days" | só Crystal registra local; não é preservado |
| Item segurado | Gen II: bloqueia transporte; Gen I: itens potenciais perdidos | |
| Movimentos | preservados (HMs permitidos) | |
| Nome sem apelido | recapitalizado | |
| Nível/XP/Nature | regras de R-PT-03 | |
| Fateful encounter | preservado; Mew/Celebi VC marcados | |
Para Gen V: local específico preservado (visível no HOME); Gen III/IV: local perdido no Poké Transfer.

## 7. Encerramento do Pokémon Bank

### 7.1 Fatos oficiais (C-oficial, consultados em 2026-12-16)
- **Data/hora oficial**: **quinta-feira, 25/02/2027, 19:00 (PST, UTC−8)** = 26/02/2027 03:00 UTC = 26/02/2027 12:00 JST. Fontes: S-NSUPPORT-US, S-PKSUPPORT, S-POKEMONCOM-BANK.
- Efeito declarado: **a transferência Bank → HOME deixa de ser possível**; usuários devem mover Pokémon ao HOME antes. Bank não está mais disponível para download.
- O que **não** foi encontrado em fonte oficial: data própria de encerramento do **Poké Transporter** (consequência lógica: sem Bank → HOME, o Transporter perde utilidade, mas **isso não está declarado oficialmente**); destino dos Pokémon remanescentes no Bank após a data (**P**).

### 7.2 Outros fatos relacionados
- Anúncio original: 2026-08-13/14 (Gematsu; **secundário**). Gematsu e comunicado do Pokémon.com (ES/DE/PT, título lido via busca; **conteúdo não lido integralmente**) indicam **suporte a FireRed/LeafGreen (Switch) no HOME a partir de outubro/2026** → P-HOME-FRLG (**P**: conteúdo e data exatos não verificados).
- Bulbapedia (B-TRANSP) cita eShop de 3DS encerrada em 2023-03-27 e "Bank: 2027-02-26" (fuso não indicado; compatível com 12:00 JST).

### 7.3 Rotas afetadas (classificação)
| Rota | Histórica válida | Executável hoje (2026-12-16) | Após 2027-02-25 |
|---|---|---|---|
| Gen V → Transporter → Bank → HOME | sim | só quem já tem Bank+Transporter | não |
| Gen I/II VC → (Time Capsule) → Transporter → Bank → Sun/Moon/USUM ou HOME | sim | idem (e exige VC já comprado) | não |
| Mew/Celebi de VC via Transporter | sim (OT/nível restritos) | idem | não |
| Gen III/IV → Pal Park/Poké Transfer → Bank → HOME | sim | depende de Bank | não |
| Let's Go / GO / SwSh / BDSP / LA / SV → HOME | sim | sim (sem Bank) | sim |
| FRLG Switch → HOME | — | **P** (anúncio de out/2026 não verificado) | **P** |
`dependeDoBank = required` nas quatro primeiras linhas; `none` nas demais *(a confirmar por regra)*.

## 8. Casos de referência obrigatórios

### 8.1 Caterpie — capturado em Crystal VC, transferido por Red VC
- **Regra derivada (Tarefa 003: restrições do Time Capsule e item segurado corroboradas por Smogon, `corroborated`; atribuição de Red VC como origem só Bulbapedia, `documented`)**: R-TC-01/02 + R-ORG-02 + R-PT-01. Caterpie (Gen I, sem item, sem movimento de Gen II) pode ir Crystal VC → Red VC por Time Capsule (conexão 3DS local), e ser transportado de **Red VC** → Bank/HOME com **jogo de origem = Pokémon Red**, **Origin Mark = Game Boy**, local "Kanto (good old days)". **Crystal deixa de ser a origem** registrada; a captura em Crystal fica só como `captureGame` informado pelo usuário.
- Elegibilidade a conferir por exemplar: sem movimento de Gen II (Time Capsule), sem Mail e sem Ovo/Gen II na party, tipo inalterado na troca. Gen I não possui itens: o item que o Caterpie segurava em Crystal não chega a Red (a página lista apenas o caminho inverso — **P**). Não generalizar a Gen II→III em diante nem a outras espécies.
- Jogo de Gen I usado define origem: Red (#35), Blue/Green (#36), Blue JP (#37), Yellow (#38).
- **P**: confirmar por fonte independente (oficial ou 2ª comunitária/ProjectPokémon) o jogo de origem resultante; confirmar se Caterpie de VC chega com Hidden Ability Shield Dust.

### 8.2 Mew — origens alternativas
- Página de Mew (B-MEW) lista métodos por jogo: Gen I (Red/Blue, Blue JP, Yellow: **Evento**), Gen II (Gold/Silver, Crystal: Evento), Gen III (RS, Emerald: Evento; FRLG: Evento; Colosseum/XD: Troca), Gen IV (DP, Pt, HGSS: Evento; Pal Park), Gen V (Poké Transfer), Gen VI (XY, ORAS: Evento), Gen VII (SM, USUM: Evento; Let's Go: Poké Ball Plus), Gen VIII (SwSh: Poké Ball Plus; BDSP: Floaroma Town, só um), LA: indisponível, Gen IX (SV: Evento), Z-A: indisponível. **Os detalhes de cada evento (datas/regiões) estavam ocultos na página e não foram lidos → P.**
- Para VC (Gen I/II) só é transportável o Mew de OT GF / ID 22796 (R-PT-04); origem = jogo VC de saída; marca Game Boy.
- Classificação (§3): todas as origens por evento = `evento-historico` até haver verificação; Poké Ball Plus (SwSh/LGPE) — **disponibilidade atual P**; BDSP — método in-game declarado, mas viabilidade atual **P**; LA/Z-A — `indisponivel-por-regra` (fonte indica "Unobtainable"). Não presumir encontro em FRLG regular: a fonte indica **Evento**.
- Conflito/ressalva: lista por jogo vem de uma só fonte (Bulbapedia); não importar para catálogo sem corroboração (Serebii/oficial).

### 8.3 Celebi — Crystal VC
- B-CELEBI: Crystal: **Ilex Forest (requer GS Ball)**; GS Ball obtida após o Hall of Fame (B-VC), e na VC o evento é acessível; Transporter só aceita Celebi **nível ≥ 30** e marca *fateful encounter* (R-PT-04). Origem registrada = **Crystal**; marca Game Boy. Gold/Silver: troca/evento.
- Celebi não pode ter a marca BDSP (B-MARK: Celebi e Deoxys são os únicos dos 493 sem ela).
- Celebi do HOME (nível 50, a partir de 2026-10-07; B-CELEBI) e Bank Celebi (2013-12-25 a 2014-09-30) são **origens distintas** (jogo receptor), a verificar por fonte oficial (**P**).

### 8.4 Spinda
- Introduzido na Gen III. **Não pode ter marca GO** (não transferível do GO). **Spinda de BDSP não sai desses jogos** (bug do padrão de manchas, também Nincada) — logo, marca BDSP **não** é possível para Spinda no HOME. (B-SPINDA, B-MARK.)
- Origens possíveis (**H**, por exclusão das restrições acima) = Gen III–VII e SwSh/SV via HOME (sem marca em Gen III–V). Não há Spinda em VC Gen I/II. Padrão de manchas: Spinda em HOME/Bank pode exibir padrão diferente (não afeta origem).
- **P**: se o Spinda de ORAS/SM/USUM e HOME tem alguma restrição adicional e como o padrão de manchas é preservado no Poké Transporter; origens de Spinda vistas no HOME.

### 8.5 Battle Bond Greninja
- Greninja com Habilidade **Battle Bond** é tratado internamente como **forma distinta**; método: evento — **transferência de Pokémon Sun/Moon Special Demo Version** (B-GRENINJA). A mesma página lista também **troca**.
- Origem registrada (**H**): por R-ORG-01 (item "Pokémon Link" em B-GOO), presentes via Pokémon Link recebem **o jogo receptor** como origem; a fonte **não** afirma isso especificamente para Greninja. **P**: confirmar origem/marca (trevo? azul?) e se pode ser registrada no HOME, incl. a mudança de Battle Bond em Gen IX.

### 8.6 Sylveon (de Eevee de geração anterior)
- Sylveon (Gen VI) pode ficar **sem marca** (se Eevee Gen III–V evoluir em jogo sem marca) e pode ter marcas azul-pentágono, trevo, **BDSP** (via Eevee), Galar etc. (B-MARK). Marca GO: a fonte inclui "evoluções entre gerações" dos Pokémon de GO, sem enumerar Sylveon (**P**).
- Regra (**H**, R-ORG-07): a marca/origem é a do **Eevee**; evoluir não muda. Eevee de Gen I/II VC → marca Game Boy persiste em Sylveon se o Eevee evoluir em HOME/SV, mas **a lista de Game Boy não enumera Sylveon** (conta "24 evoluções" sem listar → **P**).
- Sylveon só existe por evolução em jogos que permitem (afeição + movimento Fairy): **requisitos de evolução por jogo = P**.

### 8.7 Annihilape (de Mankey/Primeape de geração anterior)
- Annihilape (Gen IX) pode ficar **sem marca**; pode ter azul-pentágono, trevo e BDSP, "devido à forma pré-evoluída Primeape" (B-MARK). Evolui só em SV (Rage Fist ×20) → origem herdada de Mankey/Primeape (**H**, R-ORG-07). Game Boy mark para Annihilape: **P** (não enumerado).
- Primeape de VC Gen I/II ou de qualquer origem → Annihilape não muda a origem; marca depende do Mankey.

## 9. Origens por geração e disponibilidade (política de catálogo)
1. **Viabilidade** por origem usa o enum §3. Nada é `disponivel-agora` sem fonte de disponibilidade atual.
2. Opções de origem são **dados**: não inferir pela PokéAPI.
3. Rota com Bank é sempre acompanhada de `bankDependency`; `unknown` na dúvida.

## 9.1 Modelagem implementada (Tarefa 003)
- **Quatro conceitos separados no modelo**: origem desejada (`Goal.desiredOriginId`) · origem registrada (`ObtainPath.recordedOriginGameId`, resultado de `TransferRule.metadataChanges`) · método de obtenção (`AcquisitionMethod`) · rota (`hopRuleIds`, saltos ordenados). Alternativas ordenadas por `rank`.
- Veredito do motor (`evaluateRoute`): `allowed | denied | unverified`. `unverified` quando não há regra, a regra tem evidência inferred/unverified/conflicting, ou faltam fatos do exemplar. A qualidade da evidência (`chainGrade` = elo mais fraco) acompanha o veredito, sem se confundir com ele (D-013).
- Encerramento do Bank: só o salto `rule:bank-to-home` tem `closesAt = 2027-02-26T03:00:00Z`; rotas com esse salto ficam `impossible` a partir do instante (`pathAvailabilityAt`). Não há data inferida para o Transporter.
- Resolvido pela pesquisa inicial: HOME 4.1.0 aceita FRLG de Switch (out/2026), jogo `game:firered-switch` (relançamento, marca Game Boy Advance) distinto de FRLG de GBA. Pendência P-HOME-FRLG fecha quanto à existência; detalhes de elegibilidade seguem não verificados.
- Mew de VC: exigência de distribuição legítima (OT/ID) modelada como fato `mewLegitDistribution`; Celebi de Crystal VC: nível mínimo 30.
- Spinda: bloqueios documentados em BDSP→HOME e GO→HOME (`species-blocked`); origem por exclusão (ORAS) é `inferred`. Nincada tem a mesma restrição na fonte, mas está fora do catálogo.

## 10. Pendências desta área
1. Segunda fonte independente para a atribuição de origem (R-ORG-02, R-PT-01..04); R-TC-01/02 e item segurado no Transporter já têm Smogon.
2. Eventos de Mew, Celebi, Greninja (detalhes ocultos na fonte).
3. Corpo completo do comunicado oficial do Pokémon.com (anúncio de FRLG/HOME e Bank).
4. Marca/origem de Spinda e Battle Bond Greninja.
5. Se evolução preserva a marca em todos os casos; Game Boy mark para Sylveon e Annihilape.
6. Disponibilidade atual de Poké Ball Plus/BDSP para Mew.

## 11. Plataformas e dependência do Bank (conceitos mantidos)
`original` · `remake` · `virtual-console` · `relancamento` são valores distintos e não intercambiáveis; um mesmo título pode ter vários `game` (original e VC) com regras diferentes (ex.: VC do Crystal JP sem Mobile Adapter; ver B-VC). `bankDependency ∈ none | required | optional | unknown`, calculado ao longo da rota; a UI destaca `required` e `unknown`. Datas e efeitos do encerramento: §7.

## 9. Geração de candidatos (Tarefa 004)
Ver D-018. Rotas indiretas (ex.: captura em Gen II → Time Capsule → Gen I → Transporter → Bank → HOME) saem do grafo de regras; o exemplar continua com fatos pendentes (`pendingFacts`) e veredito `unverified`. Cartucho original, Virtual Console e relançamentos são nós distintos.
