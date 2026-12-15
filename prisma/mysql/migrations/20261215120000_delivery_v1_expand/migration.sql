-- AlterTable
ALTER TABLE `Admin` ADD COLUMN `authorizationVersion` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `enabled` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `lastLoginAt` DATETIME(3) NULL,
    ADD COLUMN `name` VARCHAR(191) NULL,
    ADD COLUMN `roleId` VARCHAR(191) NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `Session` ADD COLUMN `authorizationVersion` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `acceptedAt` DATETIME(3) NULL,
    ADD COLUMN `cancellationReason` TEXT NULL,
    ADD COLUMN `cancelledAt` DATETIME(3) NULL,
    ADD COLUMN `changeCents` INTEGER NULL,
    ADD COLUMN `createdByAdminId` VARCHAR(191) NULL,
    ADD COLUMN `customerId` VARCHAR(191) NULL,
    ADD COLUMN `deliveryZoneId` VARCHAR(191) NULL,
    ADD COLUMN `dispatchedAt` DATETIME(3) NULL,
    ADD COLUMN `paymentMethod` VARCHAR(191) NULL,
    ADD COLUMN `paymentStatus` VARCHAR(191) NOT NULL DEFAULT 'UNKNOWN',
    ADD COLUMN `preparationStartedAt` DATETIME(3) NULL,
    ADD COLUMN `readyAt` DATETIME(3) NULL,
    ADD COLUMN `source` VARCHAR(191) NOT NULL DEFAULT 'UNKNOWN',
    ADD COLUMN `tenderedCents` INTEGER NULL,
    ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `OrderEvent` ADD COLUMN `actorAdminId` VARCHAR(191) NULL,
    ADD COLUMN `actorType` VARCHAR(191) NOT NULL DEFAULT 'UNKNOWN',
    ADD COLUMN `eventType` VARCHAR(191) NOT NULL DEFAULT 'LEGACY_STATUS',
    ADD COLUMN `metadata` JSON NULL,
    ADD COLUMN `orderVersion` INTEGER NULL,
    ADD COLUMN `previousStatus` VARCHAR(191) NULL,
    ADD COLUMN `reason` TEXT NULL,
    ADD COLUMN `source` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `Role` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Role_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Permission` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Permission_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `RolePermission` (
    `roleId` VARCHAR(191) NOT NULL,
    `permissionId` VARCHAR(191) NOT NULL,

    INDEX `RolePermission_permissionId_idx`(`permissionId`),
    PRIMARY KEY (`roleId`, `permissionId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Customer` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `normalizedPhone` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `accountId` VARCHAR(191) NULL,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Customer_accountId_key`(`accountId`),
    INDEX `Customer_normalizedPhone_idx`(`normalizedPhone`),
    INDEX `Customer_name_id_idx`(`name`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerAddress` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `postalCode` VARCHAR(191) NOT NULL,
    `street` VARCHAR(191) NOT NULL,
    `number` VARCHAR(191) NOT NULL,
    `neighborhood` VARCHAR(191) NOT NULL,
    `city` VARCHAR(191) NOT NULL,
    `state` VARCHAR(191) NOT NULL,
    `complement` VARCHAR(191) NULL,
    `reference` VARCHAR(191) NULL,
    `deliveryZoneId` VARCHAR(191) NULL,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `archivedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CustomerAddress_customerId_archivedAt_idx`(`customerId`, `archivedAt`),
    INDEX `CustomerAddress_deliveryZoneId_idx`(`deliveryZoneId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DeliveryZone` (
    `id` VARCHAR(191) NOT NULL,
    `neighborhood` VARCHAR(191) NOT NULL,
    `normalizedNeighborhood` VARCHAR(191) NOT NULL,
    `city` VARCHAR(191) NOT NULL,
    `normalizedCity` VARCHAR(191) NOT NULL,
    `state` VARCHAR(191) NOT NULL,
    `deliveryFeeCents` INTEGER NULL,
    `minimumOrderCents` INTEGER NULL,
    `freeDeliveryThresholdCents` INTEGER NULL,
    `estimatedMinutes` INTEGER NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `legacyRegionId` VARCHAR(191) NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `DeliveryZone_enabled_normalizedCity_normalizedNeighborhood_idx`(`enabled`, `normalizedCity`, `normalizedNeighborhood`),
    INDEX `DeliveryZone_legacyRegionId_idx`(`legacyRegionId`),
    UNIQUE INDEX `DeliveryZone_location_key`(`normalizedNeighborhood`, `normalizedCity`, `state`),
    PRIMARY KEY (`id`),
    CONSTRAINT `DeliveryZone_money_check` CHECK ((`deliveryFeeCents` IS NULL OR `deliveryFeeCents` >= 0) AND (`minimumOrderCents` IS NULL OR `minimumOrderCents` >= 0) AND (`freeDeliveryThresholdCents` IS NULL OR `freeDeliveryThresholdCents` >= 0)),
    CONSTRAINT `DeliveryZone_estimate_check` CHECK (`estimatedMinutes` IS NULL OR `estimatedMinutes` > 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StoreSettings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'store',
    `timezone` VARCHAR(191) NOT NULL DEFAULT 'America/Recife',
    `estimatedPreparationMinutes` INTEGER NULL,
    `estimatedDeliveryMinutes` INTEGER NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `StoreSettings_singleton_check` CHECK (`id` = 'store')
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BusinessHours` (
    `id` VARCHAR(191) NOT NULL,
    `dayOfWeek` INTEGER NOT NULL,
    `openingMinute` INTEGER NOT NULL,
    `closingMinute` INTEGER NOT NULL,
    `endsNextDay` BOOLEAN NOT NULL DEFAULT false,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `BusinessHours_dayOfWeek_enabled_openingMinute_idx`(`dayOfWeek`, `enabled`, `openingMinute`),
    PRIMARY KEY (`id`),
    CONSTRAINT `BusinessHours_range_check` CHECK (`dayOfWeek` BETWEEN 1 AND 7 AND `openingMinute` BETWEEN 0 AND 1439 AND `closingMinute` BETWEEN 0 AND 1439),
    CONSTRAINT `BusinessHours_duration_check` CHECK ((`endsNextDay` = true AND `closingMinute` <= `openingMinute`) OR (`endsNextDay` = false AND `closingMinute` > `openingMinute`))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SpecialBusinessHours` (
    `id` VARCHAR(191) NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `openingMinute` INTEGER NULL,
    `closingMinute` INTEGER NULL,
    `endsNextDay` BOOLEAN NOT NULL DEFAULT false,
    `closed` BOOLEAN NOT NULL DEFAULT false,
    `description` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `SpecialBusinessHours_date_openingMinute_idx`(`date`, `openingMinute`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationSettings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'store',
    `automaticAcceptanceEnabled` BOOLEAN NOT NULL DEFAULT false,
    `automaticPrintingEnabled` BOOLEAN NOT NULL DEFAULT false,
    `orderLimitEnabled` BOOLEAN NOT NULL DEFAULT false,
    `maxConcurrentOrders` INTEGER NULL,
    `overflowPolicy` VARCHAR(191) NULL,
    `delayAlertMinutes` INTEGER NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`),
    CONSTRAINT `AutomationSettings_singleton_check` CHECK (`id` = 'store'),
    CONSTRAINT `AutomationSettings_capacity_check` CHECK (`maxConcurrentOrders` IS NULL OR `maxConcurrentOrders` > 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StorePause` (
    `id` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(191) NOT NULL,
    `publicMessage` TEXT NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `scheduledEndAt` DATETIME(3) NULL,
    `endedAt` DATETIME(3) NULL,
    `createdByAdminId` VARCHAR(191) NULL,
    `endedByAdminId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StorePause_endedAt_scheduledEndAt_startedAt_idx`(`endedAt`, `scheduledEndAt`, `startedAt`),
    INDEX `StorePause_createdByAdminId_idx`(`createdByAdminId`),
    INDEX `StorePause_endedByAdminId_idx`(`endedByAdminId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PrintAgent` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `deviceIdentifier` VARCHAR(191) NULL,
    `credentialHash` VARCHAR(191) NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `lastHeartbeatAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `version` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PrintAgent_deviceIdentifier_key`(`deviceIdentifier`),
    INDEX `PrintAgent_lastHeartbeatAt_idx`(`lastHeartbeatAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Printer` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `printAgentId` VARCHAR(191) NULL,
    `connectionType` VARCHAR(191) NOT NULL DEFAULT 'SIMULATOR',
    `paperWidth` INTEGER NOT NULL DEFAULT 80,
    `destination` VARCHAR(191) NOT NULL DEFAULT 'GENERAL',
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `autoCut` BOOLEAN NOT NULL DEFAULT false,
    `copies` INTEGER NOT NULL DEFAULT 1,
    `configuration` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Printer_printAgentId_enabled_idx`(`printAgentId`, `enabled`),
    PRIMARY KEY (`id`),
    CONSTRAINT `Printer_paper_check` CHECK (`paperWidth` IN (58, 80)),
    CONSTRAINT `Printer_copies_check` CHECK (`copies` BETWEEN 1 AND 5)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PrintJob` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` INTEGER NOT NULL,
    `orderEventId` VARCHAR(191) NULL,
    `printerId` VARCHAR(191) NOT NULL,
    `documentType` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `deduplicationKey` VARCHAR(191) NOT NULL,
    `payload` JSON NOT NULL,
    `templateVersion` INTEGER NOT NULL DEFAULT 1,
    `copySequence` INTEGER NOT NULL DEFAULT 1,
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `availableAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `claimedAt` DATETIME(3) NULL,
    `claimedByAgentId` VARCHAR(191) NULL,
    `leaseTokenHash` VARCHAR(191) NULL,
    `leaseExpiresAt` DATETIME(3) NULL,
    `dispatchedAt` DATETIME(3) NULL,
    `confirmedAt` DATETIME(3) NULL,
    `lastError` TEXT NULL,
    `reprintOfId` VARCHAR(191) NULL,
    `requestedByAdminId` VARCHAR(191) NULL,
    `reprintReason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PrintJob_deduplicationKey_key`(`deduplicationKey`),
    INDEX `PrintJob_status_availableAt_createdAt_idx`(`status`, `availableAt`, `createdAt`),
    INDEX `PrintJob_leaseExpiresAt_status_idx`(`leaseExpiresAt`, `status`),
    INDEX `PrintJob_printerId_status_idx`(`printerId`, `status`),
    INDEX `PrintJob_orderId_createdAt_idx`(`orderId`, `createdAt`),
    INDEX `PrintJob_orderEventId_idx`(`orderEventId`),
    INDEX `PrintJob_claimedByAgentId_idx`(`claimedByAgentId`),
    INDEX `PrintJob_requestedByAdminId_idx`(`requestedByAdminId`),
    INDEX `PrintJob_reprintOfId_idx`(`reprintOfId`),
    PRIMARY KEY (`id`),
    CONSTRAINT `PrintJob_counters_check` CHECK (`attemptCount` >= 0 AND `copySequence` >= 1 AND `templateVersion` >= 1)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PrintJobAttempt` (
    `id` VARCHAR(191) NOT NULL,
    `printJobId` VARCHAR(191) NOT NULL,
    `printAgentId` VARCHAR(191) NULL,
    `attemptNumber` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `finishedAt` DATETIME(3) NULL,
    `errorCode` VARCHAR(191) NULL,
    `errorMessage` TEXT NULL,

    INDEX `PrintJobAttempt_printAgentId_startedAt_idx`(`printAgentId`, `startedAt`),
    UNIQUE INDEX `PrintJobAttempt_printJobId_attemptNumber_key`(`printJobId`, `attemptNumber`),
    PRIMARY KEY (`id`),
    CONSTRAINT `PrintJobAttempt_number_check` CHECK (`attemptNumber` > 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Product_categoryId_idx` ON `Product`(`categoryId`);

-- CreateIndex
CREATE INDEX `Variant_productId_idx` ON `Variant`(`productId`);

-- CreateIndex
CREATE INDEX `Admin_roleId_enabled_idx` ON `Admin`(`roleId`, `enabled`);

-- CreateIndex
CREATE INDEX `Session_adminId_idx` ON `Session`(`adminId`);

-- CreateIndex
CREATE INDEX `Session_expiresAt_idx` ON `Session`(`expiresAt`);

-- CreateIndex
CREATE INDEX `Order_status_createdAt_id_idx` ON `Order`(`status`, `createdAt`, `id`);

-- CreateIndex
CREATE INDEX `Order_source_createdAt_id_idx` ON `Order`(`source`, `createdAt`, `id`);

-- CreateIndex
CREATE INDEX `Order_createdByAdminId_createdAt_idx` ON `Order`(`createdByAdminId`, `createdAt`);

-- CreateIndex
CREATE INDEX `Order_customerId_id_idx` ON `Order`(`customerId`, `id`);

-- CreateIndex
CREATE INDEX `Order_deliveryZoneId_idx` ON `Order`(`deliveryZoneId`);

-- CreateIndex
CREATE INDEX `Order_completedAt_id_idx` ON `Order`(`completedAt`, `id`);

-- CreateIndex
CREATE INDEX `Order_cancelledAt_id_idx` ON `Order`(`cancelledAt`, `id`);

-- CreateIndex
CREATE INDEX `OrderItem_orderId_idx` ON `OrderItem`(`orderId`);

-- CreateIndex
CREATE INDEX `OrderEvent_orderId_createdAt_id_idx` ON `OrderEvent`(`orderId`, `createdAt`, `id`);

-- CreateIndex
CREATE INDEX `OrderEvent_actorAdminId_createdAt_idx` ON `OrderEvent`(`actorAdminId`, `createdAt`);

-- CreateIndex
CREATE UNIQUE INDEX `OrderEvent_orderId_orderVersion_key` ON `OrderEvent`(`orderId`, `orderVersion`);

-- CreateIndex
CREATE INDEX `RateLimit_expiresAt_idx` ON `RateLimit`(`expiresAt`);

-- AddForeignKey
ALTER TABLE `Admin` ADD CONSTRAINT `Admin_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_createdByAdminId_fkey` FOREIGN KEY (`createdByAdminId`) REFERENCES `Admin`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_deliveryZoneId_fkey` FOREIGN KEY (`deliveryZoneId`) REFERENCES `DeliveryZone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderEvent` ADD CONSTRAINT `OrderEvent_actorAdminId_fkey` FOREIGN KEY (`actorAdminId`) REFERENCES `Admin`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RolePermission` ADD CONSTRAINT `RolePermission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RolePermission` ADD CONSTRAINT `RolePermission_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `Permission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Customer` ADD CONSTRAINT `Customer_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `CustomerAccount`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerAddress` ADD CONSTRAINT `CustomerAddress_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerAddress` ADD CONSTRAINT `CustomerAddress_deliveryZoneId_fkey` FOREIGN KEY (`deliveryZoneId`) REFERENCES `DeliveryZone`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorePause` ADD CONSTRAINT `StorePause_createdByAdminId_fkey` FOREIGN KEY (`createdByAdminId`) REFERENCES `Admin`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StorePause` ADD CONSTRAINT `StorePause_endedByAdminId_fkey` FOREIGN KEY (`endedByAdminId`) REFERENCES `Admin`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Printer` ADD CONSTRAINT `Printer_printAgentId_fkey` FOREIGN KEY (`printAgentId`) REFERENCES `PrintAgent`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJob` ADD CONSTRAINT `PrintJob_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJob` ADD CONSTRAINT `PrintJob_orderEventId_fkey` FOREIGN KEY (`orderEventId`) REFERENCES `OrderEvent`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJob` ADD CONSTRAINT `PrintJob_printerId_fkey` FOREIGN KEY (`printerId`) REFERENCES `Printer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJob` ADD CONSTRAINT `PrintJob_claimedByAgentId_fkey` FOREIGN KEY (`claimedByAgentId`) REFERENCES `PrintAgent`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJob` ADD CONSTRAINT `PrintJob_reprintOfId_fkey` FOREIGN KEY (`reprintOfId`) REFERENCES `PrintJob`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `PrintJob` ADD CONSTRAINT `PrintJob_requestedByAdminId_fkey` FOREIGN KEY (`requestedByAdminId`) REFERENCES `Admin`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJobAttempt` ADD CONSTRAINT `PrintJobAttempt_printJobId_fkey` FOREIGN KEY (`printJobId`) REFERENCES `PrintJob`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PrintJobAttempt` ADD CONSTRAINT `PrintJobAttempt_printAgentId_fkey` FOREIGN KEY (`printAgentId`) REFERENCES `PrintAgent`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Order` ADD CONSTRAINT `Order_tenderedCents_check` CHECK (`tenderedCents` IS NULL OR `tenderedCents` >= 0);
ALTER TABLE `Order` ADD CONSTRAINT `Order_changeCents_check` CHECK (`changeCents` IS NULL OR `changeCents` >= 0);
