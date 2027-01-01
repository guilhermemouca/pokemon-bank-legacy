import { useState } from 'react';
import { Button } from '@react-spectrum/s2/Button';
import { Dialog, Heading, Content } from '@react-spectrum/s2/Dialog';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { TextArea } from '@react-spectrum/s2/TextArea';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { ToastQueue } from '../../app/toasts';
import type { BoxEntry } from '../../domain/boxes';
import { missingText, type OrderContext } from '../../domain/dex-order';

/** Lista de faltantes para copiar ou enviar: por jogo (o que abrir) ou por caixa (onde guardar). */
export default function MissingList({ entries, context, onClose }: { entries: readonly BoxEntry[]; context: OrderContext; onClose: () => void }) {
  const [by, setBy] = useState<'origin' | 'box'>('origin');
  const text = missingText(entries, by, context);
  return <Dialog isDismissible size="L">
    <Heading slot="title">Faltantes da visualização atual</Heading>
    <Content>
      <div className={style({ display: 'flex', flexDirection: 'column', gap: 12 })}>
        <SegmentedControl aria-label="Organizar a lista" selectedKey={by} onSelectionChange={(k) => setBy(k as 'origin' | 'box')}>
          <SegmentedControlItem id="origin">Por jogo</SegmentedControlItem>
          <SegmentedControlItem id="box">Por caixa</SegmentedControlItem>
        </SegmentedControl>
        <TextArea label={by === 'origin' ? 'Pokémon por origem desejada' : 'Pokémon e posições nas caixas'} isReadOnly value={text} styles={style({ width: 'full' })} />
        <div className={style({ display: 'flex', flexWrap: 'wrap', gap: 8 })}>
          <Button variant="accent" onPress={async () => {
            try { await navigator.clipboard.writeText(text); ToastQueue.positive('Lista copiada.'); }
            catch { ToastQueue.info('Selecione o texto da lista para copiar.'); }
          }}>Copiar lista</Button>
          {'share' in navigator && <Button variant="secondary" onPress={() => void navigator.share({ title: 'Faltantes da living dex', text }).catch((e: Error) => { if (e.name !== 'AbortError') ToastQueue.info('Não foi possível compartilhar. Use Copiar lista.'); })}>Compartilhar</Button>}
          <Button variant="secondary" onPress={onClose}>Fechar lista</Button>
        </div>
      </div>
    </Content>
  </Dialog>;
}
