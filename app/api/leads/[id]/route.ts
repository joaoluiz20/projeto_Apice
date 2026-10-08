export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        analyses: { orderBy: { analyzedAt: 'desc' } },
        content: { orderBy: { generatedAt: 'desc' } },
        notes: { orderBy: { createdAt: 'desc' } },
        events: { orderBy: { createdAt: 'desc' } },
      },
    })
    if (!lead) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
    return NextResponse.json(lead)
  } catch (error: any) {
    console.error('Lead detail error:', error)
    return NextResponse.json({ error: 'Erro ao buscar lead' }, { status: 500 })
  }
}
