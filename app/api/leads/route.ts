export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  try {
    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const category = url.searchParams.get('category')
    const city = url.searchParams.get('city')
    const search = url.searchParams.get('search')
    const sortBy = url.searchParams.get('sortBy') || 'score'
    const sortDir = url.searchParams.get('sortDir') || 'desc'

    const where: any = leadScope(user)
    if (status && status !== 'all') where.status = status
    if (category) where.category = category
    if (city) where.city = { contains: city, mode: 'insensitive' }
    if (search) where.name = { contains: search, mode: 'insensitive' }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { [sortBy]: sortDir as 'asc' | 'desc' },
      include: {
        analyses: { take: 1, orderBy: { analyzedAt: 'desc' } },
        content: { take: 1, orderBy: { generatedAt: 'desc' } },
      },
    })

    return NextResponse.json(leads)
  } catch (error: any) {
    console.error('Leads list error:', error)
    return NextResponse.json({ error: 'Erro ao buscar leads' }, { status: 500 })
  }
}

// Remove leads em lote. Só remove IDs que o usuário enxerga (mesmo escopo da listagem).
export async function DELETE(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  try {
    const body = await request.json().catch(() => null)
    const ids = Array.isArray(body?.ids)
      ? body.ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isInteger(id) && id > 0)
      : []
    if (ids.length === 0) return NextResponse.json({ error: 'Nenhum lead informado' }, { status: 400 })
    if (ids.length > 5000) return NextResponse.json({ error: 'Limite de 5000 leads por vez' }, { status: 400 })

    const result = await prisma.lead.deleteMany({ where: { id: { in: ids }, ...leadScope(user) } })
    return NextResponse.json({ deleted: result.count })
  } catch (error: any) {
    console.error('Leads delete error:', error)
    return NextResponse.json({ error: 'Erro ao limpar leads' }, { status: 500 })
  }
}
