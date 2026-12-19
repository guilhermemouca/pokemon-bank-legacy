import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };

interface BoxSearchResult { id: string; name: string; location: string }

export function BoxSearchResults({ results, count, onLocate }: {
  results: readonly BoxSearchResult[]; count: number; onLocate: (id: string) => void;
}) {
  return (
    <section aria-label="Resultados nas caixas" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'start', gap: 4 })}>
      <span role="status" className={style({ font: 'body-sm', color: 'neutral-subdued' })}>
        {count === 0 ? 'Nenhum resultado nas caixas.' : `${count} ${count === 1 ? 'resultado' : 'resultados'} nas caixas`}
        {results.length > 0 && count > results.length && ` · ${results.length} atalhos abaixo`}
      </span>
      {results.length > 0 && (
        <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 4 })}>
          {results.map(({ id, name, location }) => (
            <ActionButton key={id} size="S" onPress={() => onLocate(id)}>{name} · {location}</ActionButton>
          ))}
        </div>
      )}
    </section>
  );
}
