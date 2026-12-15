-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    PRIMARY KEY ("roleId", "permissionId"),
    CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "normalizedPhone" TEXT NOT NULL,
    "email" TEXT,
    "accountId" TEXT,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Customer_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CustomerAccount" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CustomerAddress" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CustomerAddress_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CustomerAddress_deliveryZoneId_fkey" FOREIGN KEY ("deliveryZoneId") REFERENCES "DeliveryZone" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DeliveryZone" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DeliveryZone_money_check" CHECK (("deliveryFeeCents" IS NULL OR "deliveryFeeCents" >= 0) AND ("minimumOrderCents" IS NULL OR "minimumOrderCents" >= 0) AND ("freeDeliveryThresholdCents" IS NULL OR "freeDeliveryThresholdCents" >= 0)),
    CONSTRAINT "DeliveryZone_estimate_check" CHECK ("estimatedMinutes" IS NULL OR "estimatedMinutes" > 0)
);

-- CreateTable
CREATE TABLE "StoreSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'store',
    "timezone" TEXT NOT NULL DEFAULT 'America/Recife',
    "estimatedPreparationMinutes" INTEGER,
    "estimatedDeliveryMinutes" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StoreSettings_singleton_check" CHECK ("id" = 'store')
);

-- CreateTable
CREATE TABLE "BusinessHours" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dayOfWeek" INTEGER NOT NULL,
    "openingMinute" INTEGER NOT NULL,
    "closingMinute" INTEGER NOT NULL,
    "endsNextDay" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BusinessHours_range_check" CHECK ("dayOfWeek" BETWEEN 1 AND 7 AND "openingMinute" BETWEEN 0 AND 1439 AND "closingMinute" BETWEEN 0 AND 1439),
    CONSTRAINT "BusinessHours_duration_check" CHECK (("endsNextDay" = true AND "closingMinute" <= "openingMinute") OR ("endsNextDay" = false AND "closingMinute" > "openingMinute"))
);

-- CreateTable
CREATE TABLE "SpecialBusinessHours" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "openingMinute" INTEGER,
    "closingMinute" INTEGER,
    "endsNextDay" BOOLEAN NOT NULL DEFAULT false,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AutomationSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'store',
    "automaticAcceptanceEnabled" BOOLEAN NOT NULL DEFAULT false,
    "automaticPrintingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "orderLimitEnabled" BOOLEAN NOT NULL DEFAULT false,
    "maxConcurrentOrders" INTEGER,
    "overflowPolicy" TEXT,
    "delayAlertMinutes" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AutomationSettings_singleton_check" CHECK ("id" = 'store'),
    CONSTRAINT "AutomationSettings_capacity_check" CHECK ("maxConcurrentOrders" IS NULL OR "maxConcurrentOrders" > 0)
);

-- CreateTable
CREATE TABLE "StorePause" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reason" TEXT NOT NULL,
    "publicMessage" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scheduledEndAt" DATETIME,
    "endedAt" DATETIME,
    "createdByAdminId" TEXT,
    "endedByAdminId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StorePause_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Admin" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StorePause_endedByAdminId_fkey" FOREIGN KEY ("endedByAdminId") REFERENCES "Admin" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PrintAgent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "deviceIdentifier" TEXT,
    "credentialHash" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "lastHeartbeatAt" DATETIME,
    "revokedAt" DATETIME,
    "version" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Printer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "printAgentId" TEXT,
    "connectionType" TEXT NOT NULL DEFAULT 'SIMULATOR',
    "paperWidth" INTEGER NOT NULL DEFAULT 80,
    "destination" TEXT NOT NULL DEFAULT 'GENERAL',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "autoCut" BOOLEAN NOT NULL DEFAULT false,
    "copies" INTEGER NOT NULL DEFAULT 1,
    "configuration" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Printer_printAgentId_fkey" FOREIGN KEY ("printAgentId") REFERENCES "PrintAgent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Printer_paper_check" CHECK ("paperWidth" IN (58, 80)),
    CONSTRAINT "Printer_copies_check" CHECK ("copies" BETWEEN 1 AND 5)
);

-- CreateTable
CREATE TABLE "PrintJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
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
    "availableAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" DATETIME,
    "claimedByAgentId" TEXT,
    "leaseTokenHash" TEXT,
    "leaseExpiresAt" DATETIME,
    "dispatchedAt" DATETIME,
    "confirmedAt" DATETIME,
    "lastError" TEXT,
    "reprintOfId" TEXT,
    "requestedByAdminId" TEXT,
    "reprintReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PrintJob_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_orderEventId_fkey" FOREIGN KEY ("orderEventId") REFERENCES "OrderEvent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_printerId_fkey" FOREIGN KEY ("printerId") REFERENCES "Printer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_claimedByAgentId_fkey" FOREIGN KEY ("claimedByAgentId") REFERENCES "PrintAgent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_reprintOfId_fkey" FOREIGN KEY ("reprintOfId") REFERENCES "PrintJob" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
    CONSTRAINT "PrintJob_requestedByAdminId_fkey" FOREIGN KEY ("requestedByAdminId") REFERENCES "Admin" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintJob_counters_check" CHECK ("attemptCount" >= 0 AND "copySequence" >= 1 AND "templateVersion" >= 1)
);

-- CreateTable
CREATE TABLE "PrintJobAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "printJobId" TEXT NOT NULL,
    "printAgentId" TEXT,
    "attemptNumber" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    CONSTRAINT "PrintJobAttempt_printJobId_fkey" FOREIGN KEY ("printJobId") REFERENCES "PrintJob" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PrintJobAttempt_printAgentId_fkey" FOREIGN KEY ("printAgentId") REFERENCES "PrintAgent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PrintJobAttempt_number_check" CHECK ("attemptNumber" > 0)
);

-- Additive SQLite expansion: no table rebuild or copied historical rows.
ALTER TABLE "Admin" ADD COLUMN "name" TEXT;
ALTER TABLE "Admin" ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Admin" ADD COLUMN "roleId" TEXT REFERENCES "Role" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Admin" ADD COLUMN "authorizationVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Admin" ADD COLUMN "lastLoginAt" DATETIME;
ALTER TABLE "Admin" ADD COLUMN "updatedAt" DATETIME;
ALTER TABLE "Session" ADD COLUMN "authorizationVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Order" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'UNKNOWN';
ALTER TABLE "Order" ADD COLUMN "customerId" TEXT REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Order" ADD COLUMN "createdByAdminId" TEXT REFERENCES "Admin" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Order" ADD COLUMN "deliveryZoneId" TEXT REFERENCES "DeliveryZone" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Order" ADD COLUMN "paymentMethod" TEXT;
ALTER TABLE "Order" ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'UNKNOWN';
ALTER TABLE "Order" ADD COLUMN "tenderedCents" INTEGER CHECK ("tenderedCents" >= 0);
ALTER TABLE "Order" ADD COLUMN "changeCents" INTEGER CHECK ("changeCents" >= 0);
ALTER TABLE "Order" ADD COLUMN "acceptedAt" DATETIME;
ALTER TABLE "Order" ADD COLUMN "preparationStartedAt" DATETIME;
ALTER TABLE "Order" ADD COLUMN "readyAt" DATETIME;
ALTER TABLE "Order" ADD COLUMN "dispatchedAt" DATETIME;
ALTER TABLE "Order" ADD COLUMN "cancelledAt" DATETIME;
ALTER TABLE "Order" ADD COLUMN "cancellationReason" TEXT;
ALTER TABLE "Order" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "OrderEvent" ADD COLUMN "actorAdminId" TEXT REFERENCES "Admin" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderEvent" ADD COLUMN "actorType" TEXT NOT NULL DEFAULT 'UNKNOWN';
ALTER TABLE "OrderEvent" ADD COLUMN "source" TEXT;
ALTER TABLE "OrderEvent" ADD COLUMN "eventType" TEXT NOT NULL DEFAULT 'LEGACY_STATUS';
ALTER TABLE "OrderEvent" ADD COLUMN "previousStatus" TEXT;
ALTER TABLE "OrderEvent" ADD COLUMN "reason" TEXT;
ALTER TABLE "OrderEvent" ADD COLUMN "metadata" JSONB;
ALTER TABLE "OrderEvent" ADD COLUMN "orderVersion" INTEGER;
CREATE INDEX "Admin_roleId_enabled_idx" ON "Admin"("roleId", "enabled");
CREATE INDEX "Session_adminId_idx" ON "Session"("adminId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "Order_status_createdAt_id_idx" ON "Order"("status", "createdAt", "id");
CREATE INDEX "Order_source_createdAt_id_idx" ON "Order"("source", "createdAt", "id");
CREATE INDEX "Order_createdByAdminId_createdAt_idx" ON "Order"("createdByAdminId", "createdAt");
CREATE INDEX "Order_customerId_id_idx" ON "Order"("customerId", "id");
CREATE INDEX "Order_deliveryZoneId_idx" ON "Order"("deliveryZoneId");
CREATE INDEX "Order_completedAt_id_idx" ON "Order"("completedAt", "id");
CREATE INDEX "Order_cancelledAt_id_idx" ON "Order"("cancelledAt", "id");
CREATE INDEX "OrderEvent_orderId_createdAt_id_idx" ON "OrderEvent"("orderId", "createdAt", "id");
CREATE INDEX "OrderEvent_actorAdminId_createdAt_idx" ON "OrderEvent"("actorAdminId", "createdAt");
CREATE UNIQUE INDEX "OrderEvent_orderId_orderVersion_key" ON "OrderEvent"("orderId", "orderVersion");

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
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "RateLimit_expiresAt_idx" ON "RateLimit"("expiresAt");
