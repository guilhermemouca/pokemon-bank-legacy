import { Component, type ReactNode } from 'react';
import { ISSUES_URL } from './links';
import './error.css';

/** Falha ao baixar um módulo (sem rede, ou página aberta durante uma publicação) — não é defeito da tela. */
export const isLoadError = (e: unknown) => /dynamically imported module|module script failed|preload CSS/i.test(e instanceof Error ? e.message : String(e));

/**
 * Uma falha numa tela não derruba o app: mostra o motivo e as saídas. Só HTML e CSS próprios, pois precisa funcionar
 * mesmo quando o Provider ou os componentes do Spectrum são a causa.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown; failed: boolean }> {
  override state = { error: null as unknown, failed: false };
  static getDerivedStateFromError(error: unknown) { return { error, failed: true }; }
  override componentDidCatch() { document.getElementById('splash')?.remove(); }
  override render() {
    if (!this.state.failed) return this.props.children;
    const { error } = this.state;
    const load = isLoadError(error);
    return <div className="app-error" role="alert">
      <h1>{load ? 'Esta tela não carregou' : 'Algo deu errado nesta tela'}</h1>
      <p>{load
        ? 'Pode ser a conexão ou uma versão nova publicada agora há pouco. Recarregue a página para tentar de novo.'
        : 'Recarregue a página para tentar de novo. O progresso já salvo continua neste navegador.'}</p>
      <div>
        <button type="button" onClick={() => window.location.reload()}>Recarregar a página</button>
        {!load && <a href={ISSUES_URL} target="_blank" rel="noreferrer">Relatar o problema</a>}
      </div>
      {!load && <details><summary>Detalhes técnicos</summary><code>{`v${__APP_VERSION__} · ${error instanceof Error ? error.message : String(error)}`}</code></details>}
    </div>;
  }
}
