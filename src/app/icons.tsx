import Apps from '@react-spectrum/s2/icons/Apps';
import FileText from '@react-spectrum/s2/icons/FileText';
import Flag from '@react-spectrum/s2/icons/Flag';
import HelpCircle from '@react-spectrum/s2/icons/HelpCircle';
import Home from '@react-spectrum/s2/icons/Home';
import Layers from '@react-spectrum/s2/icons/Layers';
import Location from '@react-spectrum/s2/icons/Location';
import Properties from '@react-spectrum/s2/icons/Properties';
import Ribbon from '@react-spectrum/s2/icons/Ribbon';
import Settings from '@react-spectrum/s2/icons/Settings';
import Star from '@react-spectrum/s2/icons/Star';
import Target from '@react-spectrum/s2/icons/Target';
import User from '@react-spectrum/s2/icons/User';
import type { RouteId } from './routes';

/** Um ícone por tela, o mesmo no menu, nos atalhos e na Visão geral. */
export const ROUTE_ICON: Record<RouteId, typeof Home> = {
  overview: Home, profile: User, 'origin-living-dex': Apps, 'home-challenges': Flag, 'move-dex': Layers, 'ability-dex': Properties, 'special-pokemon': Star, 'hall-of-fame': Ribbon, 'go-living-dex': Location, 'capture-planner': Target, settings: Settings, about: HelpCircle, changelog: FileText,
};
