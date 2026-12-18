import { regionOfSpecies, type BoxEntry } from './boxes';
import { formRegionOf } from '../catalog/boxspec';
import { groupOf } from './origin-equivalence';

const groups = { kanto:'kanto-vc', johto:'johto-vc', hoenn:'hoenn-gen3', sinnoh:'sinnoh-gen4', unova:'unova-gen5', kalos:'kalos', alola:'alola', galar:'galar', hisui:'hisui', paldea:'paldea', unknown:'go' };
/** Meta da coleção por estreia, independente da existência de encontro na tabela. */
export function dexTarget(e: BoxEntry): string {
  const k = e.key;
  if (k === 'greninja/battle-bond' || k === 'rockruff/own-tempo') return 'group:alola';
  if (e.formKey.endsWith('-cap')) return k === 'pikachu/world-cap' ? 'group:galar' : 'group:alola';
  if (e.formKey.endsWith('gigantamax-factor')) return e.speciesId === 809 ? 'group:go' : 'group:galar';
  if (k === 'gimmighoul/roaming') return 'group:go';
  if (k === 'unown/exclamation' || k === 'unown/question') return 'group:kanto-gba';
  if (e.speciesIdentifier === 'furfrou' && e.kind === 'form') return 'group:go';
  if (k === 'magearna/original') return 'group:home-gift';
  const region = formRegionOf(e.speciesIdentifier, e.formKey) ?? regionOfSpecies(e.speciesId);
  return 'group:' + groups[region];
}

/** A linhagem não prova compatibilidade entre formas. */
export function candidateFits(e: BoxEntry, origin: string, path: string | null) {
  if (e.key === 'greninja/battle-bond') return !!path?.includes('greninja-battle-bond');
  if (path?.includes('greninja-battle-bond')) return false;
  const target = dexTarget(e);
  const region = formRegionOf(e.speciesIdentifier, e.formKey);
  if (e.kind === 'form' && !region) return false;
  const g = groupOf(origin);
  if (g.id === 'group:go') return true;
  const min = groupOf(target).generation;
  if (min && g.generation && g.generation < min) return false;
  if ([980, 864, 862, 863, 865, 866, 867, 904, 902, 903].includes(e.speciesId) && g.id !== target) return g.id === 'group:paldea';
  return !region || g.id === target;
}
