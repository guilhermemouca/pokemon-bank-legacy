/**
 * Arquivos públicos do GitHub (imagens e dados) têm dois endereços equivalentes: a CDN jsDelivr e `raw.githubusercontent.com`,
 * com mesmo repositório, revisão e caminho. O raw limita acessos por IP (HTTP 429, depois de segundos de espera) e só permite
 * 5 minutos de cache; por isso as imagens usam a CDN e recorrem ao raw se ela falhar.
 */
export function cdnUrl(url: string): string {
  const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/.exec(url);
  return m ? `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}` : url;
}
/** O endereço de origem de um arquivo da CDN; `null` se não for um arquivo da CDN. */
export function rawUrl(url: string): string | null {
  const m = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\/(.+)$/.exec(url);
  return m ? `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}/${m[4]}` : null;
}
