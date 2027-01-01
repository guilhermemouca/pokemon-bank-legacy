import {useEffect,useRef} from 'react';
import CloudStateError from '@react-spectrum/s2/icons/CloudStateError';
import CloudStateInProgress from '@react-spectrum/s2/icons/CloudStateInProgress';
import CloudStateOnline from '@react-spectrum/s2/icons/CloudStateOnline';
import CloudStatePaused from '@react-spectrum/s2/icons/CloudStatePaused';
import {useApp} from '../app/context';
import {useDrive,watch,clientId,prepareReconnect,login,savedAccount} from './sync';
export default function DriveStatus(){
  const app=useApp(), ref=useRef(app);
  ref.current=app;
  const state=useDrive();
  useEffect(()=>watch(()=>ref.current),[]);
  useEffect(()=>{void prepareReconnect(app);},[app.db]); // eslint-disable-line react-hooks/exhaustive-deps
  if(!clientId()&&!state.account)return null;
  // A janela do Google só abre neste toque, nunca sozinha (D-067).
  const needs=!state.busy&&!state.account&&!!savedAccount()&&!!clientId();
  const tap=(e:{preventDefault:()=>void})=>{if(needs){e.preventDefault();void login(clientId(),{ctx:app});}};
  const trouble=!!state.alert||state.message==='Reconectar';
  const Cloud=state.busy?CloudStateInProgress:trouble?CloudStateError:state.message==='Sincronizado'?CloudStateOnline:CloudStatePaused;
  const text='Google Drive: '+state.message+(state.last?'. Última sincronização: '+state.last:'');
  return <a href="#/settings?section=drive" onClick={tap} title={text} aria-label={text}
    style={{display:'inline-flex',alignItems:'center',justifyContent:'center',gap:6,minWidth:32,height:32,color:'inherit',textDecoration:'none'}}>
    <Cloud aria-hidden="true" />{needs&&<small>Reconectar</small>}{!needs&&trouble&&<small>Ver</small>}
  </a>;
}
