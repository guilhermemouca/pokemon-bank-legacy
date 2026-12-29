import { Button } from '@react-spectrum/s2/Button';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { BANK_DEADLINE } from '../../domain/special';

const STEPS = [
  { title: 'Marque o que já tem', text: 'Na Origin Living Dex, use o círculo de cada Pokémon.', href: '#/origin-living-dex', link: 'Abrir a Dex' },
  { title: 'Informe seus jogos', text: 'Assim dá para filtrar as sugestões pelo que você pode jogar.', href: '#/settings?section=methods', link: 'Escolher jogos' },
  { title: 'Veja o que capturar', text: 'O Capture Planner reúne as próximas oportunidades.', href: '#/capture-planner', link: 'Abrir o plano' },
];

/** Primeira visita: o que é o site e por onde começar. Some ao dispensar ou assim que houver progresso. */
export function Welcome({ onDismiss }: { onDismiss: () => void }) {
  const open = Date.now() < Date.parse(BANK_DEADLINE);
  return (
    <section aria-labelledby="ov-welcome" className={'page-card ' + style({ display: 'flex', flexDirection: 'column', gap: 16 })}>
      <div className={style({ display: 'flex', flexDirection: 'column', gap: 4 })}>
        <h2 id="ov-welcome" className={style({ font: 'heading-sm', margin: 0 })}>Organize sua coleção do Pokémon HOME</h2>
        <p className={style({ font: 'body', margin: 0, maxWidth: 720 })}>
          {open
            ? `Veja o que falta, em que jogo capturar e o que precisa sair do Pokémon Bank antes do encerramento, em ${new Date(BANK_DEADLINE).toLocaleDateString('pt-BR')}.`
            : 'Veja o que falta, em que jogo capturar e como levar cada Pokémon ao HOME.'}
        </p>
      </div>
      <ol className="ov-steps">
        {STEPS.map((s) => <li key={s.href}>
          <strong>{s.title}</strong>
          <span className={style({ font: 'body-sm' })}>{s.text}</span>
          <Link href={s.href}>{s.link}</Link>
        </li>)}
      </ol>
      <div className={style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, font: 'body-sm' })}>
        <span className={style({ flexGrow: 1, minWidth: 0, flexBasis: 200 })}>Sem conta e sem anúncios: seu progresso fica salvo neste navegador. <Link href="#/about">Como funciona</Link></span>
        <Link href="#/settings?section=backup">Já tenho um backup</Link>
        <Button variant="secondary" onPress={onDismiss}>Dispensar</Button>
      </div>
    </section>
  );
}
