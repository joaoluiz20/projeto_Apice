export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { checkRateLimit } from '@/lib/rate-limit'
import { getUserPlan } from '@/lib/plans'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  // Envio por WhatsApp não está disponível no plano Free.
  if (!user.isAdmin) {
    const plan = await getUserPlan(user.id)
    if (!plan.canWhatsapp) {
      return NextResponse.json(
        {
          error: 'O envio por WhatsApp está disponível a partir do plano Básico. Faça upgrade para liberar.',
          code: 'plan_limit',
        },
        { status: 403 },
      )
    }

    // A notificação dispara o webhook de WhatsApp: 20 por usuário por hora (evita spam).
    const rl = checkRateLimit(`notify:${user.id}`, 20, 60 * 60 * 1000)
    if (!rl.allowed) {
      const minutos = Math.ceil(rl.retryAfterSec / 60)
      return NextResponse.json(
        { error: `Limite de 20 notificações por hora atingido. Tente novamente em ${minutos} min.` },
        { status: 429 },
      )
    }
  }

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, ...leadScope(user) },
      include: {
        content: { take: 1, orderBy: { generatedAt: 'desc' } },
        analyses: { take: 1, orderBy: { analyzedAt: 'desc' } },
      },
    })
    if (!lead) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })

    const content = lead.content?.[0]
    const analysis = lead.analyses?.[0]
    const opportunities = (analysis?.opportunities as string[] ?? []).slice(0, 3)
    const services = (content?.servicesRecommended as any[] ?? []).slice(0, 3)

    const baseUrl = process.env.NEXTAUTH_URL ?? 'http://localhost:3000'
    const leadUrl = `${baseUrl}/leads/${leadId}`

    const message = `🎯 *PROJETO APICE — Novo Lead*
━━━━━━━━━━━━━━━━━━━━
🏢 *${lead.name}*
📍 ${lead.city ?? ''}/${lead.state ?? ''}
🔖 ${lead.category ?? 'N/A'}
⭐ Score: ${lead.score}/100

📊 *Oportunidades identificadas:*
${opportunities.map((o: any) => `• ${o}`).join('\n')}

💡 *Serviços recomendados:*
${services.map((s: any) => `• ${s?.service ?? s}`).join('\n')}

🔗 Ver relatório completo:
${leadUrl}

✅ Aprovar | ❌ Rejeitar`

    // Try webhook first
    const webhookUrl = await prisma.setting.findUnique({ where: { key: 'whatsapp_webhook_url' } })
    const webhookToken = await prisma.setting.findUnique({ where: { key: 'whatsapp_webhook_token' } })
    const destNumber = await prisma.setting.findUnique({ where: { key: 'whatsapp_dest_number' } })

    let notifyMethod = 'wa_link'
    let waLink = ''

    if (webhookUrl?.value) {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' }
        if (webhookToken?.value) headers['Authorization'] = `Bearer ${webhookToken.value}`

        const res = await fetch(webhookUrl.value, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            phone: destNumber?.value ?? '',
            message,
            leadId,
            leadUrl,
          }),
          signal: AbortSignal.timeout(10000),
        })
        if (res.ok) {
          notifyMethod = 'webhook'
        }
      } catch {
        // Fallback to wa.me link
      }
    }

    // Generate wa.me link as fallback
    const phone = (destNumber?.value ?? '').replace(/\D/g, '')
    waLink = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`

    await prisma.lead.update({ where: { id: leadId }, data: { status: 'notified' } })
    await prisma.leadEvent.create({
      data: {
        leadId,
        eventType: 'notified',
        description: `Notificação enviada via ${notifyMethod}`,
      },
    })

    return NextResponse.json({ success: true, method: notifyMethod, waLink, message })
  } catch (error: any) {
    console.error('Notify error:', error)
    return NextResponse.json({ error: 'Erro ao notificar' }, { status: 500 })
  }
}
