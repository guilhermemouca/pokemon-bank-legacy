import type { Bootstrap } from '../data/catalog';
import { isObtainedState } from '../data/origins-view';
import { Link } from '@react-spectrum/s2/Link';
import { originEntryHref } from '../app/routes';
import { useApp } from '../app/context';
import { useProgressVersion } from '../app/hooks';
import { Faces } from './Faces';
import './faces.css';

/** As primeiras espécies que faltam na Origin Living Dex, cada uma com o atalho para a sua ficha. */
export function MissingFaces({ data, max = 6 }: { data: Bootstrap; max?: number }) {
  const { store } = useApp();
  useProgressVersion();
  const missing = data.species.filter((s) => !isObtainedState(store.stateOf(s.identifier))).slice(0, max);
  if (!missing.length) return null;
  return <ul className="missing-faces" aria-label="Próximas da Origin Living Dex">
    {missing.map((s) => <li key={s.id}><Faces sprites={data.sprites} faces={[{ id: s.id }]} size={56} /><Link href={originEntryHref(s.identifier)}>{s.name}</Link></li>)}
  </ul>;
}
