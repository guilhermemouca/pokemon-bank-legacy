import type { Completion, Continuity, Lifecycle } from '../../domain/challenges';

export const SECTION_LABEL: Record<string, string> = { pokemon: 'Pokémon', trade: 'Troca', others: 'Outros', legacy: 'Legacy' };
export const CATEGORY_LABEL: Record<string, string> = {
  'bank-action': 'Ação no Bank', 'transporter-origin': 'Via Poké Transporter', 'register-origin': 'Registrar de um jogo', 'register-set': 'Registrar conjunto',
  'deposit-origin': 'Depositar de um jogo', 'dex-completion': 'Completar Pokédex', 'collection-count': 'Coleção / contagem', 'transfer-action': 'Transferência entre jogos', other: 'Outros',
};
export const LIFECYCLE_LABEL: Record<Lifecycle, string> = { active: 'Ativo', legacy: 'Legacy', hidden: 'Oculto', unavailable: 'Indisponível', unverified: 'Não verificado' };
export const LIFECYCLE_HELP: Record<Lifecycle, string> = {
  active: 'Listado no app segundo a fonte.',
  legacy: 'Removido da lista do app se não concluído, mas segue concluível ao cumprir a tarefa (Serebii). Não é impossível.',
  hidden: 'Oculto sem confirmação de disponibilidade. Oculto não significa impossível.',
  unavailable: 'Indisponível segundo a fonte.',
  unverified: 'Status no app não verificado.',
};
export const COMPLETION_LABEL: Record<Completion, string> = { pending: 'Pendente', partial: 'Parcial', completed: 'Concluído (confirmado)' };
export const CONTINUITY_LABEL: Record<Continuity, string> = {
  'direct-bank-action': 'Exige o Bank diretamente', 'existing-specimens': 'Concluível com exemplares já transferidos', independent: 'Sem Bank', unknown: 'Dependência não determinada',
};
