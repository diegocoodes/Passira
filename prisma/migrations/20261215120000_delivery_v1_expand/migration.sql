-- AlterTable
ALTER TABLE "Admin" ADD COLUMN     "authorizationVersion" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "name" TEXT,
ADD COLUMN     "roleId" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "authorizationVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "changeCents" INTEGER,
ADD COLUMN     "createdByAdminId" TEXT,
ADD COLUMN     "customerId" TEXT,
ADD COLUMN     "deliveryZoneId" TEXT,
ADD COLUMN     "dispatchedAt" TIMESTAMP(3),
ADD COLUMN     "paymentMethod" TEXT,
ADD COLUMN     "paymentStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "preparationStartedAt" TIMESTAMP(3),
ADD COLUMN     "readyAt" TIMESTAMP(3),
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "tenderedCents" INTEGER,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "OrderEvent" ADD COLUMN     "actorAdminId" TEXT,
ADD COLUMN     "actorType" TEXT NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "eventType" TEXT NOT NULL DEFAULT 'LEGACY_STATUS',
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "orderVersion" INTEGER,
ADD COLUMN     "previousStatus" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "source" TEXT;

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "normalizedPhone" TEXT NOT NULL,
    "email" TEXT,
    "accountId" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerAddress" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "label" TEXT,
    "postalCode" TEXT NOT NULL,
    "street" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "neighborhood" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "complement" TEXT,
    "reference" TEXT,
    "deliveryZoneId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryZone" (
    "id" TEXT NOT NULL,
    "neighborhood" TEXT NOT NULL,
    "normalizedNeighborhood" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "normalizedCity" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "deliveryFeeCents" INTEGER,
    "minimumOrderCents" INTEGER,
    "freeDeliveryThresholdCents" INTEGER,
    "estimatedMinutes" INTEGER,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "legacyRegionId" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryZone_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DeliveryZone_money_check" CHECK (("deliveryFeeCents" IS NULL OR "deliveryFeeCents" >= 0) AND ("minimumOrderCents" IS NULL OR "minimumOrderCents" >= 0) AND ("freeDeliveryThresholdCents" IS NULL OR "freeDeliveryThresholdCents" >= 0)),
    CONSTRAINT "DeliveryZone_estimate_check" CHECK ("estimatedMinutes" IS NULL OR "estimatedMinutes" > 0)
);

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" TEXT NOT NULL DEFAULT 'store',
    "timezone" TEXT NOT NULL DEFAULT 'America/Recife',
    "estimatedPreparationMinutes" INTEGER,
    "estimatedDeliveryMinutes" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StoreSettings_singleton_check" CHECK ("id" = 'store')
);

-- CreateTable
CREATE TABLE "BusinessHours" (
    "id" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "openingMinute" INTEGER NOT NULL,
    "closingMinute" INTEGER NOT NULL,
    "endsNextDay" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessHours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BusinessHours_range_check" CHECK ("dayOfWeek" BETWEEN 1 AND 7 AND "openingMinute" BETWEEN 0 AND 1439 AND "closingMinute" BETWEEN 0 AND 1439),
    CONSTRAINT "BusinessHours_duration_check" CHECK (("endsNextDay" = true AND "closingMinute" <= "openingMinute") OR ("endsNextDay" = false AND "closingMinute" > "openingMinute"))
);

-- CreateTable
CREATE TABLE "SpecialBusinessHours" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "openingMinute" INTEGER,
    "closingMinute" INTEGER,
    "endsNextDay" BOOLEAN NOT NULL DEFAULT false,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SpecialBusinessHours_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationSettings" (
    "id" TEXT NOT NULL DEFAULT 'store',
    "automaticAcceptanceEnabled" BOOLEAN NOT NULL DEFAULT false,
    "automaticPrintingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "orderLimitEnabled" BOOLEAN NOT NULL DEFAULT false,
    "maxConcurrentOrders" INTEGER,
    "overflowPolicy" TEXT,
    "delayAlertMinutes" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AutomationSettings_singleton_check" CHECK ("id" = 'store'),
    CONSTRAINT "AutomationSettings_capacity_check" CHECK ("maxConcurrentOrders" IS NULL OR "maxConcurrentOrders" > 0)
);

-- CreateTable
CREATE TABLE "StorePause" (
    "id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "publicMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scheduledEndAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdByAdminId" TEXT,
    "endedByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StorePause_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrintAgent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "deviceIdentifier" TEXT,
    "credentialHash" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "lastHeartbeatAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "version" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrintAgent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Printer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "printAgentId" TEXT,
    "connectionType" TEXT NOT NULL DEFAULT 'SIMULATOR',
    "paperWidth" INTEGER NOT NULL DEFAULT 80,
    "destination" TEXT NOT NULL DEFAULT 'GENERAL',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "autoCut" BOOLEAN NOT NULL DEFAULT false,
    "copies" INTEGER NOT NULL DEFAULT 1,
    "configuration" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Printer_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Printer_paper_check" CHECK ("paperWidth" IN (58, 80)),
    CONSTRAINT "Printer_copies_check" CHECK ("copies" BETWEEN 1 AND 5)
);

-- CreateTable
CREATE TABLE "PrintJob" (
    "id" TEXT NOT NULL,
    "orderId" INTEGER NOT NULL,
    "orderEventId" TEXT,
    "printerId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "deduplicationKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "templateVersion" INTEGER NOT NULL DEFAULT 1,
    "copySequence" INTEGER NOT NULL DEFAULT 1,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),
    "claimedByAgentId" TEXT,
    "leaseTokenHash" TEXT,
    "leaseExpiresAt" TIMESTAMP(3),
    "dispatchedAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "reprintOfId" TEXT,
    "requestedByAdminId" TEXT,
    "reprintReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrintJob_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PrintJob_counters_check" CHECK ("attemptCount" >= 0 AND "copySequence" >= 1 AND "templateVersion" >= 1)
);

-- CreateTable
CREATE TABLE "PrintJobAttempt" (
    "id" TEXT NOT NULL,
    "printJobId" TEXT NOT NULL,
    "printAgentId" TEXT,
    "attemptNumber" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "errorCode" TEXT,
    "errorMessage" TEXT,

    CONSTRAINT "PrintJobAttempt_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PrintJobAttempt_number_check" CHECK ("attemptNumber" > 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "Role_slug_key" ON "Role"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_key_key" ON "Permission"("key");

-- CreateIndex
CREATE INDEX "RolePermission_permissionId_idx" ON "RolePermission"("permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_accountId_key" ON "Customer"("accountId");

-- CreateIndex
CREATE INDEX "Customer_normalizedPhone_idx" ON "Customer"("normalizedPhone");

-- CreateIndex
CREATE INDEX "Customer_name_id_idx" ON "Customer"("name", "id");

-- CreateIndex
CREATE INDEX "CustomerAddress_customerId_archivedAt_idx" ON "CustomerAddress"("customerId", "archivedAt");

-- CreateIndex
CREATE INDEX "CustomerAddress_deliveryZoneId_idx" ON "CustomerAddress"("deliveryZoneId");

-- CreateIndex
CREATE INDEX "DeliveryZone_enabled_normalizedCity_normalizedNeighborhood_idx" ON "DeliveryZone"("enabled", "normalizedCity", "normalizedNeighborhood");

-- CreateIndex
CREATE INDEX "DeliveryZone_legacyRegionId_idx" ON "DeliveryZone"("legacyRegionId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryZone_location_key" ON "DeliveryZone"("normalizedNeighborhood", "normalizedCity", "state");

-- CreateIndex
CREATE INDEX "BusinessHours_dayOfWeek_enabled_openingMinute_idx" ON "BusinessHours"("dayOfWeek", "enabled", "openingMinute");

-- CreateIndex
CREATE INDEX "SpecialBusinessHours_date_openingMinute_idx" ON "SpecialBusinessHours"("date", "openingMinute");

-- CreateIndex
CREATE INDEX "StorePause_endedAt_scheduledEndAt_startedAt_idx" ON "StorePause"("endedAt", "scheduledEndAt", "startedAt");

-- CreateIndex
CREATE INDEX "StorePause_createdByAdminId_idx" ON "StorePause"("createdByAdminId");

-- CreateIndex
CREATE INDEX "StorePause_endedByAdminId_idx" ON "StorePause"("endedByAdminId");

-- CreateIndex
CREATE UNIQUE INDEX "PrintAgent_deviceIdentifier_key" ON "PrintAgent"("deviceIdentifier");

-- CreateIndex
CREATE INDEX "PrintAgent_lastHeartbeatAt_idx" ON "PrintAgent"("lastHeartbeatAt");

-- CreateIndex
CREATE INDEX "Printer_printAgentId_enabled_idx" ON "Printer"("printAgentId", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "PrintJob_deduplicationKey_key" ON "PrintJob"("deduplicationKey");

-- CreateIndex
CREATE INDEX "PrintJob_status_availableAt_createdAt_idx" ON "PrintJob"("status", "availableAt", "createdAt");

-- CreateIndex
CREATE INDEX "PrintJob_leaseExpiresAt_status_idx" ON "PrintJob"("leaseExpiresAt", "status");

-- CreateIndex
CREATE INDEX "PrintJob_printerId_status_idx" ON "PrintJob"("printerId", "status");

-- CreateIndex
CREATE INDEX "PrintJob_orderId_createdAt_idx" ON "PrintJob"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "PrintJob_orderEventId_idx" ON "PrintJob"("orderEventId");

-- CreateIndex
CREATE INDEX "PrintJob_claimedByAgentId_idx" ON "PrintJob"("claimedByAgentId");

-- CreateIndex
CREATE INDEX "PrintJob_requestedByAdminId_idx" ON "PrintJob"("requestedByAdminId");

-- CreateIndex
CREATE INDEX "PrintJob_reprintOfId_idx" ON "PrintJob"("reprintOfId");

-- CreateIndex
CREATE INDEX "PrintJobAttempt_printAgentId_startedAt_idx" ON "PrintJobAttempt"("printAgentId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "PrintJobAttempt_printJobId_attemptNumber_key" ON "PrintJobAttempt"("printJobId", "attemptNumber");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

-- CreateIndex
CREATE INDEX "Variant_productId_idx" ON "Variant"("productId");

-- CreateIndex
CREATE INDEX "Admin_roleId_enabled_idx" ON "Admin"("roleId", "enabled");

-- CreateIndex
CREATE INDEX "Session_adminId_idx" ON "Session"("adminId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Order_status_createdAt_id_idx" ON "Order"("status", "createdAt", "id");

-- CreateIndex
CREATE INDEX "Order_source_createdAt_id_idx" ON "Order"("source", "createdAt", "id");

-- CreateIndex
CREATE INDEX "Order_createdByAdminId_createdAt_idx" ON "Order"("createdByAdminId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_customerId_id_idx" ON "Order"("customerId", "id");

-- CreateIndex
CREATE INDEX "Order_deliveryZoneId_idx" ON "Order"("deliveryZoneId");

-- CreateIndex
CREATE INDEX "Order_completedAt_id_idx" ON "Order"("completedAt", "id");

-- CreateIndex
CREATE INDEX "Order_cancelledAt_id_idx" ON "Order"("cancelledAt", "id");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderEvent_orderId_createdAt_id_idx" ON "OrderEvent"("orderId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "OrderEvent_actorAdminId_createdAt_idx" ON "OrderEvent"("actorAdminId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OrderEvent_orderId_orderVersion_key" ON "OrderEvent"("orderId", "orderVersion");

-- CreateIndex
CREATE INDEX "RateLimit_expiresAt_idx" ON "RateLimit"("expiresAt");

-- AddForeignKey
ALTER TABLE "Admin" ADD CONSTRAINT "Admin_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_deliveryZoneId_fkey" FOREIGN KEY ("deliveryZoneId") REFERENCES "DeliveryZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_actorAdminId_fkey" FOREIGN KEY ("actorAdminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAddress" ADD CONSTRAINT "CustomerAddress_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAddress" ADD CONSTRAINT "CustomerAddress_deliveryZoneId_fkey" FOREIGN KEY ("deliveryZoneId") REFERENCES "DeliveryZone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorePause" ADD CONSTRAINT "StorePause_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StorePause" ADD CONSTRAINT "StorePause_endedByAdminId_fkey" FOREIGN KEY ("endedByAdminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Printer" ADD CONSTRAINT "Printer_printAgentId_fkey" FOREIGN KEY ("printAgentId") REFERENCES "PrintAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJob" ADD CONSTRAINT "PrintJob_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJob" ADD CONSTRAINT "PrintJob_orderEventId_fkey" FOREIGN KEY ("orderEventId") REFERENCES "OrderEvent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJob" ADD CONSTRAINT "PrintJob_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJob" ADD CONSTRAINT "PrintJob_claimedByAgentId_fkey" FOREIGN KEY ("claimedByAgentId") REFERENCES "PrintAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJob" ADD CONSTRAINT "PrintJob_reprintOfId_fkey" FOREIGN KEY ("reprintOfId") REFERENCES "PrintJob"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "PrintJob" ADD CONSTRAINT "PrintJob_requestedByAdminId_fkey" FOREIGN KEY ("requestedByAdminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJobAttempt" ADD CONSTRAINT "PrintJobAttempt_printJobId_fkey" FOREIGN KEY ("printJobId") REFERENCES "PrintJob"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrintJobAttempt" ADD CONSTRAINT "PrintJobAttempt_printAgentId_fkey" FOREIGN KEY ("printAgentId") REFERENCES "PrintAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Order" ADD CONSTRAINT "Order_tenderedCents_check" CHECK ("tenderedCents" IS NULL OR "tenderedCents" >= 0);
ALTER TABLE "Order" ADD CONSTRAINT "Order_changeCents_check" CHECK ("changeCents" IS NULL OR "changeCents" >= 0);
