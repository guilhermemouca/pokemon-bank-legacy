import { useState } from 'react';
import { ActionButton } from '@react-spectrum/s2/ActionButton';
import { DialogTrigger } from '@react-spectrum/s2/Dialog';
import { Popover } from '@react-spectrum/s2/Popover';
import HelpCircle from '@react-spectrum/s2/icons/HelpCircle';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { areaAccess, directions } from '../../domain/area-links';
import type { AreaStop } from '../../domain/area-stops';
import { Chance, Method } from '../../ui/Encounter';

export interface Spawn { id: string; key: string; name: string; wanted: boolean; method: string; rest: string; chance: number | null }

export function AreaHelp({ stop, game, spawns, when, onSelect }: { stop: AreaStop; game: string; spawns: () => Spawn[]; when: string; onSelect: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const note = areaAccess(stop.slug ?? '', game);
  const [n, w, e, s] = directions(stop.slug ?? '', game) ?? [];
  const list = open ? spawns() : [];
  return <DialogTrigger isOpen={open} onOpenChange={setOpen}>
    <ActionButton isQuiet size="S" aria-label={'Onde fica ' + stop.name + ' e o que aparece'}><HelpCircle /></ActionButton>
    <Popover size="M" aria-label={'Sobre ' + stop.name}>
      <div className={'area-location ' + style({ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, font: 'body-sm', textAlign: 'center' })}>
        <strong>{stop.region ?? 'Região não catalogada'}</strong>
        <div className="area-compass">
          {n && <div className="north"><b>↑ Norte</b>{n}</div>}
          {w && <div className="west"><b>← Oeste</b>{w}</div>}
          <strong>{stop.name}</strong>
          {e && <div className="east"><b>Leste →</b>{e}</div>}
          {s && <div className="south"><b>↓ Sul</b>{s}</div>}
        </div>
        {note && <div>{note}</div>}
        {!note && !n && !s && !w && !e && <div>Conexões ainda não catalogadas.</div>}
        <h4 className={style({ font: 'title-sm', margin: 0, marginTop: 8 })}>Todos os encontros{when && ' · ' + when}</h4>
        <ul className="area-spawns">
          {list.map(row => <li key={row.id}>
            <ActionButton isQuiet size="S" onPress={() => { setOpen(false); onSelect(row.key); }}>{row.wanted ? row.name + ' · alvo' : row.name}</ActionButton>
            {row.method === 'Fixo' ? <span /> : <Chance value={row.chance} />}
            <span><Method method={row.method} />{row.rest && ' · ' + row.rest}</span>
          </li>)}
        </ul>
      </div>
    </Popover>
  </DialogTrigger>;
}
