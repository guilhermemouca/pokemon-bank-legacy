import { regionOfSpecies, type BoxEntry } from './boxes';
import { formRegionOf } from '../catalog/boxspec';
import { groupOf } from './origin-equivalence';

const groups = { kanto:'kanto-vc', johto:'johto-vc', hoenn:'hoenn-gen3', sinnoh:'sinnoh-gen4', unova:'unova-gen5', kalos:'kalos', alola:'alola', galar:'galar', hisui:'hisui', paldea:'paldea', unknown:'go' };
// Ancestrais da Pokédex nacional que já existiam em uma geração anterior.
// O teste percorre o índice inteiro e exige revisão de qualquer nova ramificação.
// Nunca volte da espécie a um bebê introduzido depois dela.
export const ANCESTOR: Readonly<Record<number, number>> = {
  169: 41, // zubat → crobat
  182: 43, // oddish → bellossom
  186: 60, // poliwag → politoed
  196: 133, // eevee → espeon
  197: 133, // eevee → umbreon
  199: 79, // slowpoke → slowking
  208: 95, // onix → steelix
  212: 123, // scyther → scizor
  230: 116, // horsea → kingdra
  233: 137, // porygon → porygon2
  242: 113, // chansey → blissey
  407: 315, // roselia → roserade
  424: 190, // aipom → ambipom
  429: 200, // misdreavus → mismagius
  430: 198, // murkrow → honchkrow
  461: 215, // sneasel → weavile
  462: 81, // magnemite → magnezone
  463: 108, // lickitung → lickilicky
  464: 111, // rhyhorn → rhyperior
  465: 114, // tangela → tangrowth
  466: 125, // electabuzz → electivire
  467: 126, // magmar → magmortar
  468: 175, // togepi → togekiss
  469: 193, // yanma → yanmega
  470: 133, // eevee → leafeon
  471: 133, // eevee → glaceon
  472: 207, // gligar → gliscor
  473: 220, // swinub → mamoswine
  474: 137, // porygon → porygon-z
  475: 280, // ralts → gallade
  476: 299, // nosepass → probopass
  477: 355, // duskull → dusknoir
  478: 361, // snorunt → froslass
  700: 133, // eevee → sylveon
  899: 234, // stantler → wyrdeer
  900: 123, // scyther → kleavor
  901: 216, // teddiursa → ursaluna
  979: 56, // mankey → annihilape
  981: 203, // girafarig → farigiraf
  982: 206, // dunsparce → dudunsparce
  983: 624, // pawniard → kingambit
  1011: 840, // applin → dipplin
  1018: 884, // duraludon → archaludon
  1019: 840, // applin → hydrapple
  866: 439, // Mime Jr. → Mr. Mime de Galar → Mr. Rime
};
// A chave distingue evoluir em outra região de precisar nascer na forma regional.
export const FORM_ANCESTOR: Readonly<Record<string,number>> = {
  'raichu/alola':25, 'exeggutor/alola':102, 'marowak/alola':104,
  'weezing/galar':109, 'mr-mime/galar':439,
  'typhlosion/hisui':155, 'samurott/hisui':501, 'lilligant/hisui':548,
  'braviary/hisui':627, 'sliggoo/hisui':704, 'goodra/hisui':704,
  'avalugg/hisui':712, 'decidueye/hisui':722,
  'dudunsparce/three-segment':206,
};
export const ancestorId = (e: BoxEntry) => e.kind === 'form' ? FORM_ANCESTOR[e.key] : ANCESTOR[e.speciesId];
export const introductionGroup = (e: BoxEntry) =>
  'group:' + groups[formRegionOf(e.speciesIdentifier, e.formKey) ?? regionOfSpecies(e.speciesId)];
/** Grupo mais antigo da linhagem compatível. Não altera declarações do usuário. */
export function dexTarget(e: BoxEntry): string {
  const k = e.key;
  if (k === 'greninja/battle-bond' || k === 'rockruff/own-tempo') return 'group:alola';
  if (e.formKey.endsWith('-cap')) return k === 'pikachu/world-cap' ? 'group:galar' : 'group:alola';

  if (k === 'gimmighoul/roaming') return 'group:go';
  if (k === 'unown/exclamation' || k === 'unown/question') return 'group:kanto-gba';
  if (e.speciesIdentifier === 'furfrou' && e.kind === 'form') return 'group:go';
  if (k === 'magearna/original') return 'group:home-gift';
  const ancestor = ancestorId(e);
  return ancestor ? 'group:' + groups[regionOfSpecies(ancestor)] : introductionGroup(e);
}

/** A linhagem não prova compatibilidade entre formas. */
export function candidateFits(e: BoxEntry, origin: string, path: string | null) {
  if (e.key === 'greninja/battle-bond') return !!path?.includes('greninja-battle-bond');
  if (path?.includes('greninja-battle-bond')) return false;
  const target = dexTarget(e);
  const region = formRegionOf(e.speciesIdentifier, e.formKey);
  if (e.kind === 'form' && !region && !ancestorId(e)) return false;
  if (e.key === 'ursaluna/bloodmoon') return false;
  const g = groupOf(origin);
  if (g.id === 'group:go') return true;
  const min = groupOf(target).generation;
  if (min && g.generation && g.generation < min) return false;
  if ([862,863,864,865,867,902,903,904,980].includes(e.speciesId)) return g.id === target || g.id === 'group:paldea';
  return !region || !!ancestorId(e) || g.id === target;
}
