import { Link } from '@react-spectrum/s2/Link';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };

export const YT_LINKS = {
  terms: 'https://www.youtube.com/t/terms',
  privacy: 'https://policies.google.com/privacy',
  api: 'https://developers.google.com/youtube/terms/api-services-terms-of-service',
} as const;

/** Aviso prévio de conexão com serviço externo (exibido antes de qualquer requisição ao YouTube). */
export function PrivacyNotice() {
  const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;
  return (
    <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, font: 'body-sm' })}>
      <p>Ao ativar, este navegador se conectará ao <strong>YouTube (Google)</strong> para carregar o player incorporado e os vídeos oficiais do canal Pokémon (Pokémon Game Sound Library). Nada é carregado antes da sua confirmação, e a reprodução sempre começa pausada.</p>
      <p>O YouTube pode definir <strong>cookies</strong> e coletar <strong>dados técnicos</strong> (endereço IP, navegador, dispositivo e uso do player), segundo as políticas dele. O app usa o modo de privacidade aprimorada (youtube-nocookie.com), que reduz esse acompanhamento, mas não o elimina. Seu progresso e seus backups não são enviados.</p>
      <p>Ao usar o player, você aceita os <Link href={YT_LINKS.terms} {...ext}>Termos de Serviço do YouTube</Link> e os <Link href={YT_LINKS.api} {...ext}>Termos dos Serviços de API do YouTube</Link>; veja também a <Link href={YT_LINKS.privacy} {...ext}>Política de Privacidade do Google</Link>. Vídeos que não permitem incorporação podem ser abertos no YouTube.</p>
      <p>O player incorporado pausa quando a página fica oculta. Para ouvir em segundo plano, «Ouvir em outra aba» abre um vídeo oficial no YouTube (um link comum, fora deste site, sob as políticas do YouTube); este site não controla essa aba.</p>
    </div>
  );
}
