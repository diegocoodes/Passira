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

## Decisão

**Já podemos clicar em Publicação Pronta para Produção? NÃO.** OAuth e consultas já têm evidência real; criação, estados, webhook, cancelamento e recuperação ainda exigem o ciclo real aprovado. Nenhuma aprovação local é usada como substituta.
