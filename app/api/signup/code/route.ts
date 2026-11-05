export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { validateEmail } from '@/lib/email'
import { issueSignupCode, sendSignupCodeEmail } from '@/lib/email-code'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const email = String(body?.email ?? '').trim()

    const emailError = validateEmail(email)
    if (emailError) return NextResponse.json({ error: emailError }, { status: 400 })

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ error: 'Este email já está cadastrado' }, { status: 400 })
    }

    const issued = await issueSignupCode(email)
    if (!issued.ok) {
      return NextResponse.json(
        { error: `Aguarde ${issued.retryAfterSec}s para pedir um novo código` },
        { status: 429 }
      )
    }

    await sendSignupCodeEmail(email, issued.code)
    return NextResponse.json({ success: true, expiresInMinutes: 10 })
  } catch (error: any) {
    if (error?.message === 'EMAIL_NOT_CONFIGURED') {
      console.error('Signup code: RESEND_API_KEY ou EMAIL_FROM não configurado')
      return NextResponse.json(
        { error: 'Envio de email não configurado. Avise o administrador.' },
        { status: 503 }
      )
    }
    console.error('Signup code error:', error)
    return NextResponse.json({ error: 'Não foi possível enviar o código. Tente novamente.' }, { status: 500 })
  }
}
