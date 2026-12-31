// Loaded only by playwright.cardapio-web.config.ts, never by application code.
if (process.env.PASSIRA_TEST_CW_PROVIDER !== '1'
  || !/^file:\.\/test-results\/cw-browser-[a-f0-9-]+\.db$/.test(process.env.DATABASE_URL || '')
  || process.env.APP_PUBLIC_URL !== 'http://127.0.0.1:3100') throw new Error('CW fixture requires its isolated local test environment.');
const originalFetch = globalThis.fetch;
const orders = new Map();
const homologation=process.env.PASSIRA_TEST_CW_HOMOLOGATION==='1';
const merchant=homologation?13042:123;
const item = {id:homologation?68223:100,name:'Produto externo de teste',external_code:'fixture',price:homologation?8.5:50,status:'ACTIVE',kind:'regular_item',available_for:['delivery','service_desk'],allowed_times:[],option_groups:[],combo_steps:[]};
globalThis.fetch = async (input, options = {}) => {
  const url = String(input);
  if(homologation&&url.startsWith('https://brasilapi.com.br/api/cep/v2/'))return Response.json({cep:'50761000',city:'Recife',state:'PE',neighborhood:'San Martin',street:'Rua sintética da simulação local',location:{coordinates:{latitude:-8.06,longitude:-34.94}}});
  if (!url.includes('cardapioweb.com')) return originalFetch(input, options);
  if (!url.startsWith('https://integracao.sandbox.cardapioweb.com/')) throw new Error('Unexpected CW host in test.');
  if (url.endsWith('/token')) return Response.json({ access_token: 'test-browser-access', refresh_token: 'test-browser-refresh',
    token_type: 'Bearer', expires_in: 1, scope: 'auth orders catalog store' });
  if (url.endsWith('/context')) return Response.json({ user: { id: '10', name: 'Teste', email: 'fixture@example.test' },
    company: { id: String(merchant), name: 'Loja do teste de integração' }, application: { id: 'browser-test-app', name: 'Teste' }, scopes: ['auth', 'orders','catalog','store'] });
  if (url.endsWith('/revoke')) return new Response(null, { status: 200 });
  if(url.endsWith('/catalog'))return Response.json({categories:[{id:10,name:'Categoria de teste',status:'ACTIVE',allowed_times:[],items:[item]}]});
  if(url.includes('/catalog/items?'))return Response.json({items:[item],meta:{page:1,per_page:100,total:1,total_pages:1}});
  if(url.endsWith('/payment_methods'))return Response.json(homologation?[{id:24721,name:'Dinheiro',kind:'money',brands:[]}]:[{id:1,name:'Pix',kind:'pix',brands:[]}]);
  if(url.endsWith('/orders')&&options.method==='POST'){
    const body=JSON.parse(options.body),at=new Date().toISOString(),id=900+orders.size;
    const row={id,status:'waiting_confirmation',order_type:body.order_type,order_timing:'immediate',sales_channel:'integration',created_at:at,updated_at:at,merchant_id:merchant,external_order_id:body.order_id,cancellation_reason:null};
    orders.set(id,row);return Response.json(row,{status:201});
  }
  if(url.includes('/orders?'))return Response.json([...orders.values()].map(({id,updated_at})=>({id,updated_at})));
  const match=/\/orders\/(\d+)(\/cancel)?$/.exec(url);
  if(match){const row=orders.get(Number(match[1]));if(!row)return Response.json({}, {status:404});if(match[2]){row.status='canceled';return new Response(null,{status:204});}return Response.json(row);}
  throw new Error('Unexpected CW endpoint in test.');
};
