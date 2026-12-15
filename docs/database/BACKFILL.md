# Configuração inicial e importação incremental

Nenhum procedimento foi executado contra banco operacional. Configure DATABASE_URL no ambiente seguro do comando, sem publicar seu valor. Procedimentos são explícitos e não rodam ao abrir uma página.

## Perfis e configurações

1. A migration de preservação cria os quatro papéis e as permissões e associa somente Admins existentes no momento de sua aplicação ao ADMIN.
2. `npm run db:bootstrap` descreve a operação sem gravação.
3. `npm run db:bootstrap -- --apply` repõe apenas papéis/permissões/associações/configurações ausentes de forma idempotente. Não promove contas sem perfil, não troca senhas e não reinicia automações já configuradas.

Os papéis de sistema têm matriz inicial em src/lib/permissions.ts. A aplicação completa do RBAC é da etapa 03. A etapa 02 não aceita novos usuários operacionais por interface.

## Regiões antigas

1. `npm run delivery:import -- --city=Recife --state=PE` produz relatório sem gravação. Esses parâmetros devem corresponder à cidade/UF confirmadas para a configuração real; não usar o exemplo como prova comercial.
2. Sem cidade/UF confirmadas, a região é reportada para revisão. Bairro vazio, preço negativo ou duplicidade com taxas conflitantes também é reportado.
3. `npm run delivery:import -- --city=Recife --state=PE --apply` insere apenas zonas ainda ausentes e válidas. Todas ficam desativadas para revisão. Não preenche mínimo, gratuidade ou prazo por suposição.
4. Reexecução preserva registros existentes e reporta conflito de taxa. CatalogSetting e snapshots dos pedidos não são alterados.

IDs são determinísticos por bairro/cidade normalizados e UF. A unicidade também existe no banco. Não associar clientes operacionais a contas por coincidência de telefone. Nenhum histórico de pagamento, origem, ator ou horários foi reconstruído por esse procedimento.

Revisar relatórios por região antes de habilitar as zonas na etapa 05. Regiões ambíguas não impedem a preservação do checkout legado, cuja lógica não muda nesta etapa.
