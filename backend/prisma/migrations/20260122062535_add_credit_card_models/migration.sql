-- CreateTable
CREATE TABLE "public"."credit_card_configs" (
    "id" TEXT NOT NULL,
    "portalEnabled" BOOLEAN NOT NULL DEFAULT true,
    "portalUrl" TEXT NOT NULL,
    "fallbackUrl" TEXT,
    "maintenanceMessage" TEXT,
    "helpContacts" JSONB NOT NULL,
    "utmParams" JSONB,
    "allowDomains" TEXT[],
    "returnTo" TEXT,
    "interstitialConfirm" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "credit_card_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."credit_card_events" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "userId" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "credit_card_events_pkey" PRIMARY KEY ("id")
);
