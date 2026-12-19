import base from './challenges.json';
import supplement from './supplement.json';
import inGame from './ingame.json';

// Factual targets and pairs from https://www.serebii.net/pokemonhome/challenges.shtml
// English descriptions are identifiers, not verified UI strings. Wonder Box appears twice.
const evidence = { grade: 'documented', sources: ['src:serebii-home-challenges'], verifiedAt: '2026-12-18' };
const sections = ['pokemon', 'trade', 'others', 'legacy'];
export const fullCatalog = {
  manifest: { ...base.manifest, catalogVersion: 'hc-0.2.0', consultedAt: evidence.verifiedAt,
    coverageNote: 'English task descriptions cover the Pokémon, Trade, Others and Legacy lists on Serebii. Zekrom (Black/White) is retained separately as unverified.' },
  challenges: [
    ...base.challenges.map(c => ({ ...c, label: c.taskText })),
    ...supplement.map(({ id, label: work, section, category, targets }) => {
      // Texto exibido no jogo (gravação de tela do usuário, 2026-12-19) quando conhecido; senão o rótulo de trabalho (Serebii).
      const label = (inGame as Record<string, string>)[id] ?? work;
      return ({
      id, label, section, category, taskText: label, officialName: { missing: true },
      evidence, status: { value: section === 'legacy' ? 'legacy' : 'active', evidence },
      requirement: { kind: 'unverified', text: 'Manual confirmation in Pokémon HOME.' },
      levels: targets.map((target, i) => ({ tier: i + 1, target })),
    });}),
  ].sort((a,b) => sections.indexOf(a.section) - sections.indexOf(b.section) || a.label.localeCompare(b.label, 'en')),
};
