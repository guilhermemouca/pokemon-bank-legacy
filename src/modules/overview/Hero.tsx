import { useMemo, type ReactNode } from 'react';
import { useBootstrap } from '../../app/useCatalog';
import { useApp } from '../../app/context';
import { isObtainedState } from '../../data/origins-view';
import type { Guide } from '../../domain/assistant';
import { Sprite } from '../origin-dex/Sprite';
import { spriteIdsOf } from '../../ui/Faces';

/** Quem atravessa enquanto ainda não há nada na coleção. */
const FIRST = [25, 1, 4, 7];

/** A ponte do nome do site: os últimos Pokémon obtidos a caminho do HOME. Decorativa. */
function Bridge() {
  const { store } = useApp();
  const { data } = useBootstrap();
  const walkers = useMemo(() => {
    if (!data) return [];
    const byKey = new Map(data.species.map((s) => [s.identifier, s.id]));
    const last = [...store.entries()].filter(([k, g]) => byKey.has(k) && isObtainedState(g.state)).sort((a, b) => Date.parse(b[1].updatedAt) - Date.parse(a[1].updatedAt)).slice(0, 4).map(([k]) => byKey.get(k)!);
    return [...last, ...FIRST.filter((id) => !last.includes(id))].slice(0, 4);
  }, [data, store]);
  return <div className="ov-bridge" aria-hidden="true">
    <svg viewBox="0 0 520 200" preserveAspectRatio="xMidYMax slice" fill="none">
      <path className="ov-bridge-water" d="M0 168q32.5-12 65 0t65 0 65 0 65 0 65 0 65 0 65 0 65 0V200H0Z" />
      <g className="ov-bridge-frame" strokeWidth="3" strokeLinecap="round">
        <path d="M-60 132Q40 128 110 34Q260 178 410 34Q480 128 580 132" />
        <path strokeWidth="1.5" d="M20 138V112M50 138V96M80 138V70M140 138V60M170 138V82M200 138V96M230 138V103M260 138V106M290 138V103M320 138V96M350 138V82M380 138V60M440 138V70M470 138V96M500 138V112" />
        <path strokeWidth="9" d="M110 26V184M410 26V184" />
        <path strokeWidth="8" d="M-10 142H530" />
      </g>
    </svg>
    <div className="ov-walkers">{data && walkers.map((id) => <Sprite key={id} sprites={data.sprites} ids={spriteIdsOf(data.sprites)} pokemonId={id} size={72} />)}</div>
  </div>;
}

/** Abertura da Visão geral: recado do auxiliar, ações e a ponte. */
export function Hero({ guide, title, children, actions, extra }: { guide: Guide; title: string; children: ReactNode; actions?: ReactNode; extra?: ReactNode }) {
  return <section aria-label={`Recado de ${guide.name}`} className="ov-hero">
    <img className="ov-hero-guide" src={guide.art} alt="" width="160" height="160" decoding="async" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true; }} />
    <div className="ov-hero-text">
      <span className="ov-hero-name">{guide.name}</span>
      <h2>{title}</h2>
      <div>{children}</div>
      {actions && <div className="ov-hero-actions">{actions}</div>}
    </div>
    <Bridge />
    {extra && <div className="ov-hero-extra">{extra}</div>}
  </section>;
}
