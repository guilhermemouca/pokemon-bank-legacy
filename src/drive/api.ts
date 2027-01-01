import type { Backup } from '../progress/backup';
import {checked} from './merge';

export const scope='https://www.googleapis.com/auth/drive.appdata';
export const fileName='pokemon-bank-legacy-sync-v1.json';
const url='https://www.googleapis.com/drive/v3';
const fields='id,createdTime,appProperties';
export type Version={id:string;createdTime:string;appProperties?:Record<string,string>};
export function heads(files:Version[]){
  const parents=new Set(files.flatMap(f=>Object.entries(f.appProperties??{}).filter(([k])=>/^parent\d+$/.test(k)).map(([,v])=>v)));
  return files.filter(f=>!parents.has(f.id));
}
/** O Google recusou a autorização (vencida ou revogada). */
export class Expired extends Error { constructor(){super('Autorização expirada. Reconecte o Drive.');} }
export class Drive {
  constructor(private token:string,private signal:AbortSignal){}
  private async call(endpoint:string,method='GET',body?:BodyInit) {
    const response=await fetch(endpoint,{method,signal:this.signal,body,cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+this.token}});
    if(response.status===401) throw new Expired();
    if(!response.ok) throw new Error('Drive ('+response.status+'). '+(response.status===429?'Limite de uso atingido. Tente mais tarde.':response.status===403?'Confira a permissão, a API do Drive e o espaço disponível.':'Confira a conexão e tente novamente.'));
    return response;
  }
  async account(){
    const {user}=await (await this.call(url+'/about?fields=user(permissionId,emailAddress,displayName)')).json();
    if(!user?.permissionId) throw new Error('Conta do Drive não identificada.');
    return {id:String(user.permissionId),name:String(user.emailAddress||user.displayName||'Conta Google')};
  }
  async list() {
    const files:Version[]=[];
    const params=new URLSearchParams({spaces:'appDataFolder',q:"trashed = false and name = '"+fileName+"'",orderBy:'createdTime desc',pageSize:'100',fields:'nextPageToken,files('+fields+')'});
    for(;;){
      const page=await (await this.call(url+'/files?'+params)).json();
      files.push(...page.files);
      if(!page.nextPageToken) break;
      params.set('pageToken',page.nextPageToken);
    }
    return files;
  }
  async read(f:Version){
    return checked(await (await this.call(url+'/files/'+encodeURIComponent(f.id)+'?alt=media')).text());
  }
  async write(b:Backup,parents:Version[]){
    const json=JSON.stringify(b);
    if(new Blob([json]).size>4800000) throw new Error('Backup grande demais para envio simples. Exporte uma cópia local.');
    const boundary='pbl-'+crypto.randomUUID();
    const metadata={name:fileName,parents:['appDataFolder'],mimeType:'application/json',appProperties:Object.fromEntries(parents.map((p,i)=>['parent'+i,p.id]))};
    const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(metadata),'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n',json,'\r\n--'+boundary+'--\r\n'],{type:'multipart/related; boundary='+boundary});
    return await (await this.call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields='+fields,'POST',body)).json() as Version;
  }
  async trim(files:Version[]){
    // Never remove a concurrent branch. Only our private, validated history.
    if(heads(files).length!==1) return;
    for(const file of files.slice(10,13)) {
      if(!file.id) continue;
      await this.call(url+'/files/'+encodeURIComponent(file.id),'DELETE');
    }
  }
}

type Token={access_token:string;expires_in:number;error?:string};
type GoogleWindow=Window & {google?:{accounts:{oauth2:{initTokenClient:(args:Record<string,unknown>)=>{requestAccessToken:()=>void}}}}};
// A conta lembrada serve apenas como dica de login; o token fica na memória e na aba (sync.ts, D-068).
const gis=()=> (window as GoogleWindow).google?.accounts.oauth2;
let loading:Promise<void>|undefined;
/** Só baixa o script do Google; não abre janela. */
export function loadGoogle(){
  if(gis()) return Promise.resolve();
  return loading??=new Promise<void>((resolve,reject)=>{
    const s=document.createElement('script');
    s.src='https://accounts.google.com/gsi/client';s.async=true;
    s.onload=()=>resolve();s.onerror=()=>{loading=undefined;s.remove();reject(new Error('O login do Google não carregou. Confira a conexão.'));};
    document.head.append(s);
  });
}
/** Sempre abre uma janela do Google (até com `prompt: 'none'`): chamar só a partir de um toque do usuário (D-067). `hint` (e-mail já usado) evita o seletor de conta. */
export function authorize(client_id:string,opts:{hint?:string}={}){
  return new Promise<Token>((resolve,reject)=>{
    const fail=()=>reject(new Error('Login cancelado ou bloqueado. Confira as janelas pop-up e o ID OAuth.'));
    const api=gis();
    if(!api) return fail();
    const prompt=opts.hint?'':'select_account';
    api.initTokenClient({client_id,scope,include_granted_scopes:false,prompt,...(opts.hint?{login_hint:opts.hint}:{}),
      callback:(r:Token)=>r.error||!r.access_token?fail():resolve(r),error_callback:fail}).requestAccessToken();
  });
}
