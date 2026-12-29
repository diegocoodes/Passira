-- AlterTable
ALTER TABLE `IntegrationConnection` ADD COLUMN `statusSyncEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `syncActivatedAt` DATETIME(3) NULL,
    ADD COLUMN `syncChannels` JSON NOT NULL DEFAULT (JSON_ARRAY()),
    ADD COLUMN `syncPaused` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `estimatedMinutes` INTEGER NULL,
    ADD COLUMN `paidAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `OrderItem` ADD COLUMN `categoryId` VARCHAR(191) NULL,
    ADD COLUMN `categoryName` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `IntegrationProductMapping` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `variantId` VARCHAR(191) NOT NULL,
    `externalItemId` VARCHAR(191) NOT NULL,
    `reviewedAt` DATETIME(3) NOT NULL,
    `reviewedByAdminId` VARCHAR(191) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `IntegrationProductMapping_variantId_idx`(`variantId`),
    UNIQUE INDEX `IntegrationProductMapping_connectionId_variantId_key`(`connectionId`, `variantId`),
    PRIMARY KEY (`id`),
    CHECK (`revision` >= 1)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationOptionMapping` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `localKey` VARCHAR(191) NOT NULL,
    `externalItemId` VARCHAR(191) NOT NULL,
    `externalOptionId` VARCHAR(191) NOT NULL,
    `reviewedByAdminId` VARCHAR(191) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `IntegrationOptionMapping_local_key`(`connectionId`, `kind`, `localKey`, `externalItemId`),
    PRIMARY KEY (`id`),
    CHECK (`kind` IN ('ADDITION','SIZE','FLAVOR')),
    CHECK (`revision` >= 1)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationPaymentMapping` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `localMethod` VARCHAR(191) NOT NULL,
    `externalMethodId` INTEGER NOT NULL,
    `externalBrandId` INTEGER NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `IntegrationPaymentMapping_connectionId_localMethod_key`(`connectionId`, `localMethod`),
    PRIMARY KEY (`id`),
    CHECK (`localMethod` IN ('CASH','PIX','CREDIT','DEBIT')),
    CHECK (`externalMethodId` > 0),
    CHECK (`externalBrandId` IS NULL OR `externalBrandId` > 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationCatalogSnapshot` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `catalog` JSON NOT NULL,
    `paymentMethods` JSON NOT NULL,
    `fetchedAt` DATETIME(3) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `IntegrationCatalogSnapshot_connectionId_key`(`connectionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationOrder` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `orderId` INTEGER NOT NULL,
    `merchantReference` VARCHAR(191) NOT NULL,
    `integratorOrderId` VARCHAR(191) NOT NULL,
    `externalOrderId` VARCHAR(191) NULL,
    `externalStatus` VARCHAR(191) NULL,
    `externalUpdatedAt` DATETIME(3) NULL,
    `lastSyncedAt` DATETIME(3) NULL,
    `result` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `lastErrorCode` VARCHAR(191) NULL,
    `deliveryContext` JSON NULL,
    `requestHash` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `IntegrationOrder_integratorOrderId_key`(`integratorOrderId`),
    INDEX `IntegrationOrder_orderId_idx`(`orderId`),
    INDEX `IntegrationOrder_connectionId_result_createdAt_idx`(`connectionId`, `result`, `createdAt`),
    UNIQUE INDEX `IntegrationOrder_connectionId_orderId_key`(`connectionId`, `orderId`),
    UNIQUE INDEX `IntegrationOrder_connectionId_externalOrderId_key`(`connectionId`, `externalOrderId`),
    PRIMARY KEY (`id`),
    CHECK (`result` IN ('PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW'))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationJob` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `integrationOrderId` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `idempotencyKey` VARCHAR(191) NOT NULL,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `maxAttempts` INTEGER NOT NULL DEFAULT 5,
    `availableAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `claimedAt` DATETIME(3) NULL,
    `leaseExpiresAt` DATETIME(3) NULL,
    `claimedBy` VARCHAR(191) NULL,
    `requestStartedAt` DATETIME(3) NULL,
    `lastErrorCode` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `completedAt` DATETIME(3) NULL,

    UNIQUE INDEX `IntegrationJob_idempotencyKey_key`(`idempotencyKey`),
    INDEX `IntegrationJob_connectionId_status_availableAt_idx`(`connectionId`, `status`, `availableAt`),
    INDEX `IntegrationJob_status_leaseExpiresAt_idx`(`status`, `leaseExpiresAt`),
    PRIMARY KEY (`id`),
    CHECK (`status` IN ('PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW')),
    CHECK (`eventType` IN ('CREATE','CANCEL')),
    CHECK (`attemptCount` >= 0 AND `attemptCount` <= `maxAttempts`),
    CHECK (`maxAttempts` BETWEEN 1 AND 10)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationJobAttempt` (
    `id` VARCHAR(191) NOT NULL,
    `jobId` VARCHAR(191) NOT NULL,
    `attempt` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `httpStatus` INTEGER NULL,
    `errorCode` VARCHAR(191) NULL,
    `durationMs` INTEGER NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `requestStartedAt` DATETIME(3) NULL,
    `finishedAt` DATETIME(3) NULL,

    INDEX `IntegrationJobAttempt_finishedAt_idx`(`finishedAt`),
    UNIQUE INDEX `IntegrationJobAttempt_jobId_attempt_key`(`jobId`, `attempt`),
    PRIMARY KEY (`id`),
    CHECK (`attempt` >= 1),
    CHECK (`durationMs` IS NULL OR `durationMs` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationWebhookEvent` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(191) NOT NULL,
    `merchantId` VARCHAR(191) NOT NULL,
    `externalOrderId` VARCHAR(191) NOT NULL,
    `externalStatus` VARCHAR(191) NOT NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `availableAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `claimedBy` VARCHAR(191) NULL,
    `leaseExpiresAt` DATETIME(3) NULL,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `lastErrorCode` VARCHAR(191) NULL,
    `processedAt` DATETIME(3) NULL,

    INDEX `IntegrationWebhookEvent_connectionId_status_availableAt_idx`(`connectionId`, `status`, `availableAt`),
    INDEX `IntegrationWebhookEvent_externalOrderId_connectionId_idx`(`externalOrderId`, `connectionId`),
    INDEX `IntegrationWebhookEvent_receivedAt_idx`(`receivedAt`),
    UNIQUE INDEX `IntegrationWebhookEvent_connectionId_eventId_key`(`connectionId`, `eventId`),
    PRIMARY KEY (`id`),
    CHECK (`status` IN ('PENDING','PROCESSING','PROCESSED','UNRELATED','FAILED','UNSUPPORTED')),
    CHECK (`attemptCount` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Order_paidAt_id_idx` ON `Order`(`paidAt`, `id`);

-- AddForeignKey
ALTER TABLE `IntegrationProductMapping` ADD CONSTRAINT `IntegrationProductMapping_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationProductMapping` ADD CONSTRAINT `IntegrationProductMapping_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `Variant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationOptionMapping` ADD CONSTRAINT `IntegrationOptionMapping_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationPaymentMapping` ADD CONSTRAINT `IntegrationPaymentMapping_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationCatalogSnapshot` ADD CONSTRAINT `IntegrationCatalogSnapshot_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationOrder` ADD CONSTRAINT `IntegrationOrder_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationOrder` ADD CONSTRAINT `IntegrationOrder_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationJob` ADD CONSTRAINT `IntegrationJob_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationJob` ADD CONSTRAINT `IntegrationJob_integrationOrderId_fkey` FOREIGN KEY (`integrationOrderId`) REFERENCES `IntegrationOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationJobAttempt` ADD CONSTRAINT `IntegrationJobAttempt_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `IntegrationJob`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationWebhookEvent` ADD CONSTRAINT `IntegrationWebhookEvent_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
