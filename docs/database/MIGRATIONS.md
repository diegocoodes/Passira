# Migrations da etapa 02

As migrations anteriores a dezembro de 2026 foram preservadas. Existem duas novas migrations em cada uma das pastas PostgreSQL, MySQL e SQLite.

| Migration | Responsabilidade | Defaults e impacto |
| --- | --- | --- |
| `20261215120000_delivery_v1_expand` | 15 tabelas novas, ampliação de Admin/Session/Order/OrderEvent e índices | Relações novas opcionais; version=1; source/paymentStatus UNKNOWN; flags desativadas; sem remoção de colunas/registros |
| `20261215121000_preserve_legacy_access` | Quatro perfis, permissões, associações e dois singletons. Classifica Admins já existentes como ADMIN | Preserva senha/sessões; somente essa migration, aplicada uma vez, classifica contas anteriores. Não cria funcionário ou cliente fictício |

O agrupamento em duas migrations atende dependências circulares entre identidades, pedidos, eventos e impressão, além de separar a estrutura do preenchimento inicial. A segunda depende integralmente da primeira. Nenhuma ação de aceitar, pausar, imprimir ou mudar checkout foi inserida nas migrations.

O SQLite utiliza ALTER TABLE ADD COLUMN, inclusive FKs opcionais, e criação de índices. O diff original do Prisma propunha reconstrução de tabelas; a versão revisada evita DROP e cópia de registros. A comparação entre banco migrado e schema resultou sem diferenças.

PostgreSQL e MySQL foram gerados por migrate diff entre schemas do mesmo conector, com CHECKs adicionais revisados. Não aplicar SQL de um conector no outro. MySQL exige versão com CHECKs efetivamente aplicados, por exemplo MySQL 8.0.16 ou superior; a versão da hospedagem precisa ser confirmada. DDL MySQL pode fazer commit implícito, portanto migração interrompida exige diagnóstico por instrução, sem reset nem edição de migration aplicada.

## Validação local

Prisma generate dos três clientes, validação dos schemas, testes isolados, TypeScript e build. `npm run db:migrate` foi executado somente com URL SQLite aleatória dentro de test-results/stage02. O migrate diff subsequente retornou exit 0 sem diferença. O teste database-v1 aplica SQL antigo, insere dados sintéticos e só então executa a expansão, conferindo preservação e sequência.

## Riscos e reversão

Índices podem bloquear ou consumir recursos em tabelas grandes. Medir o volume e definir janela. Defaults UNKNOWN não devem ser convertidos em origem WEBSITE ou pagamento PAID sem evidência. Atribuição inicial de ADMIN pressupõe o modelo legado em que toda conta Admin tinha acesso integral, comprovado no código anterior.

Reverter código mantendo schema aditivo é a estratégia inicial. Depois da etapa 03, código antigo sem RBAC não pode ser reativado com funcionários limitados habilitados. Procedimentos em [ROLLBACK.md](ROLLBACK.md). Não executar migrations em produção nesta sessão.
