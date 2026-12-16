import { useState, type ReactNode } from 'react';
import { SideNavPanel, SideNav, SideNavItem, SideNavItemContent, SideNavItemLink, Text } from '@react-spectrum/s2/SideNavPanel';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import Home from '@react-spectrum/s2/icons/Home';
import Apps from '@react-spectrum/s2/icons/Apps';
import Layers from '@react-spectrum/s2/icons/Layers';
import Flag from '@react-spectrum/s2/icons/Flag';
import Properties from '@react-spectrum/s2/icons/Properties';
import Star from '@react-spectrum/s2/icons/Star';
import Settings from '@react-spectrum/s2/icons/Settings';
import { useApp, type ThemePref } from './context';
import { ROUTES, hrefFor, type RouteDef, type RouteId } from './routes';

const ICON: Record<RouteId, typeof Home> = {
  overview: Home, 'origin-living-dex': Apps, 'home-challenges': Flag, 'move-dex': Layers, 'ability-dex': Properties, 'special-pokemon': Star, settings: Settings,
};

const THEMES: { id: ThemePref; label: string }[] = [
  { id: 'auto', label: 'Tema: automático' },
  { id: 'light', label: 'Tema: claro' },
  { id: 'dark', label: 'Tema: escuro' },
];

/** Estrutura de aplicação: barra superior compacta, navegação lateral retrátil e área de trabalho (o painel contextual pertence ao módulo). */
export function Shell({ route, children }: { route: RouteDef; children: ReactNode }) {
  const { prefs, setPref } = useApp();
  // Telas estreitas sempre iniciam recolhidas (trilho de ícones); a preferência salva vale só em telas largas.
  const narrow = window.innerWidth < 768;
  const [collapsed, setCollapsed] = useState(narrow ? true : (prefs.navCollapsed ?? false));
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
      gridTemplateAreas: ['header header', 'sidebar main'],
      gridTemplateColumns: ['auto', 'minmax(0, 1fr)'],
      gridTemplateRows: ['auto', 'minmax(0, 1fr)'],
    })}>
      <header className={style({ gridArea: 'header', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingX: 16, height: 48, backgroundColor: 'layer-1' })}>
        <span className={style({ font: 'title', truncate: true })}>Pokémon Bank Legacy</span>
        <Picker
          aria-label="Tema de cores"
          size="S"
          selectedKey={prefs.theme}
          onSelectionChange={(k) => setPref('theme', k as ThemePref)}
          styles={style({ width: 168, flexShrink: 0 })}
        >
          {THEMES.map((t) => <PickerItem key={t.id} id={t.id}>{t.label}</PickerItem>)}
        </Picker>
      </header>
      <SideNavPanel
        isCollapsed={collapsed}
        onCollapsedChange={(c) => { setCollapsed(c); if (!narrow) setPref('navCollapsed', c); }}
        styles={style({ gridArea: 'sidebar', width: 232, marginX: 8, marginBottom: 8 })}
      >
        <SideNav aria-label="Navegação principal" selectedRoute={hrefFor(route)} styles={style({ width: 'full' })}>
          {item(ROUTES[0]!)}
          {modules.map((r) => item(r, r.implemented || collapsed ? null : <span className={style({ font: 'detail-sm', color: 'neutral-subdued', marginStart: 'auto' })}>em breve</span>))}
          {item(ROUTES.find((r) => r.id === 'settings')!)}
        </SideNav>
      </SideNavPanel>
      <main id="main" className={style({ gridArea: 'main', minWidth: 0, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' })}>
        {children}
      </main>
    </div>
  );
}
