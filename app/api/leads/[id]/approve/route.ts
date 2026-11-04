export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    const owned = await prisma.lead.findFirst({ where: { id: leadId, ...leadScope(user) }, select: { id: true } })
    if (!owned) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
    await prisma.lead.update({ where: { id: leadId }, data: { status: 'approved' } })
    await prisma.leadEvent.create({
      data: { leadId, eventType: 'approved', description: 'Lead aprovado para contato' },
    })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao aprovar lead' }, { status: 500 })
  }
}
