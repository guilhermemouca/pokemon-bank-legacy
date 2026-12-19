import { describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { openProgressDb } from '../src/progress/db';
import { makeBackup } from '../src/progress/backup';
import { checked, merge, signature } from '../src/drive/merge';
import { heads, Drive, fileName } from '../src/drive/api';

async function start(){
  const db=await openProgressDb(new IDBFactory());
  const snap=await db.snapshot('test');
  const base=makeBackup(snap.progress,snap.settings);
  return {db,snap,base};
}
describe('Drive privado',()=>{
  it('une jogos e preferências distintos sem duplicar',async()=>{
    const {base}=await start(), a=structuredClone(base), b=structuredClone(base);
    a.data.ownedGames.push({gameId:'game:red-vc',owned:true});
    b.data.ownedGames.push({gameId:'game:gold-vc',owned:true});
    a.settings.layout='one';b.settings.games=['yellow'];
    const {backup,conflicts}=merge(undefined,a,b);
    expect(conflicts).toEqual([]);
    expect(backup.data.ownedGames).toHaveLength(2);
    expect(backup.settings).toEqual({layout:'one',games:['yellow']});
    expect(signature(backup)).toBe(signature(merge(base,b,a).backup));
  });
  it('propaga uma exclusão e sinaliza alteração concorrente sem sobrescrever',async()=>{
    const {base}=await start();
    base.settings.layout=1;
    const a=structuredClone(base),b=structuredClone(base);
    delete a.settings.layout;
    expect(merge(base,a,b).backup.settings).toEqual({});
    b.settings.layout=2;
    expect(merge(base,a,b).conflicts).toHaveLength(1);
    expect(merge(base,a,b,'remote').backup.settings.layout).toBe(2);
    expect(merge(base,a,b,'local').backup.settings).toEqual({});
  });
  it('recusa dados inválidos e versões futuras',async()=>{
    const {base}=await start();
    expect(()=>checked('[]')).toThrow();
    expect(()=>checked(JSON.stringify({...base,schemaVersion:999}))).toThrow();
  });
  it('protege alterações locais feitas durante a leitura da nuvem',async()=>{
    const {db,snap}=await start();
    await db.setSetting('layout',42);
    await expect(db.replaceAll(snap.progress,{},snap)).rejects.toThrow(/mudou/);
    expect(await db.getSetting('layout')).toBe(42);
  });
  it('isola a cópia de segurança local dos backups compartilhados',async()=>{
    const {db,snap,base}=await start();
    await db.put('meta',{key:'drive-recovery',value:base});
    await db.replaceAll(snap.progress,{saved:true},snap);
    expect((await db.snapshot('test')).settings).toEqual({saved:true});
    expect(await db.getAll('meta')).toContainEqual({key:'drive-recovery',value:base});
  });
  it('detecta duas gravações concorrentes e não elimina nenhuma delas',async()=>{
    const files=Array.from({length:12},(_,i)=>({id:String(i),createdTime:'now',appProperties:i?{parent0:'0'}:undefined}));
    expect(heads(files)).toHaveLength(11);
    const mock=vi.fn();vi.stubGlobal('fetch',mock);
    try {await new Drive('fake',new AbortController().signal).trim(files);expect(mock).not.toHaveBeenCalled();}
    finally{vi.unstubAllGlobals();}
  });
  it('consulta apenas appDataFolder e grava arquivo privado sem credencial no conteúdo',async()=>{
    const {base}=await start();
    const calls:{url:string;init:RequestInit}[]=[];
    vi.stubGlobal('fetch',async(url:string,init:RequestInit)=>{calls.push({url,init});return new Response(JSON.stringify({files:[],id:'copy'}));});
    try {
      const drive=new Drive('mock-access-token',new AbortController().signal);
      await drive.list(); await drive.write(base,[]);
      expect(new URL(calls[0]!.url).searchParams.get('spaces')).toBe('appDataFolder');
      const body=await (calls[1]!.init.body as Blob).text();
      expect(body).toContain(fileName);
      expect(body).toContain('appDataFolder');
      expect(body).not.toContain('mock-access-token');
    }finally{vi.unstubAllGlobals();}
  });
});
