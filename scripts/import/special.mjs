// Gera src/catalog/sp/special.json (Tarefa 011). Determinístico: entrada fixa abaixo, saída ordenada por categoria e id.
// Fontes consultadas em 2026-12-17: Altissimo (bank-exclusives, bank-impacts), Serebii (N's Pokémon B2W2, Colosseum, XD) e página oficial do GO Tour: Alola.
// Uso: node scripts/import/special.mjs   (não faz rede; os dados Serebii abaixo foram transcritos das tabelas consultadas)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const AS_OF = '2026-12-17';
const BANK_END = '2027-02-26T03:00:00Z';
const ALT = 'src:altissimo-bank-exclusives';
const IMP = 'src:altissimo-bank-impacts';
const GO = 'src:pokemon-go-tour-alola';
const VID = 'src:jmashtv-100-home';
const VID_DATE = '2026-12-18';

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const entries = [];
const E = (o) => {
  const e = {
    id: o.id, category: o.cat, name: o.name,
    ...(o.dex ? { dex: o.dex } : {}), ...(o.form ? { form: o.form } : {}),
    kind: o.kind ?? 'physical', acquisition: o.acq,
    ...(o.gen ? { generation: o.gen } : {}),
    games: o.games ?? [], gameIds: o.gameIds ?? [],
    availability: { status: o.status, asOf: o.asOf ?? AS_OF, ...(o.opensOn ? { opensOn: o.opensOn } : {}), ...(o.closesAt ? { closesAt: o.closesAt } : {}), ...(o.availNote ? { note: o.availNote } : {}) },
    bank: o.bank, ...(o.bankNote ? { bankNote: o.bankNote } : {}),
    verification: o.ver ?? 'verified', optional: o.optional ?? false,
    requires: o.req ?? {},
    ot: o.ot ?? { policy: 'any' },
    ...(o.qr ? { qr: o.qr } : {}),
    howTo: o.how ?? [], conditions: o.cond ?? [],
    links: o.links ?? {}, gaps: o.gaps ?? [],
    evidence: o.ev ?? { grade: 'documented', sources: o.src ?? [ALT], verifiedAt: AS_OF },
  };
  entries.push(e);
};
const doc = (...src) => ({ grade: 'documented', sources: src, verifiedAt: AS_OF });

// ------------------------------------------------------------------ Espécies e formas especiais
E({ id: 'spinda', cat: 'species-forms', name: 'Spinda', dex: 327, acq: 'still-obtainable', gen: 3, games: ['Ruby/Sapphire/Emerald', 'FireRed/LeafGreen', 'X/Y', 'Omega Ruby/Alpha Sapphire'],
  status: 'available', availNote: 'Capturável em jogos do 3DS; só chega ao HOME pelo Bank.', bank: 'required',
  bankNote: 'Spinda de Brilliant Diamond/Shining Pearl e do Pokémon GO não é transferível (padrão de manchas tratado de forma diferente).',
  how: ['Capturar um Spinda em um jogo compatível com o Bank (ex.: Omega Ruby/Alpha Sapphire).', 'Mover pelo Bank até o HOME antes de 26/02/2027.'],
  cond: ['Spinda de BDSP e do GO não é aceito pelo HOME segundo a fonte.', 'Possível solução futura citada: relançamento de Ruby/Sapphire/Emerald com HOME (não anunciado).'],
  links: { originDex: 'spinda', homeChallenge: 'National Pokédex completa' }, src: [ALT] });
E({ id: 'battle-bond-greninja', cat: 'species-forms', name: 'Battle Bond Greninja', dex: 658, form: 'battle-bond', acq: 'historical-distribution', gen: 7, games: ['Pokémon Sun/Moon (demo)', 'Sun/Moon', 'Ultra Sun/Ultra Moon'], gameIds: ['game:sun-moon-demo'],
  status: 'ended', availNote: 'Distribuído somente na demo de Sun/Moon; exemplares existentes seguem transferíveis pelo Bank.', bank: 'required',
  req: { ability: 'Battle Bond', originGameIds: ['game:sun-moon-demo'] }, ot: { policy: 'unknown', note: 'OT do exemplar da demo não documentado nas fontes consultadas; não exigido.' },
  how: ['Exemplar obtido na demo de Sun/Moon e transferido para Sun/Moon.', 'Mover do Bank ao HOME antes de 26/02/2027.'],
  cond: ['Ability Capsule e Ability Patch não concedem Battle Bond a um Greninja comum.'], links: { ability: 'battle-bond', originDex: 'greninja' }, src: [ALT, 'src:bulbapedia-greninja'] });
E({ id: 'ash-greninja-form', cat: 'species-forms', name: 'Ash-Greninja (forma)', dex: 658, form: 'ash', kind: 'temporary-form', acq: 'historical-distribution', gen: 7, games: ['Sun/Moon', 'Ultra Sun/Ultra Moon'],
  status: 'ended', bank: 'required', req: { ability: 'Battle Bond' },
  how: ['Forma temporária ativada em batalha por Battle Bond Greninja; não é um exemplar armazenável à parte.'], cond: ['O objetivo físico é o Battle Bond Greninja; o registro shiny da Pokédex é um objetivo separado.'],
  links: { ability: 'battle-bond' }, src: [ALT] });
E({ id: 'vivillon-poke-ball-legacy', cat: 'species-forms', name: 'Vivillon (padrão Poké Ball), origem X/Y/ORAS', dex: 666, form: 'poke-ball', acq: 'historical-distribution', gen: 6, games: ['X/Y', 'Omega Ruby/Alpha Sapphire'], gameIds: ['game:x', 'game:y', 'game:omega-ruby', 'game:alpha-sapphire'],
  status: 'ended', availNote: 'Eventos de 2014 (X/Y: França, Japão, Alemanha, Nintendo Network) e 2016 (ORAS: Japão).', bank: 'required', req: { originGameIds: ['game:x', 'game:y', 'game:omega-ruby', 'game:alpha-sapphire'] },
  how: ['Exemplar de evento de X/Y/ORAS; mover pelo Bank antes de 26/02/2027.'], cond: ['A cópia de Legends: Z-A é um objetivo distinto e não substitui esta origem.'], links: { originDex: 'vivillon' }, src: [ALT] });
E({ id: 'vivillon-poke-ball-za', cat: 'species-forms', name: 'Vivillon (padrão Poké Ball), distribuição de Legends: Z-A', dex: 666, form: 'poke-ball', acq: 'historical-distribution', gen: 9, games: ['Pokémon Legends: Z-A'], gameIds: ['game:legends-za'],
  status: 'available', closesAt: '2027-02-26T01:59:00Z', availNote: 'Distribuição de Z-A até 26/02/2027 (prazo conforme fonte oficial do catálogo).', bank: 'none',
  bankNote: 'Segundo a fonte, esta cópia não pode ser transferida para Scarlet/Violet.', req: { originGameIds: ['game:legends-za'] },
  how: ['Resgatar o Mystery Gift de Legends: Z-A dentro do prazo.'], cond: ['Compatibilidade desta cópia com o HOME e com outros jogos não foi verificada além da nota da fonte.'], links: { originDex: 'vivillon' },
  ev: doc('src:pokemon-vivillon-za', ALT) });
const VIV = ['Archipelago', 'Continental', 'Elegant', 'High Plains', 'Icy Snow', 'Jungle', 'Modern', 'Monsoon', 'Ocean', 'Polar', 'River', 'Sandstorm', 'Savanna', 'Sun', 'Tundra'];
for (const p of VIV) {
  E({ id: `vivillon-${slug(p)}`, cat: 'species-forms', name: `Vivillon (padrão ${p})`, dex: 666, form: slug(p), acq: 'still-obtainable', gen: 6, games: ['Pokémon GO (postais)', 'Scarlet/Violet', 'X/Y', 'Omega Ruby/Alpha Sapphire'],
    status: 'available', availNote: 'Fonte: nos jogos de Switch só Fancy, Meadow, Garden e Marine; os demais exigem postais do GO ou o Bank.', bank: 'optional',
    bankNote: 'Alternativa ao Bank: postais do Pokémon GO em Scarlet/Violet (exige o GO) ou troca com outro jogador.',
    how: ['Com o GO: usar postais para encontrar o padrão em Scarlet/Violet.', 'Sem o GO: transferir do Bank antes de 26/02/2027 ou trocar com outro jogador.'], links: { originDex: 'vivillon' }, src: [ALT] });
}

// ------------------------------------------------------------------ Shiny exclusivos
E({ id: 'shiny-partner-cap-pikachu', cat: 'shiny-exclusive', name: 'Shiny Partner Cap Pikachu (Ultra Sun/Ultra Moon)', dex: 25, form: 'partner-cap', acq: 'historical-distribution', gen: 7, games: ['Ultra Sun/Ultra Moon'], gameIds: ['game:ultra-sun', 'game:ultra-moon'],
  status: 'ended', availNote: 'QR Code distribuído entre novembro e dezembro de 2017; por um bug, pode ser shiny.', bank: 'required', req: { shiny: true, originGameIds: ['game:ultra-sun', 'game:ultra-moon'] },
  cond: ['O Partner Cap Pikachu de Sword/Shield (2020) não pode ser shiny e não satisfaz este objetivo.', 'Diferente do Partner Pikachu de Let\'s Go.'], links: { originDex: 'pikachu' }, src: [ALT] });
E({ id: 'partner-pikachu-lets-go', cat: 'species-forms', name: "Partner Pikachu de Let's Go (referência; não é Partner Cap)", dex: 25, form: 'partner', acq: 'still-obtainable', gen: 7, games: ["Let's Go, Pikachu!"], gameIds: ['game:lets-go-pikachu'],
  status: 'unverified', bank: 'unknown', ver: 'unverified', optional: true, req: { originGameIds: ['game:lets-go-pikachu'] },
  cond: ['Entrada de contraste: não satisfaz nem substitui o Partner Cap Pikachu.'], gaps: ['Condições de obtenção e de armazenamento no HOME não foram lidas nas fontes desta tarefa.'], links: { originDex: 'pikachu' },
  ev: { grade: 'unverified', sources: [], note: 'Sem fonte consultada nesta tarefa.' } });
E({ id: 'shiny-type-null-silvally-gen7', cat: 'shiny-exclusive', name: 'Shiny Type: Null / Silvally (origem Gen 7)', dex: 772, acq: 'still-obtainable', gen: 7, games: ['Sun/Moon', 'Ultra Sun/Ultra Moon'], gameIds: ['game:sun', 'game:moon', 'game:ultra-sun', 'game:ultra-moon'],
  status: 'available', availNote: 'Capturável nos jogos do 3DS; em Switch, Type: Null de Sword/Shield não pode ser shiny.', bank: 'required', req: { shiny: true, originGameIds: ['game:sun', 'game:moon', 'game:ultra-sun', 'game:ultra-moon'] },
  how: ['Obter shiny em Sun/Moon/Ultra Sun/Ultra Moon e mover pelo Bank antes de 26/02/2027.'], links: { originDex: 'type-null' }, src: [ALT] });
E({ id: 'shiny-silvally-distribution', cat: 'event-distribution', name: 'Shiny Silvally (distribuição digital de Sun/Moon)', dex: 773, acq: 'historical-distribution', gen: 7, games: ['Sun/Moon'], gameIds: ['game:sun', 'game:moon'],
  status: 'ended', availNote: 'Distribuído entre setembro de 2017 e fevereiro de 2018.', bank: 'required', req: { shiny: true, originGameIds: ['game:sun', 'game:moon'] }, links: { originDex: 'silvally' }, src: [ALT] });
E({ id: 'shiny-type-null-go-announced', cat: 'shiny-exclusive', name: 'Shiny Type: Null via Pokémon GO (alternativa anunciada)', dex: 772, acq: 'announced-alternative', games: ['Pokémon GO'], gameIds: ['game:pokemon-go'],
  status: 'announced', opensOn: '2027-02-27', availNote: 'GO Tour: Alola – Global, 27–28/02/2027; pesquisa especial com Type: Null a partir de 22/02/2027 (horário local). Ocorre depois do fim do Bank.', bank: 'none',
  bankNote: 'Compatibilidade efetiva Pokémon GO → HOME deste exemplar não verificada; não substitui a origem Gen 7.', optional: true, req: { shiny: true, originGameIds: ['game:pokemon-go'] },
  cond: ['Alternativa futura; não considerar disponível antes do evento nem presumir aceitação pelo HOME.', 'A fonte oficial diz que, "com sorte", pode-se encontrar um Brilhante.'], links: { originDex: 'type-null' }, ev: doc(GO, ALT) });
E({ id: 'shiny-poipole-naganadel-gen7', cat: 'shiny-exclusive', name: 'Shiny Poipole / Naganadel (origem Ultra Sun/Ultra Moon)', dex: 803, acq: 'still-obtainable', gen: 7, games: ['Ultra Sun/Ultra Moon'], gameIds: ['game:ultra-sun', 'game:ultra-moon'],
  status: 'available', availNote: 'Em Switch, Poipole só existe no Expansion Pass de Sword/Shield e não pode ser shiny.', bank: 'required', req: { shiny: true, originGameIds: ['game:ultra-sun', 'game:ultra-moon'] },
  how: ['Obter em Ultra Sun/Ultra Moon e mover pelo Bank antes de 26/02/2027.'], links: { originDex: 'poipole' }, src: [ALT] });
E({ id: 'shiny-poipole-usum-distribution', cat: 'event-distribution', name: 'Shiny Poipole (distribuição digital de Ultra Sun/Ultra Moon)', dex: 803, acq: 'historical-distribution', gen: 7, games: ['Ultra Sun/Ultra Moon'], gameIds: ['game:ultra-sun', 'game:ultra-moon'],
  status: 'ended', availNote: 'Distribuído entre março e dezembro de 2018.', bank: 'required', req: { shiny: true, originGameIds: ['game:ultra-sun', 'game:ultra-moon'] }, links: { originDex: 'poipole' }, src: [ALT] });
E({ id: 'shiny-poipole-go-announced', cat: 'shiny-exclusive', name: 'Shiny Poipole via Pokémon GO (alternativa anunciada)', dex: 803, acq: 'announced-alternative', games: ['Pokémon GO'], gameIds: ['game:pokemon-go'],
  status: 'announced', opensOn: '2027-02-27', availNote: 'Estreia no GO Tour: Alola – Global (27–28/02/2027) via Pesquisa magistral para quem comprar ingresso; ocorre depois do fim do Bank.', bank: 'none',
  bankNote: 'Compatibilidade efetiva com o HOME não verificada; não substitui a origem Gen 7.', optional: true, req: { shiny: true, originGameIds: ['game:pokemon-go'] },
  cond: ['Exige ingresso do evento segundo a página oficial.'], links: { originDex: 'poipole' }, ev: doc(GO, ALT) });
E({ id: 'shiny-celebi-crystal-vc', cat: 'shiny-exclusive', name: 'Shiny Celebi (Crystal Virtual Console)', dex: 251, acq: 'still-obtainable', gen: 2, games: ['Crystal (Virtual Console)'], gameIds: ['game:crystal-vc'],
  status: 'available', availNote: 'Em jogos compatíveis com o Bank, só nas cópias Virtual Console de Crystal.', bank: 'required', req: { shiny: true, ball: 'Poké Ball', originGameIds: ['game:crystal-vc'] },
  cond: ['Outras origens (ex.: evento de Sword/Shield 2020–2022, GO) não satisfazem a mesma meta de origem.'], links: { originDex: 'celebi' }, src: [ALT, 'src:bulbapedia-celebi'] });
E({ id: 'shiny-celebi-swsh-event', cat: 'event-distribution', name: 'Shiny Celebi (evento de Sword/Shield, 2020–2022)', dex: 251, acq: 'historical-distribution', gen: 8, games: ['Sword/Shield'], gameIds: ['game:sword', 'game:shield'],
  status: 'ended', bank: 'none', req: { shiny: true, originGameIds: ['game:sword', 'game:shield'] }, links: { originDex: 'celebi' }, src: [ALT] });
E({ id: 'shiny-mew-emerald-jp', cat: 'shiny-exclusive', name: 'Shiny Mew (Faraway Island, Emerald japonês)', dex: 151, acq: 'still-obtainable', gen: 3, games: ['Emerald (japonês)'], gameIds: ['game:emerald'],
  status: 'available', bank: 'required', req: { shiny: true, originGameIds: ['game:emerald'] }, cond: ['A fonte cita glitches/hacks para acesso fora do Japão; fora do escopo e não recomendado como obtenção legítima.', 'Shiny Mew também vem do Pokémon GO.'],
  gaps: ['Requisitos exatos (idioma/versão) não verificados além da frase da fonte.'], links: { originDex: 'mew' }, src: [ALT] });

// ------------------------------------------------------------------ Registros especiais da Pokédex (QR Code, Gen 7 + Bank)
const QR_NOTE = 'Código funcional documentado na fonte (Altissimo); nenhuma fonte acessível e verificável do QR Code foi localizada nesta pesquisa, então nenhum código ou imagem é apresentado.';
const QR_INFO = 'https://www.serebii.net/sunmoon/qrscanner.shtml';
const qrOk = (what) => ({ status: 'functional-documented', note: QR_NOTE, infoUrl: QR_INFO, what });
for (const [id, name, dex, form] of [['victini', 'Shiny Victini', 494], ['ash-greninja', 'Shiny Ash-Greninja', 658, 'ash'], ['eternal-flower-floette', 'Shiny Eternal Flower Floette', 670, 'eternal-flower'], ['hoopa-confined', 'Shiny Hoopa Confined', 720, 'confined'], ['hoopa-unbound', 'Shiny Hoopa Unbound', 720, 'unbound']]) {
  E({ id: `dex-shiny-${id}`, cat: 'dex-registration', name: `${name} (registro da Pokédex)`, dex, form, kind: 'registration-only', acq: 'still-obtainable', gen: 7, games: ['Sun/Moon', 'Ultra Sun/Ultra Moon'], gameIds: ['game:sun', 'game:moon', 'game:ultra-sun', 'game:ultra-moon'],
    status: 'available', availNote: 'Requer um 3DS com o leitor de QR e a sincronização pelo Bank antes de 26/02/2027.', bank: 'required', req: { shiny: true }, qr: qrOk(name),
    how: ['Registrar a entrada shiny pelo leitor de QR de Sun/Moon/Ultra Sun/Ultra Moon.', 'Conectar ao HOME pelo Bank para sincronizar a Pokédex.'],
    cond: ['Só a entrada da Pokédex; NÃO gera um exemplar físico.', ...(id === 'eternal-flower-floette' ? ['A Mega Floette continua inobtível.'] : [])], src: [ALT] });
}
for (const [id, name, dex, form] of [['original-cap-pikachu', 'Original Cap Pikachu', 25, 'original-cap'], ['hoenn-cap-pikachu', 'Hoenn Cap Pikachu', 25, 'hoenn-cap'], ['sinnoh-cap-pikachu', 'Sinnoh Cap Pikachu', 25, 'sinnoh-cap'], ['unova-cap-pikachu', 'Unova Cap Pikachu', 25, 'unova-cap'], ['kalos-cap-pikachu', 'Kalos Cap Pikachu', 25, 'kalos-cap'], ['alola-cap-pikachu', 'Alola Cap Pikachu', 25, 'alola-cap'], ['magearna', 'Magearna', 801], ['original-color-magearna', 'Original Color Magearna', 801, 'original-color'], ['cosmog', 'Cosmog', 789], ['cosmoem', 'Cosmoem', 790], ['marshadow', 'Marshadow', 802]]) {
  E({ id: `dex-shiny-${id}`, cat: 'dex-registration', name: `Shiny ${name} (registro teórico)`, dex, form, kind: 'registration-only', acq: 'theoretical', gen: 7, games: ['Sun/Moon', 'Ultra Sun/Ultra Moon'],
    status: 'unverified', availNote: 'Sem código QR funcional conhecido.', bank: 'required', ver: 'unverified', optional: true, req: { shiny: true },
    qr: { status: 'theoretical-no-known-code', note: 'A chave de criptografia para QR Codes válidos não é conhecida pelos fãs (Altissimo). Se for descoberta após 26/02/2027, o registro valeria só para os jogos do 3DS, não para o HOME.', what: name },
    cond: ['Possibilidade teórica não demonstrada; só entrada da Pokédex.'], src: [ALT] });
}

// ------------------------------------------------------------------ Spin-offs, demos, acessórios (Ranger, Bonus Disc, Channel, Ranch)
E({ id: 'shiny-jirachi-colosseum-bonus-disc', cat: 'spinoff-gifts', name: 'Shiny Jirachi (Colosseum Bonus Disc, EUA)', dex: 385, acq: 'historical-distribution', gen: 3, games: ['Colosseum Bonus Disc (América do Norte)'],
  status: 'ended', bank: 'required', req: { shiny: true, ball: 'Poké Ball' }, how: ['Obtido do Bonus Disc norte-americano em Poké Ball (fonte).'], links: { originDex: 'jirachi' }, src: [ALT] });
E({ id: 'shiny-jirachi-channel', cat: 'spinoff-gifts', name: 'Shiny Jirachi (Pokémon Channel, Europa/Austrália)', dex: 385, acq: 'historical-distribution', gen: 3, games: ['Pokémon Channel (EUR/AUS)'],
  status: 'ended', bank: 'required', req: { shiny: true, ball: 'Poké Ball' }, links: { originDex: 'jirachi' }, src: [ALT] });
E({ id: 'shiny-jirachi-xy-oras-event', cat: 'event-distribution', name: 'Shiny Jirachi (eventos X/Y/ORAS, 2014–2016)', dex: 385, acq: 'historical-distribution', gen: 6, games: ['X/Y', 'Omega Ruby/Alpha Sapphire'], gameIds: ['game:x', 'game:y', 'game:omega-ruby', 'game:alpha-sapphire'],
  status: 'ended', bank: 'required', req: { shiny: true, ball: 'Cherish Ball' }, links: { originDex: 'jirachi' }, src: [ALT] });
E({ id: 'celebi-colosseum-bonus-disc-jp', cat: 'spinoff-gifts', name: 'Celebi (Colosseum Bonus Disc, Japão) em Poké Ball', dex: 251, acq: 'historical-distribution', gen: 3, games: ['Colosseum Bonus Disc (Japão)'],
  status: 'ended', bank: 'required', req: { ball: 'Poké Ball' }, cond: ['Celebi em Poké Ball só vem de: Crystal VC, eventos de 2006 (RSE/FRLG) ou este disco.'], links: { originDex: 'celebi' }, src: [ALT] });
E({ id: 'shiny-manaphy-ranger', cat: 'spinoff-gifts', name: 'Shiny Manaphy (jogos Pokémon Ranger) em Poké Ball', dex: 490, acq: 'historical-distribution', gen: 4, games: ['Pokémon Ranger', 'Ranger: Shadows of Almia', 'Ranger: Guardian Signs'],
  status: 'ended', bank: 'required', req: { shiny: true, ball: 'Poké Ball' }, links: { originDex: 'manaphy' }, src: [ALT] });
E({ id: 'phione-ranch-cherish', cat: 'spinoff-gifts', name: 'Phione (My Pokémon Ranch) em Cherish Ball', dex: 489, acq: 'historical-distribution', gen: 4, games: ['My Pokémon Ranch'],
  status: 'ended', bank: 'required', req: { ball: 'Cherish Ball' }, links: { originDex: 'phione' }, src: [ALT] });
E({ id: 'mew-cherish-ranch-events', cat: 'spinoff-gifts', name: 'Mew em Cherish Ball (My Pokémon Ranch e eventos 2007–2017)', dex: 151, acq: 'historical-distribution', gen: 4, games: ['My Pokémon Ranch', 'Eventos de Diamond a Sun/Moon'],
  status: 'ended', bank: 'required', req: { ball: 'Cherish Ball' }, cond: ['Esses Mew não podem ser shiny.'], links: { originDex: 'mew' }, src: [ALT] });

// ------------------------------------------------------------------ Eventos e distribuições (amostra priorizada pelo Bank; não é catálogo exaustivo)
const ev = (id, name, dex, gen, games, ball, shiny, note) => E({ id, cat: 'event-distribution', name, dex, acq: 'historical-distribution', gen, games, status: 'ended', bank: 'required', req: { ...(ball ? { ball } : {}), ...(shiny ? { shiny: true } : {}) }, cond: note ? [note] : [], links: { originDex: undefined }, src: [ALT] });
ev('shiny-genesect-event', 'Shiny Genesect (eventos B/W/B2/W2, 2013–2014)', 649, 5, ['Black/White', 'Black 2/White 2'], undefined, true);
ev('shiny-diancie-event', 'Shiny Diancie (eventos X/Y/ORAS, 2015–2016)', 719, 6, ['X/Y', 'Omega Ruby/Alpha Sapphire'], undefined, true);
ev('shiny-arceus-event-2015', 'Shiny Arceus em Cherish Ball (eventos X/Y/ORAS, 2015)', 493, 6, ['X/Y', 'Omega Ruby/Alpha Sapphire'], 'Cherish Ball', true);
ev('arceus-dream-ball-global-link', 'Arceus em Dream Ball (Global Link, B/W, 2010–2012)', 493, 5, ['Black/White'], 'Dream Ball', false);
ev('shaymin-cherish-events', 'Shaymin em Cherish Ball (eventos 2008–2018)', 492, 4, ['Diamond a Ultra Sun/Ultra Moon'], 'Cherish Ball', false, 'Esses Shaymin não podem ser shiny.');
ev('meloetta-cherish-events', 'Meloetta em Cherish Ball (eventos 2012–2018, não shiny)', 648, 5, ['Black/White a Ultra Sun/Ultra Moon'], 'Cherish Ball', false);
ev('diancie-cherish-events', 'Diancie em Cherish Ball (eventos X/Y/ORAS, 2014–2016)', 719, 6, ['X/Y', 'Omega Ruby/Alpha Sapphire'], 'Cherish Ball', false);
ev('hoopa-cherish-events', 'Hoopa em Cherish Ball (eventos 2015–2018)', 720, 6, ['X/Y a Ultra Sun/Ultra Moon'], 'Cherish Ball', false);
ev('zeraora-cherish-events', 'Zeraora em Cherish Ball (eventos de Ultra Sun/Ultra Moon, 2018–2019, não shiny)', 807, 7, ['Ultra Sun/Ultra Moon'], 'Cherish Ball', false);

// ------------------------------------------------------------------ Combinações exclusivas (espécie, Poké Ball, nome, origem)
E({ id: 'deoxys-dusk-heal-quick-ball', cat: 'exclusive-combos', name: 'Deoxys em Dusk, Heal ou Quick Ball (ORAS)', dex: 386, acq: 'still-obtainable', gen: 6, games: ['Omega Ruby/Alpha Sapphire'], gameIds: ['game:omega-ruby', 'game:alpha-sapphire'],
  status: 'available', bank: 'required', req: { ball: 'Dusk/Heal/Quick Ball', originGameIds: ['game:omega-ruby', 'game:alpha-sapphire'] }, cond: ['O Deoxys de ORAS precisa ser capturado na Ball desejada; esses Deoxys não podem ser shiny.'], links: { originDex: 'deoxys' }, src: [ALT] });
E({ id: 'victini-bw-event-ball', cat: 'exclusive-combos', name: 'Victini do evento de Black/White em Poké/Great/Ultra/Master/Net/Dive/Nest/Repeat/Timer/Luxury/Premier/Dusk/Heal/Quick Ball', dex: 494, acq: 'still-obtainable', gen: 5, games: ['Black/White'], gameIds: ['game:black', 'game:white'],
  status: 'ended', availNote: 'O Victini de evento de B/W precisa ser capturado na Ball desejada.', bank: 'required', req: { ball: 'Poké Ball (ou outra Ball listada)', originGameIds: ['game:black', 'game:white'] }, gaps: ['Evento de B/W: janela e viabilidade atual de captura não verificadas.'], links: { originDex: 'victini' }, src: [ALT] });
E({ id: 'mew-faraway-ball-variants', cat: 'exclusive-combos', name: 'Mew de Faraway Island em Great/Ultra/Master/Net/Dive/Nest/Repeat/Timer/Luxury/Premier Ball', dex: 151, acq: 'still-obtainable', gen: 3, games: ['Emerald (japonês)'], gameIds: ['game:emerald'],
  status: 'available', bank: 'required', optional: true, req: { ball: 'Great/Ultra/Master/Net/Dive/Nest/Repeat/Timer/Luxury/Premier Ball', originGameIds: ['game:emerald'] }, links: { originDex: 'mew' }, src: [ALT] });
E({ id: 'blank-space-nickname-rgby-vc', cat: 'exclusive-combos', name: 'Pokémon com apelido de espaços (Red/Green/Blue/Yellow Virtual Console)', acq: 'still-obtainable', gen: 1, games: ['Red/Green/Blue/Yellow (Virtual Console)'], gameIds: ['game:red-vc', 'game:blue-vc', 'game:yellow-vc'],
  status: 'available', bank: 'required', optional: true, req: { name: 'apelido composto só por espaços', originGameIds: ['game:red-vc', 'game:blue-vc', 'game:yellow-vc'] }, cond: ['Só possível nesses jogos; a espécie é livre.'], src: [ALT] });

// ------------------------------------------------------------------ N's Pokémon (Black 2 / White 2) — Serebii
const NS = [
  [509, 'Purrloin', 'Route 2', 7, 'Unburden', 'Timid'], [519, 'Pidove', 'Pinwheel Forest', 13, 'Super Luck', 'Sassy'], [527, 'Woobat', 'Wellspring Cave', 55, 'Unaware', 'Timid'],
  [532, 'Timburr', 'Pinwheel Forest', 13, 'Guts', 'Rash'], [535, 'Tympole', 'Pinwheel Forest', 13, 'Hydration', 'Modest'], [525, 'Boldore', 'Chargestone Cave', 28, 'Sturdy', 'Naive'],
  [551, 'Sandile', 'Desert Resort', 22, 'Moxie', 'Docile'], [554, 'Darumaka', 'Desert Resort', 22, 'Hustle', 'Naive'], [555, 'Darmanitan', 'Desert Resort', 35, 'Zen Mode', 'Calm'],
  [559, 'Scraggy', 'Desert Resort', 22, 'Shed Skin', 'Lax'], [561, 'Sigilyph', 'Desert Resort', 22, 'Magic Guard', 'Gentle'], [570, 'Zorua', 'Driftveil City', 25, 'Illusion', 'Hasty'],
  [595, 'Joltik', 'Chargestone Cave', 28, 'Unnerve', 'Docile'], [597, 'Ferroseed', 'Chargestone Cave', 28, 'Iron Barbs', 'Bashful'], [599, 'Klink', 'Chargestone Cave', 28, 'Plus', 'Rash'],
];
for (const [dex, name, loc, level, ability, nature] of NS) {
  E({ id: `ns-${slug(name)}`, cat: 'ns-pokemon', name: `${name} de N (Black 2/White 2)`, dex, acq: 'still-obtainable', gen: 5, games: ['Black 2/White 2'], gameIds: ['game:black-2', 'game:white-2'],
    status: 'available', availNote: 'Obtenível enquanto houver cópia do jogo; o Bank é o único caminho até o HOME.', bank: 'required',
    req: { level, ability, nature, originGameIds: ['game:black-2', 'game:white-2'] }, ot: { policy: 'fixed', name: 'N', tid: '00002', note: 'OT fixo característico do exemplar (Serebii).' },
    how: [`Local: ${loc}.`, `Capturado em Lv. ${level}, ${nature} Nature, habilidade ${ability} (Serebii).`, 'Ativar o evento pelo Memory Link (conforme a descrição da fonte) e mover pelo Bank antes de 26/02/2027.'],
    cond: ['OT "N", ID 00002; não exige OT próprio.'], gaps: ['Detalhes do Memory Link (se obrigatório para todos) não foram verificados além da descrição do Serebii.'],
    links: { originDex: slug(name) }, ev: doc('src:serebii-b2w2-ns-pokemon') });
}

// ------------------------------------------------------------------ Pokémon purificados (Colosseum e XD) — Serebii
// [dex, nome, nível, local, treinador]; excluídas as linhas que a própria fonte indica como não Shadow (presentes/bonus/inicial).
const COLO = [
  [296, 'Makuhita', 30, 'Phenac City', ''], [153, 'Bayleef', 30, 'Escolha inicial*', ''], [156, 'Quilava', 30, 'Escolha inicial*', ''], [159, 'Croconaw', 30, 'Escolha inicial*', ''],
  [200, 'Misdreavus', 30], [218, 'Slugma', 30], [164, 'Noctowl', 30], [180, 'Flaaffy', 30], [188, 'Skiploom', 30], [195, 'Quagsire', 30], [162, 'Furret', 33], [193, 'Yanma', 33], [223, 'Remoraid', 20],
  [226, 'Mantine', 33], [211, 'Qwilfish', 33], [206, 'Dunsparce', 33], [307, 'Meditite', 33], [333, 'Swablu', 33], [185, 'Sudowoodo', 35], [237, 'Hitmontop', 38], [244, 'Entei', 40],
  [166, 'Ledian', 43], [245, 'Suicune', 40], [207, 'Gligar', 43], [215, 'Sneasel', 43], [221, 'Piloswine', 43], [234, 'Stantler', 43], [168, 'Ariados', 43], [190, 'Aipom', 43], [198, 'Murkrow', 43],
  [205, 'Forretress', 43], [210, 'Granbull', 43], [329, 'Vibrava', 43], [243, 'Raikou', 40], [192, 'Sunflora', 45], [225, 'Delibird', 45], [214, 'Heracross', 45], [227, 'Skarmory', 47],
  [241, 'Miltank', 48], [359, 'Absol', 48], [229, 'Houndoom', 48], [357, 'Tropius', 49], [376, 'Metagross', 50], [248, 'Tyranitar', 55], [235, 'Smeargle', 45], [217, 'Ursaring', 45],
  [213, 'Shuckle', 45], [250, 'Ho-Oh', 70],
];
const XD = [
  [165, 'Ledyba', 10], [261, 'Poochyena', 10], [228, 'Houndour', 17], [343, 'Baltoy', 17], [363, 'Spheal', 17], [179, 'Mareep', 17], [316, 'Gulpin', 17], [273, 'Seedot', 17], [167, 'Spinarak', 14], [322, 'Numel', 14],
  [285, 'Shroomish', 15], [318, 'Carvanha', 15], [301, 'Delcatty', 18], [100, 'Voltorb', 19], [296, 'Makuhita', 18], [37, 'Vulpix', 18], [355, 'Duskull', 19], [280, 'Ralts', 20], [303, 'Mawile', 22],
  [361, 'Snorunt', 20], [204, 'Pineco', 20], [177, 'Natu', 22], [315, 'Roselia', 22], [52, 'Meowth', 22], [220, 'Swinub', 22], [21, 'Spearow', 22], [88, 'Grimer', 23], [86, 'Seel', 23],
  [337, 'Lunatone', 25], [299, 'Nosepass', 26], [335, 'Zangoose', 28], [46, 'Paras', 28], [58, 'Growlithe', 28], [90, 'Shellder', 29], [15, 'Beedrill', 30], [17, 'Pidgeotto', 30], [114, 'Tangela', 30],
  [12, 'Butterfree', 30], [82, 'Magneton', 30], [49, 'Venomoth', 32], [70, 'Weepinbell', 32], [24, 'Arbok', 33], [57, 'Primeape', 34], [97, 'Hypno', 34], [55, 'Golduck', 33], [302, 'Sableye', 33],
  [20, 'Raticate', 34], [85, 'Dodrio', 34], [83, "Farfetch'd", 36], [334, 'Altaria', 36], [115, 'Kangaskhan', 36], [354, 'Banette', 37], [126, 'Magmar', 36], [127, 'Pinsir', 35], [219, 'Magcargo', 38],
  [78, 'Rapidash', 40], [106, 'Hitmonlee', 38], [107, 'Hitmonchan', 38], [108, 'Lickitung', 38], [123, 'Scyther', 40], [113, 'Chansey', 39], [338, 'Solrock', 41], [121, 'Starmie', 41],
  [125, 'Electabuzz', 43], [277, 'Swellow', 43], [143, 'Snorlax', 43], [62, 'Poliwrath', 43], [122, 'Mr. Mime', 43], [51, 'Dugtrio', 40], [310, 'Manectric', 44], [373, 'Salamence', 50],
  [105, 'Marowak', 44], [131, 'Lapras', 44], [249, 'Lugia (XD001)', 50], [144, 'Articuno', 50], [145, 'Zapdos', 50], [146, 'Moltres', 50], [128, 'Tauros', 46], [112, 'Rhydon', 46],
  [103, 'Exeggutor', 46], [149, 'Dragonite', 55],
];
const purified = (rows, game, gameId, title, src, extraGap) => {
  for (const [dex, name, level] of rows) {
    E({ id: `purified-${game}-${slug(name.replace(/\(.*\)/, ''))}`, cat: 'purified-orre', name: `${name.replace(/\(.*\)/, '').trim()} purificado (${title})`, dex, acq: 'still-obtainable', gen: 3, games: [title], gameIds: [gameId],
      status: 'available', availNote: 'Obtenível enquanto houver a cópia do jogo (GameCube); o caminho até o HOME passa pelo Bank.', bank: 'required',
      req: { ribbon: 'National Ribbon', originGameIds: [gameId] }, ot: { policy: 'any', note: 'OT do jogo de origem; não exigir OT próprio.' },
      how: [`Shadow Pokémon (nível inicial ${level} segundo a lista da fonte); capturar com a Snag Machine e purificar.`, 'Exemplar purificado de Orre, não confundir com Shadow Pokémon do Pokémon GO.'],
      cond: ['A origem registrada é o jogo de Orre real; Shadow Pokémon de GO não satisfazem.', 'A National Ribbon é critério do objetivo (indicado pelo projeto); a fonte consultada lista o Pokémon, não a fita.'],
      gaps: ['Se a espécie é de fato purificável/transferível por todos os caminhos não foi verificado individualmente.', extraGap].filter(Boolean), ev: doc(src, IMP) });
  }
};
purified(COLO, 'colosseum', 'game:colosseum', 'Colosseum', 'src:serebii-colosseum-pokemon', 'Excluídos da lista por não serem Shadow segundo a fonte: Espeon, Umbreon (iniciais), Plusle (presente), Celebi e Pikachu (Bonus Disc); Togetic não foi incluído por falta de indicação clara.');
purified(XD, 'xd', 'game:xd', 'XD: Gale of Darkness', 'src:serebii-xd-pokemon', 'Excluídos por não serem Shadow: Eevee (inicial), Teddiursa, Togepi e Elekid; Mew não incluído.');

// ------------------------------------------------------------------ Lista do vídeo JmashTV
// Fonte: transcrição automática (YouTube) do vídeo "100% Pokémon HOME: Everything To Do Before Pokémon Bank Shuts Down" (JmashTV, 16/03/2024), consulta única em 2026-12-18.
// Só entram espécies NOMEADAS no vídeo. Afirmações do vídeo são comunitárias (grau documented) e não verificadas de forma independente: opcionais (fora do denominador, marcáveis).
// Não incluídos por não serem nomeados no vídeo: iniciais de Sinnoh/Hoenn e evoluções, as cinco Ultra Beasts, Pokémon "MCA" (transcrição ininteligível) e o provável Furfrou ("furu"); Spinda, Diancie, Hoopa e Shiny Genesect já existem em outras categorias.
const VNOTE = 'Segundo o vídeo (transcrição automática; nomes e jogos de origem podem ter sido mal transcritos). Não verificado de forma independente.';
const vid = (id, name, dex, gen, games, claim, extra = {}) => E({
  id: `video-${id}`, cat: 'jmashtv-checklist', name, dex, ...(extra.form ? { form: extra.form } : {}), acq: extra.acq ?? 'still-obtainable', gen, games,
  status: 'unverified', asOf: VID_DATE, availNote: extra.avail ?? 'Disponibilidade atual não verificada; o vídeo é de março/2024.', bank: extra.bank ?? 'required',
  bankNote: extra.bankNote ?? 'Segundo o vídeo, o caminho até o HOME passa por Pokémon Bank/Poké Transporter; dependência não verificada de forma independente.',
  optional: true, how: [claim], cond: [VNOTE], links: extra.links ?? {}, gaps: extra.gaps ?? [],
  ev: { grade: 'documented', sources: [VID], verifiedAt: VID_DATE, note: 'Uma única fonte comunitária em vídeo; ver condições.' } });
const RBY = ['Red/Blue/Yellow (Virtual Console)'];
const GEN3 = ['Ruby/Sapphire/Emerald'];
for (const [k, n, d] of [['venusaur', 'Venusaur', 3], ['charizard', 'Charizard', 6], ['blastoise', 'Blastoise', 9], ['pikachu', 'Pikachu', 25]])
  vid(`rby-${k}`, `${n} originário de Red/Blue/Yellow (Virtual Console)`, d, 1, RBY, `Desafio do HOME "registrar ${n} da região de Kanto" (origem Gen 1, via Virtual Console); o vídeo sugere Red/Blue (Pikachu pode ser capturado cedo na Viridian Forest, o que não é possível em Yellow).`, { acq: 'historical-distribution', avail: 'Virtual Console do 3DS indisponível desde o fechamento da eShop (março/2023, segundo o vídeo).', links: { homeChallenge: 'Registrar da região de Kanto' } });
for (const [k, n, d] of [['charizard', 'Charizard', 6], ['venusaur', 'Venusaur', 3]])
  vid(`frlg-${k}`, `${n} originário de FireRed/LeafGreen`, d, 3, ['FireRed/LeafGreen'], `Desafio do HOME "registrar ${n}" com origem FireRed ou LeafGreen; o vídeo diz que basta uma cópia e não é preciso completar a história.`, { links: { homeChallenge: 'Registrar de FireRed/LeafGreen' } });
for (const [k, n, d] of [['ho-oh', 'Ho-Oh', 250], ['lugia', 'Lugia', 249], ['suicune', 'Suicune', 245]])
  vid(`johto-${k}`, `${n} originário de Johto (Gold/Silver/Crystal)`, d, 2, ['Gold/Silver/Crystal (Virtual Console)'], `Desafio do HOME "registrar ${n} da região de Johto"; segundo o vídeo, os três lendários podem ser capturados apenas em Crystal.`, { acq: 'historical-distribution', avail: 'Virtual Console do 3DS indisponível desde o fechamento da eShop (março/2023, segundo o vídeo).' });
for (const [k, n, d] of [['ho-oh', 'Ho-Oh', 250], ['lugia', 'Lugia', 249]])
  vid(`hgss-${k}`, `${n} originário de HeartGold/SoulSilver`, d, 4, ['HeartGold/SoulSilver'], `Desafio do HOME "registrar ${n}" com origem HeartGold ou SoulSilver; o vídeo diz que ambos podem ser capturados numa única jogada.`);
for (const [k, n, d] of [['groudon', 'Groudon', 383], ['kyogre', 'Kyogre', 382], ['rayquaza', 'Rayquaza', 384]]) {
  vid(`hoenn-gen3-${k}`, `${n} originário de Ruby/Sapphire/Emerald`, d, 3, GEN3, `Desafio do HOME "registrar ${n}" com origem de Hoenn em Gen 3; o vídeo indica Emerald como jogada única para os três.`);
  vid(`oras-${k}`, `${n} originário de Omega Ruby/Alpha Sapphire`, d, 6, ['Omega Ruby/Alpha Sapphire'], `O vídeo lista o desafio "registrar ${n}" também para Omega Ruby/Alpha Sapphire.`);
}
for (const [k, n, d] of [['dialga', 'Dialga', 483], ['palkia', 'Palkia', 484], ['giratina', 'Giratina', 487]])
  vid(`sinnoh-${k}`, `${n} originário de Diamond/Pearl/Platinum`, d, 4, ['Diamond/Pearl/Platinum'], `Desafio do HOME "registrar ${n}"; o vídeo recomenda jogar Platinum para capturar os três lendários.`);
for (const [k, n, d] of [['reshiram', 'Reshiram', 643], ['zekrom', 'Zekrom', 644]])
  vid(`bw-${k}`, `${n} originário de Black/White`, d, 5, ['Black/White'], `Desafio do HOME "registrar ${n}" com origem Black ou White.`);
for (const [k, n, d] of [['reshiram', 'Reshiram', 643], ['zekrom', 'Zekrom', 644], ['kyurem', 'Kyurem', 646]])
  vid(`b2w2-${k}`, `${n} originário de Black 2/White 2`, d, 5, ['Black 2/White 2'], `Desafio do HOME "registrar ${n}" com origem Black 2 ou White 2; o vídeo relata (sem certeza) que Reshiram e Zekrom de B/W também contaram para B2/W2.`);
vid('xy-xerneas', 'Xerneas originário de X/Y', 716, 6, ['X/Y'], 'Desafio do HOME "registrar Xerneas" com origem X ou Y.');
vid('xy-yveltal', 'Yveltal originário de X/Y', 717, 6, ['X/Y'], 'Desafio do HOME "registrar Yveltal" com origem X ou Y.');
vid('volcanion-mystery-gift', 'Volcanion (Mystery Gift da era 3DS)', 721, 6, ['X/Y', 'Omega Ruby/Alpha Sapphire'], 'O vídeo diz que Volcanion é muito difícil de obter no HOME por outros meios e sugere recuperar o Mystery Gift da era 3DS.', { acq: 'historical-distribution' });
vid('victini-mystery-gift', 'Victini (Mystery Gift da Gen 5)', 494, 5, ['Black/White', 'Black 2/White 2'], 'O vídeo recomenda obter Victini pelo Mystery Gift de Gen 5 (via truque de DNS); o vídeo não descreve o método.', { acq: 'historical-distribution' });
vid('shiny-raichu-hgss', 'Shiny Raichu (evento de HeartGold/SoulSilver)', 26, 4, ['HeartGold/SoulSilver'], 'O vídeo cita o Raichu shiny do evento de HeartGold/SoulSilver como obtenível via Mystery Gift (truque de DNS).', { acq: 'historical-distribution', gaps: ['Que o exemplar seja shiny e o método de DNS decorrem só do vídeo.'] });
vid('smeargle-freeze-shock-ice-burn', 'Smeargle com Freeze Shock e Ice Burn (Sketch)', 235, 5, ['Black 2/White 2'], 'Segundo o vídeo (março/2024), não havia forma legal de ter Pokémon com os golpes exclusivos de B2/W2 Freeze Shock e Ice Burn; o contorno é um Smeargle que usa Sketch em batalha dupla contra Kyurem.', { acq: 'trade-dependent', links: { move: 'freeze-shock' }, gaps: ['O vídeo é de 2024; a situação atual desses golpes não foi verificada.'] });
for (const [k, n, d] of [['koko', 'Tapu Koko', 785], ['lele', 'Tapu Lele', 786], ['bulu', 'Tapu Bulu', 787], ['fini', 'Tapu Fini', 788]])
  vid(`alola-${k}`, `${n} (guardião de Alola)`, d, 7, ['Sun/Moon', 'Ultra Sun/Ultra Moon'], 'O vídeo manda registrar todos os Guardian Deities de Alola e diz que alguns desafios de Gen 7 também podem ser cumpridos em outros jogos.');
for (const [k, n, d] of [['cosmog', 'Cosmog', 789], ['cosmoem', 'Cosmoem', 790], ['solgaleo', 'Solgaleo', 791], ['lunala', 'Lunala', 792], ['necrozma', 'Necrozma', 800]])
  vid(`alola-${k}`, `${n} originário de Alola`, d, 7, ['Sun/Moon', 'Ultra Sun/Ultra Moon'], `Desafio(s) do HOME "registrar ${n}" com origem Sun/Moon e/ou Ultra Sun/Ultra Moon; o vídeo descreve variantes por jogo, mas a transcrição está ambígua sobre qual jogo vale para cada espécie.`);
vid('pikachu-hat-qr', 'Pikachu com chapéu (QR Code)', 25, 7, ['Sun/Moon', 'Ultra Sun/Ultra Moon'], 'Desafio do HOME "registrar Pikachu com chapéu", obtido escaneando um QR Code de evento; o vídeo diz que os chapéus de gerações anteriores podem ser recuperados via Mystery Gift da era 3DS.', { acq: 'historical-distribution' });
vid('hidden-eevee', 'Eevee (desafio oculto, via Poké Transporter)', 133, 5, ['Black/White', 'Black 2/White 2'], 'Desafio oculto do HOME: registrar um Eevee trazido pelo Poké Transporter de um jogo de Gen 5.');
vid('hidden-litwick', 'Litwick (desafio oculto, via Poké Transporter)', 607, 5, ['Black/White', 'Black 2/White 2'], 'Desafio oculto do HOME: registrar um Litwick trazido pelo Poké Transporter de um jogo de Gen 5.');
vid('hidden-pulverizing-snorlax', 'Snorlax que usou Pulverizing Pancake (desafio oculto)', 143, 7, ['Sun/Moon'], 'Desafio oculto do HOME vinculado ao Munchlax de evento de Sun/Moon com Snorlium Z: o vídeo evoluiu o Munchlax, ensinou Giga Impact, usou o Z-Move e então moveu o Snorlax ao HOME.', { acq: 'historical-distribution', gaps: ['O próprio vídeo diz ter ouvido informações divergentes sobre como completar este desafio.'] });
for (const [k, n, d] of [['patrat', 'Patrat', 504], ['watchog', 'Watchog', 505], ['pansage', 'Pansage', 511], ['simisage', 'Simisage', 512], ['pansear', 'Pansear', 513], ['simisear', 'Simisear', 514], ['panpour', 'Panpour', 515], ['simipour', 'Simipour', 516]])
  vid(`no-switch-${k}`, `${n} (sem obtenção em jogos do Switch, segundo o vídeo)`, d, 5, ['Black/White', 'Black 2/White 2'], 'O vídeo lista a linha de Patrat e os "macacos elementais" como Pokémon que, em março/2024, não eram obtíveis em jogos do Switch (só no Pokémon GO).', { bank: 'unknown', bankNote: 'O vídeo não detalha o caminho de transferência.', gaps: ['Situação atual de obtenção nos jogos do Switch não verificada.'] });

entries.sort((a, b) => (a.category < b.category ? -1 : a.category > b.category ? 1 : a.id < b.id ? -1 : 1));
const ids = new Set();
for (const e of entries) { if (ids.has(e.id)) throw new Error(`id duplicado ${e.id}`); ids.add(e.id); }

const out = {
  manifest: {
    schemaVersion: 1, catalogVersion: 'sp-2026-12-18', consultedAt: AS_OF,
    coverageNote: 'Catálogo parcial priorizado pelo encerramento do Bank. Não cataloga todos os eventos existentes; Ribbons, Poké Balls em geral, Hidden Abilities e Pokémon sub-nivelados ficam fora desta versão. Dados Serebii/Altissimo são comunitários (grau documentado).',
  },
  categories: [
    { id: 'species-forms', label: 'Espécies e formas especiais', description: 'Espécies e formas com acesso restrito ao Bank ou a eventos.', defaultEnabled: true },
    { id: 'shiny-exclusive', label: 'Shiny exclusivos', description: 'Shiny que, em Switch, só existem por origem do 3DS (ou alternativas anunciadas).', defaultEnabled: true },
    { id: 'dex-registration', label: 'Registros especiais da Pokédex (QR Code)', description: 'Entradas shiny da Pokédex via QR Code de Gen 7 e sincronização pelo Bank. Não geram exemplar físico.', defaultEnabled: true },
    { id: 'ns-pokemon', label: "N's Pokémon (Black 2/White 2)", description: 'Pokémon de N com OT fixo.', defaultEnabled: true },
    { id: 'purified-orre', label: 'Pokémon purificados de Colosseum e XD', description: 'Shadow Pokémon de Orre purificados (não os Shadow do GO).', defaultEnabled: true },
    { id: 'event-distribution', label: 'Eventos e distribuições', description: 'Amostra priorizada pelo Bank; não é lista exaustiva de eventos.', defaultEnabled: true },
    { id: 'spinoff-gifts', label: 'Presentes de jogos paralelos, demos e acessórios', description: 'Ranger, Bonus Disc, Pokémon Channel, My Pokémon Ranch.', defaultEnabled: true },
    { id: 'jmashtv-checklist', label: 'Lista do vídeo JmashTV (Pokémon citados)', description: 'Pokémon nomeados no vídeo "100% Pokémon HOME: Everything To Do Before Pokémon Bank Shuts Down" (JmashTV, 2024). Fonte comunitária única; opcionais e fora do denominador.', defaultEnabled: true },
    { id: 'exclusive-combos', label: 'Combinações exclusivas', description: 'Espécie com Poké Ball, nome ou origem específicos.', defaultEnabled: true },
  ],
  entries,
};
const target = new URL('../../src/catalog/sp/special.json', import.meta.url);
mkdirSync(dirname(target.pathname.replace(/^\/([A-Za-z]:)/, '$1')), { recursive: true });
writeFileSync(target, JSON.stringify(out, null, 2) + '\n');
const counts = {};
for (const e of entries) counts[e.category] = (counts[e.category] ?? 0) + 1;
console.log(entries.length, counts);
