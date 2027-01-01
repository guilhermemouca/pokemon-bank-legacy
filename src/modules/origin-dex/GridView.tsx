import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { EntrySection } from '../../domain/dex-order';
import type { Sprites } from '../../data/catalog';
import { EntryCell } from './EntryCell';
import { FamilyCount } from './family-context';

const STEP = 120;
const SIZES = { S: 56, M: 72, L: 96 } as const;
const grid = style({ display: 'grid', gridTemplateColumns: { default: 'repeat(auto-fill, minmax(96px, 1fr))', size: { S: 'repeat(auto-fill, minmax(76px, 1fr))', L: 'repeat(auto-fill, minmax(132px, 1fr))' } }, gap: 4, paddingY: 4 });

/**
 * Grade contínua: todas as entradas filtradas, em ordem de caixa ou em seções com progresso. Renderização progressiva
 * (IntersectionObserver) para não montar milhares de células de uma vez; sprites com `loading="lazy"`.
 */
export function GridView({ sections, size, resetKey, sprites, spriteIds, selectedKey, onSelect, empty }: {
  sections: EntrySection[]; size: 'S' | 'M' | 'L'; resetKey: string; sprites: Sprites; spriteIds: ReadonlySet<number>; selectedKey: string | null; onSelect: (k: string) => void; empty: ReactNode;
}) {
  const [shown, setShown] = useState(STEP);
  const sentinel = useRef<HTMLDivElement>(null);
  const count = sections.reduce((n, s) => n + s.entries.length, 0);
  useEffect(() => setShown(STEP), [resetKey]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || shown >= count) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) setShown((n) => n + STEP); }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, count]);
  if (count === 0) return empty;
  let room = shown;
  return <>
    {sections.map((s) => {
      const entries = s.entries.slice(0, Math.max(0, room));
      room -= entries.length;
      if (!entries.length) return null;
      const left = s.total - s.done;
      return <section key={s.id} className="grid-section" aria-label={s.label || undefined}>
        {s.label && <header className="grid-head"><h2>{s.label}</h2><span>{left > 0 ? `${left === 1 ? 'Falta' : 'Faltam'} ${left}` : 'Completa'}</span><FamilyCount done={s.done} total={s.total} /></header>}
        <div role="list" aria-label="Grade de entradas" className={grid({ size })}>
          {entries.map((e) => (
            <div role="listitem" key={e.key} className={style({ minWidth: 0 })}>
              <EntryCell entry={e} sprites={sprites} spriteIds={spriteIds} spriteSize={SIZES[size]} selected={selectedKey === e.key} dim={false} compact={false} active onSelect={onSelect} />
            </div>
          ))}
        </div>
      </section>;
    })}
    {shown < count && <div ref={sentinel} aria-hidden="true" className={style({ height: 8, flexShrink: 0 })} />}
  </>;
}
