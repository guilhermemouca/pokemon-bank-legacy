import {useEffect,useRef,useState} from 'react';
import {Button} from '@react-spectrum/s2/Button';
import {TextField} from '@react-spectrum/s2/TextField';
import {style} from '@react-spectrum/s2/style' with { type: 'macro' };
import {useApp} from '../app/context';
import type {Backup} from '../progress/backup';
import {loadGoogle} from './api';
import {clientId,download,enable,forget,login,savedAccount,saveCopy,getState,sync,useDrive} from './sync';

export default function DriveSettings(){
  const ctx=useApp(),s=useDrive();
  const [id,setId]=useState<string>(clientId);
  const [ready,setReady]=useState(false), [loading,setLoading]=useState(false);
  const [notice,setNotice]=useState('');
  const disabled=!ctx.db||!!ctx.dbProblem||loading||s.busy;
  const ok=/^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(id.trim());
  async function prepare(){
    setLoading(true);setNotice('');
    try{await loadGoogle();setReady(true);}
    catch(e){setNotice(String(e));}
    finally{setLoading(false);}
  }
  // Ao abrir as configurações: carrega o login do Google (para o clique abrir o pop-up sem bloqueio) e, se há conta lembrada,
  // tenta reconectar sem janela nem seletor de conta. Nunca guarda o token.
  const auto=useRef(false);
  useEffect(()=>{
    if(auto.current||s.account||!clientId()||!ctx.db) return;
    auto.current=true;
    let alive=true;
    void loadGoogle().then(()=>{
      if(!alive) return;
      setReady(true);
      if(savedAccount()&&!getState().account) void login(clientId(),{silent:true,ctx});
    }).catch(()=>{auto.current=false;});
    return ()=>{alive=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ctx.db]);
  async function recovery(){
    const rows=await ctx.db?.getAll<{key:string;value:Backup}>('meta');
    const copy=rows?.find(m=>m.key==='drive-recovery')?.value;
    if(copy)saveCopy(copy,copy.exportedAt);
    else setNotice('Ainda não houve substituição de dados locais pelo Drive.');
  }
  return <section aria-label="Google Drive" className={style({display:'flex',flexDirection:'column',gap:8})}>
    <h2 className={style({font:'heading',margin:0})}>Google Drive</h2>
    <div role="status"><strong>{s.message}</strong> {s.last && ' · '+s.last}</div>
    <div>Opcional. Salva progresso, perfis e configurações da coleção na pasta privada do app, sem acesso aos seus outros arquivos. Tema e navegação ficam neste dispositivo.</div>
    <div>Sincroniza 10 segundos após as edições e ao voltar à aba ou à rede. Ao reabrir o site ou expirar a autorização, reconecte. O progresso continua disponível offline.</div>
    {!s.account && <>
      <details open={!clientId()}>
        <summary style={{cursor:'pointer'}}>Configurar o acesso ao Drive</summary>
        <p>Use o mesmo ID de cliente OAuth de aplicativo da Web em todos os dispositivos. Origem autorizada <code>{location.origin}</code>. Nunca informe um segredo ou uma senha.</p>
        <TextField label="ID público do cliente OAuth" value={id} onChange={setId} styles={style({width:'full'})}/>
      </details>
      <div><Button variant="accent" isDisabled={disabled||!ok} onPress={()=>void (ready?login(id.trim(),{ctx}):prepare())}>{loading?'Carregando…':ready?'Entrar com Google':'Preparar login do Google'}</Button></div>
    </>}
    {s.account && <div>Conta · <strong>{s.account}</strong></div>}
    <div className={style({display:'flex',flexWrap:'wrap',gap:8})}>
      {s.account && !s.enabled && <Button variant="accent" isDisabled={disabled} onPress={()=>enable(ctx)}>Ativar sincronização nesta conta</Button>}
      {s.enabled && <Button variant="accent" isDisabled={disabled} onPress={()=>void sync(ctx)}>Sincronizar agora</Button>}
      {s.account && <Button variant="secondary" isDisabled={s.busy} onPress={forget}>Desconectar</Button>}
    </div>
    {s.conflicts && <div role="alert">
      <p>As escolhas abaixo afetam apenas os registros divergentes. As outras alterações serão combinadas.</p>
      <ul>{s.conflicts.slice(0,10).map((x,i)=><li key={i}>{x}</li>)}</ul>
      <Button variant="secondary" isDisabled={disabled} onPress={()=>void sync(ctx,'local')}>Preferir este dispositivo</Button>
      <Button variant="secondary" isDisabled={disabled} onPress={()=>void sync(ctx,'remote')}>Preferir o Drive</Button>
    </div>}
    <details><summary style={{cursor:'pointer'}}>Histórico e recuperação</summary>
      <p>Baixe uma cópia e use “Restaurar de arquivo” na seção de backup. Até 10 versões recentes ficam no Drive e ocupam espaço na conta.</p>
      <Button variant="secondary" isDisabled={!ctx.db||s.busy} onPress={()=>void recovery()}>Baixar cópia local anterior à sincronização</Button>
      {s.files.map(f=><div key={f.id}><Button variant="secondary" isDisabled={s.busy} onPress={()=>void download(f)}>{'Baixar · '+new Date(f.createdTime).toLocaleString('pt-BR')}</Button></div>)}
    </details>
    {notice && <div role="status">{notice}</div>}
  </section>;
}
