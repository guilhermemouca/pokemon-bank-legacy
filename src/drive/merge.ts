import { PROGRESS_STORES } from '../progress/db';
import { parseBackup, type Backup } from '../progress/backup';

export function stable(data:unknown):string {
  return JSON.stringify(data, (_key,v)=> v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v) ?? 'undefined';
}
type Row={id?:string;gameId?:string;specimenId?:string;goalId?:string};
const key=(row:Row)=>row.id ?? row.gameId ?? JSON.stringify([row.specimenId,row.goalId]);
function records(rows:Row[]) {
  const map=new Map(rows.map(row=>[key(row),row]));
  if (map.size!==rows.length) throw new Error('Backup com IDs duplicados.');
  return map;
}
export function signature(b:Backup) {
  return stable([b.settings,...PROGRESS_STORES.map(k=>Object.fromEntries(records(b.data[k])))]);
}
export function checked(text:string):Backup {
  const p=parseBackup(text);
  if(!p.ok) throw new Error(p.error);
  signature(p.backup);
  return p.backup;
}
// Absence in a previously synced collection represents a deletion. On the first
// connection only, independent local and remote records can be joined safely.
export function merge(base:Backup|undefined,local:Backup,remote:Backup,choice?:'local'|'remote') {
  const conflicts:string[]=[];
  function join<T>(name:string,b:Map<string,T>,l:Map<string,T>,r:Map<string,T>) {
    const out=new Map<string,T>();
    for(const id of new Set([...b.keys(),...l.keys(),...r.keys()])) {
      const left=l.get(id),right=r.get(id),before=b.get(id);
      let value=left;
      if(stable(left)!==stable(right)){
        if(stable(left)===stable(before)) value=right;
        else if(stable(right)!==stable(before)){
          conflicts.push(name+' · '+id);
          if(choice==='remote') value=right;
        }
      }
      if(value!==undefined) out.set(id,value);
    }
    return out;
  }
  const data={...local.data};
  for(const k of PROGRESS_STORES) {
    const rows=join(k,records(base?.data[k]??[]),records(local.data[k]),records(remote.data[k]));
    Object.assign(data,{[k]:[...rows.values()]});
  }
  const prefs=(b?:Backup)=>new Map(Object.entries(b?.settings??{}));
  const settings=Object.fromEntries(join('configuração',prefs(base),prefs(local),prefs(remote)));
  const backup=checked(JSON.stringify({...local,data,settings}));
  const ids=new Set(backup.data.specimens.map(x=>x.id)), goals=new Set(backup.data.goals.map(x=>x.id));
  if(backup.data.goalLinks.some(x=>!ids.has(x.specimenId)||!goals.has(x.goalId))) throw new Error('Há vínculos incompatíveis. Confira os backups antes de restaurar.');
  return {backup,conflicts};
}
