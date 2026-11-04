export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const scope = leadScope(user)

  try {
    const [total, approved, pending, rejected, analyzed, leads] = await Promise.all([
      prisma.lead.count({ where: scope }),
      prisma.lead.count({ where: { ...scope, status: 'approved' } }),
      prisma.lead.count({ where: { ...scope, status: 'pending' } }),
      prisma.lead.count({ where: { ...scope, status: 'rejected' } }),
      prisma.lead.count({ where: { ...scope, status: 'analyzed' } }),
      prisma.lead.findMany({
        where: scope,
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, name: true, category: true, city: true, state: true, score: true, status: true, createdAt: true },
      }),
    ])

    const avgScore = await prisma.lead.aggregate({ where: scope, _avg: { score: true } })

    // Status distribution for chart
    const statusData = [
      { name: 'Pendentes', value: pending, color: '#EAB308' },
      { name: 'Analisados', value: analyzed, color: '#3B82F6' },
      { name: 'Aprovados', value: approved, color: '#22C55E' },
      { name: 'Rejeitados', value: rejected, color: '#EF4444' },
    ]

    return NextResponse.json({
      total,
      approved,
      pending,
      rejected,
      analyzed,
      avgScore: Math.round(avgScore?._avg?.score ?? 0),
      recentLeads: leads,
      statusData,
    })
  } catch (error: any) {
    console.error('Dashboard stats error:', error)
    return NextResponse.json({ error: 'Erro ao buscar estatísticas' }, { status: 500 })
  }
}
