import { Fragment } from 'react';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };

const COMMON: [string, string][] = [
  ['Ctrl/Cmd + K', 'Buscar módulo, em qualquer tela'],
  ['/', 'Ir para a busca'],
  ['Ctrl/Cmd + Z', 'Desfazer a última edição (até 100)'],
  ['Ctrl + Y ou Ctrl/Cmd + Shift + Z', 'Refazer'],
  ['Ctrl/Cmd + clique', 'Adicionar ou remover da seleção'],
  ['Ctrl/Cmd + A', 'Selecionar os resultados ou as caixas visíveis'],
  ['Esc', 'Limpar a seleção; sem seleção, fechar o painel'],
  ['[ / ]', 'Resultado anterior / próximo com o painel aberto (exceto Pokémon GO)'],
];
const BOXES: [string, string][] = [
  ['Setas', 'Navegar entre posições ocupadas na linha ou coluna'],
  ['Home / End', 'Primeira / última posição ocupada da linha (com Ctrl/Cmd: da caixa)'],
  ['Page Up / Page Down', 'Caixa anterior / próxima, na posição ocupada mais próxima'],
  ['Enter', 'Abrir detalhes da posição'],
  ['Shift + clique', 'Selecionar intervalo (inclusive entre caixas)'],
  ['Shift + setas', 'Ampliar a seleção'],
  ['Espaço', 'Alternar seleção (quando há seleção ativa)'],
];

function Keys({ title, rows }: { title: string; rows: [string, string][] }) {
  return <>
    <h4 className={style({ font: 'title-sm', margin: 0 })}>{title}</h4>
    <dl className={style({ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 16, rowGap: 4, font: 'body-sm' })}>
      {rows.map(([k, d]) => (<Fragment key={k}><dt className={style({ fontWeight: 'bold' })}><kbd>{k}</kbd></dt><dd className={style({ margin: 0 })}>{d}</dd></Fragment>))}
    </dl>
  </>;
}

/** Referência compacta de atalhos (sem editor de atalhos). Não vale dentro de campos de texto, listas e diálogos. */
export default function ShortcutsReference() {
  return (
    <section aria-labelledby="st-keys" className={style({ display: 'flex', flexDirection: 'column', gap: 8 })}>
      <h3 id="st-keys" className={style({ font: 'heading-sm', margin: 0 })}>Atalhos de teclado</h3>
      <Keys title="Em todas as coleções" rows={COMMON} />
      <Keys title="Caixas da Origin Living Dex e do Pokémon GO" rows={BOXES} />
      <p className={style({ font: 'body-sm', color: 'neutral-subdued', margin: 0 })}>Os atalhos não atuam enquanto você digita em campos, seletores ou diálogos. Selecionar nunca altera o progresso; só as ações da barra de edição em massa alteram.</p>
    </section>
  );
}
