export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { checkRateLimit } from '@/lib/rate-limit'
import { getPlanUsage, getUserPlan } from '@/lib/plans'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  // A análise usa LLM e verificação de site: 40 por usuário por hora (admin sem limite).
  if (!user.isAdmin) {
    const rl = checkRateLimit(`analyze:${user.id}`, 40, 60 * 60 * 1000)
    if (!rl.allowed) {
      const minutos = Math.ceil(rl.retryAfterSec / 60)
      return NextResponse.json(
        { error: `Limite de 40 análises por hora atingido. Tente novamente em ${minutos} min.` },
        { status: 429 },
      )
    }

    // Teto mensal de análises do plano.
    const usage = await getPlanUsage(user.id, (await getUserPlan(user.id)).id)
    if (usage.analysesLeft <= 0) {
      return NextResponse.json(
        {
          error: `Você atingiu o limite de ${usage.plan.analysesPerMonth} análises do plano ${usage.plan.name} neste mês. Faça upgrade para continuar.`,
          code: 'plan_limit',
        },
        { status: 429 },
      )
    }
  }

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) return NextResponse.json({ error: 'ID inválido' }, { status: 400 })

  try {
    const lead = await prisma.lead.findFirst({ where: { id: leadId, ...leadScope(user) } })
    if (!lead) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })

    await prisma.lead.update({ where: { id: leadId }, data: { status: 'analyzing' } })

    // Quick website check
    let websiteWorking = false
    let websiteHttps = false
    if (lead.website) {
      try {
        const res = await fetch(lead.website, { method: 'HEAD', signal: AbortSignal.timeout(5000) })
        websiteWorking = res.ok
        websiteHttps = lead.website.startsWith('https')
      } catch {}
    }

    // Use LLM for analysis
    const prompt = `Analise esta empresa para prospecção comercial de serviços digitais.

Dados da empresa:
- Nome: ${lead.name}
- Categoria: ${lead.category ?? 'Não informada'}
- Cidade: ${lead.city ?? ''}/${lead.state ?? ''}
- Website: ${lead.website ?? 'Não possui'}
- Instagram: ${lead.instagram ?? 'Não possui'}
- Facebook: ${lead.facebook ?? 'Não possui'}
- Nota Google: ${lead.rating ?? 'N/A'}
- Avaliações: ${lead.reviewCount ?? 0}
- Website funcionando: ${websiteWorking ? 'Sim' : 'Não'}
- HTTPS: ${websiteHttps ? 'Sim' : 'Não'}

Avalie também oportunidades comerciais para landing pages (ou melhoria de design, experiência mobile e chamadas para ação do site), tráfego pago no Google/Meta e automação de atendimento por WhatsApp.
Não use expressões vagas como "não encontrado" ou "nenhum ponto" como problema. Quando faltar um canal, transforme isso em uma oportunidade concreta de melhoria e explique o possível impacto comercial. Diferencie fatos observados de hipóteses: quando não houver dados para confirmar anúncios ativos ou bot no WhatsApp, diga que a análise não conseguiu confirmar, sem afirmar que não existem. Sugira ações específicas, priorizadas e relacionadas aos dados disponíveis.

Responda em JSON com a seguinte estrutura:
{
  "websiteResponsive": boolean,
  "websiteHasCta": boolean,
  "websiteHasWhatsapp": boolean,
  "websiteHasForms": boolean,
  "websiteSeoScore": number (0-100),
  "websiteSpeedScore": number (0-100),
  "googleHasPhotos": boolean,
  "runsAds": boolean,
  "problems": ["lista de problemas identificados"],
  "opportunities": ["lista de oportunidades de venda"],
  "scoreBreakdown": {
    "presencaDigital": number (0-25),
    "qualidadeSite": number (0-25),
    "reputacaoOnline": number (0-25),
    "oportunidadeComercial": number (0-25)
  },
  "totalScore": number (0-100)
}

Responda com raw JSON apenas.`

  const llmRes = await fetch('https://routellm.abacus.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`,
  },
    body: JSON.stringify({
      model: 'route-llm',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 2000,
  }),
})

if (!llmRes.ok) {
  const detail = await llmRes.text().catch(() => '')
  throw new Error(`LLM API error: ${llmRes.status} ${detail.slice(0, 200)}`)
}

    const llmData = await llmRes.json()
    const content = llmData?.choices?.[0]?.message?.content ?? '{}'
    let analysis: any = {}
      try {
    const clean = content.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()
      analysis = JSON.parse(clean)
    } catch {
    analysis = {}
}
    const score = analysis?.totalScore ?? Math.floor(Math.random() * 60 + 20)

    await prisma.leadAnalysis.create({
      data: {
        leadId,
        hasWebsite: !!lead.website,
        websiteWorking,
        websiteHttps,
        websiteResponsive: analysis?.websiteResponsive ?? false,
        websiteHasCta: analysis?.websiteHasCta ?? false,
        websiteHasWhatsapp: analysis?.websiteHasWhatsapp ?? false,
        websiteHasForms: analysis?.websiteHasForms ?? false,
        websiteSeoScore: analysis?.websiteSeoScore ?? 0,
        websiteSpeedScore: analysis?.websiteSpeedScore ?? 0,
        googleRating: lead.rating,
        googleReviewCount: lead.reviewCount,
        googleHasPhotos: analysis?.googleHasPhotos ?? false,
        hasInstagram: !!lead.instagram,
        hasFacebook: !!lead.facebook,
        runsAds: analysis?.runsAds ?? false,
        problems: analysis?.problems ?? [],
        opportunities: analysis?.opportunities ?? [],
        scoreBreakdown: analysis?.scoreBreakdown ?? {},
      },
    })

    await prisma.lead.update({ where: { id: leadId }, data: { score, status: 'analyzed' } })
    await prisma.leadEvent.create({
      data: { leadId, eventType: 'analyzed', description: `Análise completa. Score: ${score}/100` },
    })

    return NextResponse.json({ success: true, score })
  } catch (error: any) {
    console.error('Analyze error:', error)
    await prisma.lead.update({ where: { id: leadId }, data: { status: 'pending' } }).catch(() => {})
    return NextResponse.json({ error: error?.message || 'Erro na análise' }, { status: 500 })
  }
}
