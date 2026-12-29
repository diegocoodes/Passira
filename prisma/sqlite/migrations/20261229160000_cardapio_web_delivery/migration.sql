-- AlterTable
ALTER TABLE "Order" ADD COLUMN "estimatedMinutes" INTEGER;
ALTER TABLE "Order" ADD COLUMN "paidAt" DATETIME;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN "categoryId" TEXT;
ALTER TABLE "OrderItem" ADD COLUMN "categoryName" TEXT;

-- CreateTable
CREATE TABLE "IntegrationProductMapping" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "externalItemId" TEXT NOT NULL,
    "reviewedAt" DATETIME NOT NULL,
    "reviewedByAdminId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IntegrationProductMapping_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "IntegrationProductMapping_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("revision" >= 1)
);

-- CreateTable
CREATE TABLE "IntegrationOptionMapping" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "localKey" TEXT NOT NULL,
    "externalItemId" TEXT NOT NULL,
    "externalOptionId" TEXT NOT NULL,
    "reviewedByAdminId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IntegrationOptionMapping_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("kind" IN ('ADDITION','SIZE','FLAVOR')),
    CHECK ("revision" >= 1)
);

-- CreateTable
CREATE TABLE "IntegrationPaymentMapping" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "localMethod" TEXT NOT NULL,
    "externalMethodId" INTEGER NOT NULL,
    "externalBrandId" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IntegrationPaymentMapping_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("localMethod" IN ('CASH','PIX','CREDIT','DEBIT')),
    CHECK ("externalMethodId" > 0),
    CHECK ("externalBrandId" IS NULL OR "externalBrandId" > 0)
);

-- CreateTable
CREATE TABLE "IntegrationCatalogSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "catalog" JSONB NOT NULL,
    "paymentMethods" JSONB NOT NULL,
    "fetchedAt" DATETIME NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "IntegrationCatalogSnapshot_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "IntegrationOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "orderId" INTEGER NOT NULL,
    "merchantReference" TEXT NOT NULL,
    "integratorOrderId" TEXT NOT NULL,
    "externalOrderId" TEXT,
    "externalStatus" TEXT,
    "externalUpdatedAt" DATETIME,
    "lastSyncedAt" DATETIME,
    "result" TEXT NOT NULL DEFAULT 'PENDING',
    "lastErrorCode" TEXT,
    "deliveryContext" JSONB,
    "requestHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IntegrationOrder_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "IntegrationOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("result" IN ('PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW'))
);

-- CreateTable
CREATE TABLE "IntegrationJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "integrationOrderId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "availableAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" DATETIME,
    "leaseExpiresAt" DATETIME,
    "claimedBy" TEXT,
    "requestStartedAt" DATETIME,
    "lastErrorCode" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "completedAt" DATETIME,
    CONSTRAINT "IntegrationJob_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "IntegrationJob_integrationOrderId_fkey" FOREIGN KEY ("integrationOrderId") REFERENCES "IntegrationOrder" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("status" IN ('PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW')),
    CHECK ("eventType" IN ('CREATE','CANCEL')),
    CHECK ("attemptCount" >= 0 AND "attemptCount" <= "maxAttempts"),
    CHECK ("maxAttempts" BETWEEN 1 AND 10)
);

-- CreateTable
CREATE TABLE "IntegrationJobAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jobId" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "httpStatus" INTEGER,
    "errorCode" TEXT,
    "durationMs" INTEGER,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestStartedAt" DATETIME,
    "finishedAt" DATETIME,
    CONSTRAINT "IntegrationJobAttempt_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "IntegrationJob" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CHECK ("attempt" >= 1),
    CHECK ("durationMs" IS NULL OR "durationMs" >= 0)
);

-- CreateTable
CREATE TABLE "IntegrationWebhookEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "externalOrderId" TEXT NOT NULL,
    "externalStatus" TEXT NOT NULL,
    "occurredAt" DATETIME NOT NULL,
    "receivedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "availableAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedBy" TEXT,
    "leaseExpiresAt" DATETIME,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastErrorCode" TEXT,
    "processedAt" DATETIME,
    CONSTRAINT "IntegrationWebhookEvent_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK ("status" IN ('PENDING','PROCESSING','PROCESSED','UNRELATED','FAILED','UNSUPPORTED')),
    CHECK ("attemptCount" >= 0)
);

-- Additive policy columns, preserving the existing connection table and its rows.
ALTER TABLE "IntegrationConnection" ADD COLUMN "syncPaused" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "IntegrationConnection" ADD COLUMN "syncActivatedAt" DATETIME;
ALTER TABLE "IntegrationConnection" ADD COLUMN "syncChannels" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "IntegrationConnection" ADD COLUMN "statusSyncEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "IntegrationProductMapping_variantId_idx" ON "IntegrationProductMapping"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationProductMapping_connectionId_variantId_key" ON "IntegrationProductMapping"("connectionId", "variantId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOptionMapping_local_key" ON "IntegrationOptionMapping"("connectionId", "kind", "localKey", "externalItemId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationPaymentMapping_connectionId_localMethod_key" ON "IntegrationPaymentMapping"("connectionId", "localMethod");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationCatalogSnapshot_connectionId_key" ON "IntegrationCatalogSnapshot"("connectionId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOrder_integratorOrderId_key" ON "IntegrationOrder"("integratorOrderId");

-- CreateIndex
CREATE INDEX "IntegrationOrder_orderId_idx" ON "IntegrationOrder"("orderId");

-- CreateIndex
CREATE INDEX "IntegrationOrder_connectionId_result_createdAt_idx" ON "IntegrationOrder"("connectionId", "result", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOrder_connectionId_orderId_key" ON "IntegrationOrder"("connectionId", "orderId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOrder_connectionId_externalOrderId_key" ON "IntegrationOrder"("connectionId", "externalOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationJob_idempotencyKey_key" ON "IntegrationJob"("idempotencyKey");

-- CreateIndex
CREATE INDEX "IntegrationJob_connectionId_status_availableAt_idx" ON "IntegrationJob"("connectionId", "status", "availableAt");

-- CreateIndex
CREATE INDEX "IntegrationJob_status_leaseExpiresAt_idx" ON "IntegrationJob"("status", "leaseExpiresAt");

-- CreateIndex
CREATE INDEX "IntegrationJobAttempt_finishedAt_idx" ON "IntegrationJobAttempt"("finishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationJobAttempt_jobId_attempt_key" ON "IntegrationJobAttempt"("jobId", "attempt");

-- CreateIndex
CREATE INDEX "IntegrationWebhookEvent_connectionId_status_availableAt_idx" ON "IntegrationWebhookEvent"("connectionId", "status", "availableAt");

-- CreateIndex
CREATE INDEX "IntegrationWebhookEvent_externalOrderId_connectionId_idx" ON "IntegrationWebhookEvent"("externalOrderId", "connectionId");

-- CreateIndex
CREATE INDEX "IntegrationWebhookEvent_receivedAt_idx" ON "IntegrationWebhookEvent"("receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationWebhookEvent_connectionId_eventId_key" ON "IntegrationWebhookEvent"("connectionId", "eventId");

-- CreateIndex
CREATE INDEX "Order_paidAt_id_idx" ON "Order"("paidAt", "id");
