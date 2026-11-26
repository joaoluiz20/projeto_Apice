export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { getPlanUsage, isPlanId } from '@/lib/plans'
import { PlanCards } from './_components/plan-cards'

export default async function PlansPage() {
  const user = await getSessionUser()
  if (!user) return redirect('/login')

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { plan: true } })
  const storedPlan = dbUser?.plan
  const planId = isPlanId(storedPlan) ? storedPlan : 'free'
  const usage = await getPlanUsage(user.id, planId)

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">Planos</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Escolha o plano conforme o seu volume de prospecção. Leads e análises zeram no primeiro dia de cada mês.
        </p>
      </header>

      <PlanCards currentPlan={planId} leadsUsed={usage.leadsUsed} analysesUsed={usage.analysesUsed} />
    </div>
  )
}
