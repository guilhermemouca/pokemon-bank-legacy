/**
 * Fatos dos jogos usados nos widgets da Visão geral: eventos por dia da semana, climas de rotas e estações de Unova.
 * Fontes: serebii.net (ribbons, eventos diários de Gold/Silver e HeartGold/SoulSilver, estações, Pokéarth) e PokéBase (climas de rotas).
 * A data é a do aparelho, como o relógio do console nos jogos.
 */
export const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

/** Fita do dia (índice 0 = domingo): Julia em Sunyshore City; nos remakes de Johto, o irmão da semana. */
const RIBBONS: [name: string, johto: string][] = [
  ['Smile Ribbon', 'Sunny, Route 37'], ['Alert Ribbon', 'Monica, Route 40'], ['Shock Ribbon', 'Tuscany, Route 29'],
  ['Downcast Ribbon', 'Wesley, Lake of Rage'], ['Careless Ribbon', 'Arthur, Route 36'], ['Relax Ribbon', 'Frieda, Route 32'],
  ['Snooze Ribbon', 'Santos, Blackthorn City'],
];
export const ribbonOfDay = (day: number) => { const [name, johto] = RIBBONS[day]!; return { name, johto }; };

export interface GameEvent { id: string; days: number[]; title: string; where: string; games: string; sprite?: number; note?: string }
const JOHTO = 'HeartGold · SoulSilver';
export const EVENTS: GameEvent[] = [
  { id: 'lapras', days: [5], title: 'Lapras aparece', where: 'Union Cave', games: JOHTO, sprite: 131 },
  { id: 'bug', days: [2, 4, 6], title: 'Bug-Catching Contest', where: 'National Park', games: JOHTO, sprite: 123 },
  { id: 'clefairy', days: [1], title: 'Dança das Clefairy', where: 'Mt. Moon, das 20h às 23h59', games: JOHTO, sprite: 35, note: 'Rende uma Moon Stone.' },
  { id: 'rival', days: [1, 3], title: 'Revanche com o rival', where: 'Indigo Plateau', games: JOHTO },
  { id: 'hair-old', days: [2, 4, 6], title: 'Irmão mais velho corta o cabelo', where: 'Goldenrod Underground', games: JOHTO },
  { id: 'hair-young', days: [0, 3, 5], title: 'Irmão mais novo corta o cabelo', where: 'Goldenrod Underground', games: JOHTO },
  { id: 'herb', days: [0, 6], title: 'Herb Shop aberta', where: 'Goldenrod Underground', games: JOHTO },
  { id: 'bargain', days: [1], title: 'Bargain Shop pela manhã', where: 'Goldenrod Underground', games: JOHTO },
  { id: 'hoenn-sound', days: [3], title: 'Hoenn Sound no rádio', where: 'Pokégear', games: JOHTO },
  { id: 'sinnoh-sound', days: [4], title: 'Sinnoh Sound no rádio', where: 'Pokégear', games: JOHTO },
];
export const eventsOfDay = (day: number) => EVENTS.filter((e) => e.days.includes(day));

export const SEASONS = ['Primavera', 'Verão', 'Outono', 'Inverno'] as const;
/** Black/White e Black 2/White 2: cada mês é uma estação (janeiro = primavera), em ciclo de quatro. */
export const unovaSeason = (month: number) => SEASONS[month % 4]!;

/** Períodos de HeartGold/SoulSilver. */
export const johtoPeriod = (hour: number) => (hour >= 4 && hour < 10 ? 'Manhã' : hour >= 10 && hour < 20 ? 'Dia' : 'Noite');

export type Sky = 'rain' | 'snow' | 'sand' | 'ash' | 'fog' | 'clear';
export interface WeatherSpot { id: string; region: string; place: string; games: string; sky: Sky; label: string; rule: string; sprite: number; formKey?: string }
/** Castform nas formas de sol, chuva e neve. */
const RAINY = 10014, SNOWY = 10015;
export function weatherSpots(now: Date): WeatherSpot[] {
  const day = now.getDay(), season = unovaSeason(now.getMonth());
  const winter = season === 'Inverno';
  const form = ([undefined, 'summer', 'autumn', 'winter'] as const)[SEASONS.indexOf(season)];
  return [
    { id: 'rage', region: 'Johto', place: 'Lake of Rage', games: JOHTO.replace(' · ', ' e '), ...(day === 3
      ? { sky: 'clear' as const, label: 'Água baixa', rule: 'Às quartas o nível do lago cai', sprite: 129 }
      : { sky: 'rain' as const, label: 'Chuva frequente', rule: 'Na quarta o nível do lago cai', sprite: 130 }) },
    { id: 'r111', region: 'Hoenn', place: 'Route 111', games: 'Ruby a Alpha Sapphire', sky: 'sand', label: 'Tempestade de areia', rule: 'Permanente no deserto', sprite: 328 },
    { id: 'r113', region: 'Hoenn', place: 'Route 113', games: 'Ruby a Alpha Sapphire', sky: 'ash', label: 'Cinzas vulcânicas', rule: 'Permanente', sprite: 327 },
    { id: 'r119', region: 'Hoenn', place: 'Route 119', games: 'Ruby a Alpha Sapphire', sky: 'rain', label: 'Chuva frequente', rule: 'Na maior parte dos dias', sprite: RAINY },
    { id: 'r210', region: 'Sinnoh', place: 'Route 210 (norte)', games: 'Diamond a Platinum', sky: 'fog', label: 'Neblina', rule: 'Permanente', sprite: 54 },
    { id: 'r212', region: 'Sinnoh', place: 'Route 212 (sul)', games: 'Diamond a Platinum', sky: 'rain', label: 'Chuva', rule: 'Permanente', sprite: RAINY },
    { id: 'r217', region: 'Sinnoh', place: 'Route 216 e 217', games: 'Diamond a Platinum', sky: 'snow', label: 'Nevasca', rule: 'Permanente', sprite: SNOWY },
    { id: 'r228', region: 'Sinnoh', place: 'Route 228', games: 'Diamond a Platinum', sky: 'sand', label: 'Tempestade de areia', rule: 'Permanente', sprite: 449 },
    { id: 'unova', region: 'Unova', place: 'Route 6 e 7', games: 'Black a White 2', sky: winter ? 'snow' : 'clear', label: winter ? 'Inverno com neve' : `${season}, sem neve`, rule: 'A estação muda todo mês', sprite: 585, formKey: form },
  ];
}

/** Pokémon do dia: o mesmo durante toda a data, percorrendo a lista sem repetição próxima. */
export function dailyIndex(now: Date, total: number): number {
  const days = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return total ? (days * 397) % total : 0;
}
