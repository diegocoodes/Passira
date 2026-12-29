import {todayInRecife} from './order-status';
export const reportPresets={today:'Hoje',yesterday:'Ontem',week:'Últimos 7 dias',month:'Últimos 30 dias',currentMonth:'Mês atual',previousMonth:'Mês anterior',custom:'Período personalizado'} as const;
export function reportPreset(key:keyof typeof reportPresets,today=todayInRecife()){
  const date=new Date(today+'T12:00:00Z'),iso=(d:Date)=>d.toISOString().slice(0,10);
  const shift=(days:number)=>{const d=new Date(date);d.setUTCDate(d.getUTCDate()+days);return iso(d);};
  if(key==='yesterday')return {from:shift(-1),to:shift(-1)};
  if(key==='week')return {from:shift(-6),to:today};
  if(key==='month')return {from:shift(-29),to:today};
  if(key==='currentMonth')return {from:today.slice(0,8)+'01',to:today};
  if(key==='previousMonth')return {from:iso(new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()-1,1,12))),to:iso(new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),0,12)))};
  return {from:today,to:today};
}
