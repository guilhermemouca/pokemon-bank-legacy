import { plural } from '../domain/text';
import { localDay } from '../domain/local-date';
import { flushAll } from '../app/flush';
import { settingSection, choices, quickIds } from '../app/quick-nav';
import { Picker, PickerItem } from '@react-spectrum/s2/Picker';
import { Switch } from '@react-spectrum/s2/Switch';
import { useDrive } from '../drive/sync';
import DriveSettings from '../drive/DriveSettings';
import { useEffect, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { FileTrigger } from '@react-spectrum/s2/FileTrigger';
import { DialogContainer } from '@react-spectrum/s2/Dialog';
import { AlertDialog } from '@react-spectrum/s2/AlertDialog';
import { ToastQueue } from '../app/toasts';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { LabeledValue } from '@react-spectrum/s2/LabeledValue';
import { Link } from '@react-spectrum/s2/Link';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';
import ThemePicker from '../app/ThemePicker';
import { PageTitle } from '../ui/Assistant';
import { SectionIndex } from '../ui/Toolbox';
import { useMediaQuery } from '../app/routes';
import { loadManifest } from '../data/catalog';
import MethodSettings from './MethodSettings';
import OfflineSettings from './OfflineSettings';
import ShortcutsReference from './ShortcutsReference';
import { makeBackup, parseBackup, type Backup } from '../progress/backup';
import { getLastBackup, getReminderDays, setLastBackup, setReminderDays, summarizeBackup } from '../progress/backup-reminder';
import { NumberField } from '@react-spectrum/s2/NumberField';

interface Storage { persisted: boolean | null; usage: number | null; quota: number | null }
const mb = (n: number | null) => (n === null ? 'indisponível' : `${(n / 1048576).toFixed(1)} MB`);

const SECTIONS = [
  { id: 'navigation', label: 'Interface e navegação' }, { id: 'backup', label: 'Backup' }, { id: 'drive', label: 'Google Drive' }, { id: 'storage', label: 'Armazenamento' },
  { id: 'offline', label: 'Uso offline' }, { id: 'methods', label: 'Métodos de obtenção' }, { id: 'keyboard', label: 'Atalhos de teclado' }, { id: 'about', label: 'Sobre' },
];

export default function Settings() {
  const { db, store, challenges, moveDex, abilityDex, special, specialLinks, dbProblem, prefs, setPref } = useApp();
  const pins = quickIds(prefs.quickModules);
  const drive = useDrive();
  const narrow = useMediaQuery('(max-width: 767px)');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(drive.conflicts ? ['drive'] : []));
  const disclosure = (id: string) => ({
    isExpanded: expanded.has(id),
    onExpandedChange: (open: boolean) => setExpanded(previous => {
      const next = new Set(previous);
      if (open) next.add(id); else next.delete(id);
      return next;
    }),
  });
  useEffect(() => {
    let frame = 0;
    function jump() {
      cancelAnimationFrame(frame);
      const id = settingSection(window.location.hash);
      if (!id) return;
      setExpanded(previous => new Set(previous).add(id));
      frame = requestAnimationFrame(() => {
        const group = document.getElementById('section-' + id);
        const label = group?.querySelector<HTMLElement>('h2[tabindex], button[aria-expanded]');
        label?.focus({preventScroll:true});
        group?.scrollIntoView({block:'start'});
      });
    }
    jump();
    window.addEventListener('hashchange', jump);
    window.addEventListener('pbl-setting-focus', jump);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', jump);
      window.removeEventListener('pbl-setting-focus', jump);
    };
  }, []);
  const [storage, setStorage] = useState<Storage>({ persisted: null, usage: null, quota: null });
  const [pending, setPending] = useState<{ backup: Backup; goals: number; exportedAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastBackup, setLast] = useState(getLastBackup());
  const [remind, setRemind] = useState(getReminderDays());

  useEffect(() => {
    void (async () => {
      const s = navigator.storage;
      if (!s) return;
      const est = s.estimate ? await s.estimate() : null;
      setStorage({ persisted: s.persisted ? await s.persisted() : null, usage: est?.usage ?? null, quota: est?.quota ?? null });
    })();
  }, []);

  async function exportBackup() {
    if (!db) return setError('Este navegador não permite salvar o progresso; não há o que exportar.');
    setBusy(true);
    try {
      await flushAll({ store, challenges, moveDex, abilityDex, special, specialLinks });
      const m = await loadManifest().catch(() => null);
      const snap = await db.snapshot(m ? `import-${m.source.revision.slice(0, 10)}` : 'import-desconhecido');
      const file = makeBackup(snap.progress, snap.settings);
      const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `pokebridge-backup-${localDay(file.exportedAt)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setLastBackup(file.exportedAt); setLast(file.exportedAt);
      ToastQueue.positive(`Backup exportado (${snap.progress.goals.length} objetivos).`);
      setError(null);
    } catch (e) {
      setError(`Falha ao exportar: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function chooseFile(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    const text = await f.text().catch(() => null);
    if (text === null) return setError('Não foi possível ler o arquivo escolhido.');
    const parsed = parseBackup(text);
    if (!parsed.ok) return setError(parsed.error);
    setError(null);
    setPending({ backup: parsed.backup, goals: parsed.summary.goals, exportedAt: parsed.summary.exportedAt });
  }

  async function restore() {
    if (!pending || !db) return;
    setBusy(true);
    try {
      await flushAll({ store, challenges, moveDex, abilityDex, special, specialLinks });
      await db.replaceAll(pending.backup.data, pending.backup.settings);
      // Recarrega progresso e preferências, para nada antigo em memória sobrescrever o que foi restaurado.
      window.dispatchEvent(new Event('pbl-progress-replaced'));
      ToastQueue.positive('Backup restaurado.');
      setError(null);
    } catch (e) {
      setError(`Falha ao restaurar (nada foi alterado se a transação não concluiu): ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  async function requestPersist() {
    const ok = await navigator.storage?.persist?.();
    setStorage((s) => ({ ...s, persisted: ok ?? null }));
    ToastQueue[ok ? 'positive' : 'neutral'](ok ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu persistência; faça backups periódicos.');
  }

  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 720 })}>
      <PageTitle>Configurações</PageTitle>
      <SectionIndex items={SECTIONS} onSelect={(id) => {
        const href = '#/settings?section=' + id;
        if (window.location.hash === href) window.dispatchEvent(new Event('pbl-setting-focus'));
        else window.location.hash = href;
      }} />
      {error && <InlineAlert variant="negative"><Heading>Não foi possível concluir</Heading><Content>{error}</Content></InlineAlert>}
      <section id="section-navigation" aria-labelledby="st-navigation" className="interface-options">
        <h2 tabIndex={-1} id="st-navigation" className={style({ font: 'heading', margin: 0 })}>Interface e navegação</h2>
        {narrow && <div><ThemePicker /></div>}
        <Switch isSelected={prefs.compactLayout === true} onChange={on => setPref('compactLayout', on)}>Layout compacto</Switch>
        <Switch isSelected={prefs.assistant !== false} onChange={on => setPref('assistant', on)}>Dicas da Brigette e do Professor Willow</Switch>
        <span className={style({ font: 'body-sm' })}>Escolha os dois atalhos da barra inferior e da busca de telas. Selecionar o outro atalho troca as posições.</span>
        <div className="shortcut-pickers">
          {pins.map((id, i) => <Picker key={i} label={'Atalho ' + (i + 1)} selectedKey={id}
            styles={style({ width: 'full', minWidth: 0 })}
            onSelectionChange={key => {
              if (key == null) return;
              setPref('quickModules', pins.map((value, index) => index === i ? String(key) : value === key ? id : value));
            }}>
            {choices.map(r => <PickerItem id={r.id} key={r.id}>{r.title}</PickerItem>)}
          </Picker>)}
        </div>
        <div><Button variant="secondary" onPress={() => setPref('quickModules', quickIds(null))}>Restaurar atalhos</Button></div>
      </section>
      <section id="section-backup" aria-labelledby="st-backup" className={'page-card ' + style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
        <h2 tabIndex={-1} id="st-backup" className={style({ font: 'heading', margin: 0 })}>Backup</h2>
        <p className={style({ font: 'body-sm', margin: 0 })}>Último neste dispositivo: <strong>{lastBackup ? new Date(lastBackup).toLocaleString('pt-BR') : 'nunca'}</strong>.</p>
        <div className={style({ display: 'flex', gap: 8, flexWrap: 'wrap' })}>
          <Button variant="accent" isDisabled={!db || busy} onPress={() => void exportBackup()}>Exportar backup</Button>
          <FileTrigger acceptedFileTypes={['application/json', '.json']} onSelect={(f) => void chooseFile(f)}>
            <Button variant="secondary" isDisabled={!db || busy}>Restaurar de arquivo…</Button>
          </FileTrigger>
        </div>
        <Disclosure>
          <DisclosureTitle>Lembrete e conteúdo do backup</DisclosureTitle>
          <DisclosurePanel>
            <NumberField label="Lembrete em dias (0 desativa)" minValue={0} maxValue={365} value={remind} onChange={(v) => { if (Number.isFinite(v)) { setRemind(v); setReminderDays(v); } }} styles={style({ width: 280, maxWidth: 'full' })} />
            <p className={style({ font: 'body-sm' })}>Inclui progresso, preferências, perfis, exemplares, tarefas e caixas.</p>
          </DisclosurePanel>
        </Disclosure>
      </section>
      {drive.alert && <div role="alert">{drive.message}</div>}
      <div id="section-drive" className="settings-fold">
        <Disclosure {...disclosure('drive')}>
        <DisclosureTitle>Google Drive</DisclosureTitle>
        {/* Só com a seção aberta: o script de login do Google não é baixado por quem não usa o Drive. */}
        <DisclosurePanel>{expanded.has('drive') && <DriveSettings />}</DisclosurePanel>
        </Disclosure>
      </div>
      <div id="section-storage" className="settings-fold">
        <Disclosure {...disclosure('storage')}>
        <DisclosureTitle>Armazenamento</DisclosureTitle>
        <DisclosurePanel>
          <div className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
            <LabeledValue label="Progresso pessoal" value={db ? 'Salvo neste navegador' : `Indisponível${dbProblem ? `: ${dbProblem}` : ''}`} />
            <LabeledValue label="Persistência" value={storage.persisted === null ? 'Desconhecida' : storage.persisted ? 'Concedida' : 'Não concedida (o navegador pode apagar dados em pouco espaço)'} />
            <LabeledValue label="Uso / limite" value={`${mb(storage.usage)} / ${mb(storage.quota)}`} />
            {storage.persisted === false && <div><Button variant="secondary" onPress={() => void requestPersist()}>Solicitar armazenamento persistente</Button></div>}
            <p className={style({ font: 'body-sm', margin: 0 })}>
              Limpar os dados do site apaga o progresso local. Limpar só o cache é seguro.
            </p>
          </div>
        </DisclosurePanel>
        </Disclosure>
      </div>
      <div id="section-offline" className="settings-fold">
        <Disclosure {...disclosure('offline')}>
        <DisclosureTitle>Uso offline e instalação</DisclosureTitle>
        <DisclosurePanel><OfflineSettings /></DisclosurePanel>
        </Disclosure>
      </div>
      <div id="section-methods" className="settings-fold">
        <Disclosure {...disclosure('methods')}>
        <DisclosureTitle>Métodos de obtenção</DisclosureTitle>
        <DisclosurePanel><MethodSettings /></DisclosurePanel>
        </Disclosure>
      </div>
      <div id="section-keyboard" className="settings-fold">
        <Disclosure {...disclosure('keyboard')}>
        <DisclosureTitle>Atalhos de teclado</DisclosureTitle>
        <DisclosurePanel><p>Ctrl + K ou ⌘ + K abre a busca de telas. Enter abre o primeiro resultado.</p><ShortcutsReference /></DisclosurePanel>
        </Disclosure>
      </div>
      <div id="section-about" className="settings-fold">
        <Disclosure {...disclosure('about')}>
        <DisclosureTitle>{`Sobre · v${__APP_VERSION__}`}</DisclosureTitle>
        <DisclosurePanel>
          <div className={style({ display: 'flex', flexDirection: 'column', alignItems: 'start', gap: 8, font: 'body-sm' })}>
            <p className={style({ margin: 0 })}>Ferramenta gratuita e não oficial, sem afiliação com Nintendo, Game Freak ou The Pokémon Company.</p>
            <Link href="#/about">Ajuda, privacidade e créditos</Link>
            <Link href="#/changelog">Histórico de versões</Link>
          </div>
        </DisclosurePanel>
        </Disclosure>
      </div>
      <DialogContainer onDismiss={() => setPending(null)}>
        {pending && (
          <AlertDialog
            title="Substituir o progresso atual?"
            variant="destructive"
            primaryActionLabel="Substituir"
            cancelLabel="Cancelar"
            autoFocusButton="cancel"
            onPrimaryAction={() => void restore()}
            onCancel={() => setPending(null)}
          >
            {(() => { const x = summarizeBackup(pending.backup); return `Backup de ${x.exportedAt ? new Date(x.exportedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'data desconhecida'} (esquema v${x.schemaVersion}): ${plural(x.goals, 'objetivo', 'objetivos')}, ${plural(x.specimens, 'exemplar', 'exemplares')}, ${plural(x.registrations, 'registro', 'registros')}, ${plural(x.ownedGames, 'jogo', 'jogos')}, ${plural(x.personalActions, 'ação pessoal', 'ações pessoais')}, ${plural(x.plannerTasks, 'tarefa', 'tarefas')} do Planner, ${plural(x.customBoxes, 'caixa personalizada', 'caixas personalizadas')} e ${plural(x.settings, 'configuração', 'configurações')}. `; })()}
            Restaurar substitui todo o progresso atual neste navegador (a operação é atômica: se falhar, nada muda). Exporte um backup antes se quiser guardar o estado atual.
          </AlertDialog>
        )}
      </DialogContainer>
    </div>
  );
}
