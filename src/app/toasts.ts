import { ToastQueue as spectrum } from '@react-spectrum/s2/Toast';
import './toasts.css';

type Options = NonNullable<Parameters<typeof spectrum.info>[1]>;

// O Spectrum controla o prazo, a pausa por interação e o fechamento manual.
// Mensagens com ação precisam continuar disponíveis até a decisão do usuário.
function timed(send: typeof spectrum.info) {
  return (message: string, options?: Options) => {
    if (options?.actionLabel) return send(message, options);
    const timedOptions = { ...options, timeout: 5000, 'data-pbl-timed': 'true' };
    return send(message, timedOptions);
  };
}

export const ToastQueue = {
  neutral: timed(spectrum.neutral),
  positive: timed(spectrum.positive),
  negative: timed(spectrum.negative),
  info: timed(spectrum.info),
};

let closeUndo: (() => void) | undefined;
let undoTimer: ReturnType<typeof setTimeout> | undefined;
/** Um aviso com “Desfazer” por vez: marcar vários em sequência não empilha avisos. */
export function undoToast(message: string, undo: () => void) {
  clearTimeout(undoTimer);
  closeUndo?.();
  closeUndo = ToastQueue.positive(message, { actionLabel: 'Desfazer', shouldCloseOnAction: true, onAction: undo });
  undoTimer = setTimeout(() => closeUndo?.(), 6000);
}
