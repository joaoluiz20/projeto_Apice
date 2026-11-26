import { prisma } from '@/lib/db'
import { getPlan, type Plan } from '@/lib/plans-config'

export { PLANS, getPlan, isPlanId } from '@/lib/plans-config'
export type { Plan, PlanId } from '@/lib/plans-config'

// Início do mês corrente (contadores de leads/análises zeram todo mês).
export function startOfMonth(): Date {
  const d = new Date()
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d
}

export type PlanUsage = {
  plan: Plan
  leadsUsed: number
  analysesUsed: number
  leadsLeft: number
  analysesLeft: number
}

// Uso do mês corrente para o usuário (leads criados e análises geradas).
export async function getPlanUsage(userId: string, planId: string): Promise<PlanUsage> {
  const plan = getPlan(planId)
  const since = startOfMonth()
  const [leadsUsed, analysesUsed] = await Promise.all([
    prisma.lead.count({ where: { userId, createdAt: { gte: since } } }),
    prisma.leadAnalysis.count({ where: { analyzedAt: { gte: since }, lead: { userId } } }),
  ])
  return {
    plan,
    leadsUsed,
    analysesUsed,
    leadsLeft: Math.max(0, plan.leadsPerMonth - leadsUsed),
    analysesLeft: Math.max(0, plan.analysesPerMonth - analysesUsed),
  }
}

// Plano do usuário direto do banco (a sessão pode estar desatualizada).
export async function getUserPlan(userId: string): Promise<Plan> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } })
  return getPlan(user?.plan)
}
