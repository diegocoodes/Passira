# Catálogo externo

Serviço: src/server/integrations/cardapio-web/catalog/catalog-service.ts. GET /api/partner/v1/catalog usa escopo catalog e retorna categorias com itens, grupos, opções, preços, disponibilidade, estoque, códigos e regras de horário. O catálogo completo não tem paginação documentada. GET /api/partner/v1/catalog/items?page=1&per_page=100 valida meta e paginação; usado como consulta paginada independente. Pagamentos usam escopo store.

Atualização é manual, cache por conexão por cinco minutos, resposta limitada a 10 MB, timeout e contratos Zod. Não consulta o catálogo a cada checkout. Snapshot vencido bloqueia envio até atualização; falha não substitui o snapshot anterior nem modifica produtos locais. A tela pagina variantes locais em grupos de 20. As correspondências externas do snapshot ficam no seletor; catálogos muito grandes precisam de avaliação de usabilidade na homologação.

Tipos, limites e unidades seguem os OpenAPI oficiais. [Índice](https://docs.cardapioweb.com/llms.txt), [itens](https://docs.cardapioweb.com/api-reference/catalogo/itens/listar-itens).
