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
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Assinatura</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight md:text-4xl">Planos</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Escolha o plano conforme o seu volume de prospecção. Os limites de leads e análises zeram todo mês.
        </p>
      </header>

      <PlanCards currentPlan={planId} leadsUsed={usage.leadsUsed} analysesUsed={usage.analysesUsed} />
    </div>
  )
}
