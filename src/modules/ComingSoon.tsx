import { InlineAlert, Heading, Content } from '@react-spectrum/s2/InlineAlert';
import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import type { RouteDef } from '../app/routes';

/** Módulo ainda não implementado: sem dados nem funcionalidades simulados. */
export default function ComingSoon({ route }: { route: RouteDef }) {
  return (
    <div className={style({ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 640 })}>
      <h1 className={style({ font: 'heading-lg', margin: 0 })}>{route.title}</h1>
      <InlineAlert variant="informative">
        <Heading>Módulo ainda não implementado</Heading>
        <Content>
          Esta área está prevista no projeto, mas não existe nesta versão: não há dados, checklist nem regras para ela.
          Nenhum conteúdo é exibido para evitar informações inventadas.
        </Content>
      </InlineAlert>
      <Link href="#/origin-living-dex">Ir para a Origin Living Dex</Link>
    </div>
  );
}
