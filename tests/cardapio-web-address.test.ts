import test from 'node:test';
import assert from 'node:assert/strict';
import {controlledAddressSchema,distanceMeters,verifyControlledAddress} from '../src/server/integrations/cardapio-web/homologation/address';

const address={cep:'50761000',street:'Rua sintética',number:'1',neighborhood:'San Martin',city:'Recife',state:'PE',latitude:-8.06,longitude:-34.94};
const postal={cep:address.cep,street:address.street,neighborhood:address.neighborhood,city:address.city,state:address.state,location:{coordinates:{latitude:'-8.06',longitude:'-34.94'}}};
const response=(value:unknown,status=200)=>(async()=>Response.json(value,{status})) as typeof fetch;
test('controlled address sends only CEP and verifies locality without inventing house coordinates',async()=>{
  let requests=0;
  const result=await verifyControlledAddress(address,(async(url,options)=>{requests++;assert.equal(url,'https://brasilapi.com.br/api/cep/v2/50761000');assert.equal(options?.redirect,'error');assert.equal(options?.body,undefined);return Response.json(postal);}) as typeof fetch);
  assert.equal(requests,1);assert.equal(result.exactLocationConfirmed,false);assert.equal(result.provider,'BrasilAPI CEP v2');assert.ok(Number.isFinite(Date.parse(result.checkedAt)));
  assert.equal(distanceMeters(address,address),0);
});
for(const [label,patch]of Object.entries({latitude:{latitude:91},longitude:{longitude:181},nan:{latitude:NaN},zero:{longitude:0},cep:{cep:'000'},street:{street:' '},number:{number:''},municipality:{city:' '}}))test(`address shape rejects ${label}`,()=>{assert.equal(controlledAddressSchema.safeParse({...address,...patch}).success,false);});
for(const [label,patch]of Object.entries({city:{city:'Paulista'},state:{state:'SP'},neighborhood:{neighborhood:'Jardim Paulista'},street:{street:'Outro logradouro'},postalCode:{cep:'12345678'},coordinates:{location:{coordinates:{latitude:-7.94,longitude:-34.88}}},zero:{location:{coordinates:{latitude:0,longitude:0}}},missingNeighborhood:{neighborhood:null},missingStreet:{street:null}}))test(`postal evidence rejects ${label} mismatch`,async()=>{await assert.rejects(verifyControlledAddress(address,response({...postal,...patch})),/CEP|município|UF|bairro|logradouro|coordenadas/i);});
for(const status of [400,401,403,404,429,500])test(`postal HTTP ${status} fails closed before dispatch`,async()=>{await assert.rejects(verifyControlledAddress(address,response({},status)));});
test('postal timeout, incomplete geodata, invalid JSON, oversized response and redirects cannot approve address',async()=>{
  for(const fetcher of [async()=>{throw Error('private upstream data');},async()=>Response.json({...postal,location:{coordinates:{}}}),async()=>new Response('not json'),async()=>new Response('x'.repeat(17000))])await assert.rejects(verifyControlledAddress(address,fetcher as typeof fetch),error=>error instanceof Error&&!error.message.includes('private upstream data'));
});
