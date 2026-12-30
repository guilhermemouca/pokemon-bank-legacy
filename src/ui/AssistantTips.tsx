import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useMediaQuery, type RouteId } from '../app/routes';
import { tipsFor, type Guide } from '../domain/assistant';
import { Portrait } from './Assistant';

export default function AssistantTips({ guide, route, close }: { guide: Guide; route: RouteId; close: () => void }) {
  const narrow = useMediaQuery('(max-width: 767px)');
  return <div className={'guide-tips ' + style({ font: 'body', color: 'neutral' })}>
    <header>
      <Portrait guide={guide} size={64} zoom={2} />
      <div>
        <h2 className={style({ font: 'title-lg', margin: 0 })}>{guide.name}</h2>
        <span className={style({ font: 'body-sm', color: 'neutral-subdued' })}>{guide.role}</span>
      </div>
    </header>
    <ul>
      {tipsFor(route, narrow).map((tip) => <li key={tip.text}>
        {tip.text}{tip.action && <> <Link href={tip.action.href} onPress={close}>{tip.action.label}</Link></>}
      </li>)}
    </ul>
    <footer className={style({ font: 'body-sm' })}>
      <Link href="#/about" onPress={close}>Ajuda e sobre</Link>
      <Link href="#/settings?section=navigation" onPress={close}>Esconder as dicas</Link>
    </footer>
  </div>;
}
