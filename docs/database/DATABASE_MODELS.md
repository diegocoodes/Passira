# Modelos implementados

Referência normativa de campos, nulabilidade, relações e defaults: [schema canônico](../../prisma/schema.prisma). `?` abaixo indica opcional. Valores monetários são inteiros em centavos. Campos updatedAt dos novos modelos usam @updatedAt; createdAt usa now, salvo indicação contrária.

## Modelos anteriores

Category, Product, Variant, CatalogSetting, AdditionCost, Admin, Session, CustomerAccount, CustomerSession, Order, OrderItem, OrderEvent, Expense, RateLimit e SystemLog permanecem existentes.

| Modelo alterado | Expansão |
| --- | --- |
| Admin | name?, enabled=true, roleId?, authorizationVersion=1, lastLoginAt?, updatedAt?; relações com papéis, criação de pedidos, eventos, pausas e solicitações de impressão. Credenciais intactas |
| Session | authorizationVersion=1; índices por Admin e expiração. Cookie e digest preservados |
| CustomerAccount | Relação opcional com um Customer operacional; sem criação automática de vínculo |
| Order | source=UNKNOWN, customerId?, createdByAdminId?, deliveryZoneId?, paymentMethod?, paymentStatus=UNKNOWN, tenderedCents?, changeCents?, acceptedAt?, preparationStartedAt?, readyAt?, dispatchedAt?, cancelledAt?, cancellationReason?, version=1. completedAt existente é reutilizado |
| OrderEvent | actorAdminId?, actorType=UNKNOWN, source?, eventType=LEGACY_STATUS, previousStatus?, reason?, metadata?, orderVersion?. status existente representa o novo estado; sem newStatus duplicado |
| Product e Variant | Índices explícitos para FKs de catálogo |
| OrderItem | Índice orderId |
| RateLimit | Índice expiresAt |

Category, CatalogSetting, AdditionCost, CustomerSession, Expense e SystemLog não tiveram seus campos modificados. Não foi criada tabela Employee, OrderStatusHistory ou AuditLog paralela.

## Novos modelos

| Modelo | Campos e relações |
| --- | --- |
| Role | id PK, name, slug unique, description?, isSystem=false, createdAt/updatedAt; Admins e RolePermissions |
| Permission | id PK, name, key unique, description?, createdAt; associações a papéis |
| RolePermission | PK composta roleId/permissionId, FKs com Cascade e índice reverso permissionId |
| Customer | id PK, name, phone, normalizedPhone indexado, email?, accountId? unique, archivedAt?, createdAt/updatedAt; endereços e pedidos. Sem senha |
| CustomerAddress | id PK, customerId FK Restrict, label?, postalCode, street, number, neighborhood, city, state, complement?, reference?, deliveryZoneId? SetNull, isDefault=false, archivedAt?, timestamps |
| DeliveryZone | id PK, neighborhood, normalizedNeighborhood, city, normalizedCity, state, deliveryFeeCents?, minimumOrderCents?, freeDeliveryThresholdCents?, estimatedMinutes?, enabled=false, legacyRegionId?, revision=1, timestamps. Unique bairro/cidade normalizados e UF |
| StoreSettings | id PK fixo store, timezone=America/Recife, estimatedPreparationMinutes?, estimatedDeliveryMinutes?, revision=1, timestamps |
| BusinessHours | id PK, dayOfWeek ISO de 1 a 7, openingMinute/closingMinute de 0 a 1439, endsNextDay=false, enabled=true, timestamps; múltiplos turnos por dia |
| SpecialBusinessHours | id PK, date local YYYY-MM-DD indexada, openingMinute?, closingMinute?, endsNextDay=false, closed=false, description?, timestamps; múltiplos turnos por data |
| AutomationSettings | id PK fixo store, automaticAcceptanceEnabled=false, automaticPrintingEnabled=false, orderLimitEnabled=false, maxConcurrentOrders?, overflowPolicy?, delayAlertMinutes?, revision=1, timestamps |
| StorePause | id PK, reason, publicMessage?, startedAt=now, scheduledEndAt?, endedAt?, createdByAdminId?/endedByAdminId? SetNull, timestamps |
| PrintAgent | id PK, name, deviceIdentifier? unique, credentialHash, enabled=false, lastHeartbeatAt?, revokedAt?, version?, timestamps; impressoras, reservas e tentativas |
| Printer | id PK, name, printAgentId? SetNull, connectionType=SIMULATOR, paperWidth=80, destination=GENERAL, enabled=false, autoCut=false, copies=1, configuration?, timestamps |
| PrintJob | id PK, orderId Restrict, orderEventId? SetNull, printerId Restrict, documentType, status=PENDING, deduplicationKey unique, payload, templateVersion=1, copySequence=1, attemptCount=0, availableAt=now, claimedAt?, claimedByAgentId? SetNull, leaseTokenHash?, leaseExpiresAt?, dispatchedAt?, confirmedAt?, lastError?, reprintOfId? Restrict, requestedByAdminId? SetNull, reprintReason?, timestamps |
| PrintJobAttempt | id PK, printJobId Restrict, printAgentId? SetNull, attemptNumber, status, startedAt=now, finishedAt?, errorCode?, errorMessage?; unique por job/tentativa |

FKs opcionais não substituem o snapshot original. Desativar funcionário/cliente/impressora preserva dados históricos. Exclusão de Order/Printer com PrintJob associado é restringida. Não há criação automática de impressão para registros anteriores.

## Domínios e integridade

`src/lib/database-contracts.ts` define fontes UNKNOWN/WEBSITE/WHATSAPP/PHONE/COUNTER/OTHER, pagamentos UNKNOWN/PENDING/PAID/FAILED/CANCELLED/REFUNDED e estados de fila PENDING/PROCESSING/DISPATCHED/CONFIRMED/FAILED/UNKNOWN/CANCELLED. A validação Zod não implica CHECK de todos os códigos no banco; serviços futuros devem utilizar esses contratos.

CHECKs SQL garantem singletons, taxas/mínimos não negativos, estimativa positiva, intervalo semanal válido, papel 58/80, 1 a 5 vias e contadores de impressão positivos. Tendered/change são não negativos. A verificação de sobreposição de turnos, uma pausa efetiva e um endereço padrão depende do serviço transacional das próximas etapas. Normalização deve usar normalizeLocality e não a collation específica de um banco.

Novos índices atendem consulta de status/data/ID, origem/data, criador, cliente, zona, conclusão/cancelamento, evento/pedido/data, sessões, telefone, localidade, turnos, pausas, jobs por disponibilidade/lease/impressora e tentativas. MySQL pode substituir índices implícitos de FK pelos explícitos; revisar planos no conector real antes da implantação.
