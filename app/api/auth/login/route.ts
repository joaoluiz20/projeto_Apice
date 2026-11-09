export const dynamic = 'force-dynamic'

import { signIn } from '@/auth'
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  // Proteção contra força bruta: 8 tentativas por IP a cada 10 minutos.
  const rl = checkRateLimit(`login:${getClientIp(request)}`, 8, 10 * 60 * 1000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Muitas tentativas de login. Tente novamente em alguns minutos.' },
      { status: 429 },
    )
  }

  try {
    const body = await request.json()
    const { email, password } = body ?? {}
    if (!email || !password) {
      return NextResponse.json({ error: 'Email e senha são obrigatórios' }, { status: 400 })
    }
    const result = await signIn('credentials', {
      email,
      password,
      redirect: false,
    })
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: 'Email ou senha inválidos' }, { status: 401 })
  }
}
