import { Fragment, type ReactNode } from 'react';
import { Switch } from '@react-spectrum/s2/Switch';
import { useApp } from '../app/context';
import { SettingCard } from './settings/parts';

const COMMON: [string, string][] = [
  ['Ctrl/Cmd + K', 'Buscar telas, Pokémon, movimentos e habilidades, de qualquer lugar'],
  ['?', 'Abrir esta lista de atalhos'],
  ['/', 'Ir para a busca'],
  ['Ctrl/Cmd + Z', 'Desfazer a última edição (até 100)'],
  ['Ctrl + Y ou Ctrl/Cmd + Shift + Z', 'Refazer'],
  ['Ctrl/Cmd + clique', 'Adicionar ou remover da seleção'],
  ['Ctrl/Cmd + A', 'Selecionar os resultados ou as caixas visíveis'],
  ['Esc', 'Limpar a seleção; sem seleção, fechar o painel'],
  ['Setas, na alça de seis pontos', 'Mudar o item de posição (Alt + setas em um Pokémon do Hall da Fama)'],
  ['[ / ]', 'Resultado anterior / próximo com o painel aberto (exceto Pokémon GO)'],
];
const LISTS: [string, string][] = [
  ['Setas', 'Ir ao item ao lado, acima ou abaixo'],
  ['Home / End', 'Primeiro / último item'],
  ['Enter, na busca', 'Abrir o guia do primeiro resultado'],
  ['Shift + clique', 'Selecionar do último item escolhido até este'],
];
const DEX: [string, string][] = [
  ['M', 'Marcar ou desmarcar o Pokémon da ficha aberta ou da célula em foco'],
  ['1 / 2 / 3 / 4', 'Etapa: Falta, Caçando, Obtido, HOME'],
  ['N', 'Abrir o próximo faltante'],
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

function Keys({ title, text, rows, children }: { title: string; text?: string; rows: [string, string][]; children?: ReactNode }) {
  return <SettingCard title={title} text={text}>
    <dl className="set-keys">
      {rows.map(([k, d]) => (<Fragment key={k}><dt><kbd>{k}</kbd></dt><dd>{d}</dd></Fragment>))}
    </dl>
    {children}
  </SettingCard>;
}

/** Referência de atalhos (sem editor). Não valem dentro de campos de texto, listas e diálogos. */
export default function ShortcutsReference() {
  const { prefs, setPref } = useApp();
  return <>
    <Keys title="Em todas as coleções" rows={COMMON} />
    <Keys title="Nas listas" text="HOME Challenges, Move Dex e Ability Dex." rows={LISTS} />
    <Keys title="Na Origin Living Dex" text="Na visão Lista, as letras continuam procurando pelo nome na tabela." rows={DEX}>
      <Switch isSelected={prefs.letterKeys !== false} onChange={(on) => setPref('letterKeys', on)}>Usar estas teclas</Switch>
    </Keys>
    <Keys title="Nas caixas" text="Origin Living Dex e Pokémon GO Living Dex." rows={BOXES} />
    <SettingCard><p className="set-note">Os atalhos não atuam enquanto você digita em campos, seletores ou diálogos. Selecionar nunca altera o progresso; só as ações da barra de edição em massa alteram.</p></SettingCard>
  </>;
}
