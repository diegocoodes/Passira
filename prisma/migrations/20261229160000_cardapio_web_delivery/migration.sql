-- AlterTable
ALTER TABLE "IntegrationConnection" ADD COLUMN     "statusSyncEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "syncActivatedAt" TIMESTAMP(3),
ADD COLUMN     "syncChannels" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "syncPaused" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "estimatedMinutes" INTEGER,
ADD COLUMN     "paidAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "categoryId" TEXT,
ADD COLUMN     "categoryName" TEXT;

-- CreateTable
CREATE TABLE "IntegrationProductMapping" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "externalItemId" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL,
    "reviewedByAdminId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationProductMapping_pkey" PRIMARY KEY ("id"),
    CHECK ("revision" >= 1)
);

-- CreateTable
CREATE TABLE "IntegrationOptionMapping" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "localKey" TEXT NOT NULL,
    "externalItemId" TEXT NOT NULL,
    "externalOptionId" TEXT NOT NULL,
    "reviewedByAdminId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationOptionMapping_pkey" PRIMARY KEY ("id"),
    CHECK ("kind" IN ('ADDITION','SIZE','FLAVOR')),
    CHECK ("revision" >= 1)
);

-- CreateTable
CREATE TABLE "IntegrationPaymentMapping" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "localMethod" TEXT NOT NULL,
    "externalMethodId" INTEGER NOT NULL,
    "externalBrandId" INTEGER,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationPaymentMapping_pkey" PRIMARY KEY ("id"),
    CHECK ("localMethod" IN ('CASH','PIX','CREDIT','DEBIT')),
    CHECK ("externalMethodId" > 0),
    CHECK ("externalBrandId" IS NULL OR "externalBrandId" > 0)
);

-- CreateTable
CREATE TABLE "IntegrationCatalogSnapshot" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "catalog" JSONB NOT NULL,
    "paymentMethods" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "IntegrationCatalogSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrationOrder" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "orderId" INTEGER NOT NULL,
    "merchantReference" TEXT NOT NULL,
    "integratorOrderId" TEXT NOT NULL,
    "externalOrderId" TEXT,
    "externalStatus" TEXT,
    "externalUpdatedAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "result" TEXT NOT NULL DEFAULT 'PENDING',
    "lastErrorCode" TEXT,
    "deliveryContext" JSONB,
    "requestHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrationOrder_pkey" PRIMARY KEY ("id"),
    CHECK ("result" IN ('PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW'))
);

-- CreateTable
CREATE TABLE "IntegrationJob" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "integrationOrderId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "idempotencyKey" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),
    "leaseExpiresAt" TIMESTAMP(3),
    "claimedBy" TEXT,
    "requestStartedAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "IntegrationJob_pkey" PRIMARY KEY ("id"),
    CHECK ("status" IN ('PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW')),
    CHECK ("eventType" IN ('CREATE','CANCEL')),
    CHECK ("attemptCount" >= 0 AND "attemptCount" <= "maxAttempts"),
    CHECK ("maxAttempts" BETWEEN 1 AND 10)
);

-- CreateTable
CREATE TABLE "IntegrationJobAttempt" (
    "id" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "httpStatus" INTEGER,
    "errorCode" TEXT,
    "durationMs" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestStartedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "IntegrationJobAttempt_pkey" PRIMARY KEY ("id"),
    CHECK ("attempt" >= 1),
    CHECK ("durationMs" IS NULL OR "durationMs" >= 0)
);

-- CreateTable
CREATE TABLE "IntegrationWebhookEvent" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "externalOrderId" TEXT NOT NULL,
    "externalStatus" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedBy" TEXT,
    "leaseExpiresAt" TIMESTAMP(3),
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastErrorCode" TEXT,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "IntegrationWebhookEvent_pkey" PRIMARY KEY ("id"),
    CHECK ("status" IN ('PENDING','PROCESSING','PROCESSED','UNRELATED','FAILED','UNSUPPORTED')),
    CHECK ("attemptCount" >= 0)
);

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

-- AddForeignKey
ALTER TABLE "IntegrationProductMapping" ADD CONSTRAINT "IntegrationProductMapping_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationProductMapping" ADD CONSTRAINT "IntegrationProductMapping_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationOptionMapping" ADD CONSTRAINT "IntegrationOptionMapping_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationPaymentMapping" ADD CONSTRAINT "IntegrationPaymentMapping_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationCatalogSnapshot" ADD CONSTRAINT "IntegrationCatalogSnapshot_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationOrder" ADD CONSTRAINT "IntegrationOrder_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationOrder" ADD CONSTRAINT "IntegrationOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationJob" ADD CONSTRAINT "IntegrationJob_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationJob" ADD CONSTRAINT "IntegrationJob_integrationOrderId_fkey" FOREIGN KEY ("integrationOrderId") REFERENCES "IntegrationOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationJobAttempt" ADD CONSTRAINT "IntegrationJobAttempt_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "IntegrationJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegrationWebhookEvent" ADD CONSTRAINT "IntegrationWebhookEvent_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
