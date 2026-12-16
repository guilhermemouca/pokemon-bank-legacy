import type { Catalog } from '../schema';
import sources from './sources.json';
import games from './games.json';
import services from './services.json';
import species from './species.json';
import forms from './forms.json';
import abilities from './abilities.json';
import moves from './moves.json';
import methods from './methods.json';
import transferRules from './transfer-rules.json';
import ruleTemplates from './rule-templates.json';
import paths from './paths.json';
import registrationRules from './registration-rules.json';
import challenges from './challenges.json';
import actions from './actions.json';
import specials from './specials.json';

/**
 * Catálogo inicial de teste: pequeno, verificável, NÃO exaustivo. Entra como `unknown` e deve passar
 * por `validateCatalog` antes de qualquer uso. Será substituído por shards gerados por script (fase 4).
 */
export const seedCatalogRaw: unknown = {
  manifest: {
    schemaVersion: 1,
    catalogVersion: 'seed-0.1.0',
    note: 'Conjunto inicial de casos de referência; não representa o catálogo completo.',
  },
  sources, games, services, species, forms, abilities, moves, methods, transferRules, ruleTemplates, paths,
  registrationRules, challenges, actions, specials,
};
