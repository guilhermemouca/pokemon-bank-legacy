import { Button } from '@react-spectrum/s2/Button';
import { LinkButton } from '@react-spectrum/s2/LinkButton';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { GUIDES } from '../../domain/assistant';
import { RouteTile, Tile } from '../../ui/Tile';
import Archive from '@react-spectrum/s2/icons/Archive';
import { Hero } from './Hero';
import { BANK_DEADLINE } from '../../domain/special';

const STEPS = [
  { art: <RouteTile id="origin-living-dex" size="L" />, title: 'Marque o que já tem', text: 'Na Origin Living Dex, use o círculo de cada Pokémon.', href: '#/origin-living-dex', link: 'Abrir a Dex' },
  { art: <Tile tone="green" size="L"><Archive /></Tile>, title: 'Informe seus jogos', text: 'Assim dá para filtrar as sugestões pelo que você pode jogar.', href: '#/settings?section=methods', link: 'Escolher jogos' },
  { art: <RouteTile id="capture-planner" size="L" />, title: 'Veja o que capturar', text: 'O Capture Planner reúne as próximas oportunidades.', href: '#/capture-planner', link: 'Abrir o plano' },
];

/** Primeira visita: o que é o site e por onde começar. Some ao dispensar ou assim que houver progresso. */
export function Welcome({ onDismiss }: { onDismiss: () => void }) {
  const open = Date.now() < Date.parse(BANK_DEADLINE);
  return (
    <Hero guide={GUIDES.brigette} title="Oi! Eu sou a Brigette."
      extra={<div className={style({ display: 'flex', flexDirection: 'column', gap: 16 })}>
        <ol className="ov-steps">
          {STEPS.map((s, i) => <li key={s.href}>
            {s.art}
            <strong>{i + 1}. {s.title}</strong>
            <span className={style({ font: 'body-sm' })}>{s.text}</span>
            <LinkButton size="S" variant="secondary" href={s.href}>{s.link}</LinkButton>
          </li>)}
        </ol>
        <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, font: 'body-sm' })}>
          <span className={style({ flexGrow: 1, minWidth: 0, flexBasis: 200 })}>Sem conta e sem anúncios: seu progresso fica salvo neste navegador. <Link href="#/about">Como funciona</Link></span>
          <Link href="#/settings?section=backup">Já tenho um backup</Link>
          <Button variant="secondary" onPress={onDismiss}>Dispensar</Button>
        </div>
      </div>}>
      {open
        ? `Vou ajudar você a ver o que falta, em que jogo capturar e o que precisa sair do Pokémon Bank antes do encerramento, em ${new Date(BANK_DEADLINE).toLocaleDateString('pt-BR')}.`
        : 'Vou ajudar você a ver o que falta, em que jogo capturar e como levar cada Pokémon ao HOME.'}
    </Hero>
  );
}
