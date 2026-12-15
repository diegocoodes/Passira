# Reversão e preservação

Usar expansão aditiva: conservar as tabelas e dados novos ao voltar a uma versão de código compatível. Não editar migrations aplicadas, apagar históricos, remover colunas, reiniciar sequência ou executar reset.

1. Desabilitar os novos recursos por configuração e interromper agentes antes de alterar a versão do serviço.
2. Confirmar backup recente e ensaio de restauração em ambiente separado.
3. Identificar a última versão compatível com schema expandido e políticas de acesso.
4. Preservar jobs, tentativas, snapshots, eventos e registros de auditoria. Resultado físico desconhecido não é resolvido com retry automático.
5. Publicar somente mediante autorização própria; esta sessão não faz deploy.

A etapa 02 mantém a semântica atual, porém as etapas seguintes introduzem RBAC e pausas. Retornar ao código anterior à autorização pode conceder acesso completo a funcionários limitados; bloquear essas contas/revogar suas sessões antes desse retorno ou manter uma versão com o controle de acesso. Código antigo também ignora pausas/automação, o que exige avaliação operacional.

PostgreSQL permite transações de DDL conforme operação; SQLite foi validado em banco descartável sem reconstrução. MySQL pode confirmar cada alteração DDL e deixar expansão parcial em falha. Inspecionar as instruções aplicadas e reconciliar de forma específica; não usar migrate resolve para esconder falha não investigada.

Uma reversão destrutiva exigiria plano próprio, exportação/preservação dos dados novos e teste de restauração; não integra esta entrega. Backup deve incluir banco e, quando houver, configuração/spool do agente sem expor credenciais. Restaurar em banco separado e conferir contagens, sequência, relacionamentos e um pedido sintético antes de qualquer troca operacional.
