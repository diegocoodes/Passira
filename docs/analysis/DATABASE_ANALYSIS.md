# Banco de dados e evolução proposta

Schema e migrations lidos em 15/12/2026. Nenhum banco operacional foi consultado, nenhuma migration foi executada e nenhum schema foi alterado. Quantidades de registros e migrations efetivamente aplicadas em produção permanecem desconhecidas.

## Conectores e persistência

`prisma/schema.prisma` é canônico PostgreSQL, com cliente gerado em `src/generated/prisma`. O script `scripts/generate-prisma.mjs` deriva os mesmos modelos para SQLite e MySQL, com clientes próprios. A seleção ocorre pelo protocolo de `DATABASE_URL` em `prisma.config.ts` e `src/server/db.ts`.

O desenvolvimento possui arquivo local `prisma/dev.db`, cuja existência foi observada sem abri-lo. A documentação de operação recomenda MySQL na Hostinger e PostgreSQL na Vercel. Isso não comprova o conector efetivamente usado no restaurante. PostgreSQL e MariaDB usam pools de cinco conexões por processo; múltiplas instâncias multiplicam esse limite.

O catálogo combina tabelas relacionais e payloads JSON. Os preços de venda ficam em `Variant.data`, enquanto o custo está em coluna própria. Categorias e produtos repetem nome e identificadores no JSON e em colunas. `catalog.ts:getCatalog` recompõe o catálogo e faz casts dos JSONs, sem validação completa na leitura.

## Inventário completo dos modelos atuais

Notação: `?` indica campo opcional, `[]` coleção de relação. Os demais campos escalares são obrigatórios. `cuid()` é gerado pelo Prisma, e não necessariamente como DEFAULT SQL. Nenhum enum Prisma está declarado.

| Modelo | Campos, identidade e relações |
| --- | --- |
| `Category` | `id String PK`, `name String`, `data Json`, `products Product[]`. ID fornecido pela importação ou aplicação |
| `Product` | `id String PK`, `categoryId String FK Category.id`, `name String`, `data Json`, `deletedAt DateTime?`, `updatedAt DateTime @updatedAt`, `variants Variant[]`. Exclusão lógica |
| `Variant` | `id String PK`, `productId String FK Product.id`, `data Json`, `unitCostCents Int?` |
| `CatalogSetting` | `id String PK`, `data Json`. IDs conhecidos: catalog e storefront-content; sem relação SQL com os itens do JSON |
| `AdditionCost` | `id String PK`, `costCents Int?`. ID lógico do adicional; sem FK para tabela de adicionais |
| `Admin` | `id String PK cuid`, `email String unique`, `passwordHash String`, `createdAt DateTime now`, `sessions Session[]` |
| `Session` | `id String PK`, `adminId String FK Admin.id`, `expiresAt DateTime`. ID armazena SHA-256 do token, não o cookie bruto |
| `CustomerAccount` | `id String PK cuid`, `name String`, `email String unique`, `phone String`, `cpf String?`, `passwordHash String`, `createdAt DateTime now`, `sessions CustomerSession[]`, `orders Order[]` |
| `CustomerSession` | `id String PK`, `accountId String FK CustomerAccount.id`, `expiresAt DateTime`. ID também é digest |
| `Order` | `id Int PK autoincrement`, `accountId String? FK CustomerAccount.id`, `token String unique`, `requestKey String unique`, `requestHash String`, `status String default received`, `fulfillment String`, `customer Json`, `subtotalCents Int`, `deliveryCents Int`, `totalCents Int`, `createdAt DateTime now`, `updatedAt DateTime @updatedAt`, `completedAt DateTime?`, `items OrderItem[]`, `events OrderEvent[]` |
| `OrderItem` | `id String PK cuid`, `orderId Int FK Order.id`, `productId String`, `title String`, `quantity Int`, `configuration Json`, `details Json`, `unitCents Int`, `unitCostCents Int?`. productId é referência lógica, sem FK para Product |
| `OrderEvent` | `id String PK cuid`, `orderId Int FK Order.id`, `status String`, `createdAt DateTime now`. Sem ator, motivo, origem ou versão explícitos |
| `Expense` | `id String PK cuid`, `day String`, `title String`, `cents Int`, `createdAt DateTime now`. Preservar módulo financeiro simples existente sem expansão |
| `RateLimit` | `id String PK`, `hits Int`, `expiresAt DateTime`. ID derivado de digest da chave de limite |
| `SystemLog` | `id String PK cuid`, `createdAt DateTime now`, `level String`, `category String`, `action String`, `summary String`, `actorId String?`, `actorEmail String?`, `entityId String?`, `requestId String?`, `details Json`. Referências de ator e entidade são snapshots lógicos, sem FK |

Total: **15 modelos**. Não há tabelas específicas de endereços, pagamentos, tamanhos, grupos de opções ou adicionais de venda. A interface utiliza tipos TypeScript para eles em `src/data/types.ts`. `Customer` nesse arquivo é um snapshot de checkout, não um modelo Prisma.

## Índices, unicidade e integridade

Todas as PKs são únicas. Além delas, o schema declara:

| Modelo | Índices adicionais |
| --- | --- |
| Admin | unique email |
| CustomerAccount | unique email |
| CustomerSession | accountId; expiresAt |
| Order | unique token; unique requestKey; composto createdAt/status; composto accountId/id |
| OrderItem | productId |
| Expense | day |
| SystemLog | createdAt/id; category/createdAt; level/createdAt |

Não estão declarados índices explícitos em `Order.completedAt`, `OrderEvent(orderId, createdAt)`, `OrderItem.orderId`, `Session.adminId`, `Session.expiresAt`, `RateLimit.expiresAt`, `Product.categoryId` ou `Variant.productId`. MySQL normalmente cria índices necessários às FKs, logo ausência no schema não prova ausência física de todos eles. PostgreSQL e SQLite exigem atenção especial aos caminhos de consulta das relações. Confirmar planos com EXPLAIN e volume representativo na etapa autorizada.

FKs de produto/categoria e variante/produto restringem exclusão do pai; sessões usam Cascade; o vínculo opcional de Order para CustomerAccount usa SetNull. Itens e eventos são apagados em Cascade se o pedido for apagado. Os serviços atuais não expõem exclusão de pedidos, mas a futura retenção deve impedir que esse cascade destrua histórico por acidente.

`OrderItem.productId` sem FK permite preservar compras após exclusão lógica do produto. Não introduzir cascade para catálogo histórico. `SystemLog.actorEmail` conserva o responsável mesmo se uma identidade vier a ser desativada. CPF e telefone não são únicos, e não se deve unificar clientes automaticamente por esses campos.

Status, modalidade, categoria e nível de log são Strings no banco; Zod e tipos limitam entradas em partes da aplicação. As migrations não adicionam CHECKs para totais positivos, quantidade ou igualdade total = subtotal + frete. A integridade depende do serviço de aplicação. Centavos inteiros e snapshots são decisões corretas; preservar arredondamento da média de pizzas.

## Diagrama ER atual

```mermaid
erDiagram
    Category ||--o{ Product : possui
    Product ||--o{ Variant : possui
    Admin ||--o{ Session : autentica
    CustomerAccount ||--o{ CustomerSession : autentica
    CustomerAccount o|--o{ Order : vincula
    Order ||--o{ OrderItem : contem
    Order ||--o{ OrderEvent : registra
    Category {
        String id PK
        String name
        Json data
    }
    Product {
        String id PK
        String categoryId FK
        Json data
        DateTime deletedAt
    }
    Variant {
        String id PK
        String productId FK
        Json data
        Int unitCostCents
    }
    Admin {
        String id PK
        String email UK
        String passwordHash
    }
    Session {
        String id PK
        String adminId FK
        DateTime expiresAt
    }
    CustomerAccount {
        String id PK
        String email UK
        String cpf
    }
    CustomerSession {
        String id PK
        String accountId FK
        DateTime expiresAt
    }
    Order {
        Int id PK
        String accountId FK
        String token UK
        String requestKey UK
        String status
        Json customer
        Int totalCents
    }
    OrderItem {
        String id PK
        Int orderId FK
        String productId
        Json configuration
        Int quantity
        Int unitCents
    }
    OrderEvent {
        String id PK
        Int orderId FK
        String status
        DateTime createdAt
    }
    CatalogSetting {
        String id PK
        Json data
    }
    AdditionCost {
        String id PK
        Int costCents
    }
    Expense {
        String id PK
        String day
        Int cents
    }
    RateLimit {
        String id PK
        Int hits
        DateTime expiresAt
    }
    SystemLog {
        String id PK
        String actorId
        String entityId
        Json details
    }
```

Campos opcionais não são diferenciados graficamente acima; a tabela de campos é a referência de nulabilidade. Tabelas isoladas e productId de OrderItem não recebem ligações inventadas. Cardinalidade zero de itens/eventos é possível no schema; o serviço cria ao menos um item e um evento.

## Migrations existentes

| Conector | Sequência em disco | Observação |
| --- | --- | --- |
| PostgreSQL | `20261111142000_postgres_initial`, `20261116180000_system_logs`, `20261117120000_customer_accounts`, `20261117150000_customer_cpf` | Initial já contém completedAt |
| MySQL | `20261116150000_mysql_initial`, `20261116180000_system_logs`, `20261117120000_customer_accounts`, `20261117150000_customer_cpf` | Initial já contém completedAt; strings usam VARCHAR(191) |
| SQLite | `20261111134215_initial`, `20261111135037_order_completion_time`, `20261116180000_system_logs`, `20261117120000_customer_accounts`, `20261117150000_customer_cpf` | completedAt adicionado separadamente |

Os três conjuntos convergem para os 15 modelos. As migrations de contas adicionam accountId opcional com SetNull e índices; CPF foi acrescentado como opcional sem preencher a partir do histórico. SQL usa JSONB no PostgreSQL e declarações SQLite, JSON no MySQL. `scripts/migrate-database.mjs` seleciona o conector e ativa WAL localmente antes de migrate deploy. Só os schemas derivados são gerados automaticamente; migrations futuras precisam ser produzidas e revisadas por conector.

Não foi executado migrate status, introspecção ou comparação com um banco real. Compatibilidade declarada não equivale a validação atual nos três conectores.

## Mapeamento das entidades solicitadas

Esta seção é proposta documental, não schema implementado.

| Entidade pedida | Decisão proposta | Campos e relações previstos |
| --- | --- | --- |
| Order | Reutilizar e ampliar | source, createdByAdminId?, customerId?, deliveryZoneId?, version, acceptedAt?, preparingAt?, readyAt?, cancelledAt?, cancelReason?, paymentMethod e paymentStatus, tenderedCents?, changeCents?; manter snapshots e accountId |
| OrderItem | Reutilizar | Manter quantidade, preços e configuração imutáveis. Sem FK obrigatória nova para catálogo |
| OrderStatusHistory | Ampliar OrderEvent, sem nova tabela paralela | previousStatus?, actorAdminId?, actorLabel?, source, reason?, orderVersion?; índice orderId/createdAt/id e unicidade orderId/orderVersion nos eventos novos |
| Customer | Criar cadastro operacional distinto da credencial | id, name, phone, cpf?, accountId? unique, createdAt, updatedAt, archivedAt?. Relacionar opcionalmente com CustomerAccount e Order. Não duplicar autenticação ou exigir senha/email para balcão |
| CustomerAddress | Criar | customerId FK, label?, cep, street, number, neighborhood, complement?, city, state, deliveryZoneId?, archivedAt?. Pedido guarda snapshot para não mudar junto com endereço |
| DeliveryZone | Substituir regiões JSON de forma incremental | id preservado quando possível, name, neighborhoodKey unique por cidade, neighborhood, city, feeCents?, enabled, minimumOrderCents default 0, freeDeliveryFromCents?, estimatedMinutesMin?, estimatedMinutesMax?, version |
| BusinessHours | Criar | id, weekday, startMinute, endMinute, enabled, posição do turno. Vários registros por dia; timezone em StoreSettings |
| SpecialBusinessHours | Criar | id, localDate, closed, startMinute?, endMinute?, reason?. Data especial tem precedência sobre grade semanal |
| SeparatorHours | Condicional | Não criar antes de definir separador. Se for recurso operacional separado, grade própria vinculada à loja e dias/turnos; se for apenas corte de horário, campo/política existente pode bastar |
| StoreSettings | Criar singleton tipado para operação | id fixo, timezone America/Recife, version; manter CatalogSetting para catálogo/editorial, sem duplicar região ou grade nos dois lugares indefinidamente |
| AutomationSettings | Criar singleton relacionado à loja | autoAcceptEnabled default false, maxActiveOrders?, paymentPolicy, version, updatedByAdminId?, updatedAt |
| StorePause | Criar | startsAt, endsAt?, reason, createdByAdminId, endedAt?, endedByAdminId?. Histórico preservado; índice startsAt/endsAt; política de pausa ativa deve ser única e transacional |
| Employee | Ampliar Admin como identidade de funcionário | name?, enabled default true, roleId?, archivedAt?, authorizationVersion default 1. Reaproveitar senha, email e Session. Renomear modelo físico só se houver benefício posterior comprovado |
| Role | Criar | id, code unique, name, active; administrador, gerente, atendente e cozinha |
| Permission | Criar com associação RolePermission | code unique; RolePermission com PK composta roleId/permissionId. Sem concessão implícita pelo nome de aba |
| Printer | Criar | id, name, destination, widthMm, enabled, printAgentId, localPrinterKey; configuração de dispositivo local sem credenciais expostas no painel público |
| PrintAgent | Criar | id, name, tokenHash, enabled, lastSeenAt?, version?, revokedAt?; relação com impressoras e claims |
| PrintJob | Criar | id, orderId, printerId, destination, kind, copyNumber, deduplicationKey unique, payload Json imutável, templateVersion, state, nextAttemptAt, leaseUntil?, leaseToken?, attempts, createdAt, printedAt? |
| PrintJobAttempt | Criar | id, printJobId, attemptNumber, startedAt, finishedAt?, outcome, safeErrorCode?, agentId, leaseTokenHash?; unique jobId/attemptNumber |
| AuditLog | Ampliar SystemLog | Reutilizar ação, ator, requestId e detalhes sanitizados; adicionar metadados tipados para permissões, pausa e impressão. Não criar tabela com a mesma finalidade nesta entrega |

Customer operacional tem papel distinto de CustomerAccount: aceita pessoas sem credenciais. A ligação com conta deve ser explícita e verificada; não copiar nem criar clientes retroativamente por simples igualdade de telefone/CPF. Para pedidos legados, customerId fica null e o snapshot continua suficiente.

Situação de pagamento é informação operacional manual. Migrar pedidos antigos como `unknown` ou `unverified`, e não como pagos. O método pode ser preenchido a partir de JSON após validação por lote. source inicial `ecommerce` somente nos registros cuja procedência seja comprovada; manter `legacy` se existir dúvida. Não introduzir integração financeira nova.

## Índices e consistência previstos

Adicionar e medir `Order(status, createdAt, id)`, `Order(completedAt, id)`, `Order(source, createdAt)`, `Order(cancelledAt, id)`, `OrderItem(orderId)`, `OrderEvent(orderId, createdAt, id)`, `Session(adminId)` e `Session(expiresAt)`, `RateLimit(expiresAt)` e FKs de catálogo quando o conector não fornecer índice equivalente. Evitar índices redundantes no MySQL após inspecionar os existentes.

Para filas: `PrintJob(state, nextAttemptAt, createdAt)`, `PrintJob(printerId, state)`, índice leaseUntil, chave dedup única e `PrintJobAttempt(jobId, attemptNumber)`. Endereços por customerId, agentes por lastSeenAt e pausas por período. Horários exigem validação de sobreposição na aplicação; unicidade simples não detecta intervalos que se cruzam.

Preferir strings validadas com códigos estáveis e, quando viável, CHECKs compatíveis aos três conectores. Introduzir enum nativo em um único banco quebraria a derivação atual. Um esquema de domínio Zod compartilhado e testes de contrato devem cobrir JSONs persistidos.

Para capacidade automática, serialize a decisão pelo singleton de operação ou use controle otimista com version e retry limitado dentro da transação. Contar pedidos ativos e depois criar sem esse controle permite ultrapassar o limite em concorrência. PrintJob é inserido no mesmo commit do evento disparador. Claim e ack usam estado/leaseToken em UPDATE condicional, sem confiar no estado apresentado pela tela.

## Plano incremental e reversão

1. Confirmar conector de produção, versões do servidor, volume, timezone, backup restaurável e janela de implantação. Inventariar apenas contagens e qualidade dos dados em ambiente autorizado.
2. Elaborar migrations aditivas, sem renomear OrderEvent, Admin, Session ou SystemLog. Acrescentar campos opcionais e índices, depois novas tabelas independentes.
3. Criar papéis e associar Admins existentes ao papel administrador, mantendo login e permissões atuais. Novas permissões ficam fechadas por padrão para demais papéis. Invalidar sessão após desativação ou mudança de privilégios.
4. Preencher configurações com automação desativada, nenhuma pausa ativa e impressão desativada. Importar horários de store.json preservando America/Recife. Não inventar bairros ou preços.
5. Validar regiões JSON antes de migrar: IDs repetidos, bairros equivalentes, nome vazio e taxa null. Conflitos exigem resolução explícita. Criar zonas válidas, comparar orçamento antigo/novo em fixtures e só então mudar a leitura. Taxa desconhecida continua bloqueada.
6. Backfills paginados e reexecutáveis em processo autorizado, registrando contagem e versão, sem copiar PII para logs. Históricos antigos mantêm ator null ou identificação de legado e não recebem datas fabricadas.
7. Publicar código que tolere campos antigos e novos; ativar funcionalidades gradualmente. Só aplicar NOT NULL ou eliminar leitura legada depois de conferir os registros e o plano de retorno.

Reversão preferida: desabilitar recursos e retornar a uma versão compatível com o schema aditivo. Não editar migration já aplicada, apagar PrintJobs, desfazer eventos ou remover colunas com novos dados como procedimento de rollback. Antes de voltar a uma versão sem RBAC, bloquear acesso dos papéis limitados: código antigo pode conceder acesso administrativo amplo a qualquer Admin. Pausas e automação também precisam de bloqueio compatível para que rollback não reabra a loja inadvertidamente.

Se houver necessidade de rollback destrutivo, exigir procedimento operacional próprio com backup e preservação das novas informações; não faz parte da autorização desta etapa. O contrato de impressão deve permitir interromper claims e manter jobs pendentes durante rollback. Reimpressão depois de falha incerta exige conferência humana.
