/** Condições de encontro da PokéAPI em português curto. O que não tem tradução certa aparece com o nome original. */
const fixed: Record<string, string> = {
  'swarm-yes': 'Com surto', 'swarm-no': 'Sem surto', 'time-morning': 'Manhã', 'time-day': 'Dia', 'time-night': 'Noite',
  'radar-on': 'Com Poké Radar', 'radar-off': 'Sem Poké Radar', 'slot2-none': 'Sem cartucho de GBA',
  'radio-off': 'Rádio desligado', 'radio-hoenn': 'Rádio: Hoenn Sound', 'radio-sinnoh': 'Rádio: Sinnoh Sound',
  'season-spring': 'Primavera', 'season-summer': 'Verão', 'season-autumn': 'Outono', 'season-winter': 'Inverno',
  'weekday-sunday': 'Domingo', 'weekday-monday': 'Segunda-feira', 'weekday-tuesday': 'Terça-feira', 'weekday-wednesday': 'Quarta-feira',
  'weekday-thursday': 'Quinta-feira', 'weekday-friday': 'Sexta-feira', 'weekday-saturday': 'Sábado',
  'weather-normal': 'Tempo limpo', 'weather-overcast': 'Nublado', 'weather-raining': 'Chuva', 'weather-thunderstorm': 'Tempestade', 'weather-snowing': 'Neve',
  'weather-snowstorm': 'Nevasca', 'weather-sandstorm': 'Tempestade de areia', 'weather-intense-sun': 'Sol forte', 'weather-fog': 'Neblina',
  'story-progress-before-national-dex': 'Antes da National Dex', 'story-progress-national-dex': 'Depois da National Dex',
  'story-progress-before-hall-of-fame': 'Antes de vencer a Liga', 'story-progress-hall-of-fame': 'Depois de vencer a Liga',
  'great-marsh-daily-slot-none': 'Sem contar o Pokémon do dia', 'other-virtual-console': 'Só no Virtual Console',
  'headbutt-tree-common': 'Árvore comum', 'headbutt-tree-rare': 'Árvore rara', 'headbutt-tree-secret': 'Árvore secreta',
  'bug-catching-contest-yes': 'No Bug-Catching Contest', 'bug-catching-contest-no': 'Fora do Bug-Catching Contest',
  'johto-safari-blocks-inactive': 'Sem blocos no Safari', 'trade-any-pokemon': 'Em troca de qualquer Pokémon',
};
const title = (s: string) => s.split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');
const GBA: Record<string, string> = { firered: 'FireRed', leafgreen: 'LeafGreen', ruby: 'Ruby', sapphire: 'Sapphire', emerald: 'Emerald' };
const rules: [RegExp, (...m: string[]) => string][] = [
  [/^slot2-(.+)$/, (g) => `Com ${GBA[g!] ?? title(g!)} no slot de GBA`],
  [/^starter-(.+)$/, (p) => `Se o inicial foi ${title(p!)}`],
  [/^item-(.+)$/, (i) => `Com ${title(i!)}`],
  [/^coins-(\d+)$/, (n) => `${n} moedas`],
  [/^trade-(.+)$/, (p) => `Em troca de ${title(p!)}`],
  [/^great-marsh-daily-slot-(\d+)-of-32$/, (n) => `Só quando é o Pokémon do dia (${n} de 32)`],
  [/^honey-tree-group-([abc])$/, (g) => `Grupo ${g!.toUpperCase()} da árvore de mel`],
  [/^friend-safari-slot-(\d)$/, (n) => `Friend Safari, vaga ${n}`],
  [/^johto-safari-blocks-(\w+)-min-(\d+)$/, (k, n) => `Safari com ${n} ou mais blocos ${title(k!)}`],
  [/^max-den-rating-(\d)-star$/, (n) => (n === '1' ? 'Toca de 1 estrela' : `Toca de ${n} estrelas`)],
  [/^alolan-diglett-found-(\d+)$/, (n) => `Com ${n} Diglett de Alola achados`],
  [/^save-data-from-lets-go-(.+)$/, (g) => `Com save de Let’s Go, ${title(g!)}!`],
];
/** Aceita o identificador (`radar-off`) ou o nome já formatado (`Radar Off`). */
export function conditionText(condition: string): string {
  const id = condition.toLowerCase().replace(/\s+/g, '-');
  if (fixed[id]) return fixed[id];
  for (const [re, text] of rules) { const m = re.exec(id); if (m) return text(...m.slice(1) as string[]); }
  return condition;
}

const lower = (s: string) => s[0]!.toLowerCase() + s.slice(1);
const either = (list: readonly string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ou ${list.at(-1)}`);
/** Linhas que só mudam na condição viram uma: "Com Ruby ou Sapphire no slot de GBA". Nunca soma chances. */
export function joinConditions(list: readonly string[]): string {
  const unique = [...new Set(list)];
  if (unique.some((x) => !x)) return ''; // uma das linhas não exige nada
  const games: string[] = [], rest: string[] = [];
  for (const x of unique) { const m = /^Com (\S+) no slot de GBA$/.exec(x); if (m) games.push(m[1]!); else rest.push(x); }
  const all = [...(games.length ? [`Com ${either(games)} no slot de GBA`] : []), ...rest];
  return either(all.map((x, i) => (i ? lower(x) : x)));
}

/** Encontros iguais em método e chance, com as condições reunidas. A ordem original é mantida. */
export function mergeEncounters<T extends { method: string; chance: number | null; rest: string }>(rows: readonly T[]): { method: string; chance: number | null; rest: string }[] {
  const groups = new Map<string, T[]>();
  for (const r of rows) { const k = `${r.method}|${r.chance}|${r.rest && !r.rest.includes(' · ') ? '*' : r.rest}`; groups.set(k, [...(groups.get(k) ?? []), r]); }
  return [...groups.values()].map((g) => ({ method: g[0]!.method, chance: g[0]!.chance, rest: joinConditions(g.map((r) => r.rest)) }));
}

/** "Azalea Town · Area" diz o mesmo que "Azalea Town"; andares vêm como no jogo: 2F, B1F. */
export const placeName = (location: string, area: string) => (!area || area === 'Area' ? location : `${location} · ${area.replace(/\bb?\d+f\b/gi, (x) => x.toUpperCase())}`);
