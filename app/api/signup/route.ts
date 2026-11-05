export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateEmail } from '@/lib/email'
import { checkSignupCode } from '@/lib/email-code'
import bcrypt from 'bcryptjs'

export async function POST(request: NextRequest) {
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

    const code = String(body?.code ?? '').trim()
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: 'Informe o código de 6 dígitos enviado ao seu email' }, { status: 400 })
    }
    const check = await checkSignupCode(email, code)
    if (!check.ok) {
      const error =
        check.reason === 'expired'
          ? 'Código expirado. Peça um novo código.'
          : check.reason === 'too_many_attempts'
            ? 'Muitas tentativas. Peça um novo código.'
            : `Código incorreto. Restam ${check.attemptsLeft} tentativa(s).`
      return NextResponse.json({ error }, { status: 400 })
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
