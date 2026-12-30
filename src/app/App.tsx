import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useState, useRef } from 'react';
import { Provider } from '@react-spectrum/s2/Provider';
import { ContextMenuHost } from '../ui/context-menu';
import { LazyToastContainer, toastNegative } from './lazy-toast';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { openProgressDb, type ProgressDb } from '../progress/db';
import { ProgressStore } from '../progress/store';
import { ChallengeStore } from '../progress/challenge-store';
import { ABILITY_DEX_CONFIG, MOVE_DEX_CONFIG, RegistryStore, SPECIAL_CONFIG } from '../progress/registry-store';
import { SpecialLinks } from '../progress/special-links';
import { CrossLinks } from '../progress/cross-links';
import { DEFAULT_SPECIAL_PREFS, SPECIAL_PREFS_KEY, normalizeSpecialPrefs, type SpecialPrefs } from '../progress/special-prefs';
import { DEFAULT_FILL_PREFS, FILL_PREFS_KEY, normalizeFillPrefs, type FillPrefs } from '../progress/fill-prefs';
import { EMPTY_PROFILES, TRAINER_PROFILES_KEY, normalizeProfiles, type TrainerProfiles } from '../progress/trainer-profiles';
import { DEFAULT_METHOD_PREFS, METHOD_PREFS_KEY, normalizeMethodPrefs, type MethodPrefs } from '../progress/method-prefs';
import { AppContext, DEFAULT_PREFS, type AppCtx, type Prefs } from './context';
import { ErrorBoundary } from './ErrorBoundary';
import { parseHash, useMediaQuery } from './routes';
import { APP_NAME } from './links';
import { Shell } from './Shell';

const Profile = lazy(() => import('../modules/Profile'));
const Overview = lazy(() => import('../modules/Overview'));
const OriginLivingDex = lazy(() => import('../modules/origin-dex/OriginLivingDex'));
const MoveDex = lazy(() => import('../modules/move-dex/MoveDex'));
const AbilityDex = lazy(() => import('../modules/ability-dex/AbilityDex'));
const SpecialPokemon = lazy(() => import('../modules/special/SpecialPokemon'));
const Hall = lazy(() => import('../modules/hall/Hall'));
const GoLivingDex = lazy(() => import('../modules/go-dex/GoLivingDex'));
const HomeChallenges = lazy(() => import('../modules/home-challenges/HomeChallenges'));
const CapturePlanner = lazy(() => import('../modules/planner/CapturePlanner'));
const Settings = lazy(() => import('../modules/Settings'));
const Changelog = lazy(() => import('../modules/Changelog'));
const About = lazy(() => import('../modules/About'));

interface Boot { db: ProgressDb | null; store: ProgressStore; challenges: ChallengeStore; moveDex: RegistryStore; abilityDex: RegistryStore; special: RegistryStore; specialLinks: SpecialLinks; crossLinks: CrossLinks; specialPrefs: SpecialPrefs; fillPrefs: FillPrefs; prefs: Prefs; methodPrefs: MethodPrefs; profiles: TrainerProfiles; dbProblem: string | null }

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
  const crossLinks = new CrossLinks({ store, challenges, abilityDex, special, specialLinks }, db, () => import('../data/cross-links').then((m) => m.loadCrossLinks()));
  let specialPrefs = DEFAULT_SPECIAL_PREFS;
  let fillPrefs = DEFAULT_FILL_PREFS;
  let prefs = DEFAULT_PREFS;
  let methodPrefs = DEFAULT_METHOD_PREFS;
  let profiles = EMPTY_PROFILES;
  if (db) {
    try {
      // Leituras independentes em paralelo; `crossLinks` depende de todas e fica por último.
      await Promise.all([store, challenges, moveDex, abilityDex, special, specialLinks].map((s) => s.load()));
      await crossLinks.load();
      const [sp, fill, saved = {} as Partial<Prefs>, method, trainers] = await Promise.all([
        db.getSetting<unknown>(SPECIAL_PREFS_KEY), db.getSetting<unknown>(FILL_PREFS_KEY), db.getSetting<Partial<Prefs>>('prefs'),
        db.getSetting<unknown>(METHOD_PREFS_KEY), db.getSetting<unknown>(TRAINER_PROFILES_KEY),
      ]);
      specialPrefs = normalizeSpecialPrefs(sp);
      fillPrefs = normalizeFillPrefs(fill);
      prefs = { ...DEFAULT_PREFS, ...saved, filters: { ...DEFAULT_PREFS.filters, ...(saved.filters ?? {}) } };
      methodPrefs = normalizeMethodPrefs(method);
      profiles = normalizeProfiles(trainers);
    } catch (e) {
      dbProblem = `Falha ao ler o progresso salvo: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return { db, store, challenges, moveDex, abilityDex, special, specialLinks, crossLinks, specialPrefs, fillPrefs, prefs, methodPrefs, profiles, dbProblem };
}

/** Estado persistido em `settings` (classe A, incluído nos backups); a gravação nunca é silenciosa. */
function usePersisted<T>(db: ProgressDb | null, key: string, initial: T, what: string): [T, (update: (p: T) => T) => void] {
  const [value, setValue] = useState(initial);
  const latest = useRef(initial);
  const set = useCallback((update: (p: T) => T) => {
    const next = update(latest.current);
    latest.current = next;
    setValue(next);
    db?.setSetting(key, next).catch((e: Error) => toastNegative(`Não foi possível salvar ${what}: ${e.message}`));
  }, [db, key, what]);
  return [value, set];
}

export function App() {
  const [b, setB] = useState<Boot | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    function syncHeight() {
      // O teclado e as barras do navegador podem reduzir a área visível sem redimensionar o layout.
      if (viewport?.scale === 1 && viewport.height > 0) {
        root.style.setProperty('--visible-height', viewport.height + 'px');
      } else {
        root.style.removeProperty('--visible-height');
      }
    }
    syncHeight();
    viewport.addEventListener('resize', syncHeight);
    window.addEventListener('pageshow', syncHeight);
    return () => {
      viewport.removeEventListener('resize', syncHeight);
      window.removeEventListener('pageshow', syncHeight);
      root.style.removeProperty('--visible-height');
    };
  }, []);
  useEffect(() => { void boot().then(setB); }, []);
  if (!b) {
    return null; // a tela de abertura está no index.html
  }
  return <Root boot={b} setBoot={setB} />;
}

function Root({boot,setBoot}:{boot:Boot;setBoot:(next:Boot)=>void}){
  const [seed,setSeed]=useState(0);
  return <Session key={seed} boot={boot} setBoot={next=>{setBoot(next);setSeed(n=>n+1);}}/>;
}
function Session({boot:b,setBoot}:{boot:Boot;setBoot:(next:Boot)=>void}) {
  const [prefs, setPrefs] = useState(b.prefs);
  useEffect(() => {
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('done');
    window.setTimeout(() => splash.remove(), 220);
  }, []);
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const mobile = useMediaQuery('(max-width: 767px)');
  const scheme = prefs.theme === 'auto' ? (systemDark ? 'dark' : 'light') : prefs.theme;
  useLayoutEffect(() => {
    document.documentElement.style.colorScheme = scheme;
    // No celular o header é o menu inferior. Leia a cor após o S2 aplicar
    // o modo de cor e o CSS resolver o color-mix do estilo selecionado.
    const bar = mobile ? document.querySelector('[data-look] > header') : null;
    const background = bar && getComputedStyle(bar).backgroundColor;
    const color = background && background !== 'rgba(0, 0, 0, 0)'
      ? background
      : scheme === 'dark' ? '#111111' : '#ffffff';
    document.body.style.backgroundColor = color;
    document.documentElement.style.backgroundColor = color;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach(meta => {
      meta.content = color;
    });
  }, [scheme, prefs.appearance, mobile]);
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
  const [profiles, setProfiles] = usePersisted(b.db, TRAINER_PROFILES_KEY, b.profiles, 'os perfis de treinador');
  const ctx = useMemo<AppCtx>(() => ({ store: b.store, challenges: b.challenges, moveDex: b.moveDex, abilityDex: b.abilityDex, special: b.special, specialLinks: b.specialLinks, crossLinks: b.crossLinks, specialPrefs, setSpecialPrefs, fillPrefs, setFillPrefs, db: b.db, dbProblem: b.dbProblem, prefs, setPref, methodPrefs, setMethodPrefs, profiles, setProfiles }), [b, prefs, setPref, specialPrefs, setSpecialPrefs, fillPrefs, setFillPrefs, methodPrefs, setMethodPrefs, profiles, setProfiles]);
  useEffect(()=>{
    const refresh=()=>{void boot().then(next=>{
      if(next.dbProblem){next.db?.close();toastNegative('Reabra o aplicativo para atualizar o progresso.');return;}
      b.db?.close();
      setBoot(next);
    });};
    window.addEventListener('pbl-progress-replaced',refresh);
    return ()=>window.removeEventListener('pbl-progress-replaced',refresh);
  },[b]);
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const route = parseHash(hash);
  useEffect(() => {
    const path = hash.replace(/^#/, '').split('?')[0]!.replace(/\/+$/, '');
    if (path && route.path !== path) window.history.replaceState(null, '', `#${route.path}`);
  }, [hash, route]);
  useEffect(() => { document.title = `${route.title} — ${APP_NAME}`; }, [route]);

  return (
    <AppContext.Provider value={ctx}>
      <Provider background="base" locale="pt-BR" colorScheme={scheme} styles={style({ height: 'full', overflow: 'hidden', color: 'neutral', font: 'body' })}>
        <LazyToastContainer />
        <ContextMenuHost />
        <Shell route={route}>
          {b.dbProblem && (
            <div role="alert" className={style({ paddingX: 12, paddingY: 4, font: 'body-sm', color: 'negative', backgroundColor: 'negative-subtle' })}>
              <strong>Progresso não será salvo:</strong> {b.dbProblem}. Vale só nesta sessão; exporte um backup em Configurações.
            </div>
          )}
          {/* A chave descarta o erro ao mudar de tela. */}
          <ErrorBoundary key={route.id}><Suspense fallback={<Loading />}>
            {route.id === 'overview' ? <Overview />
              : route.id === 'profile' ? <Profile />
              : route.id === 'origin-living-dex' ? <OriginLivingDex />
              : route.id === 'move-dex' ? <MoveDex />
              : route.id === 'ability-dex' ? <AbilityDex />
              : route.id === 'special-pokemon' ? <SpecialPokemon />
              : route.id === 'hall-of-fame' ? <Hall />
              : route.id === 'go-living-dex' ? <GoLivingDex />
              : route.id === 'home-challenges' ? <HomeChallenges />
              : route.id === 'capture-planner' ? <CapturePlanner />
              : route.id === 'settings' ? <Settings />
              : route.id === 'about' ? <About />
              : <Changelog />}
          </Suspense></ErrorBoundary>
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
