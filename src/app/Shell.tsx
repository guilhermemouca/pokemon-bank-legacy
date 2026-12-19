import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { SideNavPanel, SideNav, SideNavItem, SideNavItemContent, SideNavItemLink, Text } from '@react-spectrum/s2/SideNavPanel';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Home from '@react-spectrum/s2/icons/Home';
import Apps from '@react-spectrum/s2/icons/Apps';
import Layers from '@react-spectrum/s2/icons/Layers';
import Flag from '@react-spectrum/s2/icons/Flag';
import Properties from '@react-spectrum/s2/icons/Properties';
import Star from '@react-spectrum/s2/icons/Star';
import Target from '@react-spectrum/s2/icons/Target';
import Location from '@react-spectrum/s2/icons/Location';
import Settings from '@react-spectrum/s2/icons/Settings';
import { useApp } from './context';
import { applyUpdate, usePwa } from './pwa';
import { Button } from '@react-spectrum/s2/Button';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import Close from '@react-spectrum/s2/icons/Close';
import MenuHamburger from '@react-spectrum/s2/icons/MenuHamburger';
import { ROUTES, hrefFor, useMediaQuery, type RouteDef, type RouteId } from './routes';

const ICON: Record<RouteId, typeof Home> = {
  overview: Home, 'origin-living-dex': Apps, 'home-challenges': Flag, 'move-dex': Layers, 'ability-dex': Properties, 'special-pokemon': Star, 'go-living-dex': Location, 'capture-planner': Target, settings: Settings,
};

const DriveStatus=lazy(()=>import('../drive/DriveStatus'));
const ThemePicker = lazy(() => import('./ThemePicker'));

/** Estrutura de aplicação: barra superior compacta, navegação lateral retrátil e área de trabalho (o painel contextual pertence ao módulo). */
export function Shell({ route, children }: { route: RouteDef; children: ReactNode }) {
  const { prefs, setPref, store, challenges, moveDex, abilityDex, special } = useApp();
  const pwa = usePwa();
  const update = async () => { await Promise.all([store.flush(), challenges.flush(), moveDex.flush(), abilityDex.flush(), special.flush()]).catch(() => undefined); applyUpdate(); };
  // Telas estreitas (celular): a navegação vira gaveta sobreposta, aberta pelo botão do cabeçalho; a preferência de recolher vale só em telas largas.
  const narrow = useMediaQuery('(max-width: 767px)');
  const [collapsed, setCollapsed] = useState(prefs.navCollapsed ?? false);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { setDrawer(false); }, [route.id, narrow]);
  useEffect(() => {
    if (!drawer) return;
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [drawer]);
  const modules = ROUTES.filter((r) => r.id !== 'overview' && r.id !== 'settings');
  const item = (r: RouteDef, extra?: ReactNode) => {
    const Icon = ICON[r.id];
    return (
      <SideNavItem key={r.id} id={r.id} href={hrefFor(r)} textValue={r.title}>
        <SideNavItemContent>
          <SideNavItemLink>
            <Icon />
            <Text>{r.title}</Text>
            {extra}
          </SideNavItemLink>
        </SideNavItemContent>
      </SideNavItem>
    );
  };
  return (
    <div className={style({
      display: 'grid', height: 'full',
      gridTemplateAreas: { default: ['header', 'main'], md: ['header header', 'sidebar main'] },
      gridTemplateColumns: { default: ['minmax(0, 1fr)'], md: ['auto', 'minmax(0, 1fr)'] },
      gridTemplateRows: ['auto', 'minmax(0, 1fr)'],
    })}>
      <header className={style({ gridArea: 'header', display: 'flex', alignItems: 'center', gap: 12, paddingX: { default: 8, sm: 16 }, height: 48, backgroundColor: 'layer-1' })}>
        {narrow && (
          <ActionButton isQuiet aria-label="Abrir menu de navegação" aria-expanded={drawer} aria-controls="nav-drawer" onPress={() => setDrawer(true)}><MenuHamburger /></ActionButton>
        )}
        <span className={style({ font: 'title', truncate: true, flexShrink: 1, minWidth: 0 })}>Pokémon Bank Legacy</span>
        <div className={style({ display: 'flex', alignItems: 'center', justifyContent: 'end', gap: 8, flexGrow: 1, flexShrink: 0 })}>
          <Suspense fallback={null}><DriveStatus/></Suspense>
          {!pwa.online && <span role="status" className={style({ font: 'detail', color: 'neutral-subdued' })}>Offline</span>}
          {pwa.updateReady && <Button variant="accent" size="S" onPress={() => void update()}>Nova versão: atualizar</Button>}
        </div>
        <Suspense fallback={<span className={style({ width: { default: 112, md: 168 }, flexShrink: 0 })} />}><ThemePicker value={prefs.theme} onChange={(t) => setPref('theme', t)} /></Suspense>
      </header>
      {narrow && drawer && (
        <div aria-hidden="true" onClick={() => setDrawer(false)} className={style({ position: 'fixed', inset: 0, zIndex: 20, backgroundColor: 'transparent-black-500' })} />
      )}
      {(!narrow || drawer) && (
        <div id="nav-drawer" className={narrow
          ? style({ position: 'fixed', top: 0, bottom: 0, insetStart: 0, zIndex: 21, width: 'full', maxWidth: 304, display: 'flex', flexDirection: 'column', backgroundColor: 'layer-1', paddingTop: 8, boxSizing: 'border-box' })
          : style({ display: 'contents' })}>
          {narrow && (
            <div className={style({ display: 'flex', justifyContent: 'end', paddingX: 8 })}>
              <ActionButton isQuiet aria-label="Fechar menu de navegação" onPress={() => setDrawer(false)}><Close /></ActionButton>
            </div>
          )}
          <SideNavPanel
            isCollapsed={narrow ? false : collapsed}
            onCollapsedChange={(c) => { if (!narrow) { setCollapsed(c); setPref('navCollapsed', c); } }}
            styles={narrow ? style({ width: 'full', flexGrow: 1, minHeight: 0 }) : style({ gridArea: 'sidebar', width: 232, marginX: 8, marginBottom: 8 })}
          >
            <SideNav aria-label="Navegação principal" selectedRoute={hrefFor(route)} styles={style({ width: 'full' })}>
              {item(ROUTES[0]!)}
              {modules.map((r) => item(r, r.implemented || (collapsed && !narrow) ? null : <span className={style({ font: 'detail-sm', color: 'neutral-subdued', marginStart: 'auto' })}>em breve</span>))}
              {item(ROUTES.find((r) => r.id === 'settings')!)}
            </SideNav>
          </SideNavPanel>
        </div>
      )}
      <main id="main" className={style({ gridArea: 'main', minWidth: 0, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' })}>
        {children}
      </main>
    </div>
  );
}
