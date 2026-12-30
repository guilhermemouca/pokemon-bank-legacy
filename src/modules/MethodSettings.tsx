import { titleCase } from '../domain/text';
import { EditionIcon } from '../ui/Edition';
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
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import Clock from '@react-spectrum/s2/icons/Clock';
import ListNumbered from '@react-spectrum/s2/icons/ListNumbered';
import Star from '@react-spectrum/s2/icons/Star';
import SwitchIcon from '@react-spectrum/s2/icons/Switch';
import ViewGrid from '@react-spectrum/s2/icons/ViewGrid';
import { useApp } from '../app/context';
import { SettingCard, SettingRow, SwitchRow } from './settings/parts';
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
const pretty = (id: string) => titleCase(id.replace(/^game:/, '').replace(/-vc$/, ' VC'));
const NEEDS_ACCESS = new Set(['parallel-game', 'app', 'accessory', 'service']);

/** Seção global "Métodos e recursos de obtenção" (D-023). Só preferências: não toca catálogo, progresso nem exemplares. */
export default function MethodSettings() {
  const { methodPrefs: p, setMethodPrefs } = useApp();
  const set = (patch: Partial<typeof p>) => setMethodPrefs((c) => ({ ...c, ...patch }));
  const shown = (m: MethodDef) => p.enabled[m.id] ?? !m.historical;
  const groups = useMemo(() => ORIGIN_GROUPS.filter((g) => g.id !== 'group:go'), []);

  return (
    <>
      <SettingCard title="Seus jogos">
      <Accordion isQuiet>
        <AccordionItem id="games">
          <AccordionItemTitle level={4}>{`Jogos principais e paralelos (${p.ownedGames.length} marcados)`}</AccordionItemTitle>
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
                        <Checkbox key={id} isSelected={p.ownedGames.includes(id)} onChange={(v) => set({ ownedGames: v ? [...p.ownedGames, id] : p.ownedGames.filter((x) => x !== id) })}><EditionIcon id={id} name={pretty(id)} />{pretty(id)}</Checkbox>
                      ))}
                    </div>
                  </div>
                );
              })}
              <p className={muted}>Não possuir um jogo não o torna impossível: apenas ajusta prioridade e filtros.</p>
            </div>
          </AccordionItemPanel>
        </AccordionItem>
      </Accordion>
      <SwitchRow icon={SwitchIcon} title="Posso realizar trocas" isSelected={p.canTrade} onChange={(v) => set({ canTrade: v })} />
      </SettingCard>
      <SettingCard title="O que aparece nas sugestões">
      <SwitchRow icon={Star} title="Priorizar o que eu tenho" text="Jogos e recursos marcados vêm primeiro." isSelected={p.prioritizeOwned} onChange={(v) => set({ prioritizeOwned: v })} />
      <SwitchRow icon={ViewGrid} title="Mostrar jogos que não tenho" isSelected={p.showUnowned} onChange={(v) => set({ showUnowned: v })} />
      <SwitchRow icon={CheckmarkCircle} title="Só o que dá para fazer agora" text="Esconde métodos que dependem de algo encerrado ou indisponível." isSelected={p.onlyExecutable} onChange={(v) => set({ onlyExecutable: v })} />
      <SwitchRow icon={Clock} title="Mostrar métodos encerrados" text="Distribuições e recursos históricos." isSelected={p.showHistorical} onChange={(v) => set({ showHistorical: v })} />
      <SettingRow icon={ListNumbered} title="Ordem do guia de obtenção">
              <Picker aria-label="Ordem do guia de obtenção" styles={style({ width: 240, maxWidth: 'full' })} selectedKey={p.sort} onSelectionChange={(k) => set({ sort: k as GuideSort })} items={SORTS}>
                {(o) => <PickerItem id={o.id}>{o.name}</PickerItem>}
              </Picker>
      </SettingRow>
      </SettingCard>
      <SettingCard title="Métodos por geração" text="Desativar um método só o oculta.">
      <Accordion isQuiet allowsMultipleExpanded>
        {SECTIONS.map((s) => {
          const list = METHODS.filter(s.test);
          return (
            <AccordionItem key={s.id} id={s.id}>
              <AccordionItemTitle level={4}>{`${s.title} (${list.filter(shown).length}/${list.length} exibidos)`}</AccordionItemTitle>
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
      </Accordion>
      </SettingCard>
      <SettingCard title="Regras da coleção">
      <Accordion isQuiet>
        <AccordionItem id="equivalences">
          <AccordionItemTitle level={4}>Equivalências de origem da coleção</AccordionItemTitle>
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
      </SettingCard>
    </>
  );
}
