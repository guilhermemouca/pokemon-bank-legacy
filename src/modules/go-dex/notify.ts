import { ICON_URL } from '../../app/links';
import { EMPTY_NOTIFY, normalizeNotify, type NotifyMemory } from '../../domain/go-dex';

const ON_KEY = 'pbl-go-notify';
const MEM_KEY = 'pbl-go-notify-mem';
export const notifySupported = () => typeof Notification !== 'undefined';
export const notifyEnabled = () => { try { return notifySupported() && Notification.permission === 'granted' && localStorage.getItem(ON_KEY) === '1'; } catch { return false; } };
export const setNotifyEnabled = (on: boolean) => { try { if (on) localStorage.setItem(ON_KEY, '1'); else localStorage.removeItem(ON_KEY); } catch { /* opcional */ } };
export const readNotifyMemory = (): NotifyMemory => { try { return normalizeNotify(JSON.parse(localStorage.getItem(MEM_KEY) ?? 'null')); } catch { return EMPTY_NOTIFY; } };
export const writeNotifyMemory = (m: NotifyMemory) => { try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch { /* opcional */ } };

/** Uma notificação agrupada por avaliação (usa o Service Worker quando houver, para funcionar no celular instalado). */
export async function showNotice(lines: readonly string[]) {
  if (lines.length === 0 || !notifySupported() || Notification.permission !== 'granted') return;
  const title = lines.length === 1 ? 'Pokémon GO: faltante em jogo' : `Pokémon GO: ${lines.length} novidades nos faltantes`;
  const body = lines.slice(0, 6).join('\n') + (lines.length > 6 ? `\n… e mais ${lines.length - 6}` : '');
  const opts: NotificationOptions = { body, tag: 'pbl-go-missing', icon: ICON_URL };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, opts); else new Notification(title, opts);
  } catch { try { new Notification(title, opts); } catch { /* sem suporte */ } }
}
