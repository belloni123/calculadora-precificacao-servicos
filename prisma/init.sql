PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS "Tenant" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "document" TEXT,
  "phone" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "accessStartsAt" DATETIME,
  "accessEndsAt" DATETIME,
  "kiwifyCustomerId" TEXT,
  "kiwifySubscriptionId" TEXT,
  "lastKiwifyEventAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT,
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "cpf" TEXT,
  "phone" TEXT,
  "passwordHash" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'USER',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
  "preferredTheme" TEXT NOT NULL DEFAULT 'light',
  "tutorialPromptSeenAt" DATETIME,
  "lastLoginAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "User_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "StockItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tenantId" TEXT NOT NULL,
  "sku" TEXT,
  "name" TEXT NOT NULL,
  "purchaseUnit" TEXT NOT NULL,
  "packageQuantity" REAL NOT NULL,
  "packagePrice" REAL NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "StockItem_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ServiceQuote" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "clientName" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "quoteDate" DATETIME NOT NULL,
  "imageData" TEXT,
  "margin" REAL NOT NULL,
  "variablePct" REAL NOT NULL,
  "totalCost" REAL NOT NULL,
  "grossPrice" REAL NOT NULL DEFAULT 0,
  "discountType" TEXT NOT NULL DEFAULT 'NONE',
  "discountValue" REAL NOT NULL DEFAULT 0,
  "discountAmount" REAL NOT NULL DEFAULT 0,
  "variableAmount" REAL NOT NULL,
  "profit" REAL NOT NULL,
  "finalPrice" REAL NOT NULL,
  "targetPrice" REAL,
  "variablesJson" TEXT NOT NULL,
  "costsJson" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ServiceQuote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "AppSetting" (
  "key" TEXT NOT NULL PRIMARY KEY,
  "value" TEXT NOT NULL,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS "PasswordResetToken" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" DATETIME NOT NULL,
  "usedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "WebhookEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "eventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "orderId" TEXT,
  "customerEmail" TEXT,
  "status" TEXT NOT NULL DEFAULT 'RECEIVED',
  "payload" TEXT NOT NULL,
  "error" TEXT,
  "processedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "IntegrationApiKey" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "prefix" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "scopes" TEXT NOT NULL DEFAULT 'customers:read,customers:write',
  "active" BOOLEAN NOT NULL DEFAULT true,
  "lastUsedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "Tenant_email_key" ON "Tenant"("email");
CREATE INDEX IF NOT EXISTS "Tenant_status_idx" ON "Tenant"("status");
CREATE INDEX IF NOT EXISTS "Tenant_accessEndsAt_idx" ON "Tenant"("accessEndsAt");
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");
CREATE INDEX IF NOT EXISTS "User_tenantId_idx" ON "User"("tenantId");
CREATE INDEX IF NOT EXISTS "User_role_idx" ON "User"("role");
CREATE INDEX IF NOT EXISTS "User_status_idx" ON "User"("status");
CREATE INDEX IF NOT EXISTS "User_lastLoginAt_idx" ON "User"("lastLoginAt");
CREATE INDEX IF NOT EXISTS "StockItem_tenantId_idx" ON "StockItem"("tenantId");
CREATE INDEX IF NOT EXISTS "ServiceQuote_userId_quoteDate_idx" ON "ServiceQuote"("userId", "quoteDate");
CREATE INDEX IF NOT EXISTS "ServiceQuote_userId_updatedAt_idx" ON "ServiceQuote"("userId", "updatedAt");
CREATE UNIQUE INDEX IF NOT EXISTS "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX IF NOT EXISTS "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");
CREATE INDEX IF NOT EXISTS "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");
CREATE UNIQUE INDEX IF NOT EXISTS "WebhookEvent_eventId_key" ON "WebhookEvent"("eventId");
CREATE INDEX IF NOT EXISTS "WebhookEvent_eventType_idx" ON "WebhookEvent"("eventType");
CREATE INDEX IF NOT EXISTS "WebhookEvent_customerEmail_idx" ON "WebhookEvent"("customerEmail");
CREATE INDEX IF NOT EXISTS "WebhookEvent_createdAt_idx" ON "WebhookEvent"("createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "IntegrationApiKey_tokenHash_key" ON "IntegrationApiKey"("tokenHash");
CREATE INDEX IF NOT EXISTS "IntegrationApiKey_prefix_idx" ON "IntegrationApiKey"("prefix");
CREATE INDEX IF NOT EXISTS "IntegrationApiKey_active_idx" ON "IntegrationApiKey"("active");
