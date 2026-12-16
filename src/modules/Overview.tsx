import { useEffect, useMemo, useState } from 'react';
import { Meter } from '@react-spectrum/s2/Meter';
import { Badge } from '@react-spectrum/s2/Badge';
import { Link } from '@react-spectrum/s2/Link';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';
import { useBootstrap } from '../app/useCatalog';
import { useProgressVersion } from '../app/hooks';
import { loadCoverage } from '../data/catalog';
import { STATE_LABEL, GOAL_STATE_ORDER, isObtainedState } from '../data/origins-view';
import { ROUTES, hrefFor } from '../app/routes';
import { Loading } from '../app/App';

export default function Overview() {
  const { store } = useApp();
  const { data, error } = useBootstrap();
  const version = useProgressVersion();
  const [partial, setPartial] = useState<boolean | null>(null);
  useEffect(() => { loadCoverage().then((c) => setPartial(c.completeness !== 'complete'), () => setPartial(null)); }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const byState = Object.fromEntries(GOAL_STATE_ORDER.map((s) => [s, 0])) as Record<string, number>;
    const gens = new Map<number, { total: number; done: number }>();
    for (const s of data.species) {
      const st = store.stateOf(s.identifier);
      byState[st]!++;
      const g = gens.get(s.generationId) ?? { total: 0, done: 0 };
      g.total++;
      if (isObtainedState(st)) g.done++;
      gens.set(s.generationId, g);
    }
    return { byState, gens };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, store, version]);

  if (error) return <div className={style({ padding: 16 })}><InlineAlert variant="negative"><Heading>Falha ao carregar os dados</Heading><Content>{error}</Content></InlineAlert></div>;
  if (!data || !stats) return <Loading />;
  const regionName = (genId: number) => {
    const rid = data.core.generations.find((g) => g.id === genId)?.regionId;
    return data.core.regions.find((r) => r.id === rid)?.name ?? '';
  };
  const done = stats.byState.obtained! + stats.byState.transferred! + stats.byState.registration_confirmed!;
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 960 })}>
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>Visão geral</h1>
      {partial && (
        <InlineAlert variant="notice">
          <Heading>Cobertura de dados parcial</Heading>
          <Content>
            Os dados importados não cobrem todas as espécies e jogos (por exemplo, encontros de Scarlet/Violet e Legends: Z-A não constam da fonte).
            As contagens abaixo refletem apenas o que você marcou e <strong>não indicam conclusão da coleção</strong>.
          </Content>
        </InlineAlert>
      )}
      <section aria-labelledby="ov-prog" className={style({ display: 'flex', flexDirection: 'column', gap: 12 })}>
        <h2 id="ov-prog" className={style({ font: 'heading', margin: 0 })}>Origin Living Dex — progresso declarado</h2>
        <Meter label="Espécies com obtenção declarada" value={done} minValue={0} maxValue={data.species.length} valueLabel={`${done} de ${data.species.length}`} />
        <ul className={style({ display: 'flex', flexWrap: 'wrap', gap: 8, margin: 0, padding: 0, listStyleType: 'none' })}>
          {GOAL_STATE_ORDER.map((s) => <li key={s}><Badge variant={s === 'pending' ? 'neutral' : 'informative'} fillStyle="subtle">{STATE_LABEL[s]}: {stats.byState[s]}</Badge></li>)}
        </ul>
        <div className={style({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 })}>
          {[...stats.gens].sort((a, b) => a[0] - b[0]).map(([gen, g]) => (
            <Meter key={gen} size="S" label={`Geração ${gen} · ${regionName(gen)}`} value={g.done} minValue={0} maxValue={g.total} valueLabel={`${g.done} de ${g.total}`} />
          ))}
        </div>
        <Link href="#/origin-living-dex">Abrir a Origin Living Dex</Link>
      </section>
      <section aria-labelledby="ov-mods" className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
        <h2 id="ov-mods" className={style({ font: 'heading', margin: 0 })}>Módulos</h2>
        <ul className={style({ display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyleType: 'none' })}>
          {ROUTES.filter((r) => r.id !== 'overview' && r.id !== 'settings').map((r) => (
            <li key={r.id} className={style({ display: 'flex', gap: 8, alignItems: 'center' })}>
              <Link href={hrefFor(r)}>{r.title}</Link>
              <Badge variant={r.implemented ? 'positive' : 'neutral'} fillStyle="subtle">{r.implemented ? 'Funcional (primeira versão)' : 'Não implementado'}</Badge>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
