-- CreateTable
CREATE TABLE "PendingStatusNotification" (
    "id" TEXT NOT NULL,
    "lawyerId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "oldStatus" "ClientStatus" NOT NULL,
    "newStatus" "ClientStatus" NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PendingStatusNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PendingStatusNotification_clientId_key" ON "PendingStatusNotification"("clientId");

-- CreateIndex
CREATE INDEX "PendingStatusNotification_lawyerId_dueAt_idx" ON "PendingStatusNotification"("lawyerId", "dueAt");

-- AddForeignKey
ALTER TABLE "PendingStatusNotification" ADD CONSTRAINT "PendingStatusNotification_lawyerId_fkey" FOREIGN KEY ("lawyerId") REFERENCES "Lawyer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PendingStatusNotification" ADD CONSTRAINT "PendingStatusNotification_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
