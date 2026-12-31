'use client';
import {useRef} from 'react';
import type {CartItem,Catalog} from '@/data/types';
import {createMenu} from '@/lib/menu';
import {brl} from '@/lib/format';
import type {catalogWorkspace} from '@/server/integrations/cardapio-web/catalog/catalog-service';

type MappingCatalog=Awaited<ReturnType<typeof catalogWorkspace>>;
export const emptyHomologationItem=(id='homologation-item'):CartItem=>({id,productId:'',priceId:'',quantity:1,flavorIds:[],selections:[],note:''});
export function HomologationItems({items,onChange,catalog,mappings}:{items:CartItem[];onChange:(items:CartItem[])=>void;catalog:Catalog;mappings:MappingCatalog}){
  const sequence=useRef(0),menu=createMenu(catalog);
  const change=(index:number,patch:Partial<CartItem>)=>onChange(items.map((row,i)=>i===index?{...row,...patch}:row));
  return <section aria-label="Itens do pedido controlado">
    {items.map((item,index)=>{
      const entry=mappings.entries.find(row=>row.id===item.priceId);
      return <fieldset key={item.id}><legend>Item {index+1}</legend><div className="cw-hom-grid">
        <label>Produto vinculado<select aria-label="Produto vinculado" required value={item.priceId} onChange={event=>{
          const row=mappings.entries.find(row=>row.id===event.target.value),product=catalog.products.find(product=>product.id===row?.productId);
          change(index,{...emptyHomologationItem(item.id),priceId:row?.id||'',productId:row?.productId||'',flavorIds:product?.kind==='pizza'?[product.id]:[]});
        }}><option value="">Selecione</option>{mappings.entries.filter(row=>row.state==='MAPPED').map(row=><option key={row.id} value={row.id}>{row.name} · {row.variant} · {brl(row.localCents??0)}</option>)}</select></label>
        <label>Quantidade do item {index+1}<input type="number" min="1" max="99" required value={item.quantity} onChange={event=>change(index,{quantity:Number(event.target.value)})}/></label>
      </div>
      {entry&&menu.requiredGroups(item).map(requirement=>{
        const group=catalog.optionGroups.find(group=>group.id===requirement.groupId)!;
        const selected=item.selections.find(selection=>selection.scope===requirement.scope&&selection.ownerId===requirement.ownerId&&selection.groupId===group.id);
        return <fieldset key={requirement.key}><legend>{group.name} ({group.min} a {group.max})</legend><div className="cw-hom-grid">{group.additionIds.map(id=>{
          const addition=catalog.additions.find(option=>option.id===id);if(!addition?.enabled)return null;
          const mapped=mappings.options.some(mapping=>mapping.kind==='ADDITION'&&mapping.localKey===id&&mapping.externalItemId===entry.mapping?.externalItemId);
          return <label key={id}>{addition.name} · {brl(addition.cents??0)}{!mapped?' · não vinculado':''}<input aria-label={`${addition.name}, item ${index+1}`} type="number" min="0" max={group.allowRepeated?group.max:1} disabled={!mapped||addition.cents===null} value={selected?.quantities[id]??0} onChange={event=>{
            const value={scope:requirement.scope,ownerId:requirement.ownerId,groupId:group.id,quantities:{...selected?.quantities,[id]:Number(event.target.value)}};
            change(index,{selections:[...item.selections.filter(selection=>!(selection.scope===value.scope&&selection.ownerId===value.ownerId&&selection.groupId===value.groupId)),value]});
          }}/></label>;
        })}</div></fieldset>;
      })}
      <label>Observação do item {index+1}<input maxLength={500} value={item.note} onChange={event=>change(index,{note:event.target.value})}/></label>
      {items.length>1&&<button type="button" className="button secondary" onClick={()=>onChange(items.filter((_,i)=>i!==index))}>Remover item {index+1}</button>}
      </fieldset>;
    })}
    <button type="button" className="button secondary" disabled={items.length>=10} onClick={()=>onChange([...items,emptyHomologationItem(`homologation-added-${++sequence.current}`)])}>Adicionar item</button>
    <p>Somente variantes e adicionais vinculados podem ser usados. O servidor confere disponibilidade, preço e regras de seleção.</p>
  </section>;
}
