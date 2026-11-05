export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/authz'
import { prisma } from '@/lib/db'

const ROLES = ['admin', 'user']

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!user.isAdmin) return NextResponse.json({ error: 'Acesso restrito a administradores' }, { status: 403 })

  const { id } = await params
  const body = await request.json().catch(() => null)
  const role = body?.role

  if (typeof role !== 'string' || !ROLES.includes(role)) {
    return NextResponse.json({ error: 'Papel inválido' }, { status: 400 })
  }
  if (id === user.id && role !== 'admin') {
    return NextResponse.json({ error: 'Você não pode remover o seu próprio acesso de administrador' }, { status: 400 })
  }

  try {
    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, email: true, role: true },
    })
    return NextResponse.json(updated)
  } catch (error: any) {
    if (error?.code === 'P2025') return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    console.error('Admin role update error:', error)
    return NextResponse.json({ error: 'Erro ao alterar papel' }, { status: 500 })
  }
}
