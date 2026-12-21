import { useEffect, useRef, useState } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { BoxEntry } from '../../domain/boxes';
import type { Sprites } from '../../data/catalog';
import { EntryCell } from './EntryCell';

const STEP = 120;

/**
 * Grade contínua: todas as entradas filtradas em ordem de caixa, sem fundo cinza por sprite. Renderização progressiva
 * (IntersectionObserver) para não montar milhares de células de uma vez; sprites com `loading="lazy"`.
 */
export function GridView({ entries, resetKey, sprites, spriteIds, selectedKey, onSelect, empty }: {
  entries: BoxEntry[]; resetKey: string; sprites: Sprites; spriteIds: ReadonlySet<number>; selectedKey: string | null; onSelect: (k: string) => void; empty: string;
}) {
  const [shown, setShown] = useState(STEP);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => setShown(STEP), [resetKey]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || shown >= entries.length) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) setShown((n) => n + STEP); }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [shown, entries.length]);
  if (entries.length === 0) return <p className={style({ padding: 24, textAlign: 'center', margin: 0 })}>{empty}</p>;
  return (
    <div role="list" aria-label="Grade de entradas" className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 4, paddingY: 4 })}>
      {entries.slice(0, shown).map((e) => (
        <div role="listitem" key={e.key} className={style({ minWidth: 0 })}>
          <EntryCell entry={e} sprites={sprites} spriteIds={spriteIds} selected={selectedKey === e.key} dim={false} compact={false} active onSelect={onSelect} />
        </div>
      ))}
      {shown < entries.length && <div ref={sentinel} aria-hidden="true" className={style({ gridColumn: '1 / -1', height: 8 })} />}
    </div>
  );
}
