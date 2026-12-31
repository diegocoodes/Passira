'use client';
import { useRef,useState } from 'react';
import { requestJson,moneyToCents } from '@/lib/api-client';
import { brl } from '@/lib/format';
import {cardapioWebStatusLabels} from '@/lib/cardapio-web';
import type { homologationWorkspace } from '@/server/integrations/cardapio-web/homologation/service';
import { useAdminResource } from './use-admin-resource';
import { Notification,LoadingState } from './ui';

type Workspace=Awaited<ReturnType<typeof homologationWorkspace>>;
type Preview={id:string;orderId:number;approvalHash:string;payload:unknown};
const endpoint='/api/admin/integrations/cardapio-web/homologation/';
const empty={name:'Cliente Teste Passira',phone:'',cep:'',street:'',number:'',complement:'',neighborhood:'San Martin',city:'Recife',state:'PE',latitude:'',longitude:'',product:'',quantity:'1',payment:'CASH',change:'',note:'PEDIDO DE HOMOLOGAÇÃO DIEGOCODES'};
const labels:Record<string,string>={name:'Nome do cliente de teste',phone:'Telefone controlado com DDD',cep:'CEP',street:'Endereço',number:'Número',complement:'Complemento',neighborhood:'Bairro',city:'Cidade',state:'UF',latitude:'Latitude',longitude:'Longitude',quantity:'Quantidade',change:'Dinheiro entregue para troco em reais',note:'Observação'};
export function CardapioWebHomologation(){
  const resource=useAdminResource<Workspace>(endpoint,0),data=resource.data;
  const [form,setForm]=useState(empty),[busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<unknown>(null),[selected,setSelected]=useState(''),[preview,setPreview]=useState<Preview|null>(null),[cancelReason,setCancelReason]=useState(''),[previewKind,setPreviewKind]=useState<'send'|'cancel'>('send');
  const requestKey=useRef<string|null>(null),inFlight=useRef(false);
  const run=async(action:string,options:Record<string,unknown>={})=>{
    if(inFlight.current)return;
    inFlight.current=true;setBusy(true);setError('');
    try{
      const response=await requestJson<unknown>(endpoint,{method:'POST',body:JSON.stringify({action,...options})});
      setResult(response);resource.refresh();
      if(action==='preview'||action==='cancelPreview'){setPreview(response as Preview);setPreviewKind(action==='preview'?'send':'cancel');}
      else {setPreview(null);if(action==='create')setSelected((response as {id:string}).id);}
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir.');setPreview(null);}
    finally{inFlight.current=false;setBusy(false);}
  };
  const orderInput=()=>{
    if(!requestKey.current)requestKey.current=crypto.randomUUID();
    const row=data?.available?data.catalog.entries.find(e=>e.id===form.product):undefined;
    if(!row)throw new Error('Selecione uma variante vinculada.');
    if(!form.latitude.trim()||!form.longitude.trim())throw new Error('Preencha as coordenadas controladas.');
    return {requestKey:requestKey.current,...Object.fromEntries(Object.entries(form).filter(([key])=>!['product','quantity','payment','change','latitude','longitude'].includes(key))),phone:form.phone.replace(/\D/g,''),cep:form.cep.replace(/\D/g,''),latitude:Number(form.latitude),longitude:Number(form.longitude),items:[{id:'homologation-item',productId:row.productId,priceId:row.id,quantity:Number(form.quantity),flavorIds:[],selections:[],note:''}],payment:form.payment,tenderedCents:moneyToCents(form.change)};
  };
  const submit=(action:'simulate'|'create')=>{try{const input=orderInput();if(action==='create'&&!window.confirm('Criar um pedido marcado para homologação, sem transmissão nem impressão?'))return;void run(action,{data:input});}catch(e){setError(e instanceof Error?e.message:'Revise os dados.');}};
  const update=(key:string,value:string)=>{setForm(old=>({...old,[key]:value}));requestKey.current=null;setPreview(null);};
  return <details className="cw-operations cw-homologation" id="cw-homologation">
    <summary>Homologação</summary>
    <p>Pedidos de teste ficam separados do checkout. Preencha somente contato e endereço controlados pelo responsável. Nenhum envio ocorre ao simular ou criar.</p>
    <Notification error>{error||resource.error}</Notification>
    {resource.loading&&<LoadingState/>}
    {data&&<dl className="cw-status-grid"><div><dt>OAuth</dt><dd>{cardapioWebStatusLabels[data.status.status]||data.status.status}</dd></div><div><dt>Ambiente</dt><dd>{data.status.environment==='sandbox'?'Sandbox':'Produção'}</dd></div><div><dt>Loja</dt><dd>{data.status.storeName||'Não vinculada'} · {data.status.storeId||'Não identificado'}</dd></div><div><dt>Última comunicação</dt><dd>{data.status.lastCheckedAt?new Date(data.status.lastCheckedAt).toLocaleString('pt-BR',{timeZone:'America/Recife'}):'Não registrada'}</dd></div><div><dt>Fila automática</dt><dd>{data.flags.CARDAPIO_WEB_QUEUE_ENABLED?'Ativada':'Desativada'}</dd></div><div><dt>Webhooks</dt><dd>{data.flags.CARDAPIO_WEB_WEBHOOK_ENABLED?'Ativados':'Desativados'}</dd></div></dl>}
    {data&&!data.available&&<p role="status">{data.reason}</p>}
    <div className="cw-actions"><button className="button secondary" disabled={busy} onClick={resource.refresh}>Validar configuração</button>{data?.available&&<><button className="button secondary" disabled={busy} onClick={()=>void run('refreshCatalog')}>Atualizar catálogo</button><button className="button secondary" disabled={busy} onClick={()=>void run('validate')}>Validar vínculos</button></>}</div>
    {data?.available&&<>
      <p>Catálogo: {data.catalog.stale?'vencido, atualize antes de simular':'atualizado'} · {data.catalog.syncedAt||'Sem snapshot'}. Regra: {data.config?'salva':'pendente'}.</p>
      <DeliveryConfiguration config={data.config??data.defaults} busy={busy} save={config=>void run('saveConfig',{data:config})}/>
      <form onSubmit={event=>{event.preventDefault();submit('simulate');}}>
        <fieldset disabled={busy}><legend>Pedido controlado</legend><div className="cw-hom-grid">
          {Object.entries(labels).map(([key,label])=><label key={key}>{label}<input name={key} value={form[key as keyof typeof form]} onChange={e=>update(key,e.target.value)} required={!['complement','change'].includes(key)} type={key==='quantity'?'number':key==='phone'?'tel':'text'} inputMode={['latitude','longitude','change'].includes(key)?'decimal':key==='cep'?'numeric':undefined} min={key==='quantity'?1:undefined} maxLength={key==='note'?1000:key==='street'?150:100} autoComplete="off"/></label>)}
          <div className="field"><label htmlFor="cw-hom-product">Produto vinculado</label><select id="cw-hom-product" required value={form.product} onChange={e=>update('product',e.target.value)}><option value="">Selecione</option>{data.catalog.entries.filter(e=>e.state==='MAPPED').map(row=><option key={row.id} value={row.id}>{row.name} · {row.variant} · {brl(row.localCents??0)}</option>)}</select></div>
          <div className="field"><label htmlFor="cw-hom-payment">Pagamento no recebimento</label><select id="cw-hom-payment" value={form.payment} onChange={e=>update('payment',e.target.value)}>{['CASH','PIX','CREDIT','DEBIT'].map(key=><option key={key} value={key}>{({CASH:'Dinheiro',PIX:'Pix offline',CREDIT:'Crédito',DEBIT:'Débito'})[key as 'CASH']}</option>)}</select></div>
        </div><p>Deixe o campo de troco vazio para dinheiro exato. O pagamento permanece pendente.</p>
        <div className="cw-actions"><button className="button secondary" type="submit">Simular orçamento</button><button className="button" type="button" onClick={()=>submit('create')}>Criar pedido de homologação</button></div></fieldset>
      </form>
      <fieldset disabled={busy}><legend>Pedido selecionado</legend><label>Identificador exclusivo<select value={selected} onChange={e=>{setSelected(e.target.value);setPreview(null);}}><option value="">Selecione o teste</option>{Array.isArray(data.history)&&(data.history as unknown as {id:string;orderId:number;result:string}[]).map(row=><option key={row.id} value={row.id}>Pedido {row.orderId} · {row.result} · {row.id}</option>)}</select></label>
        <div className="cw-actions"><button className="button secondary" disabled={!selected} onClick={()=>void run('preview',{id:selected})}>Simular payload final</button><button className="button secondary" disabled={!selected} onClick={()=>void run('reconcile',{id:selected})}>Consultar e reconciliar pedido externo</button></div>
        <label>Motivo para cancelamento<input value={cancelReason} maxLength={300} onChange={e=>{setCancelReason(e.target.value);setPreview(null);}}/></label><button className="button secondary" disabled={!selected||cancelReason.trim().length<5} onClick={()=>void run('cancelPreview',{id:selected,data:{reason:cancelReason}})}>Preparar cancelamento</button>
      </fieldset>
      {preview&&<section className="cw-confirmation" aria-label="Confirmação de transmissão"><h4>Confira o payload e o pedido {preview.orderId}</h4><pre>{JSON.stringify(preview.payload,null,2)}</pre><p>Esta aprovação vale por cinco minutos e somente para o ID exibido. Confira os dados de contato no formulário.</p><button className="button" disabled={busy} onClick={()=>{if(window.confirm(`${previewKind==='send'?'Transmitir':'Cancelar'} exclusivamente o pedido ${preview.orderId} na loja Sandbox 13042?`))void run(previewKind,{id:preview.id,approvalHash:preview.approvalHash,confirmation:`CONFIRMAR ${preview.orderId}`,...(previewKind==='cancel'?{data:{reason:cancelReason}}:{})});}}>{previewKind==='send'?'Confirmar envio do pedido selecionado':'Confirmar cancelamento selecionado'}</button><button className="button secondary" onClick={()=>setPreview(null)}>Voltar sem transmitir</button></section>}
      <details><summary>Resultado da última operação</summary><pre role="status" aria-live="polite">{JSON.stringify(result,null,2)}</pre></details>
      <details><summary>Histórico dos testes e tentativas</summary><button className="button secondary" disabled={busy} onClick={resource.refresh}>Consultar histórico</button><pre>{JSON.stringify(data.history,null,2)}</pre></details>
    </>}
  </details>;
}
type Rule={revision:number;enabled:boolean;neighborhood:string;city:string;state:string;deliveryFeeCents:number;minimumOrderCents:number;freeDeliveryThresholdCents:number|null;estimatedMinutes:number};
function DeliveryConfiguration({config,busy,save}:{config:Rule;busy:boolean;save:(config:Rule)=>void}){
  const [value,setValue]=useState(config);
  return <form onSubmit={e=>{e.preventDefault();save({...value,revision:config.revision});}}><fieldset disabled={busy}><legend>Entrega exclusiva de homologação</legend><div className="cw-hom-grid">
    {(['neighborhood','city','state','deliveryFeeCents','minimumOrderCents','freeDeliveryThresholdCents','estimatedMinutes'] as const).map(key=><label key={key}>{({neighborhood:'Bairro de teste',city:'Cidade de teste',state:'UF de teste',deliveryFeeCents:'Taxa em centavos',minimumOrderCents:'Pedido mínimo em centavos',freeDeliveryThresholdCents:'Frete grátis a partir de, em centavos, vazio desativa',estimatedMinutes:'Prazo em minutos'})[key]}<input value={value[key]??''} type={key.includes('Cents')||key==='estimatedMinutes'?'number':'text'} min="0" step="1" required={key!=='freeDeliveryThresholdCents'} onChange={e=>setValue(old=>({...old,[key]:key.includes('Cents')||key==='estimatedMinutes'?(e.target.value===''?null:Number(e.target.value)):e.target.value}))}/></label>)}
  </div><label><input type="checkbox" checked={value.enabled} onChange={e=>setValue(old=>({...old,enabled:e.target.checked}))}/>Entrega de teste disponível</label><button className="button secondary" type="submit">Salvar regra de homologação</button></fieldset></form>;
}
