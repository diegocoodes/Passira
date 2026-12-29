# Matriz de testes

| Área | Evidência automatizada | Limite |
| --- | --- | --- |
| OAuth | cardapio-web-oauth.test.ts: PKCE, state, sessão, expiração, refresh concorrente, revogação e erros | HTTP simulado |
| Catálogo e vínculos | cardapio-web-pipeline.test.ts: paginação, cache, preço, item removido, escopos, ambiente e decisão humana | Sem catálogo real |
| Transformação | Retirada, entrega com contexto, canais, Pix/dinheiro/crédito/débito, troco, SUM, notas e valores exatos | Composições complexas ficam bloqueadas |
| Outbox | Aceitação transacional, rollback, replay, cutoff, 20 e 50 simultâneos, dois workers, lease e reinício | Banco SQLite descartável |
| Resiliência | 401/403/422/429/500/503, timeout, UNKNOWN, reconciliação e ausência não conclusiva | Sem carga no fornecedor |
| Webhook | Token, loja, repetição, fora de ordem, evento antes do POST, desconhecido, tamanho e falha de persistência | Token sintético |
| Status | Avanço, terminais, modalidade, pagamentos separados, sem loops | Homologação real pendente |
| Dashboard | SQL agregado, datas de criação/conclusão/recebimento, categorias históricas e horários | PG/MySQL aguardam execução |
| Histórico | Filtros, permissões, cursor, CSV sem fórmula/PII e atores | Exportação limitada |
| Rastreamento | DTO público mínimo, polling serial/backoff e parada terminal | Navegador em loopback |
| Interface | Playwright OAuth e pipeline, login, RBAC, dashboard, histórico e cinco resoluções | Evidências locais em test-results |
| Regressão | Suíte tests/*.test.ts e browser existente | Não substitui operação real |

Dados sintéticos e bancos UUID/temporários. Interceptador CW somente em tests/browser com guardas de origem/DB. Flags de testes não são lidas pela aplicação. Não há modo fictício em produção.
