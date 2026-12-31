import { z } from 'zod';
import { normalize } from '@/lib/format';
import { CardapioWebError } from '../errors';

export const controlledAddressSchema=z.object({cep:z.string().regex(/^\d{8}$/),street:z.string().trim().min(2).max(150),number:z.string().trim().min(1).max(20),neighborhood:z.string().trim().min(2).max(100),city:z.string().trim().min(2).max(100),state:z.string().regex(/^[A-Z]{2}$/),latitude:z.number().finite().min(-90).max(90),longitude:z.number().finite().min(-180).max(180)}).refine(a=>a.latitude!==0&&a.longitude!==0,{message:'Informe coordenadas controladas diferentes de zero.'});
export type ControlledAddress=z.infer<typeof controlledAddressSchema>;
const unavailable=()=>new CardapioWebError('CW_ADDRESS_LOOKUP_UNAVAILABLE',503,'Não foi possível verificar a região do CEP. Tente novamente antes de aprovar o envio.');
const mismatch=(message:string)=>new CardapioWebError('CW_ADDRESS_INCONSISTENT',409,message);
const coordinate=z.union([z.number(),z.string().trim().min(1)]).transform(Number).pipe(z.number().finite());
const postalSchema=z.object({cep:z.string(),state:z.string(),city:z.string(),neighborhood:z.string().nullable(),street:z.string().nullable(),location:z.object({coordinates:z.object({latitude:coordinate.pipe(z.number().min(-90).max(90)),longitude:coordinate.pipe(z.number().min(-180).max(180))})})});
export function distanceMeters(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}){
  const rad=(n:number)=>n*Math.PI/180,dlat=rad(b.latitude-a.latitude),dlon=rad(b.longitude-a.longitude);
  const h=Math.sin(dlat/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(dlon/2)**2;
  return 6371000*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));
}
// Only the postal code leaves Passira. No name, phone, house number or submitted
// coordinates are sent to the provider. A postal centroid is NOT a house geocode.
export async function verifyControlledAddress(raw:unknown,fetcher:typeof fetch=fetch){
  const address=controlledAddressSchema.parse(raw);
  let response:Response;
  try{response=await fetcher(`https://brasilapi.com.br/api/cep/v2/${address.cep}`,{redirect:'error',signal:AbortSignal.timeout(5000),cache:'no-store'});}catch{throw unavailable();}
  if(!response.ok)throw response.status===404?mismatch('CEP não encontrado. Revise o endereço controlado.'):unavailable();
  const reader=response.body?.getReader();if(!reader)throw unavailable();
  const chunks:Uint8Array[]=[];let size=0;const timer=setTimeout(()=>void reader.cancel(),5000);
  let value:unknown;
  try{while(true){const {done,value:chunk}=await reader.read();if(done)break;size+=chunk.byteLength;if(size>16384){await reader.cancel();throw unavailable();}chunks.push(chunk);}value=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw unavailable();}finally{clearTimeout(timer);reader.releaseLock();}
  const parsed=postalSchema.safeParse(value);if(!parsed.success)throw unavailable();const postal=parsed.data;
  if(postal.cep.replace(/\D/g,'')!==address.cep||postal.state!==address.state||normalize(postal.city)!==normalize(address.city))throw mismatch('O CEP não corresponde ao município e à UF informados.');
  if(!postal.neighborhood||normalize(postal.neighborhood)!==normalize(address.neighborhood))throw mismatch('O bairro informado não corresponde ao CEP verificado.');
  if(!postal.street||normalize(postal.street)!==normalize(address.street))throw mismatch('O logradouro informado não corresponde ao CEP verificado.');
  if(postal.location.coordinates.latitude===0||postal.location.coordinates.longitude===0||distanceMeters(address,postal.location.coordinates)>2000)throw mismatch('As coordenadas não são compatíveis com a região do CEP. Confira o ponto de entrega.');
  return {provider:'BrasilAPI CEP v2',checkedAt:new Date().toISOString(),maxDistanceMeters:2000,exactLocationConfirmed:false};
}
