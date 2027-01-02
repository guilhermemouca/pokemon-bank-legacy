import type { RouteId } from '../app/routes';
import { plural } from './text';

/** Auxiliares do site: Brigette (anfitriã do Pokémon Bank nos jogos) em todas as telas e Professor Willow na do Pokémon GO. */
export type GuideId = 'brigette' | 'willow';
export interface Guide {
  id: GuideId; name: string; role: string; art: string;
  /** Centro do rosto no sprite de 80 px, para o recorte do retrato. */
  face: readonly [x: number, y: number];
}
const art = (name: string) => `https://play.pokemonshowdown.com/sprites/trainers/${name}.png`;
export const GUIDES: Record<GuideId, Guide> = {
  brigette: { id: 'brigette', name: 'Brigette', role: 'Sua auxiliar no PokéBridge', art: art('brigette'), face: [37, 17] },
  willow: { id: 'willow', name: 'Professor Willow', role: 'Seu auxiliar no Pokémon GO', art: art('willow'), face: [38, 16] },
};
export const guideOf = (route: RouteId): Guide => GUIDES[route === 'go-living-dex' ? 'willow' : 'brigette'];

export interface Action { label: string; href: string }
export interface Message { title: string; text: string; actions: Action[] }
export interface Tip { text: string; action?: Action; /** Só faz sentido com mouse e teclado, ou só com toque. */ only?: 'desktop' | 'mobile' }

const METHODS: Action = { label: 'Escolher jogos', href: '#/settings?section=methods' };
const BACKUP: Action = { label: 'Abrir backup', href: '#/settings?section=backup' };
const MISSING: Action = { label: 'Ver faltantes', href: '#/origin-living-dex?missing=all' };
const PLANNER: Action = { label: 'Abrir o Capture Planner', href: '#/capture-planner' };

export const TIPS: Record<RouteId, Tip[]> = {
  overview: [
    { text: 'Em “Personalizar cartões”, no fim da página, você escolhe o que aparece aqui e em que ordem.' },
    { text: 'Ctrl + K busca telas, Pokémon, movimentos e habilidades de qualquer lugar.', only: 'desktop' },
    { text: 'O botão Menu mostra todas as telas. Segure uma delas para mudar a ordem.', only: 'mobile' },
  ],
  'origin-living-dex': [
    { text: 'Use o círculo para marcar que você tem o Pokémon. Abra o Pokémon para ver o jogo, o local e o caminho até o HOME.' },
    { text: 'Vai jogar agora? A visualização “Por área” organiza as capturas por local.' },
    { text: 'As teclas [ e ] passam para a entrada anterior ou a próxima.', only: 'desktop' },
  ],
  'home-challenges': [
    { text: 'Marcar um desafio na lista conclui todos os níveis dele. Abra os detalhes para marcar um nível de cada vez.' },
    { text: '“Por jogo” mostra quantos níveis citam cada jogo e quantos ainda faltam.' },
  ],
  'move-dex': [
    { text: '“Combos” mostra quais Pokémon resolvem vários movimentos e habilidades que faltam de uma vez.' },
    { text: 'Digite o nome de um Pokémon na busca para incluir os movimentos que ele aprende.' },
    { text: 'Movimentos “fora da contagem” aparecem na lista, mas não mudam o seu progresso.' },
  ],
  'ability-dex': [
    { text: 'Abra uma habilidade para ver os Pokémon mais fáceis de obter com ela, no geral ou por jogo.' },
    { text: 'Digite o nome de um Pokémon na busca para achar as habilidades dele.' },
    { text: 'Habilidades “fora da contagem” aparecem na lista, mas não mudam o seu progresso.' },
  ],
  'special-pokemon': [
    { text: 'Escolha um jogo para ver só os objetivos dele, ou troque para “Por categoria”.' },
    { text: '“Só até o Bank fechar” indica o que precisa passar pelo Pokémon Bank antes do encerramento.' },
  ],
  'hall-of-fame': [
    { text: 'Crie um save por jornada e envie os arquivos dos Pokémon. Eles são lidos só neste aparelho.' },
    { text: 'Toque em um Pokémon do time para corrigir os dados ou marcar o MVP.' },
  ],
  'go-living-dex': [
    { text: '“Copiar busca” gera um texto com o que falta. Cole na busca do Pokémon GO para filtrar a sua coleção.' },
    { text: 'Abra uma espécie para ver como conseguir: reides, ovos, pesquisas, eventos ou evolução.' },
    { text: 'Nem toda espécie pode ir do GO para o HOME. Essas ficam em “Bloqueados”.' },
  ],
  'capture-planner': [
    { text: 'O plano usa o que você marcou como pendente nas coleções. Dá para incluir o que ainda não foi avaliado em “Configurar plano”.' },
    { text: 'Informe os jogos que você tem para filtrar as sugestões.', action: METHODS },
  ],
  profile: [{ text: 'Cadastre um treinador por jogo para o guia de cada Pokémon mostrar o OT certo.' }],
  settings: [
    { text: 'O progresso fica neste navegador. Exporte um backup de vez em quando.', action: BACKUP },
    { text: 'Vai ficar sem internet? “Baixar tudo” guarda telas, catálogos e imagens no aparelho.', action: { label: 'Abrir uso offline', href: '#/settings?section=offline' } },
    { text: 'Você escolhe os dois atalhos da barra inferior em “Interface e navegação”.' },
  ],
  about: [{ text: 'Achou um dado errado? “Relatar um problema”, no fim da página, abre o formulário.' }],
  changelog: [{ text: 'As cinco versões mais recentes aparecem primeiro. O botão no fim mostra as anteriores.' }],
};
export const tipsFor = (route: RouteId, touch: boolean) => TIPS[route].filter((t) => !t.only || t.only === (touch ? 'mobile' : 'desktop'));

export interface HomeState { nickname?: string | undefined; obtained: number; backupDue: boolean; /** Milissegundos até o encerramento do Bank. */ left: number }
/** Recado da Visão geral: primeiro o que protege o progresso, depois o prazo do Bank. */
export function homeMessage({ nickname, obtained, backupDue, left }: HomeState): Message {
  const title = nickname?.trim() ? `Oi, ${nickname.trim()}!` : 'Oi! Que bom ver você.';
  if (backupDue) return { title, text: 'Está na hora de guardar um backup. Seu progresso fica só neste navegador, e o arquivo protege tudo o que você já marcou.', actions: [BACKUP, MISSING] };
  const have = obtained ? `Você já tem ${plural(obtained, 'objetivo obtido', 'objetivos obtidos')} na Origin Living Dex. ` : '';
  if (left <= 0) return { title, text: `${have}O Pokémon Bank já encerrou, mas ainda dá para capturar e levar muita coisa ao HOME.`, actions: [PLANNER, MISSING] };
  const days = Math.floor(left / 86_400_000);
  const time = days < 1 ? 'O Pokémon Bank encerra em menos de 24 horas' : `${days === 1 ? 'Falta' : 'Faltam'} ${plural(days, 'dia', 'dias')} para o Pokémon Bank encerrar`;
  return { title, text: `${have}${time}. Comece pelo que precisa passar por ele.`, actions: [PLANNER, MISSING] };
}

export interface GoState { available: number; missing: number; now: number; soon: number }
/** Recado do Willow; `null` sem dados do GO (a tela já explica como atualizar). */
export function goMessage({ available, missing, now, soon }: GoState): string | null {
  if (!available) return null;
  if (!missing) return 'Excelente trabalho! Tudo o que pode ir do GO para o HOME já foi enviado.';
  const later = soon ? plural(soon, 'chega em breve', 'chegam em breve') : '';
  if (now) return `${plural(now, 'espécie que falta para você está disponível agora', 'espécies que faltam para você estão disponíveis agora')}${later ? ` e ${later}` : ''}.`;
  return later ? `Nada do que falta está disponível agora, mas ${later}.` : 'Nada do que falta está em reides, ovos, pesquisas ou eventos agora.';
}
