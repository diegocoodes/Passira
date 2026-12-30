# Checklist de homologação futura

Preparação local de 30/12/2026 em [SANDBOX-PREPARATION](SANDBOX-PREPARATION.md). Aplicativo Sandbox aprovado e credenciais recebidas segundo o operador, ainda não inseridas no projeto. Chave local gerada, banco separado migrado e integração desativada. O bloqueio atual é preencher as credenciais localmente e aprovar um callback compatível. Nenhuma autorização OAuth real ou operação comercial foi executada. Os itens seguintes continuam sendo o checklist para a etapa futura.

Execução com fornecedor real não autorizada nesta tarefa. Responsável deve registrar evidências e aprovar cada ambiente.

- [ ] Receber client_id e confirmar aplicativo privado/loja Sandbox.
- [ ] Configurar chave AES de 32 bytes em Base64 no gerenciador de segredos e preservar cópia protegida com backups.
- [ ] Configurar webhook_token e worker_secret fortes sem versionar valores.
- [ ] Conferir URLs exatas em [cadastro CW](../../CARDAPIO-WEB-URLS.md), TLS e proxy, incluindo barra final.
- [ ] Aplicar migrations apenas em ambiente isolado autorizado e testar restauração.
- [ ] Proprietário autoriza OAuth; conferir company.id, ambiente, auth, catalog, store e orders.
- [ ] Renovar/revogar/reconectar sem misturar lojas ou ambientes.
- [ ] Consultar catálogo real de teste e mapear variante, opções, pagamento e bandeira por confirmação humana.
- [ ] Conferir preços, coordenadas e composições complexas com o fornecedor.
- [ ] Liberar somente canal aprovado e enviar pedido controlado no Sandbox, em nova autorização.
- [ ] Confirmar referência enviada, ID externo, waiting_confirmation e ausência de duplicidade.
- [ ] Validar webhook autenticado, repetição, ordem, cancelamento, latência e retorno após interrupção.
- [ ] Conferir status, pagamento e impressão separadamente. Validar eventual ponte 3LM comercialmente.
- [ ] Executar suíte em PostgreSQL e MySQL descartáveis nas versões da hospedagem.
- [ ] Definir scheduler, alertas, backup, retenção, contingência e responsável operacional.
- [ ] Aprovar produção e deploy em solicitação própria. Manter flags false até aprovação.

Dúvidas: descrições legadas com chaves versus OAuth; regras de opções/pizzas/combos; idempotência externa não garantida; limites reais de consulta; confirmação de comunicação CW/3LM; política de cancelamento financeiro. Não classificar simulação como homologação real.
