# Validação da etapa 02

Resultados locais reais de 15/12/2026.

| Verificação | Resultado |
| --- | --- |
| Referência anterior | 58 testes existentes e 38 Playwright aprovados antes da expansão |
| Suite após expansão | 78 aprovados, zero falhas/skips, incluindo 20 casos em tests/database-v1.test.ts |
| Prisma generate | Três clientes 7.10.1 gerados sem erros |
| TypeScript | npm run typecheck com incremental false, exit 0 |
| Build npm completo | Geração dos três clientes e next build --webpack aprovados; URL fictícia em loopback para impedir acesso a banco operacional |
| Prisma validate | Aprovado para os três schemas após a expansão |
| Migração SQLite via CLI | Sete migrations aplicadas em arquivo aleatório descartável; migrate diff sem diferenças |
| PostgreSQL/MySQL | Schemas e artefatos gerados; execução das novas migrations nesses servidores pendente, pois não há servidor/container local disponível |

Os 20 testes novos cobrem banco vazio, atualização com dados legados, preservação de pedidos e snapshots/valores, credenciais/sessões/perfil legado, contas novas sem privilégios automáticos, clientes/endereço sem senha, localização normalizada e homônimos, taxas negativas/zero, turnos/madrugada, data local, defaults de automação/pausa, singletons, impressora simulada, deduplicação, cópia independente, tentativas, eventos, FKs e importação simulada/idempotente. O serviço atual de pedidos criou o próximo número global após um registro legado com ID 41, sem reinício da sequência.

Scripts de integração utilizam mkdtemp com prefixos próprios e dados sintéticos. Não houve leitura/gravação no banco configurado por padrão. As variáveis TEST_POSTGRES_URL e TEST_MYSQL_URL foram esvaziadas explicitamente para evitar conexão remota acidental. O teste não executa impressão física, pagamento ou mensagem real.

CHECKs adicionais, nulabilidade, JSON, defaults, FK e unicidade foram exercitados em SQLite. Não declarar equivalência operacional completa com PostgreSQL/MySQL sem executar a mesma matriz nesses conectores. O SQL de migração deve ser homologado na versão real do servidor, especialmente CHECKs MySQL, locks e volume.

Comandos seguros em ambiente de teste explicitamente configurado: `npm test`, `npm run typecheck -- --incremental false`, `npm run build`, `node node_modules/prisma/build/index.js validate --schema CAMINHO`. Não executar build:hostinger para validar localmente, pois prepara banco.
