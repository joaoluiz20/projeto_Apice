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
    const body = await request.json()
    const note = body?.note
    if (!note) return NextResponse.json({ error: 'Nota obrigatória' }, { status: 400 })

    const owned = await prisma.lead.findFirst({ where: { id: leadId, ...leadScope(user) }, select: { id: true } })
    if (!owned) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })

    const created = await prisma.leadNote.create({
      data: { leadId, note },
    })
    await prisma.leadEvent.create({
      data: { leadId, eventType: 'note_added', description: 'Nota adicionada' },
    })
    return NextResponse.json(created)
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao adicionar nota' }, { status: 500 })
  }
}
