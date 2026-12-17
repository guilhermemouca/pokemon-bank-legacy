import { Suspense, lazy } from 'react';

/** Toast sob demanda (Tarefa 013): o JS do Toast (~9 KB gzip) só é baixado quando há aviso ou o contêiner é montado após a inicialização. */
const Container = lazy(() => import('@react-spectrum/s2/Toast').then((m) => ({ default: m.ToastContainer })));

export function LazyToastContainer() {
  return <Suspense fallback={null}><Container placement="bottom" /></Suspense>;
}

export function toastNegative(message: string): void {
  void import('@react-spectrum/s2/Toast').then((m) => m.ToastQueue.negative(message));
}
