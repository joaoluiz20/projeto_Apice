export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateEmail } from '@/lib/email'
import bcrypt from 'bcryptjs'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  // Evita criação de contas em massa: 5 cadastros por IP por hora.
  const rl = checkRateLimit(`signup:${getClientIp(request)}`, 5, 60 * 60 * 1000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitos cadastros deste endereço. Tente novamente mais tarde.' },
      { status: 429 },
    )
  }

  try {
    const body = await request.json()
    const { password, name } = body ?? {}
    if (!body?.email || !password) {
      return NextResponse.json({ error: 'Email e senha são obrigatórios' }, { status: 400 })
    }
    const emailError = validateEmail(body.email)
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 })
    }
    const email = String(body.email).trim()
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ error: 'Este email já está cadastrado' }, { status: 400 })
    }

    const hashedPassword = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({
      data: { email, password: hashedPassword, name: name || 'Usuário' },
    })
    return NextResponse.json({ success: true, userId: user.id })
  } catch (error: any) {
    console.error('Signup error:', error)
    return NextResponse.json({ error: 'Erro ao criar conta' }, { status: 500 })
  }
}
