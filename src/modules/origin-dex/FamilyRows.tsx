import type { Bootstrap } from '../../data/catalog';
import { isObtainedState } from '../../data/origins-view';
import { needNames, sexLabel, sexNeeds, type Family, type FamilyIndex } from '../../domain/families';
import { ToastQueue } from '../../app/toasts';
import type { ProgressStore } from '../../progress/store';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { FamilyCount, PlanLabel } from './family-context';
import { SHORT } from './EntryCell';
import { Sprite } from './Sprite';
import { undoable } from './mobile';
import { useAfterMark } from './knowledge';

const small = style({ font: 'body-sm', margin: 0 });
const sexWord = { male: 'macho', female: 'fêmea', any: '', none: '' };

/** A família inteira à vista: quem falta, como evolui e o botão para marcar sem sair da ficha. */
export function FamilyRows({ family, families, current, evolutions, store, bootstrap, spriteIds, onSelect }: {
  family: Family; families: FamilyIndex; current: string; evolutions: ReadonlyMap<string, string[]> | null; store: ProgressStore;
  bootstrap: Bootstrap; spriteIds: ReadonlySet<number>; onSelect: (key: string) => void;
}) {
  const after = useAfterMark();
  const plan = family.plans.find((p) => p.members.some((m) => m.entry.key === current));
  const needs = needNames(sexNeeds(families, current, () => true));
  const toggle = (key: string, name: string, done: boolean) => {
    const r = store.setState(key, done ? 'pending' : 'obtained');
    if (!r.ok) ToastQueue.negative(`Não foi possível salvar: ${r.errors.join('; ')}`);
    else undoable(store, done ? `${name} voltou a faltar.` : `${name} obtido.${after(key)}`);
  };
  return <section aria-labelledby="dp-family" className="hunt-card">
    <div className="hunt-title"><h3 id="dp-family" className={style({ font: 'heading-sm', margin: 0 })}>Família</h3><FamilyCount done={family.members.filter((m) => m.done).length} total={family.members.length} /></div>
    {plan && <PlanLabel plan={plan} single={family.plans.length === 1} />}
    {needs.length > 0 && <p className={small}>{`Para evoluir daqui ainda faltam: ${needs.map((n) => `${n.name} ${n.sexes.map((s) => sexLabel[s]).join(' ')}`).join(', ')}.`}</p>}
    <ul className="hunt-family">{family.members.map((m) => {
      const e = m.entry, state = store.stateOf(e.key), done = isObtainedState(state);
      const how = evolutions?.get(e.key) ?? [];
      const sex = m.sex === 'male' || m.sex === 'female' ? m.sex : null;
      const fixed = state === 'transferred' || state === 'registration_confirmed';
      return <li key={e.key} data-current={e.key === current || undefined} data-done={done || undefined}>
        <button type="button" disabled={e.key === current} aria-current={e.key === current || undefined} onClick={() => onSelect(e.key)}>
          <Sprite sprites={bootstrap.sprites} ids={spriteIds} pokemonId={e.pokemonId} fallbackId={e.speciesId} size={48} female={e.kind === 'female'} formKey={e.formKey} />
          <span><strong>{e.label}{sex && <span role="img" aria-label={sexWord[sex]}>{` ${sexLabel[sex]}`}</span>}</strong>
            <small>{SHORT[state]}{m.parent ? ` · de ${m.parent}${how.length ? `, ${how[0]}${how.length > 1 ? ` (+${how.length - 1})` : ''}` : ''}` : ''}</small></span>
        </button>
        <label className="hunt-check" title={fixed ? 'Já está no HOME: altere em Meu progresso' : done ? 'Voltar a faltar' : 'Marcar como obtido'}>
          <input type="checkbox" checked={done} disabled={fixed} aria-label={`Marcar ${e.label} como obtido`} onChange={() => toggle(e.key, e.label, done)} />
        </label>
      </li>;
    })}</ul>
    {family.plans.filter((p) => p.note).map((p) => <p key={p.base.key + p.origin} className={small}>{p.note}</p>)}
  </section>;
}
