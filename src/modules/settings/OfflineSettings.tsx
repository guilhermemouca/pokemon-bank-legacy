import { useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { Button } from '@react-spectrum/s2/Button';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { NumberField } from '@react-spectrum/s2/NumberField';
import { ProgressBar } from '@react-spectrum/s2/ProgressBar';
import { Tooltip, TooltipTrigger } from '@react-spectrum/s2/Tooltip';
import Apps from '@react-spectrum/s2/icons/Apps';
import ChartPie from '@react-spectrum/s2/icons/ChartPie';
import CheckmarkCircle from '@react-spectrum/s2/icons/CheckmarkCircle';
import Data from '@react-spectrum/s2/icons/Data';
import Delete from '@react-spectrum/s2/icons/Delete';
import DeviceMobile from '@react-spectrum/s2/icons/DeviceMobile';
import Download from '@react-spectrum/s2/icons/Download';
import Images from '@react-spectrum/s2/icons/Images';
import Layers from '@react-spectrum/s2/icons/Layers';
import Location from '@react-spectrum/s2/icons/Location';
import Target from '@react-spectrum/s2/icons/Target';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { InstallApp } from '../../app/InstallApp';
import { cancelDownload, clearOldCaches, clearPack, downloadPacks, enforceLimit, fmtBytes, getLimitMb, setLimitMb, useOffline, type Pack, type PackId } from '../../app/offline';
import { usePwa } from '../../app/pwa';
import { ToastQueue } from '../../app/toasts';
import { plural } from '../../domain/text';
import { SettingCard, SettingRow, type SettingIcon } from './parts';

const ICONS: Record<PackId, SettingIcon> = { app: Apps, sprites: Images, core: Data, encounters: Location, moves: Layers, planner: Target };
const count = (n: number) => n.toLocaleString('pt-BR');

/** O aviso sai daqui, e não do componente, porque a pessoa pode já estar em outra tela quando o download termina. */
async function download(packs: Pack[], done: string) {
  const r = await downloadPacks(packs).catch(() => ({ state: 'offline' as const }));
  if (r.state === 'done') ToastQueue.positive(done);
  else if (r.state === 'partial') ToastQueue.neutral(`${plural(r.failed, 'arquivo não foi baixado', 'arquivos não foram baixados')}. Tente de novo para baixar só o que falta.`);
  else if (r.state === 'full') ToastQueue.negative('Não há espaço suficiente neste navegador. O que já foi baixado continua guardado.');
  else if (r.state === 'offline') ToastQueue.negative('A conexão falhou. O que já foi baixado continua guardado.');
}

/** Uso offline: baixar tudo, escolher partes, instalar e cuidar do espaço. O progresso pessoal nunca é tocado. */
export default function OfflineSettings() {
  const pwa = usePwa();
  const { packs, status, info, error, run, refresh } = useOffline();
  const [limit, setLimit] = useState(getLimitMb());

  if (typeof caches === 'undefined' || !pwa.supported) {
    return <InlineAlert variant="notice"><Heading>Uso offline indisponível</Heading><Content>Este navegador não guarda o site para uso sem internet. Tente em uma janela comum (não anônima) ou em outro navegador.</Content></InlineAlert>;
  }

  const known = !!packs && packs.every((p) => status[p.id]);
  const total = packs?.reduce((n, p) => n + p.items.length, 0) ?? 0;
  const missing = packs?.reduce((n, p) => n + (status[p.id]?.missing ?? 0), 0) ?? 0;
  const cached = packs?.reduce((n, p) => n + (status[p.id]?.cached ?? 0), 0) ?? 0;
  const complete = known && cached === total;
  // Só visitar o site já guarda alguns arquivos; "o que falta" só faz sentido depois de um download.
  const resumed = known && cached > total / 2;
  const blocked = !known || !!run || !pwa.online || pwa.updateReady;
  const removable = packs?.filter((p) => p.id !== 'app' && status[p.id]?.cached) ?? [];

  return <>
    {pwa.updateReady && <InlineAlert variant="notice"><Heading>Há uma versão nova</Heading><Content>Use “Atualizar app” antes de baixar, para não guardar arquivos da versão antiga.</Content></InlineAlert>}
    <section className="page-card offline-hero" data-complete={complete || undefined} aria-labelledby="offline-all">
      <span className="set-tile" aria-hidden="true">{complete ? <CheckmarkCircle /> : <Download />}</span>
      <div className="offline-hero-text">
        <h3 id="offline-all">{complete ? 'Tudo pronto para usar sem internet' : 'Use o site sem internet'}</h3>
        <p>{error ? 'Não foi possível ver a lista de arquivos. Confira a conexão e abra esta seção de novo.'
          : run ? 'Pode usar as outras telas enquanto isso. Só não feche o site.'
          : !known ? 'Verificando o que já está guardado…'
            : complete ? `Telas, catálogos e imagens guardados neste aparelho (${count(total)} arquivos).`
              : `Guarda todas as telas, os catálogos e as imagens dos Pokémon. ${resumed ? 'Faltam' : 'São'} cerca de ${fmtBytes(missing)}.`}</p>
        {!pwa.online && !complete && <p><strong>Você está sem conexão.</strong> Dá para baixar quando ela voltar.</p>}
      </div>
      {run ? <div className="offline-hero-run">
        <ProgressBar label="Baixando" value={run.done} maxValue={run.total} styles={style({ width: 'full' })}
          valueLabel={run.done ? `${count(run.done)} de ${count(run.total)} arquivos` : 'preparando…'} />
        <Button variant="secondary" onPress={cancelDownload}>Cancelar</Button>
      </div> : !complete && <Button variant="accent" size="L" isDisabled={blocked} onPress={() => void download(packs!, 'Tudo baixado. O site já funciona sem internet.')}>
        {resumed ? 'Baixar o que falta' : 'Baixar tudo'}
      </Button>}
    </section>

    {!pwa.standalone && <SettingCard>
      <SettingRow icon={DeviceMobile} title="Instalar como aplicativo" text="Abre em janela própria, com ícone na tela inicial ou no menu." ><InstallApp /></SettingRow>
    </SettingCard>}

    <SettingCard title="Escolher o que guardar" text="Se preferir economizar espaço, baixe só uma parte.">
      {packs?.map((p) => {
        const s = status[p.id];
        const full = !!s && s.cached === s.total;
        const busy = run?.ids.includes(p.id) ?? false;
        return <SettingRow key={p.id} inline icon={ICONS[p.id]} title={p.label}
          text={<>{p.description}<span className="set-state" data-ok={full || undefined}>{full && <CheckmarkCircle />}{!s ? 'verificando…' : full ? 'Guardado' : s.cached ? `${count(s.cached)} de ${count(s.total)} arquivos · faltam ${fmtBytes(s.missing)}` : fmtBytes(p.bytes)}</span></>}>
          {!full && <Button variant="secondary" isDisabled={blocked} onPress={() => void download([p], `${p.label}: download concluído.`)} aria-label={`Baixar ${p.label}`}>{busy ? 'Baixando…' : 'Baixar'}</Button>}
          {p.id !== 'app' && !!s?.cached && <TooltipTrigger>
            <ActionButton isQuiet isDisabled={!!run} aria-label={`Remover ${p.label}`} onPress={() => void clearPack(p).then(refresh)}><Delete /></ActionButton>
            <Tooltip>Remover deste aparelho</Tooltip>
          </TooltipTrigger>}
        </SettingRow>;
      })}
      <p className="set-note">Capas dos jogos, retratos dos auxiliares, Google Drive e a agenda do Pokémon GO sempre dependem de conexão.</p>
    </SettingCard>

    <SettingCard title="Espaço">
      <SettingRow icon={ChartPie} title={info ? fmtBytes(info.shell + info.data + info.sprites) : 'Calculando…'}
        text={info ? `App ${fmtBytes(info.shell)} · catálogos ${fmtBytes(info.data)} · imagens ${fmtBytes(info.sprites)}. Remover downloads não apaga o seu progresso.` : undefined}>
        <Button variant="secondary" isDisabled={!removable.length || !!run} onPress={() => void Promise.all(removable.map(clearPack)).then(refresh).then(() => ToastQueue.neutral('Downloads removidos.'))}>Remover downloads</Button>
      </SettingRow>
      <Disclosure isQuiet>
        <DisclosureTitle level={4}>Limite e limpeza avançada</DisclosureTitle>
        <DisclosurePanel>
          <div className="set-advanced">
            <NumberField label="Limite (MB)" minValue={1} maxValue={1024} value={limit} onChange={(v) => { if (Number.isFinite(v)) { setLimit(v); setLimitMb(v); } }} styles={style({ width: 160 })} />
            <Button variant="secondary" isDisabled={!!run} onPress={() => void enforceLimit().then((n) => { ToastQueue.neutral(n ? `${plural(n, 'imagem antiga removida', 'imagens antigas removidas')}.` : 'Dentro do limite.'); return refresh(); })}>Aplicar limite</Button>
            <Button variant="secondary" isDisabled={!!run} onPress={() => void clearOldCaches().then((n) => { ToastQueue.neutral(n ? `${plural(n, 'cache de versão antiga removido', 'caches de versões antigas removidos')}.` : 'Nenhum cache antigo.'); return refresh(); })}>Limpar versões antigas</Button>
          </div>
          <p className="set-note">Aplicar o limite apaga primeiro as imagens mais antigas; os catálogos ficam.</p>
        </DisclosurePanel>
      </Disclosure>
    </SettingCard>
  </>;
}
