import { describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { filterSaves, hallStats, memberFromPk, memberSpot, moveMember, newMember, newSave, readHallView, readSave, shownIds, sortSaves } from '../src/domain/hall';
import { levelFromExp, parsePk } from '../src/domain/pkfile';
import { openProgressDb } from '../src/progress/db';

/** Arquivo sintético no layout Gen VIII, sem cifra (bloco de equipe zerado nas sondas). */
function pk8(patch: (d: DataView) => void = () => {}) {
  const bytes = new Uint8Array(344);
  const d = new DataView(bytes.buffer);
  d.setUint16(0x08, 865, true); d.setUint16(0x0c, 12345, true); d.setUint16(0x0e, 7, true);
  d.setUint16(0x14, 80, true); d.setUint8(0x20, 3); d.setUint16(0x72, 364, true);
  [...'Lance'].forEach((c, i) => d.setUint16(0x58 + i * 2, c.charCodeAt(0), true));
  d.setUint32(0x8c, (31 | (1 << 5) | (2 << 10) | (3 << 15) | (4 << 20) | (5 << 25)) >>> 0, true);
  d.setUint8(0xde, 44); d.setUint8(0x124, 4); d.setUint8(0x148, 37);
  patch(d);
  return bytes;
}
/** Cifra um .pk3 como o jogo (ordem de blocos 0 quando PID é múltiplo de 24). */
function pk3() {
  const bytes = new Uint8Array(80);
  const d = new DataView(bytes.buffer);
  d.setUint32(0, 24 * 1000, true); d.setUint16(4, 100, true); d.setUint16(6, 200, true);
  d.setUint8(0x12, 2);
  bytes.set([0xbb, 0xbc, 0xbd, 0xff], 0x14);
  d.setUint16(0x20, 25, true);
  d.setUint32(0x24, 125, true);
  let sum = 0;
  for (let o = 32; o < 80; o += 2) sum = (sum + d.getUint16(o, true)) & 0xffff;
  d.setUint16(0x1c, sum, true);
  const key = (24 * 1000) ^ (100 | (200 << 16));
  for (let o = 32; o < 80; o += 4) d.setUint32(o, (d.getUint32(o, true) ^ key) >>> 0, true);
  return bytes;
}

describe('leitor de arquivos de Pokémon', () => {
  it('lê um .pk8 e converte para a ordem de atributos da interface', () => {
    const r = parsePk('a.pk8', pk8());
    expect(r.ok && r.data).toMatchObject({ species: 865, nickname: 'Lance', tid: 12345, sid: 7, nature: 3, abilityId: 80, moves: [364], level: 37, ball: 4, version: 44, ivs: [31, 1, 2, 4, 5, 3] });
  });
  it('decifra um .pk3 cifrado e calcula o nível pela experiência', () => {
    const r = parsePk('a.pk3', pk3());
    expect(r.ok && r.data).toMatchObject({ species: 25, ot: 'ABC', tid: 100, sid: 200, level: 5, nature: 24000 % 25 });
  });
  it('recusa extensão, tamanho e conteúdo inválidos', () => {
    expect(parsePk('a.sav', pk8()).ok).toBe(false);
    expect(parsePk('a.pk8', new Uint8Array(10)).ok).toBe(false);
    expect(parsePk('a.pk8', new Uint8Array(344)).ok).toBe(false);
  });
  it('usa as curvas de experiência nas pontas', () => {
    expect(levelFromExp(25, 1_000_000)).toBe(100);
    expect(levelFromExp(25, 0)).toBe(1);
    expect(levelFromExp(2000, 10)).toBeUndefined();
  });
});

describe('Hall da Fama', () => {
  const save = (id: string, gameId: string, fameDate: string, addedAt: string) => ({ ...newSave(id, addedAt, gameId), fameDate });
  const all = [save('a', 'sword', '2020-01-01', '2026-01-03'), save('b', 'red', '', '2026-01-02'), save('c', 'emerald', '2007-05-05', '2026-01-01'), save('d', 'red', '1999-01-01', '2026-01-04')];
  const ids = (s: { id: string }[]) => s.map((x) => x.id).join('');

  it('ordena por lançamento, data do Hall e inclusão; sem data vai ao fim', () => {
    expect(ids(sortSaves(all, 'release', false))).toBe('dbca');
    expect(ids(sortSaves(all, 'fame', false))).toBe('dcab');
    expect(ids(sortSaves(all, 'fame', true))).toBe('acdb');
    expect(ids(sortSaves(all, 'added', false))).toBe('cbad');
  });
  it('busca por apelido sem acento e conta a espécie uma vez por save', () => {
    const m = (id: string) => ({ ...newMember(id, ''), species: 6, nickname: 'Brasão' });
    const saves = [{ ...all[0]!, members: [m('1'), m('2')] }, { ...all[1]!, members: [m('3')] }, all[2]!];
    expect(ids(filterSaves(saves, 'brasao', () => 'Charizard'))).toBe('ab');
    expect(hallStats(saves)).toMatchObject({ members: 3, species: 1, favorite: { species: 6, times: 2 } });
  });
  it('mostra o ID de 6 dígitos a partir da Gen VII', () => {
    expect(shownIds({ format: 'pk8', tid: 12345, sid: 7, version: 44 })).toEqual({ trainerId: '471097', secretId: '0000' });
    expect(shownIds({ format: 'pk3', tid: 42, sid: 7, version: 3 })).toEqual({ trainerId: '00042', secretId: '00007' });
    const r = parsePk('a.pk8', pk8());
    expect(r.ok && memberFromPk(r.data, newMember('x', '')).level).toBe(37);
  });
  it('descarta registros inválidos sem perder o save', () => {
    expect(readSave({ title: 'sem id' })).toBeNull();
    expect(readSave({ id: 's', gameId: 'red', members: [{ id: 'm' }, { id: 'n', species: 1, moves: 'x' }] })?.members).toEqual([expect.objectContaining({ species: 1, moves: [] })]);
  });
  it('ordena à mão; save fora da ordem salva fica no fim', () => {
    expect(ids(sortSaves(all, 'manual', false, ['d', 'a', 'apagado']))).toBe('dacb');
    expect(ids(sortSaves(all, 'manual', true, ['d', 'a']))).toBe('bcad');
    expect(readHallView({ sort: 'manual', ids: ['a', 'a', 3] })).toEqual({ sort: 'manual', reverse: false, ids: ['a'] });
    expect(readHallView({ sort: 'xyz' })).toEqual({ sort: 'release', reverse: false, ids: [] });
  });
  it('muda a ordem do time e leva o Pokémon a outro save sem perder nem duplicar', () => {
    const m = (id: string) => newMember(id, '');
    const saves = [{ ...all[0]!, members: ['1', '2', '3'].map(m) }, { ...all[1]!, members: [m('4')] }, all[2]!];
    const team = (s: { members: { id: string }[] }) => ids(s.members);
    expect(moveMember(saves, '1', { list: 'a', near: '3', after: true }).map(team)).toEqual(['231']);
    expect(moveMember(saves, '3', { list: 'a', near: '1', after: false }).map(team)).toEqual(['312']);
    expect(moveMember(saves, '2', { list: 'b', near: '4', after: false }).map((s) => s.id + team(s))).toEqual(['b24', 'a13']);
    expect(moveMember(saves, '2', { list: 'c', after: false }).map((s) => s.id + team(s))).toEqual(['c2', 'a13']);
    expect(moveMember(saves, '2', { list: 'inexistente', after: false })).toEqual([]);
    expect(moveMember(saves, '9', { list: 'a', after: false })).toEqual([]);
  });
  it('desfaz a troca de save na posição original', () => {
    const saves = [{ ...all[0]!, members: ['1', '2', '3'].map((id) => newMember(id, '')) }, all[1]!];
    for (const id of ['1', '2', '3']) {
      const back = memberSpot(saves, id)!;
      const moved = moveMember(saves, id, { list: 'b', after: false });
      expect(ids(moveMember(moved, id, back)[0]!.members)).toBe('123');
    }
    expect(memberSpot(saves, '9')).toBeNull();
  });
  it('grava um registro por save em settings, junto do backup', async () => {
    const db = await openProgressDb(new IDBFactory());
    await db.setSetting('hall:a', all[0]);
    await db.setSetting('hallway', 1);
    expect(await db.listSettings('hall:')).toHaveLength(1);
    expect((await db.snapshot('x')).settings).toHaveProperty('hall:a');
    await db.removeSetting('hall:a');
    expect(await db.listSettings('hall:')).toHaveLength(0);
    db.close();
  });
});
