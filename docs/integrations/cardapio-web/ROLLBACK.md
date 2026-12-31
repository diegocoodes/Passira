# Rollback e contingência

Sem migrations novas nesta entrega. Não executar reset, apagar tokens, excluir pedidos ou restaurar banco automaticamente em falha de aplicação.

Antes de publicar no domínio principal: registrar versão ativa, flags, contagens administrativas, backup de banco/arquivos e teste de recuperação em ambiente isolado. O MCP confirmou snapshots de banco principal, banco Sandbox e arquivos em 31/12/2026 02:46:08 UTC. A presença foi confirmada; restauração não foi executada nem comprovada nesta sessão.

Na regressão, pausar operações e voltar à versão anterior da aplicação pelo procedimento de deploy autorizado. A versão principal de referência é 97eb75e. O subdomínio tem sua própria versão e proteções; não publicar a branch main nele nem transportar ambiente/tokens. A atualização do subdomínio deve partir da branch sandbox e incorporar seletivamente os commits desta tarefa.

Manter jobs UNKNOWN, referências, tentativas e eventos. Consultar/reconciliar antes de qualquer retomada. Uma versão anterior não deve tentar reenviar jobs de homologação; mantenha orders/queue desligados. O checkout continua com regras comerciais existentes. A impressão de teste permanece bloqueada.

Investigar requestId, código técnico, ID local, referência externa, duração e status HTTP. Não incluir headers Authorization, cookies, tokens, endereço ou telefone em tickets públicos. Escalar inconsistências de pedido ao suporte CW sem criar pedidos substitutos cegamente.

A recuperação de banco só deve ser considerada em incidente de dados comprovado, com autorização específica, escopo correto e plano para preservar alterações posteriores ao backup.
