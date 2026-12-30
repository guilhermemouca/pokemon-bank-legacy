import { useEffect, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import ChartPie from '@react-spectrum/s2/icons/ChartPie';
import Lock from '@react-spectrum/s2/icons/Lock';
import SaveFloppy from '@react-spectrum/s2/icons/SaveFloppy';
import { useApp } from '../../app/context';
import { ToastQueue } from '../../app/toasts';
import { SettingCard, SettingRow } from './parts';

interface Storage { persisted: boolean | null; usage: number | null; quota: number | null }
const size = (n: number) => n >= 1073741824 ? `${(n / 1073741824).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB` : `${(n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;

export default function StorageSettings() {
  const { db, dbProblem } = useApp();
  const [storage, setStorage] = useState<Storage>({ persisted: null, usage: null, quota: null });
  useEffect(() => {
    let alive = true;
    void (async () => {
      const s = navigator.storage;
      if (!s) return;
      const est = await s.estimate?.();
      const persisted = s.persisted ? await s.persisted() : null;
      if (alive) setStorage({ persisted, usage: est?.usage ?? null, quota: est?.quota ?? null });
    })();
    return () => { alive = false; };
  }, []);
  async function requestPersist() {
    const ok = await navigator.storage?.persist?.();
    setStorage((s) => ({ ...s, persisted: ok ?? null }));
    ToastQueue[ok ? 'positive' : 'neutral'](ok ? 'Armazenamento persistente concedido.' : 'O navegador não concedeu persistência; faça backups periódicos.');
  }
  return <SettingCard>
    <SettingRow icon={SaveFloppy} title="Seu progresso" text={db ? 'Salvo neste navegador, neste aparelho. Limpar os dados do site apaga tudo; limpar só o cache é seguro.' : `Indisponível${dbProblem ? `: ${dbProblem}` : ''}`} />
    <SettingRow icon={Lock} title="Proteção contra limpeza automática"
      text={storage.persisted === null ? 'Este navegador não informa.' : storage.persisted ? 'Ativa: o navegador não apaga o progresso para liberar espaço.' : 'Inativa: com pouco espaço, o navegador pode apagar o progresso.'}>
      {storage.persisted === false && <Button variant="secondary" onPress={() => void requestPersist()}>Ativar proteção</Button>}
    </SettingRow>
    <SettingRow icon={ChartPie} title="Espaço usado pelo site" text={storage.usage === null ? 'Este navegador não informa.' : `${size(storage.usage)}${storage.quota ? ` de ${size(storage.quota)} disponíveis` : ''} (estimativa do navegador)`} />
  </SettingCard>;
}
