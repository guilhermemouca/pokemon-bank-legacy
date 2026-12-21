import { useSyncExternalStore } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { useApp } from '../app/context';
import { ToastQueue, undoToast } from '../app/toasts';
import type { Ref, Suggestion } from '../domain/cross-links';
import './cross-link.css';

const MODULE: Record<string, string> = { sp: 'Special Pokémon', old: 'Origin Living Dex', hc: 'HOME Challenges', ab: 'Ability Dex' };
const HREF: Record<string, string> = { sp: '#/special-pokemon', old: '#/origin-living-dex', hc: '#/home-challenges', ab: '#/ability-dex' };
const kindOf = (r: Ref) => r.slice(0, r.indexOf(':'));

export function useSuggested(target: Ref): boolean {
  const { crossLinks } = useApp();
  return useSyncExternalStore(crossLinks.subscribe, () => crossLinks.has(target));
}

/** Cartões "a confirmar". Sem `target`, lista todos os pendentes. */
export function CrossLinkPrompts({ target }: { target?: Ref }) {
  const { crossLinks } = useApp();
  useSyncExternalStore(crossLinks.subscribe, crossLinks.getVersion);
  const items = target ? crossLinks.of(target) : crossLinks.all();
  if (!items.length) return null;
  const confirm = (x: Suggestion) => {
    const r = crossLinks.confirm(x);
    if (!r.ok) ToastQueue.negative(r.error);
    else undoToast(`${crossLinks.nameOf(x.target)} marcado.`, r.undo);
  };
  const dismiss = (x: Suggestion) => undoToast('Sugestão descartada. Nada foi marcado.', crossLinks.dismiss(x));
  return (
    <ul className="xlink-list" aria-label="Marcações a confirmar">
      {items.map((x) => (
        <li key={x.target + x.source} className="xlink">
          <p>
            <strong>A confirmar{target ? '' : ` em ${MODULE[kindOf(x.target)]}: ${crossLinks.nameOf(x.target)}`}</strong>
            <span>Marcado em <a href={HREF[kindOf(x.source)]}>{MODULE[kindOf(x.source)]}</a>: {crossLinks.nameOf(x.source)}. É o mesmo?</span>
          </p>
          <span className="xlink-actions">
            <Button size="S" variant="accent" onPress={() => confirm(x)}>Sim, marcar</Button>
            <Button size="S" variant="secondary" onPress={() => dismiss(x)}>Não é o mesmo</Button>
          </span>
        </li>
      ))}
    </ul>
  );
}
