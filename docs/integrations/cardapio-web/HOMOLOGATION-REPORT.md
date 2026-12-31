# Relatório de homologação

Data inicial: 31/12/2026. Branch `feat/cardapio-web-final-homologation`, base 97eb75e. Nenhum pedido real autorizado para envio nesta entrega. Todas as transmissões automatizadas são interceptadas pelo provider de teste e usam bancos descartáveis.

## Evidências e critérios

| ID | Pré condição e dados | Esperado | Obtido e evidência | Status | Pendência |
| --- | --- | --- | --- | --- | --- |
| CW-H01 | OAuth existente na aplicação principal | Sandbox, loja 13042, scopes corretos | Operador confirmou Conectado e teste de conexão na etapa anterior | APROVADO NO SANDBOX REAL | Revalidar no painel antes do pedido |
| CW-H02 | Token expirado no banco descartável | Renovar oficialmente e persistir criptografado | Testes OAuth e homologation, sem credenciais reais | APROVADO LOCALMENTE | Observar renovação real quando necessária |
| CW-H03 | Catálogo e pagamentos autenticados | Coca 68223, 850, CASH 24721 | Backend confirmado anteriormente pelo operador; MCP atual confirmou três produtos e quatro pagamentos | APROVADO NO SANDBOX REAL | Atualizar snapshot do backend antes do envio |
| CW-H04 | Vínculos da variante e CASH | Persistir somente os dois aprovados | Operador confirmou persistência após recarregar; testes isolados preservam idempotência | APROVADO NO SANDBOX REAL | Conferir revisão no snapshot atual |
| CW-H05 | Regra privada San Martin | 850 + 500 = 1350, público intacto | Orçamento real reutilizado em banco descartável | APROVADO LOCALMENTE | Salvar regra no painel publicado |
| CW-H06 | Pedido simples controlado e aprovado | API 201, externalOrderId, sem duplicar | Provider simulado, nenhuma transmissão real | BLOQUEADO | Código no domínio com OAuth, dados controlados e aprovação do payload/ID |
| CW-H07 | Produto com adicionais e vínculos revisados | SUM, quantidades e totais corretos | Pipeline isolado cobre adicionais; MCP revelou duas pizzas sem vínculos locais | APROVADO LOCALMENTE | Escolher produto e autorizar vínculo e teste real |
| CW-H08 | Dinheiro com/sem troco | PENDING, change_for somente quando maior | Testes mapper e despacho | APROVADO LOCALMENTE | Homologação real autorizada |
| CW-H09 | Crédito, débito e Pix offline | IDs corretos, sem brand inventado | Contratos e mapper isolados; IDs reais confirmados por leitura MCP | APROVADO LOCALMENTE | Autorizar vínculos e cenários reais |
| CW-H10 | Desconto | Somente contrato suportado | Contrato calcula totais; criação supervisionada não oferece desconto | NÃO EXECUTADO | Cenário opcional e regra comercial aprovada |
| CW-H11 | Webhook autenticado com token renovado | Persistência, dedup e merchant exato | Testes locais de autenticação, corpo, persistência e ordenação | BLOQUEADO | Rotacionar token exposto e aprovar janela real |
| CW-H12 | Status de homologação | Sem regressão, sem alterar pedido operacional nem pagamento | Pipeline e guard transacional isolados | APROVADO LOCALMENTE | Eventos reais e verificação das telas |
| CW-H13 | Cancelamento nos dois sistemas | Motivo, ator, data, sem estorno implícito | Cancelamento supervisionado e pipeline isolados | APROVADO LOCALMENTE | Pedido externo real e webhook renovado |
| CW-H14 | Dois cliques e concorrência | Um job e um POST | Testes concorrentes com ID exato e operação única | APROVADO LOCALMENTE | Conferir ausência de duplicata na CW real |
| CW-H15 | Timeout, 400/401/403/409/422/429/500/503 | Revisão ou UNKNOWN, sem reenvio cego | Provider controlado e recuperação de lease | APROVADO LOCALMENTE | Exercício real seguro acordado com CW |
| CW-H16 | Reconciliação exata | Conferir merchant, referência e ID | Testes de resposta perdida e polling limitado | APROVADO LOCALMENTE | Conferência do primeiro pedido real |
| CW-H17 | Segurança e isolamento | ADMIN, sem impressão/fila/PII em logs | Testes de permissões, snapshots e DTO sanitizado | APROVADO LOCALMENTE | Revisão operacional da versão publicada |

Artefatos locais ignorados pelo Git: `test-results/full-unit-final.log`, `homologation.log`, `build.log`, logs Playwright e screenshots de 360/390/768/1366/1920. O CI oferece evidência dos conectores e build:hostinger com banco descartável. Consultar os resultados efetivamente concluídos antes de promover; execução configurada não significa aprovação.

## Publicação controlada necessária no domínio principal

O OAuth está somente no domínio principal e não será copiado para o subdomínio. Para o ciclo real, apresentar commit/diff/CI, backup e plano de rollback, então aguardar autorização para integrar exclusivamente esta tarefa à main. Sem migrations novas. Manter todas as flags operacionais desligadas, catálogo true, política pausada e ambiente sandbox. Após deploy, validar painel autenticado, orçamento, vínculos e simulação. A autorização para publicar código não autoriza automaticamente o POST do pedido.

O subdomínio independente deve preservar Basic, cookies exclusivos, banco próprio e preflight build:sandbox. Sua eventual atualização estrutural não comprova o OAuth existente no domínio principal.

## Matriz executiva

| Funcionalidade | Estado anterior | Implementação e arquivos | Testes | Resultado | Pendência e intervenção humana |
| --- | --- | --- | --- | --- | --- |
| Entrega | San Martin sem regra pública efetiva | quote-order.ts, homologation/service.ts, regra privada editável e snapshot | Bairro, mínimo, frete grátis, preço e total adulterados | APROVADO LOCALMENTE | Administrador salvar regra publicada |
| Despacho | Worker escolhia próximo job | homologation/guard.ts e service.ts, queue/worker.ts, ID e hash exatos | Concorrência, repetição, expiração, ambiente/merchant | APROVADO LOCALMENTE | Aprovar payload/ID real |
| Primeiro pedido | Nenhum transmitido | Mapper/worker existentes reutilizados | 850 + 500 = 1350, CASH PENDING | BLOQUEADO | Dados controlados, deploy principal e aprovação |
| Webhooks | Implementação existente, desligada | webhooks/processor.ts, guard de origem e identidade | Autenticação, duplicidade, fora de ordem, persistência | APROVADO LOCALMENTE | Renovar token exposto e validar eventos reais |
| Status | Política geral existente | orders/status-sync.ts, reconciliação supervisionada, telas existentes | Monotonicidade, terminais, modalidade e pagamento | APROVADO LOCALMENTE | Ciclo real com conferência das telas |
| Cancelamento | Fila genérica deliberada | Payload confirmado e job CANCEL exclusivo | Uma solicitação, motivo, ator e pagamento preservado | APROVADO LOCALMENTE | Cancelamento real e confirmação do estado |
| Duplicidade | Índices e leases gerais | Hash canônico, fingerprint, marcador, tentativa única | Dois cliques, simultaneidade, UNKNOWN e restart | APROVADO LOCALMENTE | Conferência real na CW |
| Pagamentos | CASH vinculado, outros identificados | Contratos e mapper preservados | Dinheiro/troco, crédito, débito, Pix sem brand inventado | APROVADO LOCALMENTE | Autorizar outros vínculos/cenários |
| Segurança | OAuth/RBAC/AES existentes | Revalidação de sessão/permissões, bloqueio de impressão, isolamento de métricas/capacidade | ADMIN, sessão, DTO, hashes, ambiente | APROVADO LOCALMENTE | Revisão da versão publicada e rotação do webhook |
| Automação QA | Node runner e Playwright existentes | testes homologation, helper de banco e workflow Quality ampliado | SQLite, PostgreSQL, MySQL, MariaDB e build Hostinger descartável | Ver evidências finais de CI | CI configurado não equivale a executado |
| Testes reais | OAuth, conexão, catálogo e dois vínculos confirmados | Leituras MCP complementares, nenhum POST de pedido | IDs e entrega conferidos | Parcialmente aprovado no Sandbox real | Pedido, eventos e cancelamento pendentes |
| Deploy | Main 97eb75e, Sandbox f2360ff | Feature separada; atualização Sandbox por cherry-pick seletivo | Perímetro, cookies, banco e flags | Ver checkpoint de publicação | Main exige autorização específica |
| Homologação | Preparação parcial | Checklist CW-H01 a CW-H17, evidências separadas | Local e real classificados individualmente | BLOQUEADO para aprovação final | Executar matriz real aplicável |
| Publicação definitiva | Não solicitada | PRODUCTION-CHECKLIST.md, ROLLBACK.md, OPERATION-MANUAL.md | Revisão documental | NÃO EXECUTADO | Aprovação CW, credenciais/loja reais e liberação do responsável |

## Decisão

Checkpoint concluído:

* 42 arquivos da tarefa, nenhuma alteração nos arquivos de ambiente privados e nenhuma migration nova.
* Commits funcionais na feature: b96ebcd, 4d66899 e 2461768. O segundo corrige schema/agrupamento PostgreSQL, detectado no primeiro CI; o terceiro permite cancelar pedido enviado mesmo após mudar a regra privada de entrega.
* [CI final do código](https://github.com/diegocoodes/Passira/actions/runs/52983821522) aprovado: 207 testes da aplicação, 24 testes de sistema em cada um de PostgreSQL/MySQL/MariaDB, 27 testes de homologação em cada um desses conectores e quatro fluxos Playwright. Total de 364 execuções aprovadas, zero falhas finais. Os números incluem repetição da mesma suíte entre conectores.
* TypeScript, geração/validação dos três clientes/schemas, build Next e build:hostinger com MariaDB descartável aprovados. Perímetro Sandbox: dois testes locais aprovados. Revisão visual/código 21st sem apontamentos; cinco viewports sem overflow.
* Windows: 207 asserções aprovadas na rodada final local, mas uma falha intermitente do processo nativo do pipeline. Reexecução isolada: 31 aprovados, exit 0. Essa limitação não foi corrigida nem escondida; o CI Linux completo está aprovado.
* Sandbox independente publicado em ac1f001, branch sandbox, build MCP 01a2cc90-3387-725a-8d8a-e32595f7adec, completed. Atualização por cherry-picks seletivos sobre f2360ff, sem merge da main/sandbox entre si. Cookies, Basic e preflight preservados.
* Validação administrativa remota: MariaDB 12.3.4, banco exclusivo, 12 migrations aplicadas, zero falhas; pedidos/clientes/jobs/impressoras/conexões CW em zero, OAuth e flags operacionais desligados. Painel, endpoint de homologação e relatórios SQL retornam 200. Sem Basic retorna 401/noindex; cookie __Host seguro preservado. O formulário permanece bloqueado ali pela ausência intencional de OAuth ativo.
* Aplicação principal preservada em 97eb75e: site e checkout 200, callback vazio 400 CARDAPIO_WEB_INVALID_CALLBACK; catálogo público com 192 produtos, 289 variantes e 18 categorias. Coca local permanece ativa por 850 centavos.
* [PR de revisão #3](https://github.com/diegocoodes/Passira/pull/3), em rascunho. Nenhum push na main e nenhum pedido externo transmitido nesta tarefa.

### Plano para o domínio principal, aguardando autorização

1. Conferir novamente origin/main e integrar somente a PR #3, preservando alterações posteriores e os trabalhos locais de impressão.
2. Não alterar variáveis, tokens, callback ou banco. Sem novas migrations; o build existente deve reportar ausência de pendências.
3. Acompanhar o deploy automático pelo MCP, confirmar o novo SHA e validar site, checkout, callback e painel autenticado quando houver sessão disponível.
4. Manter API Sandbox, envio automático/fila/webhooks desligados e política pausada. Não iniciar OAuth novamente.
5. Se houver regressão, reverter somente a mudança de aplicação, preservando dados e registros UNKNOWN. Backup de banco/arquivos disponível em 31/12/2026 02:46:08 UTC; restauração não foi ensaiada nesta sessão.
6. Risco residual: reinício da aplicação na implantação e novo fluxo administrativo ainda sem ciclo real de pedido. Publicar código não autoriza transmitir pedido.

Depois dessa aprovação, o responsável deve conferir sua conexão existente, atualizar o snapshot, preencher endereço/telefone/coordenadas controlados, criar o pedido e aprovar separadamente o payload final e o ID.

Resumo sanitizado da simulação local executada pelo mapper, sem autorização de transmissão:

```json
{
  "simulationOnly": true,
  "realOrderIdSelected": null,
  "order_type": "delivery",
  "customer": { "name": "Cliente Teste Passira", "phone": "[telefone controlado pendente]" },
  "delivery_address": { "neighborhood": "San Martin", "city": "Recife", "state": "PE", "street": "[endereço controlado pendente]", "postal_code": "[CEP pendente]", "coordinates": "[coordenadas controladas pendentes]" },
  "observation": "PEDIDO DE HOMOLOGAÇÃO DIEGOCODES",
  "totals": { "order_amount": 13.5, "delivery_fee": 5, "additional_fee": 0, "discounts": 0 },
  "items": [{ "item_id": "68223", "quantity": 1, "unit_price": 8.5, "total_price": 8.5, "options": [] }],
  "payments": [{ "total": 13.5, "payment_method_id": 24721 }],
  "localPaymentStatus": "PENDING"
}
```

Este recorte contém marcadores e metadados de relatório; não é um corpo pronto para POST. O backend gerará os identificadores e o payload integral depois da criação controlada, com dados aprovados. Não existe pedido real selecionado nesta sessão.

**Já podemos clicar em Publicação Pronta para Produção? NÃO.** OAuth e consultas já têm evidência real; criação, estados, webhook, cancelamento e recuperação ainda exigem o ciclo real aprovado. Nenhuma aprovação local é usada como substituta.

## Publicação principal autorizada e concluída

O responsável autorizou explicitamente a publicação controlada da PR #3, condicionada à aprovação do CI mais recente. Foram conferidos os runs finais de push 52984919421 e PR 52984927851, ambos aprovados no head e358bea, antes de remover Draft e fazer o merge exclusivo. A main não tinha alterações posteriores a 97eb75e.

| Verificação | Resultado |
| --- | --- |
| Commit anterior principal | 97eb75e |
| PR | #3, Draft removido após validações, MERGED |
| Commit publicado principal | d0dcfa6007de80c69f5054b4ff092982dc2c637d |
| Merge | Squash exclusivo da tarefa, 42 arquivos; sem merge da branch sandbox |
| Deploy Hostinger | 01a2cc97-e609-7466-89eb-985dd0b42d4b, completed |
| Banco | Health 200, database connected; 12 migrations existentes, nenhuma pendente e nenhuma nova |
| CI da main publicada | [52985550038](https://github.com/diegocoodes/Passira/actions/runs/52985550038), aprovado nos dois jobs |
| Site, checkout e login | HTTP 200 após o deploy |
| Catálogo público | 192 produtos, 289 variantes, 18 categorias; Coca Zero ativa, 850 centavos |
| Callback vazio | HTTP 400, CARDAPIO_WEB_INVALID_CALLBACK; nenhum início de autorização |
| Painel sem sessão | 307 para login; não usado como prova de funcionamento autenticado |
| Endpoint novo sem sessão | 401; rota publicada e protegida |
| Variáveis | As mesmas 18 chaves preservadas; nenhum valor lido ou substituído pelo MCP |
| Credenciais, tokens e vínculos | Nenhuma operação de alteração/revogação/desconexão executada; confirmação administrativa atual depende da sessão do operador |
| Logs | Nenhum novo erro 500/1267 nos registros estruturados retornados; a ferramenta pode omitir linhas fora do formato |
| Sandbox independente | Permanece em ac1f001; nenhuma alteração após a autorização da publicação principal |
| Rollback | Não necessário nas verificações executadas; dados não foram restaurados ou apagados |

As flags existentes não foram alteradas. O despacho supervisionado exige orders=false, queue=false, webhooks=false, política pausada, ambiente sandbox e merchant 13042, inclusive na checagem transacional imediatamente anterior ao POST. A impressão de pedidos de homologação é bloqueada. Nenhum pedido foi transmitido nesta etapa.

### Primeiro pedido após a publicação

O cenário de 850 + 500 = 1350 centavos está preparado e passou pelo mapper em testes isolados. **Não existe comprovação de criação/simulação autenticada desse pedido no banco principal nesta entrega.** Não havia sessão administrativa principal disponível para o agente, e telefone/endereço/coordenadas controlados não foram fornecidos. Não foi criado pedido fictício na aplicação publicada para contornar essa limitação.

Foi solicitado ao operador que abra a seção Homologação em sua sessão, confira Conectado/Sandbox/13042 e flags, atualize o snapshot, salve somente a regra privada, preencha dados controlados diretamente no formulário e use Simular orçamento, Criar pedido de homologação e Simular payload final. A resposta sanitizada deve trazer id, orderId e payload com total 13,50, CASH 24721, PENDING, sem troco. Não clicar em Confirmar envio. Qualquer divergência bloqueia a sequência.

A liberação de um único POST exige que a simulação real seja apresentada ao responsável e receba uma aprovação específica posterior. A autorização de publicação não autoriza envio. Se o catálogo ou a aprovação de cinco minutos expirar, atualizar o snapshot e simular novamente, preservando o mesmo pedido sem recriá-lo desnecessariamente.

### Simulação isolada executada depois da publicação

Executada em 31/12/2026 após o deploy d0dcfa6, usando os mesmos serviços `homologationOperation` e `buildExternalOrder`, o catálogo público atual de 192 produtos/289 variantes e uma consulta MCP autenticada atual do catálogo CW (três produtos). Banco SQLite novo e descartável; administrador, sessão, estado da conexão e contato/endereço são sintéticos. Nenhum token foi copiado ou criado.

Resultado: subtotal 850, entrega 500, total 1350 centavos; Coca 68223, quantidade 1, opções vazias; CASH 24721, pagamento pendente, sem change_for. Schema de criação aprovado. Após capturar as fontes de leitura, todas as chamadas de rede foram proibidas: zero tentativas adicionais, zero jobs de envio e zero jobs de impressão. O catálogo público e o banco principal não receberam gravações.

Artefato sanitizado: `test-results/published-first-order-dryrun.json`, ignorado pelo Git. Seus identificadores pertencem somente ao banco local descartável e não selecionam um pedido real. Este resultado é **APROVADO LOCALMENTE**, não comprova uma simulação autenticada na aplicação principal nem uma transmissão real. O preparo no servidor continua aguardando a sessão do operador e os dados controlados.
