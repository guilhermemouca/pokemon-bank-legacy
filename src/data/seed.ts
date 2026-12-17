import { seedCatalogRaw } from '../catalog/seed';
import { allRules } from '../catalog/templates';
import type { Catalog, Game, ObtainPath, Service, Source, TransferRule } from '../catalog/schema';

/**
 * Visão do catálogo complementar (semente) para a interface. O conteúdo é validado pelos testes
 * (`validateCatalog`); aqui só é indexado. NÃO é catálogo completo.
 */
const catalog = seedCatalogRaw as Catalog;
export const games = new Map<string, Game>(catalog.games.map((g) => [g.id, g]));
export const sources = new Map<string, Source>(catalog.sources.map((s) => [s.id, s]));
export const services = new Map<string, Service>(catalog.services.map((s) => [s.id, s]));
export const paths = new Map<string, ObtainPath>(catalog.paths.map((p) => [p.id, p]));
export const rules = new Map<string, TransferRule>(allRules(catalog).map((r) => [r.id, r]));
export const catalogVersion = catalog.manifest.catalogVersion;
export const actions = new Map(catalog.actions.map((a) => [a.id, a]));

/** Registrabilidade declarada no catálogo complementar por identificador PokéAPI (só valores conhecidos; ausente = desconhecido). */
export const moveRegistrable = new Map<string, boolean>(
  catalog.moves.flatMap((m) => (m.pokeapi?.name && !('missing' in m.registrable) ? [[m.pokeapi.name, m.registrable.value] as [string, boolean]] : [])),
);
