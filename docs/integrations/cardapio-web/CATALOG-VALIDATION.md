# Preparação da validação do catálogo CW Sandbox

Atualização posterior: o operador autorizou a renovação automática pelo fluxo oficial e executou a atualização autenticada do snapshot. A restrição de tokens descrita nesta preparação foi revista. Resultado real, correspondências e próximos passos em CATALOG-AUTHENTICATED-VALIDATION.md.

Auditoria de 30/12/2026. Código publicado confirmado pelo MCP Hostinger: main/97eb75e10cb6231eb8af544f7db09cad51e3d3a8, completed. As 18 variáveis continuam cadastradas, com valores mascarados. Nenhuma variável foi alterada e nenhum deploy, pedido ou chamada autenticada à CW foi executado nesta preparação.

## Confirmações e pendências

O operador confirmou o estado Conectado no painel. A identificação da loja 13042 e o ambiente Sandbox ainda precisam ser lidos na mesma sessão administrativa; não foram presumidos pela presença de credenciais nem por referências históricas da loja de teste.

A consulta pública atual do catálogo Passira confirmou produto item-2169207, nome Coca Zero Lata, 350ml, categoria local 274513 e variante price-2778747, habilitados e sem bloqueio. Entrega e retirada custam 850 centavos. Esses são dados locais confirmados, não retorno autenticado da CW.

Na sessão administrativa existente, consultar somente:

- GET /api/admin/integrations/cardapio-web/status/: exigir status CONNECTED, environment sandbox, storeId 13042 e scopes catalog/store.
- GET /api/admin/integrations/cardapio-web/workspace/?section=overview: conferir gates.orders=false, gates.queue=false, gates.webhooks=false e a situação de gates.catalog.

Essas duas leituras não chamam getValidAccessToken, não contatam a CW nem renovam tokens. Um diagnóstico com saída limitada aos campos necessários está em catalog-readiness.browser.js; executá-lo somente no console da origem principal autenticada. Não há necessidade de copiar credenciais ou cookies para qualquer ferramenta.

O MCP Hostinger não compartilha essa sessão administrativa e não disponibiliza SELECT no banco. Valores de flags não podem ser confirmados pelo cadastro mascarado; o workspace autenticado permite verificar os gates efetivos.

## Habilitação exclusiva da consulta

No hPanel do website restaurantepassira.com.br, editar individualmente somente CARDAPIO_WEB_CATALOG_SYNC_ENABLED para true. Preservar CARDAPIO_WEB_ENABLED=true e CARDAPIO_WEB_ENVIRONMENT=sandbox. Manter CARDAPIO_WEB_ORDER_SYNC_ENABLED=false, CARDAPIO_WEB_QUEUE_ENABLED=false e CARDAPIO_WEB_WEBHOOK_ENABLED=false. Preservar configurações de impressão e política de sincronização existentes.

O MCP oferece apenas substituição integral das variáveis. Não usar essa operação para esta mudança. Não alterar DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, chave AES ou tokens.

Salvar pode reiniciar a aplicação. Conferir depois a saúde do banco e gates no workspace. O código lê a flag no servidor e não precisa de mudança de código para liberar a consulta já existente. Não acionar novo build/deploy para simplesmente habilitar a flag sem primeiro verificar o runtime.

A flag permite a ação manual Atualizar catálogo; não foi encontrado scheduler de catálogo no código publicado. Ela não habilita pedidos, fila ou webhooks. A política de canais/sincronização da conexão não precisa ser alterada para esta leitura.

## Restrição de não alterar tokens

O fluxo existente businessGet usa getValidAccessToken. Se o access token estiver a menos de 60 segundos de expirar, ele pode renovar e persistir tokens. Depois de um 401, businessGet tenta renovação forçada uma vez. Assim, mesmo um GET de catálogo pode causar alteração de tokens.

Com a restrição atual de não alterar tokens, não executar Atualizar catálogo nem Testar conexão como se fossem operações garantidamente isentas dessa alteração. Ativar a flag por si só não renova tokens; a consulta externa pelo fluxo atual pode renovar.

Para garantia absoluta de zero alteração de tokens, é necessário um caminho de consulta que use apenas o access token atual enquanto válido, recuse token expirado e interrompa em 401 sem refresh, leases ou persistência de novos tokens. Esse caminho não está publicado. Não foi implementado ou implantado silenciosamente nesta tarefa. Alternativamente, a restrição de renovação automática precisaria ser explicitamente revista pelo operador antes de usar a ação existente.

## Dados e endpoints preparados

Base exclusiva: https://integracao.sandbox.cardapioweb.com. Autenticação Bearer feita no servidor; token nunca deve ser enviado ao navegador, ao chat ou ao repositório.

| Dados | GET oficial preparado | Situação na versão publicada |
| --- | --- | --- |
| Identidade da instalação | /api/partner/v1/identity/context | Cliente já permite; a consulta pode usar o gerenciador com renovação |
| Categorias, produtos e complementos | /api/partner/v1/catalog | refreshCatalog já consulta e grava snapshot externo |
| Produto específico | /api/partner/v1/catalog/items/68223 | Endpoint oficial; detalhe por ID não está autorizado no cliente atual |
| Produtos paginados | /api/partner/v1/catalog/items?page=1&per_page=100 | Helper existente, sem botão dedicado para consulta seletiva por ID |
| Pagamentos ativos | /api/partner/v1/merchant/payment_methods | Já consultado junto do snapshot de catálogo, exige store |
| Bairro específico | /api/partner/v1/merchant/delivery_neighborhoods/2540 | Não implementado no cliente/painel publicado |
| Bairros paginados | /api/partner/v1/merchant/delivery_neighborhoods | Oficial, mas não implementado no cliente/painel publicado |

Produtos, categorias e complementos requerem catalog. Pagamentos e bairros requerem store. Conferir nome, active, delivers, delivery_fee e estimated_delivery_time do bairro. Referências esperadas: 2540, San Martin, R$ 5,00 e 45 minutos, ainda pendentes de retorno autenticado nesta etapa.

refreshCatalog faz dois GETs e atualiza IntegrationCatalogSnapshot com catálogo e pagamentos, revisão e validade de cinco minutos. Não cria ou substitui Product, Category ou Variant locais. A consulta é completa para o snapshot; ela não implementa um importador do catálogo comercial.

Se a restrição também impedir armazenar um snapshot completo externo, não usar Atualizar catálogo: será necessária uma consulta seletiva e tratamento de snapshot parcial, pois a leitura atual interpreta o snapshot como catálogo completo. Não gravar apenas um produto nesse mesmo snapshot e apresentar outros produtos como removidos.

A consulta de bairro e a leitura seletiva por ID exigem pequena ampliação do cliente e exposição administrativa apropriada para serem executadas pelo Passira. A necessidade está identificada; nenhum deploy foi realizado nesta preparação. Não contornar a whitelist de endpoints com URL arbitrária ou expor o token.

## Primeiro vínculo de produto

Somente após resolver a restrição de tokens, confirmar identidade 13042 e obter retorno autenticado fresco:

1. No painel principal, abrir Produtos e usar Atualizar catálogo uma única vez, se o snapshot completo externo for aceito para consulta. Essa ação não importa produtos comerciais.
2. Localizar a Coca Zero local e conferir variante price-2778747, preço 850 centavos e produto ativo.
3. No retorno CW, conferir id 68223, external_code 2169207, nome/volume correspondentes, price 8.50, categoria ativa, item ACTIVE, kind regular_item, disponibilidade delivery, preço promocional e estoque quando aplicáveis.
4. Conferir option_groups e options. Se existirem grupos obrigatórios, verificar limites, opções ativas e os vínculos locais necessários. Não inventar complementos; item simples sem grupos não precisa de vínculo de adicionais.
5. Selecionar manualmente o item externo 68223. A sugestão automática pode não aparecer: a implementação compara external_code com o ID da variante local, e compara nomes normalizados sem remover pontuação. 2169207 não é price-2778747, e vírgula versus hífen pode impedir coincidência pelo nome.
6. Confirmar somente a correspondência dessa variante. O vínculo grava IntegrationProductMapping com auditoria e revisão, sem alterar produto ou preço. Usar revision=0 apenas se não existir vínculo; caso exista, usar a revisão corrente. A conexão, produto e snapshot são revalidados no servidor.
7. Conferir estado MAPPED/Vinculado. Preço divergente, indisponibilidade, combo ou cálculo de complemento incompatível exigem revisão. Não considerar a mera existência do mapping suficiente para liberar pedidos.
8. Em Pagamentos, confirmar que 24721 foi retornado como kind money e vincular somente CASH/Dinheiro. Isso não confirma recebimento nem efetua cobrança. Outros pagamentos devem ser conferidos individualmente na lista autenticada.

A proposta declarativa está em catalog-validation-proposal.json, com authenticatedResult=null e execução automática desativada. Não enviar o JSON automaticamente. Categoria local 274513 não é um ID CW confirmado; o vínculo de produto usa a variante local e o item externo, sem pressupor igualdade de categorias ou códigos.

Não usar a ação Validar mapeamentos como pré-requisito automático desta etapa: o despachante atual a encaminha por um caminho que exige orders e faz verificações adicionais de pedidos. A conferência do primeiro vínculo deve ser limitada à leitura do workspace e ao salvamento manual do mapping correspondente.

## Verificações isoladas executadas

Dois testes existentes passaram: refresh/paginação Bearer com mapping humano por ambiente; remoção de item externo sinalizada sem substituir o produto local. Fornecedor simulado e banco descartável. Esses testes não confirmam os IDs, preços ou tokens da loja real 13042.

Nenhuma consulta autenticada ao catálogo CW, bairro ou pagamentos foi executada. Não houve mudança de variável, token, política, vínculo real, pedido, impressão, webhook ou deploy.

## Documentação consultada

- https://docs.cardapioweb.com/autenticacao/oauth
- https://docs.cardapioweb.com/api-reference/catalogo/consultar-catalogo-completo
- https://docs.cardapioweb.com/api-reference/catalogo/itens/consultar-item
- https://docs.cardapioweb.com/api-reference/loja/loja/listar-metodos-de-pagamento
- https://docs.cardapioweb.com/reference/api-loja.json, esquema oficial com as rotas de bairros e DeliveryRuleFields.

Parte do texto de pagamentos ainda menciona autenticação legada, mas os exemplos atuais e o guia OAuth usam Bearer com escopo store. O procedimento mantém OAuth; não adiciona API keys ou client_secret.
