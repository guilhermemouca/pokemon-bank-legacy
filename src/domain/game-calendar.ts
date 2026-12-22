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


/**
 * Somente climas que mudam com a data. Black/White e Black 2/White 2 fixam o clima de cada dia do mês
 * (igual em qualquer ano); em HeartGold/SoulSilver chove no Lake of Rage todos os dias menos quarta.
 */
export type Sky = 'clear' | 'rain' | 'snow' | 'hail';
export const SKY_LABEL: Record<Sky, string> = { clear: 'Tempo limpo', rain: 'Chuva', snow: 'Neve', hail: 'Granizo' };
export const PLACES = [
  { id: 'driftveil', name: 'Driftveil City', area: 'Route 6 · Unova', games: 'Black · White · B2 · W2' },
  { id: 'mistralton', name: 'Mistralton City', area: 'Route 7 · Unova', games: 'Black · White · B2 · W2' },
  { id: 'rage', name: 'Lake of Rage', area: 'Johto', games: 'HeartGold · SoulSilver' },
] as const;
export type PlaceId = typeof PLACES[number]['id'];

const days = (spec: string) => new Set(spec.split(' ').flatMap((r) => { const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b! - a! + 1 }, (_, i) => a! + i); }));
/** Inverno (abril, agosto, dezembro): mesma tabela nas duas cidades. */
const WINTER: Record<number, { hail: Set<number>; snow: Set<number> }> = {
  3: { hail: days('1-4 9-10 13 19-20'), snow: days('11-12 14 18 21-24 28-30') },
  7: { hail: days('1-2 8-10 18-19'), snow: days('11-13 20-24 28-31') },
  11: { hail: days('1-3 8-9 18'), snow: days('4 10-14 19-24 28-31') },
};
const RAIN = {
  driftveil: { mild: days('4-5 12-13 20-21 28-29'), summer: new Set<number>() },
  mistralton: { mild: days('3-6 11-14 19-22 27-30'), summer: days('9-10 20-21') },
};

export function skyAt(place: PlaceId, date: Date): Sky {
  if (place === 'rage') return date.getDay() === 3 ? 'clear' : 'rain';
  const month = date.getMonth(), day = date.getDate(), winter = WINTER[month];
  if (winter) return winter.hail.has(day) ? 'hail' : winter.snow.has(day) ? 'snow' : 'clear';
  return RAIN[place][unovaSeason(month) === 'Verão' ? 'summer' : 'mild'].has(day) ? 'rain' : 'clear';
}

/** Hoje e os próximos dias. */
export const forecast = (place: PlaceId, now: Date, length = 5) => Array.from({ length }, (_, i) => {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
  return { date, sky: skyAt(place, date) };
});

/** Pokémon do dia: o mesmo durante toda a data, percorrendo a lista sem repetição próxima. */
export function dailyIndex(now: Date, total: number): number {
  const days = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return total ? (days * 397) % total : 0;
}
