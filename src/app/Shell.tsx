import { flushAll } from './flush';
import { settingDestination, findModules, quickIds, rememberPage, shortName } from './quick-nav';
import Search from '@react-spectrum/s2/icons/Search';
import { SearchField } from '@react-spectrum/s2/SearchField';
import { toastNegative } from './lazy-toast';
import { useNavOrder } from './useNavOrder';
import { Fragment, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { IconContext } from '@react-spectrum/s2/Icon';
import { Avatar } from '@react-spectrum/s2/Avatar';
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { MobileToolbar, useApp } from './context';
import { InstallApp } from './InstallApp';
import { applyUpdate, usePwa } from './pwa';
import { Button } from '@react-spectrum/s2/Button';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Text } from '@react-spectrum/s2/Text';
import { DialogTrigger } from '@react-spectrum/s2/Dialog';
import { Popover } from '@react-spectrum/s2/Popover';
import { Link } from '@react-spectrum/s2/Link';
import MenuHamburger from '@react-spectrum/s2/icons/MenuHamburger';
import { ROUTE_ICON } from './icons';
import { APP_NAME, ICON_URL } from './links';
import { groupTitles } from './nav-groups';
import { AssistantButton } from '../ui/Assistant';
import { ROUTES, hrefFor, useMediaQuery, type RouteDef, type RouteId } from './routes';

const mobileItem = style({
  display: 'flex', alignItems: 'center', justifyContent: 'center', width: 'full',
  height: 44, borderRadius: 'full', color: 'neutral',
  backgroundColor: { default: 'transparent', ':hover': 'gray-100', isCurrent: 'gray-200' },
});

const navItem = style({
  display: 'flex', alignItems: 'center', gap: 12, borderRadius: 'lg', paddingX: 12,
  minHeight: 40, boxSizing: 'border-box', width: 'full',
  color: { default: 'neutral', isCurrent: 'accent' },
  backgroundColor: { default: 'transparent', ':hover': 'gray-100', isCurrent: 'accent-subtle' },
  font: 'body-lg',
});

const COLLECTIONS: RouteId[] = ['origin-living-dex', 'go-living-dex', 'home-challenges', 'move-dex', 'ability-dex', 'special-pokemon', 'capture-planner'];

const DriveStatus=lazy(()=>import('../drive/DriveStatus'));
const ThemePicker = lazy(() => import('./ThemePicker'));

/** Estrutura de aplicação: barra superior compacta, navegação lateral retrátil e área de trabalho (o painel contextual pertence ao módulo). */
export function Shell({ route, children }: { route: RouteDef; children: ReactNode }) {
  const { profiles, prefs, setPref, store, challenges, moveDex, abilityDex, special, specialLinks } = useApp();
  const pwa = usePwa();
  const [saving, setSaving] = useState(false);
  const update = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await flushAll({ store, challenges, moveDex, abilityDex, special, specialLinks });
      applyUpdate();
    } catch {
      toastNegative('Não foi possível salvar o progresso. A atualização foi pausada. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const scheme = prefs.theme === 'auto' ? (systemDark ? 'dark' : 'light') : prefs.theme;
  const narrow = useMediaQuery('(max-width: 767px)');
  /** Telas de coleção: no celular os controles ficam na barra inferior, logo acima dos atalhos. */
  const dexBar = useMediaQuery('(max-width: 599px)') && COLLECTIONS.includes(route.id);
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    setMenuOpen(false);
    if (main.current) main.current.scrollTop = 0;
  }, [route.id]);
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<RouteId[]>([]);
  const pins = quickIds(prefs.quickModules);
  const shortcuts: RouteId[] = ['overview', ...pins];
  const recent = history.filter(id => id !== route.id).slice(0, 3);
  useEffect(() => { setHistory(ids => rememberPage(ids, route.id)); }, [route.id]);
  useEffect(() => { setMenuOpen(false); }, [narrow]);
  useEffect(() => { if (!menuOpen) setQuery(''); }, [menuOpen]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k' ||
          event.isComposing || event.defaultPrevented || event.repeat) return;
      if (!menuOpen && document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      setMenuOpen(open => !open);
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [menuOpen]);

  const compact = useMediaQuery('(max-width: 1023px)');
  const collapsed = !narrow && (prefs.navCollapsed ?? compact);
  const { routes, handlers } = useNavOrder(prefs.navOrder, ids => setPref('navOrder', ids));
  const titles = narrow || collapsed ? null : groupTitles(routes);
  const navigation = (
    <nav {...handlers} aria-label="Navegação principal" className={narrow ? 'menu-tiles' : style({ display: 'flex', flexDirection: 'column', gap: 4 })}>
      {routes.map(r => {
        const Icon = ROUTE_ICON[r.id];
        const active = r.id === route.id;
        const title = titles?.get(r.id);
        return <Fragment key={r.id}>
          {title && <span className="nav-group" aria-hidden="true">{title}</span>}
          <Link href={hrefFor(r)} isStandalone isQuiet variant="secondary"
            aria-label={r.title} aria-current={active ? 'page' : undefined}
            aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
            onPress={() => setMenuOpen(false)} styles={style({ width: 'full' })}>
            <span className={narrow ? 'menu-tile' : navItem({ isCurrent: active })} title={collapsed ? r.title : undefined}>
              <IconContext.Provider value={{ styles: style({ size: 22 }) }}><Icon /></IconContext.Provider>
              {!collapsed && (active ? <strong>{r.title}</strong> : <span>{r.title}</span>)}
            </span>
          </Link>
        </Fragment>;
      })}
    </nav>
  );
  const matches = findModules(routes, query);
  const destination = settingDestination(query);
  function closeFinder(href: string) {
    setMenuOpen(false);
    if (destination && href === window.location.hash) window.dispatchEvent(new Event('pbl-setting-focus'));
  }
  const recentLinks = recent.filter(id => !pins.includes(id));
  const others = routes.filter(r => !pins.includes(r.id) && !recent.includes(r.id));
  function links(ids: RouteId[], markRecent = false) {
    return ids.map(id => {
      const item = ROUTES.find(r => r.id === id)!;
      const Icon = ROUTE_ICON[id];
      const target = id === 'settings' ? destination : undefined;
      const href = target?.href ?? hrefFor(item);
      return <Link key={id} isStandalone isQuiet variant="secondary" href={href}
        aria-current={id === route.id ? 'page' : undefined} onPress={() => closeFinder(href)}>
        <span className="quick-link"><Icon />{item.title}{target && ' · ' + target.label}
          {markRecent && recent.includes(id) && <small className={style({ marginStart: 'auto', font: 'detail-sm', color: 'neutral-subdued' })}>Recente</small>}
        </span>
      </Link>;
    });
  }
  const finder = <div className={'quick-finder ' + style({ font: 'body-sm', color: 'neutral' })}>
    <SearchField aria-label="Buscar tela" placeholder="Buscar tela" autoFocus={!narrow} value={query}
      styles={style({ width: 'full', minWidth: 0 })} onChange={setQuery}
      onSubmit={() => {
        if (!query.trim() || !matches[0]) return;
        const href = matches[0].id === 'settings' && destination ? destination.href : hrefFor(matches[0]);
        closeFinder(href);
        window.location.hash = href;
      }} />
    {query.trim() ? <>
      <span role="status">{matches.length ? matches.length === 1 ? '1 resultado' : matches.length + ' resultados' : 'Nenhuma tela encontrada. Tente outro termo.'}</span>
      {links(matches.map(r => r.id))}
    </> : !narrow && <>
      <strong>Atalhos</strong>{links(pins, true)}
      {recentLinks.length > 0 && <><strong>Recentes</strong>{links(recentLinks)}</>}
      <strong>Outras telas</strong>
      {links(others.map(r => r.id))}
    </>}
  </div>;
  const avatar = profiles.avatar ?? ICON_URL;
  const account = (
    <Link isStandalone isQuiet variant="secondary" styles={style({ minWidth: 0, maxWidth: 200 })} href="#/profile" aria-label={'Perfil de ' + (profiles.nickname || 'treinador')}
      onPress={() => setMenuOpen(false)}>
      <span className={style({ display: 'flex', alignItems: 'center', gap: 12, paddingY: 12, paddingX: 4, borderRadius: 'lg', backgroundColor: { default: 'transparent', ':hover': 'gray-100' } })}>
        <Avatar size={40} src={avatar} alt="" />
        {!collapsed && <span className={style({ display: 'flex', flexDirection: 'column', minWidth: 0, gap: 4 })}>
          <strong className={style({ truncate: true })}>{profiles.nickname || 'Meu perfil'}</strong>
        </span>}
      </span>
    </Link>
  );
  return (
    <div data-scheme={scheme} data-look={prefs.appearance ?? 'classic'} data-density={prefs.compactLayout === true ? 'compact' : 'regular'} className={style({
      '--mint': { type: 'color', value: 'green-600' }, '--sea': { type: 'color', value: 'turquoise-700' },
      '--sun': { type: 'color', value: 'yellow-500' }, '--ball': { type: 'color', value: 'red-600' },
      '--sky': { type: 'color', value: 'cyan-500' }, '--text': { type: 'color', value: 'gray-900' },
      '--led': { type: 'color', value: 'blue-700' }, '--plastic': { type: 'color', value: 'gray-200' },
      '--page': { type: 'backgroundColor', value: 'layer-1' }, '--surface': { type: 'backgroundColor', value: 'layer-2' }, '--edge': { type: 'color', value: 'gray-400' },
      display: 'grid', height: 'full',
      gridTemplateAreas: { default: ['main', 'header'], md: ['header header', 'sidebar main'] },
      gridTemplateColumns: { default: ['minmax(0, 1fr)'], md: ['auto', 'minmax(0, 1fr)'] },
      gridTemplateRows: { default: ['minmax(0, 1fr)', 'auto'], md: ['auto', 'minmax(0, 1fr)'] },
    })}>
      <button className="skip-main" onClick={() => main.current?.focus()}>Ir para o conteúdo</button>
      <header className={style({ gridArea: 'header', display: 'flex', flexDirection: { default: 'column', md: 'row' }, alignItems: 'center', gap: { default: 4, sm: 12 }, paddingX: { default: 12, md: 16 }, paddingTop: { default: 4, md: 0 }, minHeight: 48, paddingBottom: { default: '[calc(8px + env(safe-area-inset-bottom, 0px))]', md: 0 }, backgroundColor: 'layer-2' })}>
        {dexBar && <div ref={setToolbar} className={style({ width: 'full' })} />}
        {!narrow && <>
        <img src={ICON_URL} alt="" width="28" height="28" />
        <span className={style({ font: 'title', truncate: true, flexShrink: 1, minWidth: 0 })}>{APP_NAME}</span>
        <div className={style({ display: 'flex', alignItems: 'center', justifyContent: 'end', gap: 8, flexGrow: 1, flexShrink: 0 })}>
          <DialogTrigger isOpen={menuOpen} onOpenChange={setMenuOpen}>
            <ActionButton aria-label="Buscar tela" aria-keyshortcuts="Control+k Meta+k">
              <Search />
              <Text><span className="finder-trigger">Buscar tela <kbd>Ctrl K</kbd></span></Text>
            </ActionButton>
            <Popover placement="bottom end" size="S" aria-label="Acesso rápido" styles={style({ width: 336 })}>
              <div className="desktop-finder">{finder}</div>
            </Popover>
          </DialogTrigger>
          <AssistantButton route={route.id} labelled />
          <Suspense fallback={null}><DriveStatus/></Suspense>
          {!pwa.online && <span role="status" className={style({ font: 'detail', color: 'neutral-subdued' })}>Offline</span>}
          {pwa.updateReady && <Button variant="accent" size="S" isDisabled={saving} onPress={() => void update()}>{saving ? "Salvando…" : "Atualizar app"}</Button>}
        </div>
        </>}
        {narrow && (
          <nav aria-label="Atalhos" className={style({
            display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', alignItems: 'center',
            width: 'full', maxWidth: 480, backgroundColor: 'layer-2', borderRadius: 'full', padding: 4, boxSizing: 'border-box',
          })}>
            {shortcuts.map(id => {
              const item = ROUTES.find(r => r.id === id)!;
              const Icon = ROUTE_ICON[id];
              const active = route.id === id;
              const label = shortName[id];
              return <Link key={id} href={hrefFor(item)} aria-label={item.title} aria-current={active ? 'page' : undefined}
                isStandalone isQuiet variant="secondary" styles={style({ width: 'full' })}>
                <span data-shortcut="" className={mobileItem({ isCurrent: active })}>
                  <IconContext.Provider value={{ styles: style({ size: 22 }) }}><Icon /></IconContext.Provider>
                  <small>{label}</small>
                </span>
              </Link>;
            })}
            <DialogTrigger isOpen={menuOpen} onOpenChange={setMenuOpen}>
              <ActionButton isQuiet size="L" styles={style({ width: 'full' })} aria-label="Abrir menu de navegação"><span data-shortcut="" data-current={!shortcuts.some(id => id === route.id) && route.id !== 'profile'}><MenuHamburger /><small>Menu</small></span></ActionButton>
              <Popover placement="top end" size="S" aria-label="Navegação" styles={style({ width: '[min(calc(100vw - 24px), 420px)]' })}>
                <div className={style({ display: 'flex', flexDirection: 'column', paddingX: 12, boxSizing: 'border-box', maxHeight: '[max(120px, calc(var(--app-height) - 120px - env(safe-area-inset-bottom, 0px)))]' })}>
                  <div className={style({ minHeight: 0, overflowY: 'auto', flexGrow: 1, display: 'flex', flexDirection: 'column', gap: 12, padding: 4 })}>
                    {finder}
                    {!query.trim() && <>
                    {navigation}
                    <InstallApp />
                    <Suspense fallback={null}><DriveStatus /></Suspense>
                    {!pwa.online && <span role="status">Offline</span>}
                    {pwa.updateReady && <Button variant="accent" isDisabled={saving} onPress={() => void update()}>{saving ? "Salvando…" : "Atualizar app"}</Button>}
                    </>}
                  </div>
                </div>
              </Popover>
            </DialogTrigger>
            <Link href="#/profile" aria-label={'Perfil de ' + (profiles.nickname || 'treinador')}
              aria-current={route.id === 'profile' ? 'page' : undefined} isStandalone isQuiet styles={style({ width: 'full' })}>
              <span data-shortcut="" className={mobileItem({ isCurrent: route.id === 'profile' })}><Avatar src={avatar} size={24} alt="" /><small>Perfil</small></span>
            </Link>
          </nav>
        )}
        {!narrow && <Suspense fallback={<span className={style({ width: 168, flexShrink: 0 })} />}><ThemePicker /></Suspense>}
      </header>
      {!narrow && (
        <aside className={style({ gridArea: 'sidebar', display: 'flex', flexDirection: 'column', minHeight: 0, padding: 8, backgroundColor: 'layer-2' })}>
          <div className={collapsed ? style({ width: 52, overflowY: 'auto', flexGrow: 1 }) : style({ width: 256, overflowY: 'auto', flexGrow: 1 })}>
            {navigation}
          </div>
          <div className={collapsed ? style({ width: 52, display: 'flex', flexDirection: 'column', alignItems: 'center' }) : style({ width: 256, display: 'flex', alignItems: 'center', justifyContent: 'space-between' })}>
            {account}
            <ActionButton isQuiet aria-label={collapsed ? 'Expandir navegação' : 'Recolher navegação'} onPress={() => setPref('navCollapsed', !collapsed)}>
              {collapsed ? <ChevronRight /> : <ChevronLeft />}
            </ActionButton>
          </div>
        </aside>
      )}
      <main id="main" tabIndex={-1} aria-label={route.title} data-page={route.id} ref={main} className={style({ gridArea: 'main', minWidth: 0, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' })}>
        <MobileToolbar.Provider value={toolbar}>{children}</MobileToolbar.Provider>
      </main>
    </div>
  );
}
