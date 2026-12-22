import { useState } from 'react';
import { Disclosure, DisclosureTitle, DisclosurePanel } from '@react-spectrum/s2/Disclosure';
import { gameArt } from './gameArt';
import './game-progress.css';
import { contextActions } from './context-menu';

export interface GameRow { id: string; name: string; done: number; total: number }
/** Primeiro os jogos com mais faltantes; completos vão para o fim. */
const byMissing = (a: GameRow, b: GameRow) => (b.total - b.done) - (a.total - a.done) || a.name.localeCompare(b.name, 'pt-BR');
const FIRST = 6;
const initials = (name: string) => name.replace(/\(.*?\)/g, '').split(/[\s/:]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** Cartões de progresso por jogo. Poucos por vez, para a tela do celular continuar leve. */
export function GameGrid({ rows, selected, onSelect }: { rows: readonly GameRow[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const [all, setAll] = useState(false);
  /** Capas que não carregaram (offline ou fonte fora do ar): as iniciais ocupam o lugar. */
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const sorted = [...rows].sort(byMissing);
  const shown = all ? sorted : sorted.slice(0, FIRST);
  return <div className="game-progress">
    <ul aria-label="Progresso por jogo">
      {shown.map((r) => {
        const art = gameArt(r.id, r.name)[0];
        return <li key={r.id} {...contextActions(r.name, () => [
          { id: 'only', label: selected === r.id ? 'Mostrar todos os jogos' : 'Ver só este jogo', run: () => onSelect(selected === r.id ? null : r.id) },
          { id: 'copy', label: 'Copiar progresso', run: () => void navigator.clipboard.writeText(`${r.name}: ${r.done}/${r.total}`).catch(() => undefined) },
        ])}>
          <button type="button" aria-pressed={selected === r.id} onClick={() => onSelect(selected === r.id ? null : r.id)}>
            {art && !broken.has(r.id) ? <img src={art} alt="" width="40" height="40" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken((b) => new Set(b).add(r.id))} /> : <span className="game-noart" aria-hidden="true">{initials(r.name)}</span>}
            <span className="game-name">{r.name}</span>
            <span className="game-count">{!r.total ? 'Só extras' : r.done === r.total ? '✓ Completo' : `${r.total - r.done === 1 ? 'Falta 1' : `Faltam ${r.total - r.done}`} de ${r.total}`}</span>
            <span className="game-track" aria-hidden="true"><span style={{ width: `${r.total ? (r.done / r.total) * 100 : 0}%` }} /></span>
          </button>
        </li>;
      })}
    </ul>
    {sorted.length > FIRST && <button type="button" className="game-more" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Mostrar menos jogos' : `Ver todos os ${sorted.length} jogos`}</button>}
  </div>;
}

/** Versão recolhida para as ferramentas em que o jogo é um recorte secundário. Só calcula ao abrir. */
export function GameDisclosure({ rows, selected, onSelect, note }: { rows: () => GameRow[]; selected: string | null; onSelect: (id: string | null) => void; note: string }) {
  const [open, setOpen] = useState(false);
  const data = open ? rows() : [];
  const current = selected && data.find((r) => r.id === selected);
  return <div className="game-disclosure">
    <Disclosure isExpanded={open} onExpandedChange={setOpen}>
      <DisclosureTitle>{current ? `Por jogo · ${current.name}` : selected ? 'Por jogo (filtrado)' : 'Por jogo'}</DisclosureTitle>
      <DisclosurePanel>
        {open && <><p>{note}</p><GameGrid rows={data} selected={selected} onSelect={onSelect} /></>}
      </DisclosurePanel>
    </Disclosure>
  </div>;
}
