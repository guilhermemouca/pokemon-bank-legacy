import {useEffect,useRef} from 'react';
import {useApp} from '../app/context';
import {useDrive,watch,clientId,autoConnect} from './sync';
export default function DriveStatus(){
  const app=useApp(), ref=useRef(app);
  ref.current=app;
  const state=useDrive();
  useEffect(()=>watch(()=>ref.current),[]);
  // Reconecta e sincroniza ao abrir o app em qualquer página (não só nas Configurações), assim que o banco local estiver pronto.
  useEffect(()=>{void autoConnect(app);},[app.db]); // eslint-disable-line react-hooks/exhaustive-deps
  if(!clientId()&&!state.account)return null;
  return <a href="#/settings" title={'Drive · '+state.message} aria-label={'Google Drive · '+state.message}
    style={{display:'inline-flex',alignItems:'center',justifyContent:'center',minWidth:28,height:30,color:'inherit',textDecoration:'none'}}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M6 19a5 5 0 0 1-1-9.9A7 7 0 0 1 18.6 9a5 5 0 0 1-.6 10H6Z"/>
    </svg><small>{state.busy?'…':state.message==='Sincronizado'?'✓':state.alert||state.message==='Reconectar'?'!':'·'}</small>
  </a>;
}
