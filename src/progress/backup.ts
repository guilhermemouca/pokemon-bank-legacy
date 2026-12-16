import { validate } from '../schema/core';
import { progressSchema, type Progress } from './schema';
import { SCHEMA_VERSION } from './db';

/** Backup = classe A apenas (DATA_SCHEMA §7): progresso + configurações. Nunca catálogo, cache ou sprites. */
export const BACKUP_APP = 'pokemon-bank-legacy';
export interface Backup {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  catalogVersion: string;
  exportedAt: string;
  data: Progress;
  settings: Record<string, unknown>;
}

export const makeBackup = (progress: Progress, settings: Record<string, unknown>, now = new Date()): Backup => ({
  app: BACKUP_APP,
  schemaVersion: progress.meta.schemaVersion,
  catalogVersion: progress.meta.catalogVersion,
  exportedAt: now.toISOString(),
  data: progress,
  settings,
});

export type ParsedBackup = { ok: true; backup: Backup; summary: { goals: number; exportedAt: string; schemaVersion: number } } | { ok: false; error: string };

/** Valida arquivo ANTES de qualquer gravação: formato, versão e esquema. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }
  const b = raw as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.app !== BACKUP_APP) return { ok: false, error: 'O arquivo não é um backup do Pokémon Bank Legacy.' };
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: `Versão de esquema ${String(b.schemaVersion)} não suportada (esta versão lê até ${SCHEMA_VERSION}). Atualize o aplicativo.` };
  }
  const r = validate(progressSchema, b.data);
  if (!r.ok) return { ok: false, error: `Dados inválidos no backup: ${r.issues.slice(0, 3).map((i) => `${i.path}: ${i.message}`).join('; ')}` };
  const settings = b.settings && typeof b.settings === 'object' && !Array.isArray(b.settings) ? (b.settings as Record<string, unknown>) : {};
  return {
    ok: true,
    backup: { app: BACKUP_APP, schemaVersion: b.schemaVersion, catalogVersion: String(b.catalogVersion ?? ''), exportedAt: String(b.exportedAt ?? ''), data: { ...r.value, meta: { ...r.value.meta, schemaVersion: SCHEMA_VERSION } }, settings },
    summary: { goals: r.value.goals.length, exportedAt: String(b.exportedAt ?? ''), schemaVersion: b.schemaVersion },
  };
}
