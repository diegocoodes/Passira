'use client';
import { useRef,useState } from 'react';
import { requestJson,moneyToCents } from '@/lib/api-client';
import { brl } from '@/lib/format';
import {cardapioWebStatusLabels} from '@/lib/cardapio-web';
import type { homologationWorkspace } from '@/server/integrations/cardapio-web/homologation/service';
import { useAdminResource } from './use-admin-resource';
import { Notification,LoadingState } from './ui';
import {HomologationItems,emptyHomologationItem} from './cardapio-web-homologation-items';
import type {CartItem} from '@/data/types';

type Workspace=Awaited<ReturnType<typeof homologationWorkspace>>;
type Preview={id:string;orderId:number;approvalHash:string;payload:unknown};
const endpoint='/api/admin/integrations/cardapio-web/homologation/';
const empty={name:'Cliente Teste Passira',phone:'',cep:'',street:'',number:'',complement:'',neighborhood:'San Martin',city:'Recife',state:'PE',latitude:'',longitude:'',product:'',quantity:'1',payment:'CASH',change:'',note:'PEDIDO DE HOMOLOGAÇÃO DIEGOCODES'};
const labels:Record<string,string>={name:'Nome do cliente de teste',phone:'Telefone controlado com DDD',cep:'CEP',street:'Endereço',number:'Número',complement:'Complemento',neighborhood:'Bairro',city:'Cidade',state:'UF',latitude:'Latitude',longitude:'Longitude',change:'Dinheiro entregue para troco em reais',note:'Observação'};
export function CardapioWebHomologation(){
  const resource=useAdminResource<Workspace>(endpoint,0),data=resource.data;
  const [items,setItems]=useState<CartItem[]>([emptyHomologationItem()]);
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
    if(!data?.available||items.some(item=>!data.catalog.entries.some(row=>row.id===item.priceId&&row.state==='MAPPED')))throw new Error('Selecione uma variante vinculada para cada item.');
    if(!data.catalog.paymentMappings.some(mapping=>mapping.localMethod===form.payment))throw new Error('Pagamento não vinculado. Salve o vínculo na aba Pagamentos.');
    if(!form.latitude.trim()||!form.longitude.trim())throw new Error('Preencha as coordenadas controladas.');
    return {requestKey:requestKey.current,...Object.fromEntries(Object.entries(form).filter(([key])=>!['product','quantity','payment','change','latitude','longitude'].includes(key))),phone:form.phone.replace(/\D/g,''),cep:form.cep.replace(/\D/g,''),latitude:Number(form.latitude),longitude:Number(form.longitude),items,payment:form.payment,tenderedCents:moneyToCents(form.change)};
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
          <div className="field"><label htmlFor="cw-hom-payment">Pagamento no recebimento</label><select id="cw-hom-payment" value={form.payment} onChange={e=>update('payment',e.target.value)}>{['CASH','PIX','CREDIT','DEBIT'].map(key=>{const enabled=data.catalog.paymentMappings.some(mapping=>mapping.localMethod===key&&data.catalog.externalPayments.some(method=>method.id===mapping.externalMethodId&&method.kind===({CASH:'money',PIX:'pix',CREDIT:'credit_card',DEBIT:'debit_card'})[key as 'CASH']));return <option key={key} value={key} disabled={!enabled}>{({CASH:'Dinheiro',PIX:'Pix offline',CREDIT:'Crédito',DEBIT:'Débito'})[key as 'CASH']}{!enabled?' · não vinculado':''}</option>;})}</select></div>
        </div><HomologationItems items={items} onChange={next=>{setItems(next);requestKey.current=null;setPreview(null);}} catalog={data.compositionCatalog} mappings={data.catalog}/><p>Deixe o campo de troco vazio para dinheiro exato. O pagamento permanece pendente. O CEP e as coordenadas serão conferidos na simulação final. A conferência da região não substitui a confirmação do ponto exato pelo responsável.</p>
        <div className="cw-actions"><button className="button secondary" type="submit">Simular orçamento</button><button className="button" type="button" onClick={()=>submit('create')}>Criar pedido de homologação</button></div></fieldset>
      </form>
      <fieldset disabled={busy}><legend>Pedido selecionado</legend><label>Identificador exclusivo<select value={selected} onChange={e=>{setSelected(e.target.value);setPreview(null);}}><option value="">Selecione o teste</option>{Array.isArray(data.history)&&(data.history as unknown as {id:string;orderId:number;result:string}[]).map(row=><option key={row.id} value={row.id}>Pedido {row.orderId} · {row.result} · {row.id}</option>)}</select></label>
        <div className="cw-actions"><button className="button secondary" disabled={!selected} onClick={()=>void run('inspect',{id:selected})}>Conferir pedido selecionado</button><button className="button secondary" disabled={!selected} onClick={()=>void run('preview',{id:selected})}>Simular payload final</button><button className="button secondary" disabled={!selected} onClick={()=>void run('reconcile',{id:selected})}>Consultar e reconciliar pedido externo</button></div>
        <label>Motivo para cancelamento<input value={cancelReason} maxLength={300} onChange={e=>{setCancelReason(e.target.value);setPreview(null);}}/></label><button className="button secondary" disabled={!selected||cancelReason.trim().length<5} onClick={()=>void run('cancelPreview',{id:selected,data:{reason:cancelReason}})}>Preparar cancelamento</button>
      </fieldset>
      {preview&&<section className="cw-confirmation" aria-label="Confirmação de transmissão"><h4>Confira o payload e o pedido {preview.orderId}</h4><OperationSummary value={preview.payload}/><details><summary>Payload técnico sanitizado</summary><pre>{JSON.stringify(preview.payload,null,2)}</pre></details><p>Esta aprovação vale por cinco minutos e somente para o ID exibido. Confirme o endereço, telefone e ponto exato de entrega na sessão administrativa. Esta operação exige aprovação específica do responsável.</p><button className="button" disabled={busy} onClick={()=>{if(window.confirm(`${previewKind==='send'?'Transmitir':'Cancelar'} exclusivamente o pedido ${preview.orderId} na loja Sandbox 13042?`))void run(previewKind,{id:preview.id,approvalHash:preview.approvalHash,confirmation:`CONFIRMAR ${preview.orderId}`,...(previewKind==='cancel'?{data:{reason:cancelReason}}:{})});}}>{previewKind==='send'?'Confirmar envio do pedido selecionado':'Confirmar cancelamento selecionado'}</button><button className="button secondary" onClick={()=>setPreview(null)}>Voltar sem transmitir</button></section>}
      <details><summary>Resultado da última operação</summary><OperationSummary value={result}/><details><summary>Dados técnicos da operação</summary><pre role="status" aria-live="polite">{JSON.stringify(result,null,2)}</pre></details></details>
      <details><summary>Histórico dos testes e tentativas</summary><button className="button secondary" disabled={busy} onClick={resource.refresh}>Consultar histórico</button><HomologationHistory value={data.history}/><details><summary>Histórico técnico sanitizado</summary><pre>{JSON.stringify(data.history,null,2)}</pre></details></details>
    </>}
  </details>;
}
type Rule={revision:number;enabled:boolean;neighborhood:string;city:string;state:string;deliveryFeeCents:number;minimumOrderCents:number;freeDeliveryThresholdCents:number|null;estimatedMinutes:number};
function OperationSummary({value}:{value:unknown}){
  if(!value||typeof value!=='object')return <p>Nenhuma operação executada nesta sessão.</p>;
  const data=value as {checks?:{label:string;passed:boolean;message:string}[];result?:string;orderId?:number;saved?:boolean;transmitted?:boolean;totalCents?:number;subtotalCents?:number;deliveryCents?:number;totals?:{order_amount:number;delivery_fee:number};items?:{name?:string;title?:string;quantity:number;total_price?:number;unitCents?:number}[];payments?:{payment_method_id:number;total:number;change_for?:number}[];cancellation_reason?:string};
  const total=data.totalCents??(data.totals?Math.round(data.totals.order_amount*100):undefined),fee=data.deliveryCents??(data.totals?Math.round(data.totals.delivery_fee*100):undefined);
  return <div role="status" aria-live="polite"><p>{data.result?`Resultado: ${data.result}`:data.saved?'Configuração salva.':data.cancellation_reason?'Cancelamento preparado para revisão.':'Operação preparada sem confirmação de transmissão.'}{data.orderId?` Pedido ${data.orderId}.`:''}</p>{total!==undefined&&<dl className="cw-status-grid"><div><dt>Total</dt><dd>{brl(total)}</dd></div><div><dt>Entrega</dt><dd>{brl(fee??0)}</dd></div><div><dt>Pagamento</dt><dd>Pendente, sem cobrança</dd></div></dl>}{data.items&&<ul>{data.items.map((item,i)=><li key={i}>{item.quantity} × {item.name||item.title}: {brl(item.total_price===undefined?(item.unitCents??0)*item.quantity:Math.round(item.total_price*100))}</li>)}</ul>}{data.payments?.map((payment,i)=><p key={i}>Pagamento CW {payment.payment_method_id}: {brl(Math.round(payment.total*100))}{payment.change_for?`, troco para ${brl(Math.round(payment.change_for*100))}`:', sem troco'}</p>)}{data.cancellation_reason&&<p>Motivo: {data.cancellation_reason}</p>}{data.checks&&<ul>{data.checks.map(check=><li key={check.label}><strong>{check.label}: {check.passed?'conferido':'revisar'}</strong>. {check.message}</li>)}</ul>}</div>;
}
function HomologationHistory({value}:{value:unknown}){
  const rows=value as {id:string;orderId:number;result:string;externalOrderId:string|null;order:{totalCents:number;paymentStatus:string;events:{id:string;eventType:string;status:string;createdAt:string}[]};jobs:{id:string;eventType:string;status:string;attempts:{attempt:number;httpStatus:number|null;errorCode:string|null}[]}[]}[];
  if(!Array.isArray(rows)||!rows.length)return <p>Nenhum pedido de homologação registrado.</p>;
  return <div>{rows.map(row=><article key={row.id}><h4>Pedido {row.orderId} · {brl(row.order.totalCents)}</h4><p>{row.result} · Pagamento {row.order.paymentStatus==='PENDING'?'pendente':row.order.paymentStatus} · ID externo {row.externalOrderId||'ainda não identificado'}</p><details><summary>Eventos e tentativas do pedido {row.orderId}</summary><ol>{row.order.events?.map(event=><li key={event.id}>{new Date(event.createdAt).toLocaleString('pt-BR',{timeZone:'America/Recife'})}: {event.eventType} · {event.status}</li>)}</ol>{row.jobs.map(job=><div key={job.id}><p>{job.eventType} · {job.status}</p><ul>{job.attempts.map(attempt=><li key={attempt.attempt}>Tentativa {attempt.attempt}: HTTP {attempt.httpStatus??'sem resposta'}{attempt.errorCode?` · ${attempt.errorCode}`:''}</li>)}</ul></div>)}</details></article>)}</div>;
}
function DeliveryConfiguration({config,busy,save}:{config:Rule;busy:boolean;save:(config:Rule)=>void}){
  const [value,setValue]=useState(config);
  return <form onSubmit={e=>{e.preventDefault();save({...value,revision:config.revision});}}><fieldset disabled={busy}><legend>Entrega exclusiva de homologação</legend><div className="cw-hom-grid">
    {(['neighborhood','city','state','deliveryFeeCents','minimumOrderCents','freeDeliveryThresholdCents','estimatedMinutes'] as const).map(key=><label key={key}>{({neighborhood:'Bairro de teste',city:'Cidade de teste',state:'UF de teste',deliveryFeeCents:'Taxa em centavos',minimumOrderCents:'Pedido mínimo em centavos',freeDeliveryThresholdCents:'Frete grátis a partir de, em centavos, vazio desativa',estimatedMinutes:'Prazo em minutos'})[key]}<input value={value[key]??''} type={key.includes('Cents')||key==='estimatedMinutes'?'number':'text'} min="0" step="1" required={key!=='freeDeliveryThresholdCents'} onChange={e=>setValue(old=>({...old,[key]:key.includes('Cents')||key==='estimatedMinutes'?(e.target.value===''?null:Number(e.target.value)):e.target.value}))}/></label>)}
  </div><label><input type="checkbox" checked={value.enabled} onChange={e=>setValue(old=>({...old,enabled:e.target.checked}))}/>Entrega de teste disponível</label><button className="button secondary" type="submit">Salvar regra de homologação</button></fieldset></form>;
}
