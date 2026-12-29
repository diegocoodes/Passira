-- CreateTable
CREATE TABLE `IntegrationConnection` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL DEFAULT 'CARDAPIO_WEB',
    `environment` VARCHAR(191) NOT NULL,
    `localStoreKey` VARCHAR(191) NOT NULL DEFAULT 'store',
    `clientId` VARCHAR(191) NOT NULL,
    `externalApplicationId` VARCHAR(191) NULL,
    `externalStoreId` VARCHAR(191) NULL,
    `externalStoreName` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DISCONNECTED',
    `scopes` JSON NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `connectedByAdminId` VARCHAR(191) NULL,
    `connectedAt` DATETIME(3) NULL,
    `disconnectedAt` DATETIME(3) NULL,
    `lastCheckedAt` DATETIME(3) NULL,
    `lastSuccessfulConnectionAt` DATETIME(3) NULL,
    `lastErrorCode` VARCHAR(191) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `leaseOwner` VARCHAR(191) NULL,
    `leaseUntil` DATETIME(3) NULL,
    `nextRetryAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `IntegrationConnection_store_key`(`provider`, `environment`, `localStoreKey`),
    UNIQUE INDEX `IntegrationConnection_external_key`(`provider`, `environment`, `externalStoreId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationToken` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `encryptedAccessToken` TEXT NOT NULL,
    `encryptedRefreshToken` TEXT NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `refreshedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `IntegrationToken_connectionId_key`(`connectionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IntegrationOAuthState` (
    `id` VARCHAR(191) NOT NULL,
    `connectionId` VARCHAR(191) NOT NULL,
    `connectionVersion` INTEGER NOT NULL,
    `stateHash` VARCHAR(191) NOT NULL,
    `encryptedCodeVerifier` TEXT NOT NULL,
    `adminId` VARCHAR(191) NOT NULL,
    `sessionReference` VARCHAR(191) NOT NULL,
    `environment` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `redirectUri` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `consumedAt` DATETIME(3) NULL,
    `receiptHash` VARCHAR(191) NULL,
    `encryptedCallback` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `IntegrationOAuthState_stateHash_key`(`stateHash`),
    UNIQUE INDEX `IntegrationOAuthState_receiptHash_key`(`receiptHash`),
    INDEX `IntegrationOAuthState_expiresAt_idx`(`expiresAt`),
    INDEX `IntegrationOAuthState_connectionId_consumedAt_idx`(`connectionId`, `consumedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `IntegrationToken` ADD CONSTRAINT `IntegrationToken_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IntegrationOAuthState` ADD CONSTRAINT `IntegrationOAuthState_connectionId_fkey` FOREIGN KEY (`connectionId`) REFERENCES `IntegrationConnection`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
