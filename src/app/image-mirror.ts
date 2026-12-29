import { rawUrl } from '../domain/mirror';

/**
 * Imagem que a CDN não entregou: tenta a origem uma vez, antes de o componente mostrar "?".
 * `error` não borbulha; por isso a escuta é na captura. Se a origem também falhar, o evento segue até o componente.
 */
export function startImageMirror() {
  document.addEventListener('error', (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    const source = rawUrl(img.currentSrc || img.src);
    if (!source) return;
    event.stopPropagation();
    img.src = source;
  }, true);
}
