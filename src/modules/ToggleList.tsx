import type { RegistryStore } from '../progress/registry-store';
import { toggleCompletion } from '../progress/row-completion';
import { ToastQueue, undoToast } from '../app/toasts';
import './toggle-list.css';
import { contextActions } from '../ui/context-menu';

type Entry = { id: string; name: string; keys: string[]; group?: string; extra?: string; suggested?: boolean };
type Props = {
  label: string; entries: Entry[]; store: RegistryStore; missing: boolean;
  selected: ReadonlySet<string>; select: (ids: Set<string>) => void; details: (id: string) => void;
};
export function ToggleList({label, entries, store, missing, selected, select, details}: Props) {
  const target = missing ? 'pending' : 'registered';
  const quick = (name: string, keys: string[]) => {
    if (toggleCompletion(store, keys, target).length) ToastQueue.negative('Falha ao atualizar o registro.');
    else undoToast(`${name} atualizado.`, () => { store.undo(); });
  };
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const title = entry.group ?? '';
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title)!.push(entry);
  }
  return <section className="pbl-checks" aria-label={label} data-missing={missing}>
    {!entries.length && <p role="status">Nenhum resultado para estes filtros.</p>}
    {[...groups].map(([title, items]) => <div key={title}>
      {title && <h2 lang="en">{title} <small>· {items.length}</small></h2>}
      <div className="pbl-check-grid" data-long={!!title}>
        {items.map(({id,name,keys,extra,suggested}) => {
          const count = keys.filter(k => store.statusOf(k) === target).length;
          const active = count === keys.length;
          const mixed = count > 0 && !active;
          const menu = contextActions(name, () => [
            { id: 'toggle', label: active ? 'Desmarcar' : missing ? 'Marcar como falta' : 'Marcar como concluído', run: () => quick(name, keys) },
            { id: 'details', label: 'Ver detalhes', run: () => details(id) },
            { id: 'select', label: selected.has(id) ? 'Tirar da seleção' : 'Selecionar', run: () => { const ids = new Set(selected); if (!ids.delete(id)) ids.add(id); select(ids); } },
          ]);
          return <div key={id} className="pbl-entry" data-selected={selected.has(id)} {...menu}>
            <button type="button" className="pbl-check" aria-pressed={mixed ? 'mixed' : active}
              aria-label={(missing ? 'Falta · ' : 'Concluído · ') + name}
              onClick={e => {
                if (e.ctrlKey || e.metaKey || e.shiftKey) {
                  const ids = new Set(selected);
                  if (!ids.delete(id)) ids.add(id);
                  select(ids);
                  return;
                }
                if (e.detail > 1) return;
                quick(name, keys);
              }}>
              <span className="pbl-check-icon" aria-hidden="true">{mixed ? '−' : active ? '✓' : ''}</span>
              <span lang="en">{name}{extra && <small><span className="pbl-dot"> · </span>{extra}</small>}</span>
              {keys.length > 1 && <small>{count}/{keys.length}</small>}
            </button>
            {suggested && !active && <button type="button" className="pbl-suggested" aria-label={'A confirmar: ' + name} onClick={() => details(id)}>A confirmar</button>}
            <button type="button" className="pbl-info" aria-label={'Detalhes de ' + name} title="Detalhes" onClick={() => details(id)}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="6.4"/><path d="M8 7v5M8 4v1.5"/></svg>
            </button>
          </div>;
        })}
      </div>
    </div>)}
  </section>;
}
