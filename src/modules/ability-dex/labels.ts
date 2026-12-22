import type { AbilityBankClass, AbilityRoute } from '../../domain/abilitydex';
export { STATUS_LABEL } from '../move-dex/labels';
export const ROUTE_BANK_LABEL: Record<AbilityRoute['bank'], string> = { none: 'Sem o Bank', 'bank-required': 'Via Bank', unknown: 'Bank desconhecido' };
export const BANK_BADGE: Record<AbilityBankClass, 'negative' | 'notice' | 'positive' | 'neutral'> = {
  'bank-documented': 'negative', 'bank-inferred': 'notice', switch: 'positive', historical: 'neutral', unknown: 'neutral',
};
export { titleCase as pretty } from '../../domain/text';
