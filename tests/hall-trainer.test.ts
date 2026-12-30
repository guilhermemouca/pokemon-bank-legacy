import { describe, expect, it } from 'vitest';
import { HALL_GAMES, newSave, readSave } from '../src/domain/hall';
import { changeGame, linkTrainer, profilesForGame, suggestTrainer, unlinkTrainer, withTrainer } from '../src/domain/hall-trainer';
import { gameOptions, type TrainerProfile } from '../src/progress/trainer-profiles';

/** Perfis sintéticos. */
const p = (id: string, games: string[], trainerId?: string): TrainerProfile => ({ id, name: id.toUpperCase(), games, ...(trainerId ? { trainerId } : {}) });
const red = p('r', ['game:red'], '12345'), vc = p('v', ['game:red-vc']), any = p('t', []), za = p('z', ['game:legends-za']);
const all = [any, red, vc, za];
const ids = (l: TrainerProfile[]) => l.map((x) => x.id).join('');

describe('Treinador do Perfil no save', () => {
  it('todo jogo do Hall tem treinador correspondente no Perfil', () => {
    const profiles = gameOptions.map((g) => p(g.id, [g.id]));
    for (const g of HALL_GAMES) expect(profilesForGame(profiles, g.id).length, g.id).toBeGreaterThan(0);
  });
  it('oferece os do jogo antes dos que valem para todos', () => {
    expect(ids(profilesForGame(all, 'red'))).toBe('rvt');
    expect(ids(profilesForGame(all, 'legendsza'))).toBe('zt');
    expect(ids(profilesForGame(all, 'gold'))).toBe('t');
    expect(ids(profilesForGame([p('g', ['group:za'])], 'gold'))).toBe('');
    expect(profilesForGame(all, 'other')).toHaveLength(4);
  });
  it('mostra os dados atuais do Perfil e guarda a cópia se ele for removido', () => {
    const save = linkTrainer({ ...newSave('s', ''), secretId: '7' }, red);
    expect(save).toMatchObject({ profileId: 'r', trainer: 'R', trainerId: '12345', secretId: '7' });
    expect(withTrainer(save, [{ ...red, name: 'Ash' }]).trainer).toBe('Ash');
    expect(withTrainer(save, [])).toBe(save);
    expect(linkTrainer({ ...newSave('s', ''), trainerId: '9' }, vc).trainerId).toBe('9');
    expect(unlinkTrainer(save)).toMatchObject({ profileId: undefined, trainer: 'R' });
  });
  it('sugere só quando há um único treinador do jogo e nada preenchido', () => {
    expect(suggestTrainer(newSave('s', ''), [any, red]).profileId).toBe('r');
    expect(suggestTrainer(newSave('s', ''), all).profileId).toBeUndefined();
    expect(suggestTrainer({ ...newSave('s', ''), trainer: 'Eu' }, [red]).profileId).toBeUndefined();
    expect(suggestTrainer(newSave('s', '', 'gold'), [any, red]).profileId).toBeUndefined();
  });
  it('trocar o jogo solta o treinador de outro jogo e preserva o digitado', () => {
    expect(changeGame(linkTrainer(newSave('s', ''), red), 'gold', all)).toMatchObject({ gameId: 'gold', profileId: undefined, trainer: '' });
    expect(changeGame(linkTrainer(newSave('s', ''), any), 'gold', all)).toMatchObject({ profileId: 't', trainer: 'T' });
    expect(changeGame({ ...newSave('s', ''), trainer: 'Eu' }, 'gold', all).trainer).toBe('Eu');
  });
  it('o vínculo é lido de volta do armazenamento', () => {
    expect(readSave({ ...newSave('s', ''), profileId: 'r' })?.profileId).toBe('r');
    expect(readSave({ ...newSave('s', ''), profileId: 3 })?.profileId).toBeUndefined();
  });
});
