import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Provider } from '@react-spectrum/s2/Provider';
import { ToastContainer, ToastQueue } from '@react-spectrum/s2/Toast';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { openProgressDb, type ProgressDb } from '../progress/db';
import { ProgressStore } from '../progress/store';
import { AppContext, DEFAULT_PREFS, type AppCtx, type Prefs } from './context';
import { ROUTES, parseHash } from './routes';
import { Shell } from './Shell';

const Overview = lazy(() => import('../modules/Overview'));
const OriginLivingDex = lazy(() => import('../modules/origin-dex/OriginLivingDex'));
const Settings = lazy(() => import('../modules/Settings'));
const ComingSoon = lazy(() => import('../modules/ComingSoon'));

interface Boot { db: ProgressDb | null; store: ProgressStore; prefs: Prefs; dbProblem: string | null }

async function boot(): Promise<Boot> {
  let db: ProgressDb | null = null;
  let dbProblem: string | null = null;
  try {
    if (typeof indexedDB === 'undefined') throw new Error('IndexedDB indisponível neste navegador');
    db = await openProgressDb();
  } catch (e) {
    dbProblem = e instanceof Error ? e.message : String(e);
  }
  const store = new ProgressStore(db);
  let prefs = DEFAULT_PREFS;
  if (db) {
    try {
      await store.load();
      prefs = { ...DEFAULT_PREFS, ...((await db.getSetting<Partial<Prefs>>('prefs')) ?? {}) };
    } catch (e) {
      dbProblem = `Falha ao ler o progresso salvo: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return { db, store, prefs, dbProblem };
}

export function App() {
  const [b, setB] = useState<Boot | null>(null);
  useEffect(() => { void boot().then(setB); }, []);
  if (!b) {
    return (
      <Provider background="base" locale="pt-BR" styles={style({ height: 'screen', display: 'flex', alignItems: 'center', justifyContent: 'center' })}>
        <ProgressCircle isIndeterminate aria-label="Carregando aplicativo" />
      </Provider>
    );
  }
  return <Root boot={b} />;
}

function Root({ boot: b }: { boot: Boot }) {
  const [prefs, setPrefs] = useState(b.prefs);
  const setPref = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setPrefs((p) => {
      const next = { ...p, [k]: v };
      b.db?.setSetting('prefs', next).catch((e: Error) => ToastQueue.negative(`Não foi possível salvar a preferência: ${e.message}`));
      return next;
    });
  }, [b.db]);
  const ctx = useMemo<AppCtx>(() => ({ store: b.store, db: b.db, dbProblem: b.dbProblem, prefs, setPref }), [b, prefs, setPref]);
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const route = parseHash(hash);
  useEffect(() => { document.title = `${route.title} — Pokémon Bank Legacy`; }, [route]);

  return (
    <AppContext.Provider value={ctx}>
      <Provider background="base" locale="pt-BR" colorScheme={prefs.theme === 'auto' ? undefined : prefs.theme} styles={style({ height: 'screen', overflow: 'hidden', color: 'neutral', font: 'body' })}>
        <ToastContainer placement="bottom" />
        <Shell route={route}>
          {b.dbProblem && (
            <div className={style({ padding: 12 })}>
              <InlineAlert variant="negative">
                <Heading>Progresso não será salvo</Heading>
                <Content>{b.dbProblem}. As alterações valem apenas nesta sessão; exporte um backup em Configurações assim que possível.</Content>
              </InlineAlert>
            </div>
          )}
          <Suspense fallback={<Loading />}>
            {route.id === 'overview' ? <Overview />
              : route.id === 'origin-living-dex' ? <OriginLivingDex />
              : route.id === 'settings' ? <Settings />
              : <ComingSoon route={ROUTES.find((r) => r.id === route.id)!} />}
          </Suspense>
        </Shell>
      </Provider>
    </AppContext.Provider>
  );
}

export function Loading() {
  return (
    <div className={style({ display: 'flex', justifyContent: 'center', padding: 32 })}>
      <ProgressCircle isIndeterminate aria-label="Carregando" />
    </div>
  );
}
