import { useState } from 'react';
import { Dialog, Heading, Content } from '@react-spectrum/s2/Dialog';
import { SegmentedControl, SegmentedControlItem } from '@react-spectrum/s2/SegmentedControl';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { REGIONS } from '../../catalog/boxspec';
import type { Box } from '../../domain/boxes';
import { nearlyDone, NEARLY } from '../../domain/box-navigation';
import { plural } from '../../domain/text';
import { EditionIcon } from '../../ui/Edition';

type Show = 'all' | 'missing' | 'near';
/** Todas as caixas em uma tela, por região, com o que falta em cada uma. Tocar leva à caixa. */
export default function BoxMap({ boxes, progress, current, onGo, onClose }: { boxes: readonly Box[]; progress: readonly { done: number; total: number }[]; current: readonly number[]; onGo: (index: number) => void; onClose: () => void }) {
  const [show, setShow] = useState<Show>('all');
  const left = (b: Box) => progress[b.index]!.total - progress[b.index]!.done;
  const shown = boxes.filter((b) => show === 'all' || (show === 'missing' ? left(b) > 0 : nearlyDone(progress[b.index]!)));
  const regions = [...new Set(shown.map((b) => b.region))];
  const near = boxes.filter((b) => nearlyDone(progress[b.index]!)).length;
  const complete = boxes.filter((b) => progress[b.index]!.total > 0 && left(b) === 0).length;
  return <Dialog isDismissible size="XL">
    <Heading slot="title">Mapa das caixas</Heading>
    <Content>
      <div className={style({ display: 'flex', flexDirection: 'column', gap: 12 })}>
        <span role="status">{`${plural(complete, 'caixa completa', 'caixas completas')} de ${boxes.length}.`}</span>
        <SegmentedControl aria-label="Caixas mostradas" selectedKey={show} onSelectionChange={(k) => setShow(k as Show)}>
          <SegmentedControlItem id="all">Todas</SegmentedControlItem>
          <SegmentedControlItem id="missing">Faltando</SegmentedControlItem>
          <SegmentedControlItem id="near">{`Quase (${near})`}</SegmentedControlItem>
        </SegmentedControl>
        {show === 'near' && <span>{`Caixas em que faltam de 1 a ${NEARLY}.`}</span>}
        {!shown.length && <span>{show === 'near' ? 'Nenhuma caixa nesta faixa agora.' : 'Todas as caixas estão completas.'}</span>}
        {regions.map((id) => {
          const list = shown.filter((b) => b.region === id);
          const name = REGIONS.find((r) => r.id === id)?.name ?? 'Unknown Origin';
          const missing = list.reduce((n, b) => n + left(b), 0);
          return <section key={id} aria-label={name}>
            <h3 className="map-region"><EditionIcon id={id} region />{name}<small>{missing ? `${missing === 1 ? 'falta' : 'faltam'} ${missing}` : '✓ completa'}</small></h3>
            <div className="map-boxes">{list.map((b) => {
              const { done, total } = progress[b.index]!;
              return <button type="button" key={b.id} aria-current={current.includes(b.index) || undefined} data-full={(total > 0 && done === total) || undefined}
                aria-label={`${b.name}, caixa ${b.index + 1}: ${done} de ${total} obtidos`} onClick={() => { onGo(b.index); onClose(); }}>
                <span>{b.name.startsWith(name + ' ') && b.name.length > name.length + 1 ? b.name.slice(name.length + 1) : b.name}</span>
                <small>{total > 0 && done === total ? '✓ completa' : `${done}/${total}`}</small>
                <i aria-hidden="true" style={{ width: `${total ? (100 * done) / total : 0}%` }} />
              </button>;
            })}</div>
          </section>;
        })}
      </div>
    </Content>
  </Dialog>;
}
