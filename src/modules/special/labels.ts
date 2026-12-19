import type { SpCategory, SpStatus } from '../../catalog/sp';
export { STATUS_LABEL } from '../move-dex/labels';
export const STATUS_BADGE: Record<SpStatus, 'positive' | 'neutral' | 'informative' | 'notice'> = { available: 'positive', ended: 'neutral', announced: 'informative', unverified: 'notice' };
export const CATEGORY_ORDER: SpCategory[] = ['species-forms', 'shiny-exclusive', 'dex-registration', 'ns-pokemon', 'purified-orre', 'event-distribution', 'spinoff-gifts', 'jmashtv-checklist', 'exclusive-combos'];
export const QR_LABEL = { 'functional-documented': 'QR Code funcional documentado', 'theoretical-no-known-code': 'Teórico: sem código funcional conhecido' } as const;
export const OT_LABEL = { any: 'OT livre (não exige OT próprio)', fixed: 'OT fixo característico (preservar)', unknown: 'OT não documentado' } as const;
