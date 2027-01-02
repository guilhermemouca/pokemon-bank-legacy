import type { AbilityBankClass, AbilityRoute, RouteMethod } from '../../domain/abilitydex';
export { STATUS_LABEL } from '../move-dex/labels';
export const ROUTE_BANK_LABEL: Record<AbilityRoute['bank'], string> = { none: 'Sem o Bank', 'bank-required': 'Via Bank', unknown: 'Bank desconhecido' };
/** Como conseguir a habilidade, curto. */
export const HOW_LABEL: Partial<Record<RouteMethod, string>> = {
  capture: 'habilidade comum', 'capture-legacy': 'habilidade comum', patch: 'Ability Patch', 'max-raid': 'Max Raid Battles', 'hidden-legacy': 'Hidden Ability', 'fused-form': 'forma específica',
};
export const BANK_BADGE: Record<AbilityBankClass, 'negative' | 'notice' | 'positive' | 'neutral'> = {
  'bank-documented': 'negative', 'bank-inferred': 'notice', switch: 'positive', historical: 'neutral', unknown: 'neutral',
};
export { titleCase as pretty } from '../../domain/text';
