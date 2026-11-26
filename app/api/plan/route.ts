export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { getPlanUsage } from '@/lib/plans'

// Plano atual do usuário e quanto ele já usou no mês.
export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { plan: true, planRenewsAt: true },
    })
    const usage = await getPlanUsage(user.id, dbUser?.plan ?? 'free')
    return NextResponse.json({
      plan: usage.plan,
      planRenewsAt: dbUser?.planRenewsAt ?? null,
      leadsUsed: usage.leadsUsed,
      analysesUsed: usage.analysesUsed,
      leadsLeft: usage.leadsLeft,
      analysesLeft: usage.analysesLeft,
      isAdmin: user.isAdmin,
    })
  } catch (error: any) {
    console.error('Plan usage error:', error)
    return NextResponse.json({ error: 'Erro ao buscar plano' }, { status: 500 })
  }
}
