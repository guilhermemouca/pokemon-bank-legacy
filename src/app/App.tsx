import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Provider } from '@react-spectrum/s2/Provider';
import { LazyToastContainer, toastNegative } from './lazy-toast';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { openProgressDb, type ProgressDb } from '../progress/db';
import { ProgressStore } from '../progress/store';
import { ChallengeStore } from '../progress/challenge-store';
import { ABILITY_DEX_CONFIG, MOVE_DEX_CONFIG, RegistryStore, SPECIAL_CONFIG } from '../progress/registry-store';
import { SpecialLinks } from '../progress/special-links';
import { DEFAULT_SPECIAL_PREFS, SPECIAL_PREFS_KEY, normalizeSpecialPrefs, type SpecialPrefs } from '../progress/special-prefs';
import { DEFAULT_FILL_PREFS, FILL_PREFS_KEY, normalizeFillPrefs, type FillPrefs } from '../progress/fill-prefs';
import { EMPTY_PROFILES, TRAINER_PROFILES_KEY, normalizeProfiles, type TrainerProfiles } from '../progress/trainer-profiles';
import { DEFAULT_METHOD_PREFS, METHOD_PREFS_KEY, normalizeMethodPrefs, type MethodPrefs } from '../progress/method-prefs';
import { DEFAULT_RADIO_PREFS, RADIO_PREFS_KEY, normalizeRadioPrefs, type RadioPrefs } from '../radio/prefs';
import { AppContext, DEFAULT_PREFS, type AppCtx, type Prefs } from './context';
import { ROUTES, parseHash } from './routes';
import { Shell } from './Shell';

const Overview = lazy(() => import('../modules/Overview'));
const OriginLivingDex = lazy(() => import('../modules/origin-dex/OriginLivingDex'));
const MoveDex = lazy(() => import('../modules/move-dex/MoveDex'));
const AbilityDex = lazy(() => import('../modules/ability-dex/AbilityDex'));
const SpecialPokemon = lazy(() => import('../modules/special/SpecialPokemon'));
const HomeChallenges = lazy(() => import('../modules/home-challenges/HomeChallenges'));
const CapturePlanner = lazy(() => import('../modules/planner/CapturePlanner'));
const Settings = lazy(() => import('../modules/Settings'));
const ComingSoon = lazy(() => import('../modules/ComingSoon'));

interface Boot { db: ProgressDb | null; store: ProgressStore; challenges: ChallengeStore; moveDex: RegistryStore; abilityDex: RegistryStore; special: RegistryStore; specialLinks: SpecialLinks; specialPrefs: SpecialPrefs; radioPrefs: RadioPrefs; fillPrefs: FillPrefs; prefs: Prefs; methodPrefs: MethodPrefs; profiles: TrainerProfiles; dbProblem: string | null }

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
  const moveDex = new RegistryStore(MOVE_DEX_CONFIG, db);
  const abilityDex = new RegistryStore(ABILITY_DEX_CONFIG, db);
  const special = new RegistryStore(SPECIAL_CONFIG, db);
  const specialLinks = new SpecialLinks(db);
  let specialPrefs = DEFAULT_SPECIAL_PREFS;
  let radioPrefs = DEFAULT_RADIO_PREFS;
  let fillPrefs = DEFAULT_FILL_PREFS;
  let prefs = DEFAULT_PREFS;
  let methodPrefs = DEFAULT_METHOD_PREFS;
  let profiles = EMPTY_PROFILES;
  if (db) {
    try {
      await store.load();
      await challenges.load();
      await moveDex.load();
      await abilityDex.load();
      await special.load();
      await specialLinks.load();
      specialPrefs = normalizeSpecialPrefs(await db.getSetting<unknown>(SPECIAL_PREFS_KEY));
      radioPrefs = normalizeRadioPrefs(await db.getSetting<unknown>(RADIO_PREFS_KEY));
      fillPrefs = normalizeFillPrefs(await db.getSetting<unknown>(FILL_PREFS_KEY));
      const saved = (await db.getSetting<Partial<Prefs>>('prefs')) ?? {};
      prefs = { ...DEFAULT_PREFS, ...saved, filters: { ...DEFAULT_PREFS.filters, ...(saved.filters ?? {}) } };
      methodPrefs = normalizeMethodPrefs(await db.getSetting<unknown>(METHOD_PREFS_KEY));
      profiles = normalizeProfiles(await db.getSetting<unknown>(TRAINER_PROFILES_KEY));
    } catch (e) {
      dbProblem = `Falha ao ler o progresso salvo: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return { db, store, challenges, moveDex, abilityDex, special, specialLinks, specialPrefs, radioPrefs, fillPrefs, prefs, methodPrefs, profiles, dbProblem };
}

/** Estado persistido em `settings` (classe A, incluído nos backups); a gravação nunca é silenciosa. */
function usePersisted<T>(db: ProgressDb | null, key: string, initial: T, what: string): [T, (update: (p: T) => T) => void] {
  const [value, setValue] = useState(initial);
  const set = useCallback((update: (p: T) => T) => {
    setValue((p) => {
      const next = update(p);
      db?.setSetting(key, next).catch((e: Error) => toastNegative(`Não foi possível salvar ${what}: ${e.message}`));
      return next;
    });
  }, [db, key, what]);
  return [value, set];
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
      b.db?.setSetting('prefs', next).catch((e: Error) => toastNegative(`Não foi possível salvar a preferência: ${e.message}`));
      return next;
    });
  }, [b.db]);
  const [methodPrefs, setMethodPrefs] = usePersisted(b.db, METHOD_PREFS_KEY, b.methodPrefs, 'as preferências de obtenção');
  const [fillPrefs, setFillPrefs] = usePersisted(b.db, FILL_PREFS_KEY, b.fillPrefs, 'as preferências de preenchimento');
  const [specialPrefs, setSpecialPrefs] = usePersisted(b.db, SPECIAL_PREFS_KEY, b.specialPrefs, 'as categorias do Special Pokémon');
  const [radioPrefs, setRadioPrefs] = usePersisted(b.db, RADIO_PREFS_KEY, b.radioPrefs, 'as preferências do Pokémon Radio');
  const [profiles, setProfiles] = usePersisted(b.db, TRAINER_PROFILES_KEY, b.profiles, 'os perfis de treinador');
  const ctx = useMemo<AppCtx>(() => ({ store: b.store, challenges: b.challenges, moveDex: b.moveDex, abilityDex: b.abilityDex, special: b.special, specialLinks: b.specialLinks, specialPrefs, setSpecialPrefs, radioPrefs, setRadioPrefs, fillPrefs, setFillPrefs, db: b.db, dbProblem: b.dbProblem, prefs, setPref, methodPrefs, setMethodPrefs, profiles, setProfiles }), [b, prefs, setPref, specialPrefs, setSpecialPrefs, radioPrefs, setRadioPrefs, fillPrefs, setFillPrefs, methodPrefs, setMethodPrefs, profiles, setProfiles]);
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
        <LazyToastContainer />
        <Shell route={route}>
          {b.dbProblem && (
            <div role="alert" className={style({ paddingX: 12, paddingY: 4, font: 'body-sm', color: 'negative', backgroundColor: 'negative-subtle' })}>
              <strong>Progresso não será salvo:</strong> {b.dbProblem}. Vale só nesta sessão; exporte um backup em Configurações.
            </div>
          )}
          <Suspense fallback={<Loading />}>
            {route.id === 'overview' ? <Overview />
              : route.id === 'origin-living-dex' ? <OriginLivingDex />
              : route.id === 'move-dex' ? <MoveDex />
              : route.id === 'ability-dex' ? <AbilityDex />
              : route.id === 'special-pokemon' ? <SpecialPokemon />
              : route.id === 'home-challenges' ? <HomeChallenges />
              : route.id === 'capture-planner' ? <CapturePlanner />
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
