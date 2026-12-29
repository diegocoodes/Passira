-- CreateTable
CREATE TABLE "IntegrationConnection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "provider" TEXT NOT NULL DEFAULT 'CARDAPIO_WEB',
    "environment" TEXT NOT NULL,
    "localStoreKey" TEXT NOT NULL DEFAULT 'store',
    "clientId" TEXT NOT NULL,
    "externalApplicationId" TEXT,
    "externalStoreId" TEXT,
    "externalStoreName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DISCONNECTED',
    "scopes" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "connectedByAdminId" TEXT,
    "connectedAt" DATETIME,
    "disconnectedAt" DATETIME,
    "lastCheckedAt" DATETIME,
    "lastSuccessfulConnectionAt" DATETIME,
    "lastErrorCode" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "leaseOwner" TEXT,
    "leaseUntil" DATETIME,
    "nextRetryAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "IntegrationToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "encryptedAccessToken" TEXT NOT NULL,
    "encryptedRefreshToken" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "refreshedAt" DATETIME,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "IntegrationToken_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "IntegrationOAuthState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "connectionId" TEXT NOT NULL,
    "connectionVersion" INTEGER NOT NULL,
    "stateHash" TEXT NOT NULL,
    "encryptedCodeVerifier" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "sessionReference" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "redirectUri" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "consumedAt" DATETIME,
    "receiptHash" TEXT,
    "encryptedCallback" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IntegrationOAuthState_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "IntegrationConnection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationConnection_store_key" ON "IntegrationConnection"("provider", "environment", "localStoreKey");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationConnection_external_key" ON "IntegrationConnection"("provider", "environment", "externalStoreId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationToken_connectionId_key" ON "IntegrationToken"("connectionId");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOAuthState_stateHash_key" ON "IntegrationOAuthState"("stateHash");

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationOAuthState_receiptHash_key" ON "IntegrationOAuthState"("receiptHash");

-- CreateIndex
CREATE INDEX "IntegrationOAuthState_expiresAt_idx" ON "IntegrationOAuthState"("expiresAt");

-- CreateIndex
CREATE INDEX "IntegrationOAuthState_connectionId_consumedAt_idx" ON "IntegrationOAuthState"("connectionId", "consumedAt");
