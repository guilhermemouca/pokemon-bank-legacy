import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import type { RegistryStore } from '../progress/registry-store';
import { toggleCompletion } from '../progress/row-completion';
import { ToastQueue } from '../app/toasts';
import { undoable } from '../ui/undoable';
import { EmptyState } from '../ui/Collection';
import { matchParts, rangeOf } from '../domain/list-range';
import { num } from '../domain/text';
import './toggle-list.css';
import { contextActions } from '../ui/context-menu';

type Entry = { id: string; name: string; keys: string[]; group?: string; extra?: string; /** Dados do item, em uma linha discreta abaixo do nome. */ facts?: string; /** Não entra no progresso da coleção. */ outside?: boolean; /** Etiqueta antes dos dados, ex.: o tipo do movimento. */ tag?: ReactNode; /** Ilustração do item, antes do nome. */ art?: ReactNode; /** Detalhe visual no fim da linha, ex.: capas dos jogos. */ aside?: ReactNode; suggested?: boolean };
type Props = {
  label: string; entries: Entry[]; store: RegistryStore; missing: boolean;
  selected: ReadonlySet<string>; select: (ids: Set<string>) => void; details: (id: string) => void;
  /** Palavra do registro neste módulo, ex.: "Registrado". */
  done: string;
  /** Modo de seleção: o toque escolhe em vez de marcar. */
  picking: boolean;
  clear: () => void;
  /** O nome abre os detalhes e só a caixa marca: para listas em que saber como obter vem antes de marcar. */
  opens?: boolean;
  /** Símbolo de cada grupo, ao lado do título. */
  groupArt?: (title: string) => ReactNode;
  /** Largura reservada à ilustração. */
  artSize?: 'one' | 'two';
  /** Busca em uso, para destacar o trecho encontrado. */
  query?: string;
  /** Item aberto no guia. */
  current?: string | null;
  /** Resultados da mesma busca que os filtros escondem. */
  hidden?: { count: number; show: () => void } | undefined;
};
/** Linha de cima ou de baixo, no item mais próximo na horizontal. */
function besideRow(all: HTMLElement[], from: HTMLElement, dir: 1 | -1) {
  const here = from.getBoundingClientRect();
  let best: HTMLElement | undefined, row: number | undefined;
  for (let i = all.indexOf(from) + dir; all[i]; i += dir) {
    const box = all[i]!.getBoundingClientRect();
    if (dir * (box.top - here.top) < 4) continue;
    if (row !== undefined && Math.abs(box.top - row) > 4) break;
    row ??= box.top;
    if (!best || Math.abs(box.left - here.left) < Math.abs(best.getBoundingClientRect().left - here.left)) best = all[i];
  }
  return best;
}
function Name({ name, query }: { name: string; query: string }) {
  const parts = matchParts(name, query);
  return parts ? <>{parts[0]}<mark>{parts[1]}</mark>{parts[2]}</> : <>{name}</>;
}
export function ToggleList({label, entries, store, missing, selected, select, details, done, picking, clear, opens = false, groupArt, artSize = 'one', query = '', current = null, hidden}: Props) {
  const root = useRef<HTMLElement>(null);
  /** Último item escolhido: início do intervalo com Shift. */
  const anchor = useRef<string | null>(null);
  useEffect(() => {
    if (current) root.current?.querySelector(`[data-id="${CSS.escape(current)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [current]);
  const target = missing ? 'pending' : 'registered';
  const quick = (name: string, keys: string[]) => {
    if (toggleCompletion(store, keys, target).length) ToastQueue.negative('Falha ao atualizar o registro.');
    else undoable(store, `${name}: marcação atualizada.`);
  };
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const title = entry.group ?? '';
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title)!.push(entry);
  }
  const order = [...groups.values()].flatMap((items) => items.map((x) => x.id));
  const pick = (id: string, range: boolean) => {
    const ids = new Set(selected);
    if (range) rangeOf(order, anchor.current, id).forEach((x) => ids.add(x));
    else if (!ids.delete(id)) ids.add(id);
    anchor.current = id;
    select(ids);
  };
  const onKeyDown = (ev: KeyboardEvent<HTMLElement>) => {
    const from = ev.target as HTMLElement;
    // Na lista em que o nome abre os detalhes, as setas seguem na coluna em que se está: caixas ou nomes.
    const kind = from.matches('.pbl-box') ? '.pbl-box' : '.pbl-check';
    if (!from.matches(kind) || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    const all = [...ev.currentTarget.querySelectorAll<HTMLElement>(kind)];
    const at = all.indexOf(from);
    const next = ev.key === 'ArrowRight' ? all[at + 1] : ev.key === 'ArrowLeft' ? all[at - 1] : ev.key === 'ArrowDown' ? besideRow(all, from, 1)
      : ev.key === 'ArrowUp' ? besideRow(all, from, -1) : ev.key === 'Home' ? all[0] : ev.key === 'End' ? all.at(-1) : undefined;
    if (next) { ev.preventDefault(); next.focus(); }
  };
  const titles = [...groups.keys()].filter(Boolean);
  const jump = (title: string) => {
    const head = [...(root.current?.querySelectorAll<HTMLElement>('h2') ?? [])].find((h) => h.dataset.title === title);
    head?.parentElement?.scrollIntoView({ block: 'start' });
    head?.focus({ preventScroll: true });
  };
  return <section ref={root} className="pbl-checks" aria-label={label} data-missing={missing} onKeyDown={onKeyDown}>
    {!entries.length && (hidden?.count
      ? <EmptyState title="Nenhum resultado com estes filtros" onClear={clear} action={<Button variant="accent" onPress={hidden.show}>{`Ver ${num(hidden.count)} sem os filtros`}</Button>}>{`A busca “${query.trim()}” tem resultados que os filtros escondem.`}</EmptyState>
      : <EmptyState title="Nenhum resultado" onClear={clear}>Nada corresponde à busca e aos filtros.</EmptyState>)}
    {titles.length > 1 && <nav className="pbl-jump" aria-label="Ir para o grupo">{titles.map((t) => <ActionButton key={t} size="S" aria-label={`Ir para ${t}`} onPress={() => jump(t)}><span lang="en">{t}</span></ActionButton>)}</nav>}
    {[...groups].map(([title, items]) => <div key={title}>
      {title && <h2 tabIndex={-1} data-title={title}>{groupArt?.(title)}<span lang="en">{title}</span> <small>{`${num(items.filter((x) => x.keys.every((k) => store.statusOf(k) === 'registered')).length)} de ${num(items.length)}`}</small></h2>}
      <div className="pbl-check-grid" data-long={!!title} data-art={artSize}>
        {items.map(({id,name,keys,extra,facts,tag,art,aside,suggested,outside}) => {
          const count = keys.filter(k => store.statusOf(k) === target).length;
          const active = count === keys.length;
          const mixed = count > 0 && !active;
          const menu = contextActions(name, () => [
            { id: 'toggle', label: active ? 'Desmarcar' : missing ? 'Marcar como pendente' : `Marcar como ${done.toLowerCase()}`, run: () => quick(name, keys) },
            { id: 'details', label: 'Ver detalhes', run: () => details(id) },
            { id: 'select', label: selected.has(id) ? 'Tirar da seleção' : 'Selecionar', run: () => pick(id, false) },
          ]);
          const box = <span className="pbl-check-icon" aria-hidden="true">{mixed ? '−' : active ? '✓' : ''}</span>;
          const body = <>
            {art && <span className="pbl-art" aria-hidden="true">{art}</span>}
            <span className="pbl-name"><span lang="en"><Name name={name} query={query} /></span>{(facts || extra || outside) && <small>{tag}{[facts, extra].filter(Boolean).join(' · ')}{outside && <em>Fora da contagem</em>}</small>}</span>
            {aside}
            {keys.length > 1 && <small>{count}/{keys.length}</small>}
          </>;
          const split = opens && !picking;
          return <div key={id} className="pbl-entry" data-id={id} data-current={current === id || undefined} data-selected={selected.has(id)} data-active={mixed ? 'mixed' : active} {...menu}>
            <button type="button" className={split ? 'pbl-box' : 'pbl-check'} aria-pressed={picking ? selected.has(id) : mixed ? 'mixed' : active}
              aria-label={`${picking ? 'Selecionar' : missing ? 'Pendente' : done} · ${name}`}
              onClick={e => {
                if (picking || e.ctrlKey || e.metaKey || e.shiftKey) {
                  pick(id, e.shiftKey);
                  return;
                }
                if (e.detail > 1) return;
                quick(name, keys);
              }}>
              {box}{!split && body}
            </button>
            {split && <button type="button" className="pbl-check" aria-haspopup="dialog" aria-expanded={current === id} title="Ver como obter" onClick={e => { if (e.ctrlKey || e.metaKey || e.shiftKey) pick(id, e.shiftKey); else details(id); }}>{body}</button>}
            {suggested && !active && <button type="button" className="pbl-suggested" aria-label={'A confirmar: ' + name} onClick={() => details(id)}>A confirmar</button>}
            {!split && <button type="button" className="pbl-info" aria-label={'Detalhes de ' + name} aria-expanded={current === id} title="Detalhes" onClick={() => details(id)}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="6.4"/><path d="M8 7v5M8 4v1.5"/></svg>
            </button>}
          </div>;
        })}
      </div>
    </div>)}
  </section>;
}
