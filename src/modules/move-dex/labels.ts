export const METHOD_LABEL: Record<number, string> = {
  1: 'Level-up', 2: 'Egg Move', 3: 'Move Tutor', 4: 'TM/HM/TR', 5: 'Stadium (Surfing Pikachu)', 6: 'Light Ball (ovo)', 7: 'Colosseum (purificação)', 8: 'XD (Shadow)',
  9: 'XD (purificação)', 10: 'Mudança de forma', 11: 'Zygarde Cube', 12: 'Treino (Champions)', 13: 'Move Reminder',
};
/** Como o Pokémon aprende, curto: "nível 12", "TM/HM/TR". */
export const learnText = (method: number, level: number | null) => (method === 1 ? (level ? `nível ${level}` : 'level-up') : METHOD_LABEL[method] ?? 'outro método');
export const STATUS_LABEL = { registered: 'Registrado', pending: 'Pendente', unassessed: 'Não avaliado' } as const;
export const GRADE_FILTER = [
  { id: 'documented', name: 'Documentado' }, { id: 'inferred', name: 'Hipótese' }, { id: 'unverified', name: 'Não verificado' },
] as const;
