import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppCtx } from '../src/app/context';

// A janela do Google só pode abrir por toque do usuário (D-067).
const authorize=vi.fn(), loadGoogle=vi.fn(async()=>{});
vi.mock('../src/drive/api',()=>({
  authorize, loadGoogle, heads:()=>[], Expired:class extends Error {},
  Drive:class { async account(){return {id:'1',name:'conta@exemplo.com'};} async list(){throw new Error('rede');} },
}));

const store=new Map<string,string>(), tab=new Map<string,string>();
const storage=(m:Map<string,string>)=>({getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}});
const flush=async()=>{};
const part={flush,reload:flush};
const ctx={db:{snapshot:async()=>{throw new Error('fora do teste');}},store:part,challenges:part,moveDex:part,abilityDex:part,special:part,specialLinks:part} as unknown as AppCtx;

beforeEach(()=>{
  vi.resetModules();authorize.mockReset().mockResolvedValue({access_token:'t',expires_in:3600});loadGoogle.mockClear();store.clear();tab.clear();
  vi.stubGlobal('localStorage',storage(store));vi.stubGlobal('sessionStorage',storage(tab));
  vi.stubGlobal('navigator',{onLine:true});
  vi.stubGlobal('window',{clearTimeout,setTimeout});
  store.set('pbl-drive-client-v1','1-a.apps.googleusercontent.com');
  store.set('pbl-drive-account-v1',JSON.stringify({name:'conta@exemplo.com',enabled:true}));
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

describe('Drive sem janelas automáticas',()=>{
  it('ao abrir o site só carrega o login e pede para reconectar',async()=>{
    const d=await import('../src/drive/sync');
    await d.prepareReconnect(ctx);
    expect(loadGoogle).toHaveBeenCalledOnce();
    expect(authorize).not.toHaveBeenCalled();
    expect(d.getState().message).toBe('Reconectar');
  });
  it('ao expirar, a sincronização automática avisa e não abre janela; o toque reconecta e retoma',async()=>{
    vi.useFakeTimers();
    const d=await import('../src/drive/sync');
    await d.login(d.clientId(),{ctx});
    await vi.waitFor(()=>expect(d.getState().busy).toBe(false));
    expect(d.getState().enabled).toBe(true);
    expect(authorize).toHaveBeenCalledOnce();
    vi.setSystemTime(Date.now()+3600_000);
    await d.sync(ctx);
    expect(authorize).toHaveBeenCalledOnce();
    expect(d.getState()).toMatchObject({message:'Reconectar',busy:false});
    expect(d.getState().account).toBeUndefined();
    expect(d.savedAccount()).toEqual({name:'conta@exemplo.com',enabled:true});
    await d.login(d.clientId(),{ctx});
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(authorize.mock.calls[1]![1]).toEqual({hint:'conta@exemplo.com'});
    expect(d.getState().enabled).toBe(true);
  });
  it('recarregar a aba em até 1 h retoma sem janela; depois disso, pede para reconectar',async()=>{
    vi.useFakeTimers();
    let d=await import('../src/drive/sync');
    await d.login(d.clientId(),{ctx});
    expect([...store.values()].join()).not.toContain('"token"');
    vi.resetModules(); d=await import('../src/drive/sync');
    await d.prepareReconnect(ctx);
    expect(d.getState()).toMatchObject({enabled:true,account:'conta@exemplo.com'});
    expect(authorize).toHaveBeenCalledOnce();
    vi.setSystemTime(Date.now()+3600_000);
    vi.resetModules(); d=await import('../src/drive/sync');
    await d.prepareReconnect(ctx);
    expect(d.getState().message).toBe('Reconectar');
    expect(tab.size).toBe(0);
    expect(authorize).toHaveBeenCalledOnce();
  });
  it('desconectar apaga a autorização da aba e a conta lembrada',async()=>{
    const d=await import('../src/drive/sync');
    await d.login(d.clientId(),{ctx});
    expect(tab.size).toBe(1);
    d.forget();
    expect(tab.size).toBe(0);
    expect(d.savedAccount()).toBeUndefined();
  });
  it('"Sincronizar agora" com autorização expirada pode abrir a janela',async()=>{
    vi.useFakeTimers();
    const d=await import('../src/drive/sync');
    await d.login(d.clientId(),{ctx});
    await vi.waitFor(()=>expect(d.getState().busy).toBe(false));
    vi.setSystemTime(Date.now()+3600_000);
    await d.syncNow(ctx);
    expect(authorize).toHaveBeenCalledTimes(2);
  });
});
