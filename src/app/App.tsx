import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Provider } from '@react-spectrum/s2/Provider';
import { ToastContainer, ToastQueue } from '@react-spectrum/s2/Toast';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { openProgressDb, type ProgressDb } from '../progress/db';
import { ProgressStore } from '../progress/store';
import { ChallengeStore } from '../progress/challenge-store';
import { EMPTY_PROFILES, TRAINER_PROFILES_KEY, normalizeProfiles, type TrainerProfiles } from '../progress/trainer-profiles';
import { DEFAULT_METHOD_PREFS, METHOD_PREFS_KEY, normalizeMethodPrefs, type MethodPrefs } from '../progress/method-prefs';
import { AppContext, DEFAULT_PREFS, type AppCtx, type Prefs } from './context';
import { ROUTES, parseHash } from './routes';
import { Shell } from './Shell';

const Overview = lazy(() => import('../modules/Overview'));
const OriginLivingDex = lazy(() => import('../modules/origin-dex/OriginLivingDex'));
const HomeChallenges = lazy(() => import('../modules/home-challenges/HomeChallenges'));
const Settings = lazy(() => import('../modules/Settings'));
const ComingSoon = lazy(() => import('../modules/ComingSoon'));

interface Boot { db: ProgressDb | null; store: ProgressStore; challenges: ChallengeStore; prefs: Prefs; methodPrefs: MethodPrefs; profiles: TrainerProfiles; dbProblem: string | null }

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
  const challenges = new ChallengeStore(db);
  let prefs = DEFAULT_PREFS;
  let methodPrefs = DEFAULT_METHOD_PREFS;
  let profiles = EMPTY_PROFILES;
  if (db) {
    try {
      await store.load();
      await challenges.load();
      const saved = (await db.getSetting<Partial<Prefs>>('prefs')) ?? {};
      prefs = { ...DEFAULT_PREFS, ...saved, filters: { ...DEFAULT_PREFS.filters, ...(saved.filters ?? {}) } };
      methodPrefs = normalizeMethodPrefs(await db.getSetting<unknown>(METHOD_PREFS_KEY));
      profiles = normalizeProfiles(await db.getSetting<unknown>(TRAINER_PROFILES_KEY));
    } catch (e) {
      dbProblem = `Falha ao ler o progresso salvo: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return { db, store, challenges, prefs, methodPrefs, profiles, dbProblem };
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
  const [methodPrefs, setMethodPrefsState] = useState(b.methodPrefs);
  const setMethodPrefs = useCallback((update: (p: MethodPrefs) => MethodPrefs) => {
    setMethodPrefsState((p) => {
      const next = update(p);
      b.db?.setSetting(METHOD_PREFS_KEY, next).catch((e: Error) => ToastQueue.negative(`Não foi possível salvar as preferências de obtenção: ${e.message}`));
      return next;
    });
  }, [b.db]);
  const [profiles, setProfilesState] = useState(b.profiles);
  const setProfiles = useCallback((update: (p: TrainerProfiles) => TrainerProfiles) => {
    setProfilesState((p) => {
      const next = update(p);
      b.db?.setSetting(TRAINER_PROFILES_KEY, next).catch((e: Error) => ToastQueue.negative(`Não foi possível salvar os perfis de treinador: ${e.message}`));
      return next;
    });
  }, [b.db]);
  const ctx = useMemo<AppCtx>(() => ({ store: b.store, challenges: b.challenges, db: b.db, dbProblem: b.dbProblem, prefs, setPref, methodPrefs, setMethodPrefs, profiles, setProfiles }), [b, prefs, setPref, methodPrefs, setMethodPrefs, profiles, setProfiles]);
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
            <div role="alert" className={style({ paddingX: 12, paddingY: 4, font: 'body-sm', color: 'negative', backgroundColor: 'negative-subtle' })}>
              <strong>Progresso não será salvo:</strong> {b.dbProblem}. Vale só nesta sessão; exporte um backup em Configurações.
            </div>
          )}
          <Suspense fallback={<Loading />}>
            {route.id === 'overview' ? <Overview />
              : route.id === 'origin-living-dex' ? <OriginLivingDex />
              : route.id === 'home-challenges' ? <HomeChallenges />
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
