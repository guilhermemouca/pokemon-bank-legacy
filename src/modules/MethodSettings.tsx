import { useMemo } from 'react';
import { Accordion, AccordionItem, AccordionItemTitle, AccordionItemPanel } from '@react-spectrum/s2/Accordion';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Badge } from '@react-spectrum/s2/Badge';
import { Checkbox } from '@react-spectrum/s2/Checkbox';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Switch } from '@react-spectrum/s2/Switch';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { METHODS, type MethodDef } from '../catalog/acquisition-methods';
import { CUSTOM_EQUIVALENCES, ORIGIN_GROUPS } from '../domain/origin-equivalence';
import { useApp } from '../app/context';
import { isExecutableNow, setMany } from '../progress/method-visibility';
import type { GuideSort } from '../progress/method-prefs';

const col = style({ display: 'flex', flexDirection: 'column', gap: 8 });
const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 });
const small = style({ font: 'body-sm', margin: 0 });
const muted = style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 });

const SORTS: { id: GuideSort; name: string }[] = [
  { id: 'direct', name: 'Obtenção direta primeiro' }, { id: 'chance', name: 'Maior chance de aparição' }, { id: 'steps', name: 'Menos etapas' },
  { id: 'owned', name: 'Jogos e recursos possuídos' }, { id: 'bank', name: 'Menor dependência do Bank' }, { id: 'effort', name: 'Menor esforço (só com dados; hoje = etapas)' },
];
const SECTIONS: { id: string; title: string; test: (m: MethodDef) => boolean }[] = [
  { id: 'g12', title: 'Gerações I e II', test: (m) => m.generation === 1 || m.generation === 2 },
  { id: 'g3', title: 'Geração III', test: (m) => m.generation === 3 },
  { id: 'g4', title: 'Geração IV', test: (m) => m.generation === 4 },
  { id: 'g5', title: 'Geração V', test: (m) => m.generation === 5 },
  { id: 'g6', title: 'Geração VI', test: (m) => m.generation === 6 },
  { id: 'g7', title: 'Geração VII', test: (m) => m.generation === 7 },
  { id: 'other', title: 'Transversais (GO, evolução, reprodução, trocas, eventos)', test: (m) => m.generation === null },
];
/** Jogos possuídos: ids `game:` (Virtual Console com `-vc`), por grupo de origem. */
const gameIdsOf = (members: readonly string[]) => members.filter((m) => !m.includes(' ')).map((m) => `game:${m.endsWith(':vc') ? `${m.slice(0, -3)}-vc` : m}`);
const pretty = (id: string) => id.replace(/^game:/, '').replace(/-vc$/, ' VC').split('-').map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w)).join(' ');
const NEEDS_ACCESS = new Set(['parallel-game', 'app', 'accessory', 'service']);

/** Seção global "Métodos e recursos de obtenção" (D-023). Só preferências: não toca catálogo, progresso nem exemplares. */
export default function MethodSettings() {
  const { methodPrefs: p, setMethodPrefs } = useApp();
  const set = (patch: Partial<typeof p>) => setMethodPrefs((c) => ({ ...c, ...patch }));
  const shown = (m: MethodDef) => p.enabled[m.id] ?? !m.historical;
  const groups = useMemo(() => ORIGIN_GROUPS.filter((g) => g.id !== 'group:go'), []);

  return (
    <section aria-labelledby="st-methods" className={col}>
      <h2 id="st-methods" className={style({ font: 'heading', margin: 0 })}>Métodos e recursos de obtenção</h2>
      <p className={muted}>
        Preferências globais (reutilizáveis nos demais módulos), salvas neste navegador e incluídas nos backups. Desativar um método só muda a exibição:
        não apaga catálogo, progresso nem exemplares, e não altera a origem efetiva dos Pokémon.
      </p>
      <Accordion>
        <AccordionItem id="display">
          <AccordionItemTitle>Exibição e ordenação</AccordionItemTitle>
          <AccordionItemPanel>
            <div className={col}>
              <Switch isSelected={p.showHistorical} onChange={(v) => set({ showHistorical: v })}>Exibir métodos históricos (encerrados)</Switch>
              <Switch isSelected={p.onlyExecutable} onChange={(v) => set({ onlyExecutable: v })}>Somente métodos atualmente executáveis</Switch>
              <Switch isSelected={p.showUnowned} onChange={(v) => set({ showUnowned: v })}>Exibir métodos de jogos que não possuo</Switch>
              <Switch isSelected={p.prioritizeOwned} onChange={(v) => set({ prioritizeOwned: v })}>Priorizar jogos e recursos possuídos</Switch>
              <Switch isSelected={p.canTrade} onChange={(v) => set({ canTrade: v })}>Posso realizar trocas</Switch>
              <Picker label="Ordenação do guia de obtenção" selectedKey={p.sort} onSelectionChange={(k) => set({ sort: k as GuideSort })} items={SORTS}>
                {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
              </Picker>
            </div>
          </AccordionItemPanel>
        </AccordionItem>
        <AccordionItem id="games">
          <AccordionItemTitle>Jogos principais e paralelos que possuo</AccordionItemTitle>
          <AccordionItemPanel>
            <div className={col}>
              {groups.map((g) => {
                const ids = gameIdsOf(g.members);
                const on = ids.filter((i) => p.ownedGames.includes(i));
                return (
                  <div key={g.id} className={col}>
                    <div className={row}>
                      <strong className={small}>{g.label}</strong>
                      <ActionButton size="S" isQuiet onPress={() => set({ ownedGames: on.length === ids.length ? p.ownedGames.filter((i) => !ids.includes(i)) : [...new Set([...p.ownedGames, ...ids])] })}>
                        {on.length === ids.length ? 'Limpar grupo' : 'Marcar grupo'}
                      </ActionButton>
                    </div>
                    <div className={row}>
                      {ids.map((id) => (
                        <Checkbox key={id} isSelected={p.ownedGames.includes(id)} onChange={(v) => set({ ownedGames: v ? [...p.ownedGames, id] : p.ownedGames.filter((x) => x !== id) })}>{pretty(id)}</Checkbox>
                      ))}
                    </div>
                  </div>
                );
              })}
              <p className={muted}>Não possuir um jogo não o torna impossível: apenas ajusta prioridade e filtros.</p>
            </div>
          </AccordionItemPanel>
        </AccordionItem>
        {SECTIONS.map((s) => {
          const list = METHODS.filter(s.test);
          return (
            <AccordionItem key={s.id} id={s.id}>
              <AccordionItemTitle>{`${s.title} (${list.filter(shown).length}/${list.length} exibidos)`}</AccordionItemTitle>
              <AccordionItemPanel>
                <div className={col}>
                  <div className={row}>
                    <ActionButton size="S" onPress={() => setMethodPrefs((c) => setMany(c, list.map((m) => m.id), true))}>Exibir todos</ActionButton>
                    <ActionButton size="S" onPress={() => setMethodPrefs((c) => setMany(c, list.map((m) => m.id), false))}>Ocultar todos</ActionButton>
                  </div>
                  {list.map((m) => (
                    <div key={m.id} className={col}>
                      <div className={row}>
                        <Checkbox isSelected={shown(m)} onChange={(v) => setMethodPrefs((c) => setMany(c, [m.id], v))}>{m.name}</Checkbox>
                        {m.historical && <Badge variant="gray" fillStyle="subtle">Histórico</Badge>}
                        {m.availability === 'ended' && <Badge variant="negative" fillStyle="subtle">Encerrado</Badge>}
                        {!isExecutableNow(m) && m.availability !== 'ended' && <Badge variant="gray" fillStyle="subtle">Não executável agora</Badge>}
                        {m.bankDependency === 'required' && <Badge variant="notice" fillStyle="subtle">Depende do Bank</Badge>}
                        {NEEDS_ACCESS.has(m.group) && (
                          <Checkbox isSelected={p.access[m.id] === true} onChange={(v) => set({ access: { ...p.access, [m.id]: v } })}>Tenho acesso</Checkbox>
                        )}
                      </div>
                      <p className={muted}>{m.availabilityNote}{m.evidence.grade === 'unverified' ? ' · Detalhes não verificados.' : ''}</p>
                    </div>
                  ))}
                </div>
              </AccordionItemPanel>
            </AccordionItem>
          );
        })}
        <AccordionItem id="equivalences">
          <AccordionItemTitle>Equivalências de origem da coleção</AccordionItemTitle>
          <AccordionItemPanel>
            <div className={col}>
              {CUSTOM_EQUIVALENCES.map((e) => (
                <div key={e.id} className={col}>
                  <Switch isSelected={p.equivalences.enabled.includes(e.id)} onChange={(v) => set({ equivalences: { ...p.equivalences, enabled: v ? [...p.equivalences.enabled, e.id] : p.equivalences.enabled.filter((x) => x !== e.id) } })}>{e.label}</Switch>
                  <p className={muted}>{e.description}</p>
                </div>
              ))}
              <Switch isSelected={p.equivalences.includeGifts} onChange={(v) => set({ equivalences: { ...p.equivalences, includeGifts: v } })}>Incluir presentes e distribuições com jogo de origem específico</Switch>
              <p className={muted}>Ex.: Ho-Oh de Mt. Battle e Jirachi dos discos especiais são tratados à parte. Equivalências não alteram os dados do exemplar nem os requisitos oficiais de HOME Challenges.</p>
            </div>
          </AccordionItemPanel>
        </AccordionItem>
      </Accordion>
    </section>
  );
}
