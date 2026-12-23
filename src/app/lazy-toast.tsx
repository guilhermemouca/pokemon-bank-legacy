import { Suspense, lazy } from 'react';

/** Toast sob demanda (Tarefa 013): o JS do Toast (~9 KB gzip) só é baixado quando há aviso ou o contêiner é montado após a inicialização. */
const Container = lazy(() => import('@react-spectrum/s2/Toast').then((m) => ({ default: m.ToastContainer })));

export function LazyToastContainer() {
  return <Suspense fallback={null}><Container placement={window.matchMedia?.('(max-width: 767px)').matches ? 'top' : 'bottom end'} /></Suspense>;
}

export function toastNegative(message: string): void {
  void import('./toasts').then((m) => m.ToastQueue.negative(message));
}
