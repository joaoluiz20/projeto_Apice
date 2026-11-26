-- Plano de assinatura do usuário (free | basic | pro)
ALTER TABLE "User" ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'free';
ALTER TABLE "User" ADD COLUMN "planRenewsAt" TIMESTAMP(3);
