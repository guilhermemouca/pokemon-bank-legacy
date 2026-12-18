import type { BoxEntry } from './boxes';

// Roteiro editorial. Cada chave indica um grupo para consulta, nunca uma captura ou transferência comprovada.
const notes: Record<number, string> = {
  144:'Seafoam Islands',145:'Power Plant',146:'Victory Road',150:'Cerulean Cave após a Liga',
  151:'hoenn-gen3|Emerald japonês • Old Sea Map obtido em evento antigo → Faraway Island. O Mew de VC aceito pelo Transporter tem OT fixo.\nsinnoh-bdsp|Floaroma Town • fale com a senhora com um save de Let’s Go no console.\npaldea|Get Your Mew • presente com OT do jogador, distribuição de 2023 encerrada.',
  243:'Liberte as feras na Burned Tower e siga os encontros itinerantes.',244:'Liberte as feras na Burned Tower e rastreie Entei em Johto.',245:'Crystal • Tin Tower após receber a Clear Bell. Em Gold e Silver é itinerante.',
  249:'Whirl Islands • Silver Wing.',250:'Tin Tower • Rainbow Wing.',251:'Crystal VC • após a Liga, obtenha a GS Ball em Goldenrod e leve a Kurt. Volte ao santuário de Ilex Forest.',
  377:'Desert Ruins • abra as câmaras em Sealed Chamber.',378:'Island Cave • resolva a Sealed Chamber.',379:'Ancient Tomb • resolva a Sealed Chamber.',
  380:'Sapphire • itinerante após a Liga. Emerald • escolha vermelho na TV.',381:'Ruby • itinerante após a Liga. Emerald • escolha azul na TV.',
  382:'Sapphire • Cave of Origin. Emerald • Marine Cave após a Liga.',383:'Ruby • Cave of Origin. Emerald • Terra Cave após a Liga.',384:'Sky Pillar • suba até o topo.',
  385:'sinnoh-bdsp|Floaroma Town • fale com o senhor com um save de Sword ou Shield. O Jirachi de WISHMKR tem OT fixo.',
  386:'kanto-gba|FireRed ou LeafGreen • AuroraTicket histórico, Birth Island.\nhoenn-gen3|Emerald • AuroraTicket histórico, Birth Island.\nhoenn-gen6|Omega Ruby ou Alpha Sapphire • capture no fim do Delta Episode.',
  480:'Lake Acuity • caverna central.',481:'Lake Verity • interaja na caverna e rastreie em Sinnoh.',482:'Lake Valor • caverna central.',483:'Diamond • Spear Pillar.',484:'Pearl • Spear Pillar.',485:'Stark Mountain • retorne depois da missão de Buck.',486:'Snowpoint Temple • leve Regirock, Regice e Registeel.',487:'Diamond ou Pearl • Turnback Cave. Platinum • Distortion World.',488:'Fullmoon Island • depois rastreie em Sinnoh.',
  489:'Ovo de Manaphy com Ditto na creche. Choque no seu jogo.',490:'Pokémon Ranger • envie o ovo da missão para um jogo compatível de Sinnoh e choque. Requer ovo ainda disponível.\nhisui|Legends: Arceus • pedido 66, The Sea’s Legend.',
  491:'sinnoh-gen4|Platinum • Member Card histórico, Newmoon Island.\nhisui|Legends: Arceus • pedido 93, com save de BDSP.',
  492:'sinnoh-gen4|Platinum • Oak’s Letter histórico, Flower Paradise.\nhisui|Legends: Arceus • pedido 92, com save de Sword ou Shield.',
  493:'sinnoh-bdsp|Conclua as missões principais de Legends: Arceus. Em BDSP, após a Liga e a National Dex, pegue a Azure Flute e vá ao Spear Pillar.\nhisui|Legends: Arceus • missão 27, após capturar as espécies exigidas.',
  494:'Black ou White • Liberty Pass histórico, Liberty Garden.',
  638:'Mistralton Cave • Guidance Chamber.',639:'Victory Road • Trial Chamber depois de Cobalion.',640:'Pinwheel Forest • Rumination Field depois de Cobalion.',
  641:'Black • tempestade na Route 7, depois itinerante.',642:'White • tempestade na Route 7, depois itinerante.',643:'Black • castelo de N.',644:'White • castelo de N.',645:'Abundant Shrine • leve Tornadus e Thundurus, com o nativo do seu jogo.',646:'Giant Chasm • após a Liga.',
  647:'galar|Crown Tundra • capture os três Espadachins, leve-os e faça curry na ilha em Ballimere Lake.',
  648:'paldea|The Indigo Disk • redemoinho de folhas no Coastal Biome. Gire no local e use o filtro sépia da câmera.',
  649:'go|GO • pesquisas ou raids de disponibilidade variável. Confira o OT do HOME antes de transferir.',
  716:'X • base da Team Flare em Geosenge.',717:'Y • base da Team Flare em Geosenge.',718:'X ou Y • Terminus Cave após a Liga.',
  719:'go|GO • pesquisa especial de Diancie, conforme a conta.\nlumiose|Legends: Z-A • obtenha a Diancite e visite o Looker Bureau.',
  720:'go|GO • pesquisa de Hoopa, conforme a conta e a forma transferível.\nlumiose|Legends: Z-A • Mega Dimension, missão The Djinn Unbound no Hotel Z.',
  721:'go|GO • confira a pesquisa de Volcanion e a permissão de envio na conta.\nlumiose|Legends: Z-A • Mega Dimension, missão Volcanion Unleashed no laboratório.',
  772:'Sun ou Moon • presente de Gladion na Aether Paradise após a Liga.',773:'Evolua Type: Null com amizade alta.',785:'Ruins of Conflict • após a Liga.',786:'Ruins of Life • após a Liga.',787:'Ruins of Abundance • após a Liga.',788:'Ruins of Hope • após a Liga.',
  789:'Leve o lendário da sua versão ao mundo inverso e visite o lago do astro oposto.',790:'Evolua Cosmog no nível 43.',791:'Sun • Altar of the Sunne ou evolua Cosmoem no nível 53.',792:'Moon • Altar of the Moone ou evolua Cosmoem no nível 53.',800:'Ten Carat Hill • termine as missões das Ultra Beasts.',
  801:'Sun, Moon, Ultra Sun ou Ultra Moon • após a Liga, leia o QR regional de Magearna e receba na loja de antiguidades de Hau’oli.\nlumiose|Legends: Z-A • Mega Dimension, missão Restarting Magearna.',
  802:'go|GO • pesquisa de Marshadow, conforme a conta. Confira o OT do HOME.\nlumiose|Legends: Z-A • Mega Dimension, missão The Stealthy Shadow.',
  807:'lumiose|Legends: Z-A • Mega Dimension, missão Raging Lightning. Derrote Mega Zeraora e capture-o.',
  808:'GO • abra a Mystery Box e capture. Para OT do jogo, use o GO Park de Let’s Go e recapture.',809:'GO • evolua Meltan com 400 doces e envie. Também pode recapturar no GO Park.',
  888:'Sword • Slumbering Weald no pós-jogo.',889:'Shield • Slumbering Weald no pós-jogo.',890:'Energy Plant • captura na história.',891:'Isle of Armor • conclua as provas do Master Dojo.',892:'Isle of Armor • leve Kubfu à torre do estilo escolhido.',
  893:'go|GO • pesquisa especial de Zarude, conforme a conta. Verifique se o envio está liberado.',
  894:'Crown Tundra • Split-Decision Ruins, padrão elétrico. Exclui Regidrago no mesmo save.',895:'Crown Tundra • Split-Decision Ruins, padrão dragão. Exclui Regieleki no mesmo save.',
  896:'Crown Tundra • plante no solo nevado e separe de Calyrex com Reins of Unity.',897:'Crown Tundra • plante no cemitério e separe de Calyrex com Reins of Unity.',898:'Crown Tundra • Crown Shrine. Separe a montaria antes de enviar.',
  905:'Legends: Arceus • pedido 94, Scarlet Bog após pesquisar os outros três gênios.',
  1001:'Retire as oito estacas roxas e abra Grasswither Shrine.',1002:'Retire as oito estacas amarelas e abra Icerend Shrine.',1003:'Retire as oito estacas verdes e abra Groundblight Shrine.',1004:'Retire as oito estacas azuis e abra Firescourge Shrine.',
  1007:'Scarlet • capture o segundo exemplar no fundo da Área Zero após os créditos.',1008:'Violet • capture o segundo exemplar no fundo da Área Zero após os créditos.',
  1014:'The Teal Mask • volte a Paradise Barrens após a história.',1015:'The Teal Mask • volte a Wistful Fields após a história.',1016:'The Teal Mask • volte a Fellhorn Gorge após a história.',1017:'The Teal Mask • Dreaded Den na história.',1024:'The Indigo Disk • conclusão da expedição à Área Zero.',1025:'Epilogue • obtenha Mythical Pecha Berry e inicie Mochi Mayhem em Mossui Town após os pré-requisitos.',
};
export function ownOtNotes(e: BoxEntry, target: string) {
  let note = notes[e.speciesId];
  if (e.speciesId === 386 && e.kind === 'form') note += '\nhoenn-gen6|Altere a forma no meteorito do laboratório de Professor Cozmo, em Fallarbor Town.';
  if (e.key === 'greninja/battle-bond') note = 'Demo de Sun e Moon → Sun ou Moon → Bank → HOME. OT fixo Ash, sem reprodução. A transformação em batalha não ocupa outra posição.';
  if (e.key === 'magearna/original') note = 'Presente de Pokémon HOME pela National Dex até Eternatus. Confira o OT no exemplar recebido.';
  if (e.key === 'urshifu/rapid-strike') note = 'Isle of Armor • conclua a Torre das Águas com Kubfu.';
  if (e.speciesId === 1011 || e.speciesId === 1019) note = 'Transfira Applin de Galar para Scarlet/Violet e use Syrupy Apple.' + (e.speciesId === 1019 ? ' Ensine Dragon Cheer a Dipplin e suba um nível.' : '');
  if (e.speciesId === 1018) note = 'Transfira Duraludon de Galar para Scarlet/Violet e use Metal Alloy.';
  if (e.key === 'wyrdeer') note = 'Em Legends: Arceus, use Psyshield Bash em estilo ágil 20 vezes com Stantler.';
  if (e.key === 'kleavor') note = 'Em Legends: Arceus, use Black Augurite em Scyther.';
  if (e.key === 'ursaluna') note = 'Em Legends: Arceus, use Peat Block em Ursaring na lua cheia.';
  if (e.key === 'mr-mime/galar' || e.key === 'mr-rime') note = 'Leve Mime Jr. a Sword/Shield. Suba um nível com Mimic para evoluir em Mr. Mime de Galar.' + (e.key === 'mr-rime' ? ' Evolua a partir do nível 42.' : '');
  if (e.formKey === 'hisui' && [157,503,549,628,705,706,713,724].includes(e.speciesId)) note = 'Leve a pré-evolução compatível a Legends: Arceus pelo HOME e evolua em Hisui.' + ([705,706].includes(e.speciesId) ? ' Comece com Goomy. Sliggoo de Kalos não serve.' : '');
  if (e.formKey === 'galar' && [144,145,146].includes(e.speciesId)) note = 'Crown Tundra • ative a cena em Dyna Tree Hill e persiga a ave em ' + ({144:'Crown Tundra',145:'Wild Area',146:'Isle of Armor'}[e.speciesId as 144|145|146]) + '.';
  if (e.key === 'zarude/dada') note = 'Dada Zarude • distribuição histórica com OT fixo. Não herda a pesquisa do Zarude comum.';
  if (e.key === 'enamorus/therian') note = 'Complete o pedido 94 em Hisui, depois use Reveal Glass para mudar a forma.';
  if (e.speciesId === 718 && e.kind === 'form') note = 'Alola • use o Reassembly Unit na Route 16. Confira a porcentagem e a habilidade após a montagem.';
  if (e.key === 'gimmighoul/roaming') note = 'GO • use o Coin Bag e envie o exemplar ao HOME.';
  if (e.speciesId === 980) note = 'Evolua Wooper de Paldea no nível 20. Wooper de Johto evolui para Quagsire.';
  if ([438,439,440].includes(e.speciesId)) note = 'Sinnoh • reproduza ' + ({438:'Sudowoodo com Rock Incense',439:'Mr. Mime com Odd Incense',440:'Chansey ou Blissey com Luck Incense'}[e.speciesId as 438|439|440]) + ' com Ditto e choque o ovo no seu jogo.';
  return (note ?? '').split('\n').filter(Boolean).map(line => {
    const [id, method] = line.split('|');
    return { group: method ? 'group:' + id : target, method: method ?? line };
  });
}
