# Funcionários e autenticação

A etapa 03 reaproveita Admin, Session, Role, Permission, RolePermission e SystemLog. Não existe autenticação paralela. O primeiro administrador criado por db:setup recebe ADMIN explicitamente; contas novas sem perfil não conseguem autenticar. Administradores anteriores foram classificados pela migration aditiva da etapa 02.

## Gerenciar a equipe

1. Entre com um administrador ativo.
2. Abra Funcionários no painel ou `/admin/funcionarios/`.
3. Pesquise nome/email e filtre perfil ou status. A listagem é paginada em 20 registros.
4. Cadastre nome, email, perfil, estado ativo e senha inicial de pelo menos 12 caracteres.
5. Para alterar acesso, edite perfil ou estado ativo. A alteração encerra todas as sessões da conta afetada.
6. Redefina a senha somente pelo formulário próprio. A senha anterior nunca é apresentada, e o novo valor não é registrado em logs.
7. Use Sessões para revogar acessos sem apagar o funcionário. O último acesso é atualizado após um login válido.

A redefinição é administrativa, sem envio automático de email. A credencial inicial/nova precisa ser entregue por canal privado adequado. Não há exclusão física de funcionários pela interface, preservando referências e histórico.

## Segurança da sessão

Tokens aleatórios continuam em cookie HttpOnly, Secure em production e SameSite strict, com digest SHA-256 no banco e duração máxima de 24 horas. Cada consulta autenticada verifica enabled, perfil atribuído, expiração e equality da authorizationVersion de Session e Admin. Dados públicos da identidade são definidos por whitelist, sem passwordHash ou token.

Mudanças de dados de acesso, perfil, ativação, senha ou revogação incrementam authorizationVersion e apagam as sessões afetadas. Alterar a própria conta pode exigir novo login. Minha conta permite alterar a própria senha com validação da senha atual e encerrar todos os acessos.

Todas as alterações de equipe serializam a verificação pelo registro do papel ADMIN em uma transação. Isso impede que duas alterações concorrentes removam o último administrador ativo. Requisições antigas não conservam privilégios: o servidor recarrega as permissões, e mutações sensíveis também conferem a versão dentro da transação.

## Serviços e APIs

`server/auth.ts`: adminFromToken, currentAdmin/getCurrentAdmin, requireAuth e rotação/revogação. `server/authorization.ts`: hasPermission, requirePermission, requireAnyPermission e assertCurrentPermission. `server/employees.ts`: consulta e mutações com Zod e auditoria. `server/staff-orders.ts`: projeção por perfil, sem dados privados na cozinha.

APIs: GET/POST `/api/admin/employees/`; PATCH `employees/[id]/`; POST `employees/[id]/password/`; DELETE `employees/[id]/sessions/`; GET `/api/admin/session/`; DELETE `/api/admin/sessions/`; POST de senha própria existente. Origem é conferida nas mutações e respostas usam no-store.

ADMIN conserva o painel anterior e acesso à equipe. Demais papéis recebem a visão autorizada de pedidos; a arquitetura de módulos e navegação é expandida na etapa 04. A impressão manual da cozinha recebe texto autorizado no servidor, sem CPF, contato, endereço ou valores. Isso não constitui impressão automática ou homologação física.

A tabela foi orientada funcionalmente pela referência [Users List Datatable](https://21st.dev/@shadcnstore/components/datatable-1), preservando tokens e fontes Passira. Não foram adicionados shadcn, Radix ou outras dependências para reproduzir a referência.
