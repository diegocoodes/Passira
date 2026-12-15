# Perfis e permissões

A matriz de sistema está em `src/lib/permissions.ts` e as associações persistidas em RolePermission. O servidor é a autoridade. Ocultar controles na interface complementa a proteção e não substitui a verificação de APIs e serviços.

| Capacidade | ADMIN | MANAGER | ATTENDANT | KITCHEN |
| --- | --- | --- | --- | --- |
| Consultar equipe e alterar acesso | Sim | Não | Não | Não |
| Configuração geral/editorial | Sim | Não | Não | Não |
| Relatório financeiro e despesas | Sim | Não | Não | Não |
| Indicadores operacionais | Sim | Sim | Não | Não |
| Consultar pedidos para atendimento | Sim | Sim | Sim | Não |
| Consultar fila reduzida da cozinha | Pelo acesso completo | Pelo acesso completo | Não | Sim |
| Criar pedidos manuais | Sim | Sim | Sim | Não |
| Aceitar, despachar e finalizar | Sim | Sim | Sim | Não |
| Iniciar preparo e marcar pronto | Sim | Sim | Não | Sim |
| Cancelar e registrar pagamento | Sim | Sim | Não | Não |
| Imprimir | Sim | Sim | Sim | Somente via da cozinha |
| Reimprimir | Sim | Sim | Sim | Não |
| Consultar/cadastrar cliente operacional | Sim | Sim | Sim | Não |
| Consultar catálogo de atendimento | Sim | Sim | Sim | Não |
| Gerenciar cardápio | Sim | Sim | Não | Não |
| Entrega, horários e automações | Sim | Sim | Não | Não |
| Pausar operação | Sim | Sim | Não | Não |
| Impressoras e fila | Sim | Sim | Não | Não |
| Consultar logs | Sim | Sim | Não | Não |
| Alterar própria senha | Sim | Sim | Sim | Sim |

Permissão preparada não significa que um módulo futuro já esteja disponível. A interface não cria links fictícios para capacidades ainda não implementadas. Automação, impressão automática, horários e criação manual são habilitados nas etapas correspondentes.

## Projeções e autorização

Pedidos da cozinha selecionam somente número, etapa, modalidade, origem, horário, versão, produtos, quantidades e observações. Customer, CPF, telefone, endereço, valores e situação de pagamento não são selecionados no banco nem serializados na resposta. Catálogo administrativo omite custos quando finance.view está ausente. Alterações de custo por perfil sem essa permissão são recusadas.

Os handlers de produtos, conteúdo, entrega, despesas, logs e relatório antigo agora exigem permissões explícitas. Os serviços de produto, status, conteúdo, logs e equipe fazem sua própria verificação. As transições utilizam a permissão do estado de destino, máquina de estados e update condicional por status/versão. Eventos novos registram ator real obtido da sessão, sem confiar no ator enviado em payload.

O layout administrativo não carrega o catálogo e os dados da conta do cliente do site. O Proxy substitui o cabeçalho interno de caminho antes da renderização, impedindo que o navegador escolha qual fronteira de dados será usada.

Não retornar a versão sem RBAC com contas de funcionários limitados habilitadas. Após alterar privilégios, desativar conta ou redefinir senha, os testes verificam rejeição das sessões anteriores. Logs registram ação, responsável, entidade e metadados permitidos; não recebem senha, token, CPF ou corpo da solicitação.
