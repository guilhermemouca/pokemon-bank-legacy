import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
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
import FileText from '@react-spectrum/s2/icons/FileText';
import { useApp } from './context';
import { applyUpdate, usePwa } from './pwa';
import { Button } from '@react-spectrum/s2/Button';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Dialog, DialogTrigger, Heading, Content } from '@react-spectrum/s2/Dialog';
import { Link } from '@react-spectrum/s2/Link';
import MenuHamburger from '@react-spectrum/s2/icons/MenuHamburger';
import { ROUTES, hrefFor, useMediaQuery, type RouteDef, type RouteId } from './routes';

const ICON: Record<RouteId, typeof Home> = {
  overview: Home, 'origin-living-dex': Apps, 'home-challenges': Flag, 'move-dex': Layers, 'ability-dex': Properties, 'special-pokemon': Star, 'go-living-dex': Location, 'capture-planner': Target, settings: Settings, changelog: FileText,
};

const DriveStatus=lazy(()=>import('../drive/DriveStatus'));
const ThemePicker = lazy(() => import('./ThemePicker'));

/** Estrutura de aplicação: barra superior compacta, navegação lateral retrátil e área de trabalho (o painel contextual pertence ao módulo). */
export function Shell({ route, children }: { route: RouteDef; children: ReactNode }) {
  const { prefs, setPref, store, challenges, moveDex, abilityDex, special } = useApp();
  const pwa = usePwa();
  const update = async () => { await Promise.all([store.flush(), challenges.flush(), moveDex.flush(), abilityDex.flush(), special.flush()]).catch(() => undefined); applyUpdate(); };
  const narrow = useMediaQuery('(max-width: 767px)');
  const [menuOpen, setMenuOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    setMenuOpen(false);
    if (main.current) main.current.scrollTop = 0;
  }, [route.id]);
  useEffect(() => { if (!narrow) setMenuOpen(false); }, [narrow]);

  const navigation = (
    <SideNav aria-label="Navegação principal" selectedRoute={hrefFor(route)} styles={style({ width: 'full' })}>
      {ROUTES.map((r) => {
        const Icon = ICON[r.id];
        return (
          <SideNavItem key={r.id} id={r.id} href={hrefFor(r)} textValue={r.title}>
            <SideNavItemContent>
              <SideNavItemLink>
                <Icon />
                <Text>{r.title}</Text>
              </SideNavItemLink>
            </SideNavItemContent>
          </SideNavItem>
        );
      })}
    </SideNav>
  );
  return (
    <div className={style({
      display: 'grid', height: 'full',
      gridTemplateAreas: { default: ['header', 'main'], md: ['header header', 'sidebar main'] },
      gridTemplateColumns: { default: ['minmax(0, 1fr)'], md: ['auto', 'minmax(0, 1fr)'] },
      gridTemplateRows: ['auto', 'minmax(0, 1fr)'],
    })}>
      <header className={style({ gridArea: 'header', display: 'flex', alignItems: 'center', gap: 12, paddingX: { default: 8, sm: 16 }, height: 48, backgroundColor: 'layer-1' })}>
        {narrow && (
          <DialogTrigger isOpen={menuOpen} onOpenChange={setMenuOpen}>
            <ActionButton isQuiet aria-label="Abrir menu de navegação"><MenuHamburger /></ActionButton>
            <Dialog isDismissible size="S">
              <Heading>Navegação</Heading>
              <Content>
                <nav aria-label="Navegação principal" className={style({ display: 'flex', flexDirection: 'column', alignItems: 'start', gap: 12 })}>
                  {ROUTES.map((r) => (
                    <Link key={r.id} href={hrefFor(r)} aria-current={r.id === route.id ? 'page' : undefined}
                      onPress={r.id === route.id ? () => setMenuOpen(false) : undefined}>
                      {r.title}
                    </Link>
                  ))}
                </nav>
              </Content>
            </Dialog>
          </DialogTrigger>
        )}
        <span className={style({ font: 'title', truncate: true, flexShrink: 1, minWidth: 0 })}>Pokémon Bank Legacy</span>
        <div className={style({ display: 'flex', alignItems: 'center', justifyContent: 'end', gap: 8, flexGrow: 1, flexShrink: 0 })}>
          <Suspense fallback={null}><DriveStatus/></Suspense>
          {!pwa.online && <span role="status" className={style({ font: 'detail', color: 'neutral-subdued' })}>Offline</span>}
          {pwa.updateReady && <Button variant="accent" size="S" onPress={() => void update()}>Atualizar app</Button>}
        </div>
        {!narrow && <Suspense fallback={<span className={style({ width: 168, flexShrink: 0 })} />}><ThemePicker value={prefs.theme} onChange={(t) => setPref('theme', t)} /></Suspense>}
      </header>
      {!narrow && (
        <SideNavPanel
          isCollapsed={prefs.navCollapsed ?? false}
          onCollapsedChange={(collapsed) => setPref('navCollapsed', collapsed)}
          styles={style({ gridArea: 'sidebar', width: 232, marginX: 8, marginBottom: 8 })}
        >
          {navigation}
        </SideNavPanel>
      )}
      <main id="main" ref={main} className={style({ gridArea: 'main', minWidth: 0, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' })}>
        {children}
      </main>
    </div>
  );
}
