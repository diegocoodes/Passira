ALTER TABLE "AutomationSettings" ADD COLUMN "acceptPendingPayment" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "AutomationSettings" ADD COLUMN "manualCpfRequired" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AutomationSettings" ADD COLUMN "manualCashEnabled" BOOLEAN NOT NULL DEFAULT true;
