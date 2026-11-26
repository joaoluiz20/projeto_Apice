export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { isPlanId } from '@/lib/plans-config'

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
  const plan = body?.plan

  const hasRole = role !== undefined
  const hasPlan = plan !== undefined

  if (!hasRole && !hasPlan) {
    return NextResponse.json({ error: 'Informe o papel ou o plano' }, { status: 400 })
  }
  if (hasRole && (typeof role !== 'string' || !ROLES.includes(role))) {
    return NextResponse.json({ error: 'Papel inválido' }, { status: 400 })
  }
  if (hasPlan && !isPlanId(plan)) {
    return NextResponse.json({ error: 'Plano inválido' }, { status: 400 })
  }
  if (hasRole && id === user.id && role !== 'admin') {
    return NextResponse.json({ error: 'Você não pode remover o seu próprio acesso de administrador' }, { status: 400 })
  }

  try {
    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(hasRole ? { role } : {}),
        ...(hasPlan ? { plan } : {}),
      },
      select: { id: true, email: true, role: true, plan: true },
    })
    return NextResponse.json(updated)
  } catch (error: any) {
    if (error?.code === 'P2025') return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 })
    console.error('Admin user update error:', error)
    return NextResponse.json({ error: 'Erro ao alterar usuário' }, { status: 500 })
  }
}
