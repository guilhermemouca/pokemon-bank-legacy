import { useEffect, useRef, useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { ProgressBar } from '@react-spectrum/s2/ProgressBar';
import { NumberField } from '@react-spectrum/s2/NumberField';
import { ToastQueue } from '@react-spectrum/s2/Toast';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import {
  OFFLINE_GROUPS, clearGroup, clearOldCaches, clearSprites, downloadGroup, enforceLimit, fmtBytes, getLimitMb, promptInstall, setLimitMb, storageInfo, useGroupStatus, usePwa, type StorageInfo,
} from '../app/pwa';

const row = style({ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' });
const muted = style({ font: 'body-sm', margin: 0, color: 'neutral-subdued' });

/** Uso offline: instalação, downloads seletivos, espaço usado e limpeza. Só caches `pbl-*`; o progresso pessoal nunca é tocado. */
export default function OfflineSettings() {
  const pwa = usePwa();
  const { files, status, err, refresh } = useGroupStatus();
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [limit, setLimit] = useState(getLimitMb());
  const abort = useRef<AbortController | null>(null);
  const reload = async () => { setInfo(await storageInfo().catch(() => null)); await refresh(); };
  useEffect(() => { void reload(); return () => abort.current?.abort(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [files]);

  if (typeof caches === 'undefined') return <section aria-labelledby="st-off"><h2 id="st-off" className={style({ font: 'heading', margin: 0 })}>Uso offline</h2><p className={muted}>Este navegador não oferece cache local (Cache API); o uso offline não está disponível.</p></section>;

  const download = async (id: string) => {
    if (!files) return;
    abort.current = new AbortController(); setBusy(id); setProgress([0, 1]);
    try { await downloadGroup(id, files, (d, t) => setProgress([d, t]), abort.current.signal); ToastQueue.positive('Download concluído.'); }
    catch (e) { if (!abort.current.signal.aborted) ToastQueue.negative(`Falha no download: ${e instanceof Error ? e.message : String(e)}`); }
    setBusy(null); setProgress(null); await reload();
  };
  const remove = async (id: string) => { if (files) { await clearGroup(id, files); await reload(); } };

  return (
    <section aria-labelledby="st-off" className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
      <h2 id="st-off" className={style({ font: 'heading', margin: 0 })}>Uso offline e instalação</h2>
      <p className={muted}>
        Conexão: <strong>{pwa.online ? 'online' : 'offline'}</strong>. {pwa.standalone ? 'O app está instalado.' : ''} A estrutura do app, o progresso e as configurações funcionam sem rede; os dados de catálogo ficam disponíveis offline depois de lidos ou baixados abaixo.
        Os caches são descartáveis e separados do seu progresso pessoal.
      </p>
      {!pwa.standalone && (
        <div className={row}>
          {pwa.installable
            ? <Button variant="secondary" onPress={() => void promptInstall()}>Instalar o app</Button>
            : <span className={muted}>Instalação: no Chrome/Edge use o ícone de instalar na barra de endereço; no Safari (iOS) use Compartilhar → Adicionar à Tela de Início; no Firefox para computador a instalação não é oferecida (o uso offline continua funcionando).</span>}
        </div>
      )}
      {!pwa.supported && <p className={muted}>Service Worker indisponível neste navegador ou contexto (é necessário HTTPS); sem uso offline.</p>}
      {err && <p className={muted}>Lista de arquivos indisponível: {err}</p>}
      <ul className={style({ listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 })}>
        {OFFLINE_GROUPS.map((g) => {
          const s = status.find((x) => x.id === g.id);
          const full = s && s.cached === s.files && s.files > 0;
          return (
            <li key={g.id} className={row}>
              <div className={style({ flexGrow: 1, minWidth: 200 })}>
                <strong>{g.label}</strong> <span className={muted}>— {g.description}</span><br />
                <span className={muted}>{s ? `${s.cached}/${s.files} arquivos offline · download ≈ ${fmtBytes(s.gzipBytes)} (compactado)` : 'carregando…'}{full ? ' · disponível offline' : ''}</span>
              </div>
              <Button variant="secondary" isDisabled={!files || !!busy || !!full || !pwa.online} onPress={() => void download(g.id)}>{full ? 'Baixado' : 'Baixar'}</Button>
              <Button variant="secondary" fillStyle="outline" isDisabled={!s || s.cached === 0 || !!busy} onPress={() => void remove(g.id)}>Remover</Button>
            </li>
          );
        })}
      </ul>
      {busy && progress && <ProgressBar label="Baixando" value={progress[0]} maxValue={progress[1]} />}
      {busy && <div><Button variant="secondary" onPress={() => abort.current?.abort()}>Cancelar</Button></div>}
      <p className={muted}>Sprites não são baixados em massa: apenas os já exibidos ficam em cache, até o limite abaixo.</p>
      <div className={row}>
        <NumberField label="Limite do cache (MB)" minValue={1} maxValue={1024} value={limit} onChange={(v) => { if (Number.isFinite(v)) { setLimit(v); setLimitMb(v); } }} styles={style({ width: 180 })} />
        <Button variant="secondary" onPress={() => void enforceLimit().then((n) => { ToastQueue.neutral(n ? `${n} sprite(s) antigos removidos.` : 'Dentro do limite.'); return reload(); })}>Aplicar limite</Button>
        <Button variant="secondary" fillStyle="outline" onPress={() => void clearSprites().then(reload)}>Limpar sprites em cache</Button>
        <Button variant="secondary" fillStyle="outline" onPress={() => void clearOldCaches().then((n) => { ToastQueue.neutral(n ? `${n} cache(s) de versões antigas removidos.` : 'Nenhum cache antigo.'); return reload(); })}>Limpar versões antigas</Button>
      </div>
      {info && <p className={muted}>Em cache: estrutura {fmtBytes(info.shell)} · catálogos {fmtBytes(info.data)} · sprites {fmtBytes(info.sprites)}{info.quota ? ` · espaço do navegador: ${fmtBytes(info.usage ?? 0)} usados de ${fmtBytes(info.quota)} (estimativa)` : ''}.</p>}
    </section>
  );
}
