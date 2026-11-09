export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'
import { getSessionUser } from '@/lib/authz'

const ADMIN_ONLY_KEYS = ['serpapi_key', 'whatsapp_webhook_url', 'whatsapp_webhook_token', 'whatsapp_dest_number']

// Chaves que existem no app; qualquer outra enviada é ignorada.
const ALLOWED_KEYS = [...ADMIN_ONLY_KEYS, 'profile_name', 'profile_company', 'profile_whatsapp', 'services']

const MAX_VALUE_LENGTH = 2000

export async function GET() {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const user = await getSessionUser()

  try {
    const settings = await prisma.setting.findMany()
    const map: Record<string, string> = {}
    for (const s of settings ?? []) {
      if (!user?.isAdmin && ADMIN_ONLY_KEYS.includes(s.key)) continue
      map[s.key] = s.value ?? ''
    }
    return NextResponse.json(map)
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao buscar configurações' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const user = await getSessionUser()

  try {
    const body = await request.json()
    const entries = Object.entries(body ?? {}).filter(
      ([key, value]) => ALLOWED_KEYS.includes(key) && typeof value === 'string' && value.length <= MAX_VALUE_LENGTH,
    )
    for (const [key, value] of entries) {
      if (!user?.isAdmin && ADMIN_ONLY_KEYS.includes(key)) continue
      await prisma.setting.upsert({
        where: { key },
        create: { key, value: String(value ?? '') },
        update: { value: String(value ?? '') },
      })
    }
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao salvar configurações' }, { status: 500 })
  }
}
