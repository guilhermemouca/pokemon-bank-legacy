import { useState, type ReactNode } from 'react';
import { useMediaQuery } from '../app/routes';
import { gameArt } from './gameArt';
import './game-progress.css';
import { contextActions } from './context-menu';

export interface GameRow { id: string; name: string; done: number; total: number; /** Símbolo próprio, no lugar da capa. */ art?: ReactNode; /** Pokémon que ilustram o cartão. */ faces?: ReactNode }
/** Primeiro os jogos com mais faltantes; completos vão para o fim. */
const byMissing = (a: GameRow, b: GameRow) => (b.total - b.done) - (a.total - a.done) || a.name.localeCompare(b.name, 'pt-BR');
/** Três fileiras no computador, três pares no celular. */
const FIRST = { wide: 18, narrow: 6 };
const initials = (name: string) => name.replace(/\(.*?\)/g, '').split(/[\s/:]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** Cartões de progresso por jogo. Poucos por vez, para a tela do celular continuar leve. */
export function GameGrid({ rows, selected, onSelect, noun = ['jogo', 'jogos'] }: { rows: readonly GameRow[]; selected: string | null; onSelect: (id: string | null) => void; /** O que cada cartão é, no singular e no plural. */ noun?: readonly [string, string] }) {
  const [all, setAll] = useState(false);
  const first = useMediaQuery('(min-width: 1024px)') ? FIRST.wide : FIRST.narrow;
  /** Capas que não carregaram (offline ou fonte fora do ar): as iniciais ocupam o lugar. */
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const sorted = [...rows].sort(byMissing);
  const shown = all ? sorted : sorted.slice(0, first);
  return <div className="game-progress">
    <ul aria-label={`Progresso por ${noun[0]}`}>
      {shown.map((r) => {
        const art = gameArt(r.id, r.name)[0];
        return <li key={r.id} {...contextActions(r.name, () => [
          { id: 'only', label: selected === r.id ? `Mostrar todos os ${noun[1]}` : `Ver só este ${noun[0]}`, run: () => onSelect(selected === r.id ? null : r.id) },
          { id: 'copy', label: 'Copiar progresso', run: () => void navigator.clipboard.writeText(`${r.name}: ${r.done}/${r.total}`).catch(() => undefined) },
        ])}>
          <button type="button" aria-pressed={selected === r.id} onClick={() => onSelect(selected === r.id ? null : r.id)}>
            {r.art ? <span className="game-art">{r.art}</span> : art && !broken.has(r.id) ? <img src={art} alt="" width="56" height="56" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken((b) => new Set(b).add(r.id))} /> : <span className="game-noart" aria-hidden="true">{initials(r.name)}</span>}
            <span className="game-name">{r.name}</span>
            <span className="game-count">{!r.total ? 'Só extras' : r.done === r.total ? '✓ Completo' : `${r.total - r.done === 1 ? 'Falta 1' : `Faltam ${r.total - r.done}`} de ${r.total}`}</span>
            {r.faces && <span className="game-faces">{r.faces}</span>}
            <span className="game-track" aria-hidden="true"><span style={{ width: `${r.total ? (r.done / r.total) * 100 : 0}%` }} /></span>
          </button>
        </li>;
      })}
    </ul>
    {sorted.length > first && <button type="button" className="game-more" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? `Mostrar menos ${noun[1]}` : `Ver todos os ${sorted.length} ${noun[1]}`}</button>}
  </div>;
}

/** Recorte por jogo dentro das ferramentas da coleção: quem monta é a ferramenta aberta, então só calcula ao abrir. */
export function GamePanel({ rows, selected, onSelect, note, noun }: { rows: readonly GameRow[]; selected: string | null; onSelect: (id: string | null) => void; note: string; noun?: readonly [string, string] }) {
  return <><p>{note}</p><GameGrid rows={rows} selected={selected} onSelect={onSelect} {...(noun ? { noun } : {})} /></>;
}
