export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/db'
import { validateEmail } from '@/lib/email'

// Primeiro acesso: enquanto não existir nenhum administrador, cria a conta admin.
export async function GET() {
  try {
    const admins = await prisma.user.count({ where: { role: 'admin' } })
    return NextResponse.json({ needsSetup: admins === 0 })
  } catch (error: any) {
    console.error('Setup status error:', error)
    return NextResponse.json({ error: 'Erro ao verificar configuração' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const email = String(body?.email ?? '').trim()
    const password = String(body?.password ?? '')
    const name = String(body?.name ?? '').trim() || 'Administrador'

    if (!email || !password) {
      return NextResponse.json({ error: 'Email e senha são obrigatórios' }, { status: 400 })
    }
    const emailError = validateEmail(email)
    if (emailError) {
      return NextResponse.json({ error: emailError }, { status: 400 })
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'A senha precisa ter pelo menos 8 caracteres' }, { status: 400 })
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const admins = await tx.user.count({ where: { role: 'admin' } })
        if (admins > 0) {
          return { status: 403, error: 'Já existe um administrador. Entre com a sua conta.' }
        }

        const existing = await tx.user.findUnique({ where: { email } })
        if (existing) {
          // Conta já cadastrada: só vira administrador quem provar a senha dela.
          const valid = existing.password ? await bcrypt.compare(password, existing.password) : false
          if (!valid) {
            return {
              status: 400,
              error: 'Este email já está cadastrado. Informe a senha atual dessa conta para torná-la administradora.',
            }
          }
          await tx.user.update({ where: { id: existing.id }, data: { role: 'admin' } })
          return { status: 200, promoted: true }
        }

        const hashed = await bcrypt.hash(password, 12)
        await tx.user.create({ data: { email, name, password: hashed, role: 'admin' } })
        return { status: 200, promoted: false }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (result.status !== 200) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json({ success: true, promoted: result.promoted })
  } catch (error: any) {
    console.error('Setup error:', error)
    return NextResponse.json({ error: 'Não foi possível criar o administrador. Tente novamente.' }, { status: 500 })
  }
}
