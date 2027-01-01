import type { AppCtx } from '../app/context';
import { makeBackup, type Backup } from '../progress/backup';
import { authorize, Drive, Expired, heads, loadGoogle, type Version } from './api';
import { checked,merge,signature } from './merge';
import { useSyncExternalStore } from 'react';

const CLIENT='pbl-drive-client-v1', ACCOUNT='pbl-drive-account-v1', GAMES='pbl-capture-games-off-v1';
// Public browser client ID. Only offer it on the authorized Pages origin.
const defaultClient = import.meta.env.VITE_DRIVE_CLIENT_ID ||
  (typeof location !== 'undefined' && location.origin === 'https://guilhermemouca.github.io'
    ? '475356162530-5f740s9cp8g6ngodc439m2rn8u6po35h.apps.googleusercontent.com' : '');
function savedClient(){
  try { return localStorage.getItem(CLIENT) || ''; } catch { return ''; }
}
export const clientId = () => savedClient() || defaultClient;
type State={message:string; busy:boolean; account?:string; enabled?:boolean; files:Version[]; conflicts?:string[]; last?:string; alert?:boolean};
let state:State={message:savedClient()?'Reconectar':'Desativado',busy:false,files:[]};
let api:Drive|undefined, controller=new AbortController(), anchor='',expires=0, dirty=0, timer=0;
let reviewed='';
const listeners=new Set<()=>void>();
function publish(patch:Partial<State>){
  state={...state,...patch};listeners.forEach(fn=>fn());
}
const subscribe=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};
export const useDrive=()=>useSyncExternalStore(subscribe,()=>state);
export const getState=()=>state;
// Autorização da aba (D-068): vale só nesta aba, some ao fechá-la, ao vencer (até 1 h) e ao desconectar. Nunca vai para o localStorage nem para backups.
const SESSION='pbl-drive-session-v1';
type Session={token:string;expires:number;client:string;id:string;name:string};
function readSession():Session|undefined{
  try {
    const v=JSON.parse(sessionStorage.getItem(SESSION)||'null');
    if(v&&[v.token,v.client,v.id,v.name].every(x=>typeof x==='string'&&x)&&Number(v.expires)>Date.now()) return v;
    sessionStorage.removeItem(SESSION);
  } catch { /* armazenamento indisponível */ }
  return undefined;
}
function dropSession(){ try { sessionStorage.removeItem(SESSION); } catch { /* ignore */ } }
/** Autorização vencida ou recusada: avisa sem abrir janela; as alterações ficam no aparelho até reconectar. */
function expire(){
  const last=state.last;
  disconnect();publish({message:'Reconectar',last});
}
function error(e:unknown) {
  if(e instanceof Expired) return expire();
  publish({busy:false,alert:true,message:e instanceof TypeError?'Sem conexão com o Google Drive. Nova tentativa quando a rede voltar ou você editar algo.':e instanceof Error?e.message:'Falha na sincronização.'});
}
export function disconnect(){
  dropSession();
  controller.abort();controller=new AbortController();api=undefined;anchor='';reviewed='';
  window.clearTimeout(timer);
  state={busy:false,message:'Desconectado',files:[]};publish({});
}
// Conta lembrada neste dispositivo (só o e-mail e se a sincronização estava ativa; nunca o token, que só fica nesta aba: ver SESSION).
type Saved={name:string;enabled:boolean};
export function savedAccount():Saved|undefined{
  try { const v=JSON.parse(localStorage.getItem(ACCOUNT)||'null'); return v&&typeof v.name==='string'?{name:v.name,enabled:!!v.enabled}:undefined; } catch { return undefined; }
}
function remember(patch:Partial<Saved>&{name?:string}){
  try { const cur=savedAccount(); const name=patch.name??cur?.name; if(name) localStorage.setItem(ACCOUNT,JSON.stringify({name,enabled:patch.enabled??cur?.enabled??false})); } catch { /* armazenamento indisponível */ }
}
/** Desconexão pedida pelo usuário: esquece a conta lembrada. */
export function forget(){
  try { localStorage.removeItem(ACCOUNT); } catch { /* ignore */ }
  disconnect();
}
/** Abre a janela do Google: chamar só a partir de um toque do usuário. */
export async function login(id:string,opts:{ctx?:AppCtx}={}){
  const before=savedAccount();
  disconnect();
  const signal=controller.signal;
  publish({busy:true,message:'Aguardando o Google…'});
  try {
    await loadGoogle();
    if(signal.aborted) return;
    const token=await authorize(id,{hint:before?.name.includes('@')?before.name:undefined});
    if(signal.aborted) return;
    const drive=new Drive(token.access_token,signal);
    const account=await drive.account();
    if(signal.aborted) return;
    localStorage.setItem(CLIENT,id);
    expires=Date.now()+Number(token.expires_in)*1000-30000;
    try { sessionStorage.setItem(SESSION,JSON.stringify({token:token.access_token,expires,client:id,id:account.id,name:account.name} satisfies Session)); } catch { /* sem armazenamento: vale só até recarregar */ }
    anchor='drive-base:'+id+':'+account.id;
    api=drive;
    const same=before?.name===account.name;
    remember({name:account.name,enabled:same?before.enabled:false});
    publish({account:account.name,busy:false,message:'Confirme a conta para sincronizar.'});
    if(same&&before.enabled&&opts.ctx) enable(opts.ctx);
  } catch(e){
    if(!signal.aborted) error(e);
  }
}
/** Conta lembrada: retoma a autorização guardada nesta aba; sem ela, deixa o login do Google carregado para o toque em "Reconectar" abrir a janela sem bloqueio. Não abre nada sozinho. */
export async function prepareReconnect(ctx:AppCtx){
  if(api||state.busy||!clientId()||!savedAccount()?.enabled||!ctx.db||ctx.dbProblem) return;
  const kept=readSession();
  if(kept&&kept.client===clientId()&&kept.name===savedAccount()?.name){
    api=new Drive(kept.token,controller.signal);
    expires=kept.expires;anchor='drive-base:'+kept.client+':'+kept.id;
    publish({account:kept.name});
    return enable(ctx);
  }
  dropSession();
  if(!navigator.onLine) return;
  publish({message:'Reconectar'});
  try{ await loadGoogle(); }catch{ /* sem rede ou script bloqueado: o toque tenta de novo */ }
}
export function enable(ctx:AppCtx){
  if(!api||state.busy) return;
  remember({enabled:true});
  publish({enabled:true});void sync(ctx);
}
const keys=(files:Version[])=>files.map(f=>f.id).sort().join(',');
export async function sync(ctx:AppCtx,choice?:'local'|'remote'){
  const db=ctx.db, drive=api,signal=controller.signal;
  if(!state.enabled||!drive||!db||state.busy||ctx.dbProblem) return;
  if(!navigator.onLine) return publish({message:'Offline · salvo neste dispositivo'});
  if(Date.now()>=expires){
    return expire(); // Renovar abriria uma janela do Google (D-067).
  }
  const revision=dirty;
  publish({busy:true,message:'Sincronizando…',alert:false});
  try {
    const stores=[ctx.store,ctx.challenges,ctx.moveDex,ctx.abilityDex,ctx.special,ctx.specialLinks];
    await Promise.all(stores.map(s=>s.flush()));
    const snap=await db.snapshot('import-local');
    const {prefs,...other}=snap.settings; // Navigation, theme and filters are device-local.
    const games=localStorage.getItem(GAMES);
    if(games) other[GAMES]=games;
    const local=checked(JSON.stringify(makeBackup(snap.progress,other)));
    const meta=await db.getAll<{key:string;value:Backup}>('meta');
    const saved=meta.find(m=>m.key===anchor)?.value;
    const base=saved?checked(JSON.stringify(saved)):undefined;
    let files=await drive.list();
    if(signal.aborted)return;
    const tips=heads(files);
    if(files.length && !tips.length)throw new Error('Histórico inconsistente. Exporte uma cópia local.');
    publish({files:files.slice(0,10)});
    const review=keys(tips)+'|'+signature(local);
    if(choice && review!==reviewed) choice=undefined;
    let next=local;
    const issues:string[]=[];
    let remote:Backup|undefined;
    for(const f of tips){
      const copy=await drive.read(f);
      remote??=copy;
      const result=merge(base,next,copy,choice);
      issues.push(...result.conflicts);
      next=result.backup;
    }
    if(issues.length && !choice){
      reviewed=review;
      publish({busy:false,message:'Conflito · escolha uma versão para os itens em disputa.',alert:true,conflicts:issues});
      return;
    }
    if(signal.aborted)return;
    if(revision!==dirty)throw new Error('Novas alterações locais. Aguardando sincronização.');
    if(tips.length>1 && issues.length && choice==='remote') throw new Error('Há várias cópias divergentes no Drive. Baixe as versões e use a restauração manual antes de escolher os itens locais.');
    const updateLocal=signature(next)!==signature(local);
    if(updateLocal) {
      await db.put('meta',{key:'drive-recovery',value:local});
    }
    if(!remote || tips.length!==1 || signature(next)!==signature(remote)){
      const uploaded=await drive.write(next,tips);
      files=await drive.list();
      if(heads(files).length!==1 || heads(files)[0]?.id!==uploaded.id)
        throw new Error('Outro dispositivo gravou ao mesmo tempo. Sincronize novamente para comparar.');
    }
    if(signal.aborted)return;
    if(updateLocal){
      const { [GAMES]:newGames,...settings }=next.settings;
      if(prefs!==undefined)settings.prefs=prefs;
      if(revision!==dirty || games!==localStorage.getItem(GAMES)) throw new Error('Alterações locais em andamento. Sincronize novamente.');
      await db.replaceAll(next.data,settings,snap);
      if(typeof newGames==='string')localStorage.setItem(GAMES,newGames);
      else localStorage.removeItem(GAMES);
      await Promise.all(stores.map(s=>s.reload()));
      window.dispatchEvent(new Event('pbl-progress-replaced'));
    }
    await db.put('meta',{key:anchor,value:next});
    if(signal.aborted)return;
    reviewed='';
    publish({files:files.slice(0,10),conflicts:undefined,last:new Date().toLocaleString('pt-BR'),
      message:revision===dirty?'Sincronizado':'Alterações pendentes',busy:false,alert:false});
    await drive.trim(files);
  } catch(e){
    if(!signal.aborted)error(e);
  }
}
/** Sincronização pedida por toque: se a autorização expirou, pode abrir a janela do Google. */
export async function syncNow(ctx:AppCtx,choice?:'local'|'remote'){
  if(state.enabled&&!state.busy&&navigator.onLine&&Date.now()>=expires) return login(clientId(),{ctx});
  return sync(ctx,choice);
}
export function watch(ctx:()=>AppCtx){
  const schedule=(delay:number)=>{
    if(!state.enabled || state.conflicts?.length)return;
    clearTimeout(timer);
    timer=window.setTimeout(()=>{if(state.busy)schedule(1500);else void sync(ctx());},delay);
  };
  const edit=()=>{dirty++;if(state.enabled && !state.conflicts?.length){publish({message:navigator.onLine?'Alterações pendentes':'Offline · salvo neste dispositivo'});schedule(10000);}};
  const online=()=>schedule(500);
  const offline=()=>{if(state.enabled)publish({message:'Offline · salvo neste dispositivo'});};
  const focus=()=>{
    if(document.visibilityState==='visible'){ if(api) schedule(2000); }
    // Celular: ao sair do app, envia já as alterações pendentes (em vez de esperar os 10 s, que o sistema pode cortar).
    else if(state.enabled && state.message==='Alterações pendentes' && !state.busy && !state.conflicts?.length){ clearTimeout(timer); void sync(ctx()); }
  };
  window.addEventListener('pbl-progress-written',edit);
  window.addEventListener('online',online);
  window.addEventListener('offline',offline);
  document.addEventListener('visibilitychange',focus);
  return ()=>{clearTimeout(timer);window.removeEventListener('pbl-progress-written',edit);window.removeEventListener('online',online);window.removeEventListener('offline',offline);document.removeEventListener('visibilitychange',focus);};
}
export async function download(file:Version){
  try {
    if(!api)return;
    const copy=await api.read(file);
    saveCopy(copy,file.createdTime);
  }catch(e){error(e);}
}
export function saveCopy(copy:Backup,time:string){
    const url=URL.createObjectURL(new Blob([JSON.stringify(copy)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='pbl-'+time.replace(/[:.]/g,'-')+'.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
}
