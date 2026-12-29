import { ToastQueue, undoToast } from '../app/toasts';

interface Reversible { getVersion: () => number; undo: () => unknown }
/** “Desfazer” do aviso só age se nada mudou depois; nunca desfaz outra marcação por engano. */
export function undoable(store: Reversible, message: string) {
  const version = store.getVersion();
  navigator.vibrate?.(15);
  undoToast(message, () => {
    if (store.getVersion() === version) store.undo();
    else ToastQueue.info('Houve outra alteração depois. Use a seta de desfazer para voltar passo a passo.');
  });
}
