import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from '@react-spectrum/s2/Link';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { ProgressCircle } from '@react-spectrum/s2/ProgressCircle';
import Brush from '@react-spectrum/s2/icons/Brush';
import ChevronLeft from '@react-spectrum/s2/icons/ChevronLeft';
import ChevronRight from '@react-spectrum/s2/icons/ChevronRight';
import Cloud from '@react-spectrum/s2/icons/Cloud';
import Data from '@react-spectrum/s2/icons/Data';
import Download from '@react-spectrum/s2/icons/Download';
import FileText from '@react-spectrum/s2/icons/FileText';
import HelpCircle from '@react-spectrum/s2/icons/HelpCircle';
import InfoCircle from '@react-spectrum/s2/icons/InfoCircle';
import Keyboard from '@react-spectrum/s2/icons/Keyboard';
import SaveFloppy from '@react-spectrum/s2/icons/SaveFloppy';
import Target from '@react-spectrum/s2/icons/Target';
import { useApp } from '../app/context';
import { usePwa } from '../app/pwa';
import { settingSection } from '../app/quick-nav';
import { useMediaQuery } from '../app/routes';
import { plural } from '../domain/text';
import DriveSettings from '../drive/DriveSettings';
import { useDrive } from '../drive/sync';
import { getLastBackup } from '../progress/backup-reminder';
import { PageTitle } from '../ui/Assistant';
import MethodSettings from './MethodSettings';
import ShortcutsReference from './ShortcutsReference';
import AppearanceSettings from './settings/AppearanceSettings';
import BackupSettings from './settings/BackupSettings';
import { LOOKS, MODES } from './settings/labels';
import { SettingCard, SettingRow, type SettingIcon } from './settings/parts';
import StorageSettings from './settings/StorageSettings';
import './settings/settings.css';

const OfflineSettings = lazy(() => import('./settings/OfflineSettings'));

type SectionId = NonNullable<ReturnType<typeof settingSection>>;
interface Section { id: SectionId; label: string; icon: SettingIcon; /** Situação atual, em poucas palavras. */ now: string; text: string; alert?: boolean }

const href = (id: SectionId) => `#/settings?section=${id}`;

/** Seção no endereço; pedir de novo a mesma seção (busca de telas) só devolve o foco a ela. */
function useSection() {
  const [id, setId] = useState(() => settingSection(window.location.hash));
  const [visit, setVisit] = useState(id ? 1 : 0);
  useEffect(() => {
    const read = () => { setId(settingSection(window.location.hash)); setVisit((n) => n + 1); };
    window.addEventListener('hashchange', read);
    window.addEventListener('pbl-setting-focus', read);
    return () => { window.removeEventListener('hashchange', read); window.removeEventListener('pbl-setting-focus', read); };
  }, []);
  return { id, visit };
}

export default function Settings() {
  const { prefs, methodPrefs } = useApp();
  const drive = useDrive();
  const pwa = usePwa();
  const wide = useMediaQuery('(min-width: 1200px)');
  const { id, visit } = useSection();
  const title = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const last = getLastBackup();

  const groups: [string, Section[]][] = [
    ['Aparência', [
      { id: 'navigation', label: 'Interface e navegação', icon: Brush, text: 'Cores, estilo, dicas e atalhos.',
        now: `${MODES[prefs.theme]} · ${LOOKS.find(([k]) => k === (prefs.appearance ?? 'classic'))![1]}` },
    ]],
    ['Seus dados', [
      { id: 'backup', label: 'Backup', icon: SaveFloppy, text: 'Guarde o progresso em um arquivo ou volte a uma cópia.', now: last ? `Último em ${new Date(last).toLocaleDateString('pt-BR')}` : 'Nenhum neste aparelho', alert: !last },
      { id: 'drive', label: 'Google Drive', icon: Cloud, text: 'Mantenha o mesmo progresso em mais de um aparelho.', now: drive.message, alert: !!drive.alert || !!drive.conflicts },
      { id: 'storage', label: 'Armazenamento', icon: Data, text: 'Onde o progresso fica e quanto espaço o site usa.', now: 'Neste navegador' },
    ]],
    ['Coleção', [
      { id: 'methods', label: 'Métodos de obtenção', icon: Target, text: 'Os jogos que você tem e os métodos que quer ver nas sugestões.', now: methodPrefs.ownedGames.length ? `${plural(methodPrefs.ownedGames.length, 'jogo marcado', 'jogos marcados')}` : 'Nenhum jogo marcado' },
    ]],
    ['Aplicativo', [
      { id: 'offline', label: 'Uso offline e instalação', icon: Download, text: 'Baixe tudo e use o site sem internet.', now: !pwa.online ? 'Sem conexão agora' : pwa.standalone ? 'App instalado' : 'Baixar e instalar' },
      { id: 'keyboard', label: 'Atalhos de teclado', icon: Keyboard, text: 'Comandos para usar o site sem o mouse.', now: 'Lista de comandos' },
      { id: 'about', label: 'Sobre', icon: InfoCircle, text: 'Versão, ajuda e créditos.', now: `Versão ${__APP_VERSION__}` },
    ]],
  ];
  const sections = groups.flatMap(([, list]) => list);
  const chosen = id ?? (wide ? (drive.conflicts ? 'drive' : 'navigation') : undefined);
  const current = sections.find((s) => s.id === chosen);

  // Abrir uma seção leva o foco ao título dela; no celular, voltar à lista leva ao item de onde a pessoa saiu.
  const before = useRef<SectionId | undefined>(undefined);
  useEffect(() => {
    if (!visit) return;
    if (id) {
      title.current?.focus({ preventScroll: true });
      (wide ? title : page).current?.scrollIntoView({ block: wide ? 'nearest' : 'start' });
    } else if (before.current) {
      page.current?.querySelector<HTMLElement>(`a[href="${href(before.current)}"]`)?.focus();
    }
    before.current = id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit]);

  const body: Record<SectionId, () => ReactNode> = {
    navigation: () => <AppearanceSettings />,
    backup: () => <BackupSettings />,
    // Só com a seção aberta: o script de login do Google não é baixado por quem não usa o Drive.
    drive: () => <SettingCard><DriveSettings /></SettingCard>,
    storage: () => <StorageSettings />,
    offline: () => <Suspense fallback={<ProgressCircle aria-label="Carregando" isIndeterminate />}><OfflineSettings /></Suspense>,
    methods: () => <MethodSettings />,
    keyboard: () => <ShortcutsReference />,
    about: () => <SettingCard>
      <SettingRow icon={InfoCircle} title={`PokéBridge ${__APP_VERSION__}`} text="Ferramenta gratuita e não oficial, sem afiliação com Nintendo, Game Freak ou The Pokémon Company." />
      <SettingRow icon={HelpCircle} title="Ajuda" text="Como usar, privacidade e créditos."><Link href="#/about">Abrir ajuda</Link></SettingRow>
      <SettingRow icon={FileText} title="Novidades" text="O que mudou em cada versão."><Link href="#/changelog">Ver histórico</Link></SettingRow>
    </SettingCard>,
  };

  const menu = <nav aria-label="Seções das configurações" className="set-nav">
    {groups.map(([name, list]) => <div key={name} className="set-group">
      <h2>{name}</h2>
      <ul>{list.map((s) => <li key={s.id}>
        <a href={href(s.id)} aria-current={s.id === chosen ? 'true' : undefined}>
          <span className="set-tile" data-section={s.id} aria-hidden="true"><s.icon /></span>
          <span className="set-nav-text"><strong>{s.label}</strong><small data-alert={s.alert || undefined}>{s.now}</small></span>
          <span className="set-nav-go" aria-hidden="true"><ChevronRight /></span>
        </a>
      </li>)}</ul>
    </div>)}
  </nav>;
  const detail = current && <div className="set-detail" id={`section-${current.id}`}>
    <header className="set-head">
      <span className="set-tile" data-section={current.id} aria-hidden="true"><current.icon /></span>
      <div>
        {wide ? <h2 ref={title} tabIndex={-1}>{current.label}</h2> : <h1 ref={title} tabIndex={-1}>{current.label}</h1>}
        <p>{current.text}</p>
      </div>
    </header>
    {drive.alert && current.id !== 'drive' && <InlineAlert variant="notice"><Heading>Google Drive</Heading><Content>{drive.message} <Link href={href('drive')}>Abrir Google Drive</Link></Content></InlineAlert>}
    {body[current.id]()}
  </div>;

  if (wide) return <div ref={page} className="set-page"><PageTitle>Configurações</PageTitle><div className="set-panes">{menu}{detail}</div></div>;
  return <div ref={page} className="set-page">
    {detail ? <><a href="#/settings" className="set-back"><ChevronLeft />Configurações</a>{detail}</> : <><PageTitle>Configurações</PageTitle>{menu}</>}
  </div>;
}
