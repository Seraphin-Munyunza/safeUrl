-- CreateTable
CREATE TABLE "MessageAnalysis" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "messageText" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "riskLevel" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "tactics" TEXT[],
    "advice" TEXT[],
    "linkUrls" TEXT[],
    "flaggedLinkUrls" TEXT[],
    "unknownLinkUrls" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MessageAnalysis_userId_createdAt_idx" ON "MessageAnalysis"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "MessageAnalysis" ADD CONSTRAINT "MessageAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
