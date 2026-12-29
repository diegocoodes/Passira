'use client';
import {useEffect,useState} from 'react';
import {ApiError,requestJson} from '@/lib/api-client';
import {accountLoginHref} from '@/lib/account';

export function useOrderPolling<T extends {status:string}>(url:string|null,loginReturn?:string){
  const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(Boolean(url));
  useEffect(()=>{
    const controller=new AbortController();let timer:number|undefined,failures=0,terminal=false;
    setData(null);setError('');setLoading(Boolean(url));
    if(!url)return;
    const refresh=async()=>{
      try{
        const value=await requestJson<T>(url,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
        if(controller.signal.aborted)return;setData(value);setError('');failures=0;terminal=['completed','cancelled'].includes(value.status);
      }catch(failure){
        if(controller.signal.aborted)return;
        if(loginReturn&&failure instanceof ApiError&&failure.status===401){terminal=true;window.location.replace(accountLoginHref(loginReturn));return;}
        if(failure instanceof ApiError&&[400,404].includes(failure.status)){terminal=true;setError('Pedido não encontrado. Confira o número ou o link recebido.');}
        else{failures++;setError('Não foi possível atualizar agora. Verifique sua conexão. O pedido continua salvo.');}
      }finally{if(!controller.signal.aborted)setLoading(false);}
      if(!controller.signal.aborted&&!terminal)timer=window.setTimeout(refresh,Math.min(60000,15000*2**Math.min(failures,2)));
    };
    void refresh();return()=>{controller.abort();if(timer)window.clearTimeout(timer);};
  },[url,loginReturn]);
  return {data,error,loading};
}
