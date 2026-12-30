import { useState } from 'react';
import { AlertDialog } from '@react-spectrum/s2/AlertDialog';
import { Button } from '@react-spectrum/s2/Button';
import { DialogContainer } from '@react-spectrum/s2/Dialog';
import { FileTrigger } from '@react-spectrum/s2/FileTrigger';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { NumberField } from '@react-spectrum/s2/NumberField';
import Bell from '@react-spectrum/s2/icons/Bell';
import Download from '@react-spectrum/s2/icons/Download';
import FolderOpen from '@react-spectrum/s2/icons/FolderOpen';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../../app/context';
import { flushAll } from '../../app/flush';
import { ToastQueue } from '../../app/toasts';
import { loadManifest } from '../../data/catalog';
import { localDay } from '../../domain/local-date';
import { plural } from '../../domain/text';
import { makeBackup, parseBackup, type Backup } from '../../progress/backup';
import { getLastBackup, getReminderDays, setLastBackup, setReminderDays, summarizeBackup } from '../../progress/backup-reminder';
import { fileDrop } from '../../ui/file-drop';
import { SettingCard, SettingRow } from './parts';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function BackupSettings() {
  const { db, store, challenges, moveDex, abilityDex, special, specialLinks } = useApp();
  const [pending, setPending] = useState<Backup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastBackup, setLast] = useState(getLastBackup());
  const [remind, setRemind] = useState(getReminderDays());

  async function exportBackup() {
    if (!db) return;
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
      ToastQueue.positive(`Backup exportado (${plural(snap.progress.goals.length, 'objetivo', 'objetivos')}).`);
      setError(null);
    } catch (e) {
      setError(`Falha ao exportar: ${message(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function chooseFile(f: File | undefined) {
    if (!f) return;
    const text = await f.text().catch(() => null);
    if (text === null) return setError('Não foi possível ler o arquivo escolhido.');
    const parsed = parseBackup(text);
    if (!parsed.ok) return setError(parsed.error);
    setError(null);
    setPending(parsed.backup);
  }

  async function restore() {
    if (!pending || !db) return;
    setBusy(true);
    try {
      await flushAll({ store, challenges, moveDex, abilityDex, special, specialLinks });
      await db.replaceAll(pending.data, pending.settings);
      // Recarrega progresso e preferências, para nada antigo em memória sobrescrever o que foi restaurado.
      window.dispatchEvent(new Event('pbl-progress-replaced'));
      ToastQueue.positive('Backup restaurado.');
      setError(null);
    } catch (e) {
      setError(`Falha ao restaurar (nada foi alterado se a transação não concluiu): ${message(e)}`);
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  return <>
    {error && <InlineAlert variant="negative"><Heading>Não foi possível concluir</Heading><Content>{error}</Content></InlineAlert>}
    {!db && <InlineAlert variant="notice"><Heading>Backup indisponível</Heading><Content>Este navegador não permite salvar o progresso; não há o que exportar ou restaurar.</Content></InlineAlert>}
    <div {...fileDrop((files) => void chooseFile(files[0]), !!db && !busy)}><SettingCard>
      <SettingRow icon={Download} title="Guardar uma cópia"
        text={<>Último neste aparelho: <strong>{lastBackup ? new Date(lastBackup).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca'}</strong>. Inclui progresso, preferências, perfis, exemplares, tarefas e caixas.</>}>
        <Button variant="accent" isDisabled={!db || busy} onPress={() => void exportBackup()}>Exportar backup</Button>
      </SettingRow>
      <SettingRow icon={FolderOpen} title="Voltar a uma cópia" text="Substitui o progresso deste navegador pelo do arquivo. Você confirma antes. No computador, também dá para soltar o arquivo aqui.">
        <FileTrigger acceptedFileTypes={['application/json', '.json']} onSelect={(f) => void chooseFile(f?.[0])}>
          <Button variant="secondary" isDisabled={!db || busy}>Restaurar de arquivo…</Button>
        </FileTrigger>
      </SettingRow>
      <SettingRow icon={Bell} title="Lembrete" text="Aviso na Visão geral quando o backup fica antigo. Zero desativa.">
        <NumberField label="Dias entre backups" minValue={0} maxValue={365} value={remind} styles={style({ width: 160 })}
          onChange={(v) => { if (Number.isFinite(v)) { setRemind(v); setReminderDays(v); } }} />
      </SettingRow>
    </SettingCard></div>
    <DialogContainer onDismiss={() => setPending(null)}>
      {pending && (
        <AlertDialog title="Substituir o progresso atual?" variant="destructive" primaryActionLabel="Substituir" cancelLabel="Cancelar" autoFocusButton="cancel"
          onPrimaryAction={() => void restore()} onCancel={() => setPending(null)}>
          {describe(pending)}
          Restaurar substitui todo o progresso atual neste navegador (a operação é atômica: se falhar, nada muda). Exporte um backup antes se quiser guardar o estado atual.
        </AlertDialog>
      )}
    </DialogContainer>
  </>;
}

function describe(backup: Backup) {
  const x = summarizeBackup(backup);
  const when = x.exportedAt ? new Date(x.exportedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'data desconhecida';
  return `Backup de ${when} (esquema v${x.schemaVersion}): ${plural(x.goals, 'objetivo', 'objetivos')}, ${plural(x.specimens, 'exemplar', 'exemplares')}, ${plural(x.registrations, 'registro', 'registros')}, ${plural(x.ownedGames, 'jogo', 'jogos')}, ${plural(x.personalActions, 'ação pessoal', 'ações pessoais')}, ${plural(x.plannerTasks, 'tarefa', 'tarefas')} do Planner, ${plural(x.customBoxes, 'caixa personalizada', 'caixas personalizadas')} e ${plural(x.settings, 'configuração', 'configurações')}. `;
}
