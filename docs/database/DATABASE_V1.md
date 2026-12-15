# Persistência do Passira Delivery V1

Etapa 02 implementada em 15/12/2026 a partir de `5cfa9a5`. O schema passou de **15 para 30 modelos**. A expansão preserva as tabelas, credenciais, numeração, snapshots e regras existentes. Não houve alteração de banco operacional.

O modelo canônico está em `prisma/schema.prisma`. `scripts/generate-prisma.mjs` deriva os schemas MySQL e SQLite e gera os três clientes Prisma 7.10.1. A anotação Text é removida exclusivamente no SQLite, cujo tipo TEXT já atende o conteúdo longo. Não manter três modelos independentes.

Foram acrescentadas duas migrations por conector: expansão estrutural e preservação do acesso legado. O SQL SQLite foi revisado para usar ADD COLUMN sem reconstruir tabelas históricas. PostgreSQL/MySQL têm SQL específico, gerado pelo Prisma e revisado; execução nesses servidores continua pendente por ausência de servidores locais.

Strings de domínio são validadas por contratos Zod, evitando enums nativos incompatíveis entre conectores. Datas especiais são strings YYYY-MM-DD; turnos usam minutos locais e indicador de virada de dia. Dinheiro continua Int em centavos. Pedidos antigos têm source e paymentStatus UNKNOWN; campos operacionais históricos permanecem null.

Automação e impressão começam desativadas, capacidade sem limite inventado e nenhuma pausa criada. Configurações operacionais são singletons com id store e CHECK no banco. O checkout continua lendo as regiões originais de CatalogSetting até a etapa 05. A importação de regiões é explícita, possui simulação e mantém novas zonas desativadas para revisão.

As tabelas de permissões são preparadas, mas esta etapa não implementa autorização ou telas. Admin, Session, OrderEvent e SystemLog foram reaproveitados. Separador continua sem modelo definitivo enquanto sua definição comercial estiver pendente.

Consulte [modelos](DATABASE_MODELS.md), [migrations](MIGRATIONS.md), [diagrama](DATABASE_DIAGRAM.md), [backfills](BACKFILL.md), [reversão](ROLLBACK.md), [testes](DATABASE_TESTS.md) e [implantação](PRODUCTION_CHECKLIST.md).
