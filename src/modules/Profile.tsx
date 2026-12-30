import { useRef, useState } from 'react';
import { Avatar } from '@react-spectrum/s2/Avatar';
import { Button } from '@react-spectrum/s2/Button';
import { FileTrigger } from '@react-spectrum/s2/FileTrigger';
import { TextField } from '@react-spectrum/s2/TextField';
import { style } from '@react-spectrum/s2/style' with { type: 'macro' };
import { useApp } from '../app/context';
import { ICON_URL } from '../app/links';
import { PageTitle } from '../ui/Assistant';
import { fileDrop } from '../ui/file-drop';
import TrainerSettings from './TrainerSettings';

const row = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 });
const field = style({ width: 'full', minWidth: 0 });

async function thumbnail(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw Error('Escolha uma imagem PNG, JPEG ou WebP de até 10 MB.');
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const side = Math.min(image.width, image.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error();
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL('image/webp', 0.9);
  } finally {
    image.close();
  }
}

export default function Profile() {
  const { profiles, setProfiles } = useApp();
  const [error, setError] = useState('');
  const request = useRef(0);
  async function upload(file: File) {
    const id = ++request.current;
    setError('');
    try {
      const avatar = await thumbnail(file);
      if (id === request.current) setProfiles(p => ({ ...p, avatar }));
    } catch (e) {
      if (id === request.current) setError(e instanceof Error && e.message.startsWith('Escolha') ? e.message : 'Não foi possível ler esta imagem.');
    }
  }
  const code = profiles.friendCode ?? '';
  return <div className={style({ display: 'flex', flexDirection: 'column', gap: 24, padding: { default: 12, sm: 24 }, width: 'full', boxSizing: 'border-box' })}>
    <PageTitle>Perfil</PageTitle>
    <section aria-label="Pokémon HOME" {...fileDrop(files => { void upload(files[0]!); })} className={'page-card ' + style({ display: 'flex', flexDirection: 'column', gap: 16, padding: 16 })}>
      <div className={row}>
        <Avatar size={80} src={profiles.avatar ?? ICON_URL} alt="Avatar" />
        <div className={style({ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 })}>
          <h2 className={style({ font: 'heading', margin: 0, truncate: true })}>{profiles.nickname || 'Pokémon HOME'}</h2>
          <div className={row}>
            <FileTrigger acceptedFileTypes={['image/png', 'image/jpeg', 'image/webp']} onSelect={files => { if (files?.[0]) void upload(files[0]); }}>
              <Button variant="secondary" size="S">Escolher avatar</Button>
            </FileTrigger>
            {profiles.avatar && <Button variant="secondary" size="S" onPress={() => {
              request.current++;
              setError('');
              setProfiles(p => ({ ...p, avatar: undefined }));
            }}>Remover avatar</Button>}
          </div>
        </div>
      </div>
      {error && <span role="alert">{error}</span>}
      <div className={style({ display: 'grid', gridTemplateColumns: { default: ['minmax(0, 1fr)'], sm: 'repeat(3, minmax(0, 1fr))' }, gap: 12 })}>
        <TextField styles={field} label="Apelido" value={profiles.nickname ?? ''} onChange={nickname => setProfiles(p => ({ ...p, nickname }))} />
        <TextField styles={field} label="Trainer ID do HOME" value={profiles.homeId ?? ''} onChange={homeId => setProfiles(p => ({ ...p, homeId }))} />
        <TextField styles={field} label="Friend Code do Switch" placeholder="SW-0000-0000-0000" value={code}
          onChange={friendCode => setProfiles(p => ({ ...p, friendCode }))}
          onBlur={() => {
            const digits = code.replace(/^(SW-?)?/i, '').replace(/[ -]/g, '');
            if (/^\d{12}$/.test(digits)) setProfiles(p => ({ ...p, friendCode: 'SW-' + digits.match(/.{4}/g)!.join('-') }));
          }}
          isInvalid={!!code && !/^(SW-?)?(\d{4}[ -]?){2}\d{4}$/i.test(code)} errorMessage="Use os 12 dígitos do código." />
      </div>
      <span className={style({ color: 'neutral-subdued', font: 'body-sm' })}>A Dex usa este perfil como OT quando o jogo não tem treinador definido.</span>
    </section>
    <TrainerSettings />
  </div>;
}
