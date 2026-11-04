export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { buildReportPdf, ReportBlock } from '@/lib/report-pdf'

const AGENCY_NAME = 'Bastidores' // troque pelo nome da sua agência

const yn = (v: unknown) => (v ? 'Sim' : 'Não')
const txt = (v: unknown, fallback = 'Não informado') => (v === null || v === undefined || v === '' ? fallback : String(v))
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((i) => String(i)) : [])

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser()
  if (!user) return new NextResponse('Não autorizado', { status: 401 })

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) return new NextResponse('ID inválido', { status: 400 })

  const lead = await prisma.lead.findFirst({
    where: { id: leadId, ...leadScope(user) },
    include: {
      analyses: { take: 1, orderBy: { analyzedAt: 'desc' } },
      content: { take: 1, orderBy: { generatedAt: 'desc' } },
    },
  })
  if (!lead) return new NextResponse('Lead não encontrado', { status: 404 })

  const a: any = lead.analyses?.[0] ?? null
  const c: any = lead.content?.[0] ?? null
  if (!c) {
    return new NextResponse('Gere o conteúdo de IA antes de criar o relatório.', { status: 409 })
  }

  const services: Array<{ service?: string; justification?: string; priceRange?: string }> =
    Array.isArray(c.servicesRecommended) ? c.servicesRecommended : []

  const sb: Record<string, number> = (a?.scoreBreakdown as any) ?? {}
  const scoreRows = [
    ['Presença digital', sb.presencaDigital],
    ['Qualidade do site', sb.qualidadeSite],
    ['Reputação online', sb.reputacaoOnline],
    ['Oportunidade comercial', sb.oportunidadeComercial],
  ].map(([k, v]) => [String(k), `${v ?? '—'}/25`])

  const blocks: ReportBlock[] = [
    {
      kind: 'table',
      title: '01 · Retrato de hoje',
      headers: ['Campo', 'Situação'],
      widths: [1, 2],
      rows: [
        ['Endereço', txt(lead.address)],
        ['Telefone / WhatsApp', `${txt(lead.phone)} / ${txt(lead.whatsapp)}`],
        ['Website', txt(lead.website, 'Não possui')],
        ['Instagram', yn(a?.hasInstagram ?? lead.instagram)],
        ['Facebook', yn(a?.hasFacebook ?? lead.facebook)],
        ['Nota no Google', `${txt(lead.rating, 'N/A')} (${txt(lead.reviewCount, '0')} avaliações)`],
        ['Score geral', `${txt(lead.score, '—')}/100`],
      ],
    },
    {
      kind: 'table',
      title: '02 · Análise do site',
      headers: ['Item', 'Resultado'],
      widths: [1, 1],
      rows: [
        ['Site funcionando', yn(a?.websiteWorking)],
        ['HTTPS', yn(a?.websiteHttps)],
        ['Responsivo', yn(a?.websiteResponsive)],
        ['Chamada para ação (CTA)', yn(a?.websiteHasCta)],
        ['WhatsApp no site', yn(a?.websiteHasWhatsapp)],
        ['Formulário de contato', yn(a?.websiteHasForms)],
        ['SEO', `${txt(a?.websiteSeoScore, '—')}/100`],
        ['Velocidade', `${txt(a?.websiteSpeedScore, '—')}/100`],
        ['Fotos no Google', yn(a?.googleHasPhotos)],
        ['Anúncios pagos', yn(a?.runsAds)],
      ],
    },
    { kind: 'table', title: 'Pontuação', headers: ['Dimensão', 'Pontos'], widths: [2, 1], rows: scoreRows },
    { kind: 'list', title: '03 · Problemas identificados', items: list(a?.problems) },
    { kind: 'list', title: '04 · Oportunidades', items: list(a?.opportunities) },
    {
      kind: 'text',
      title: '05 · Recomendação',
      text: txt(c.recommendation, 'Não informada.'),
      highlight: true,
    },
    {
      kind: 'table',
      title: '06 · Serviços recomendados',
      headers: ['Serviço', 'Por que', 'Faixa de preço'],
      widths: [1.2, 2, 1],
      rows: services.length
        ? services.map((s) => [txt(s.service, '—'), txt(s.justification, '—'), txt(s.priceRange, '—')])
        : [['Nenhum serviço sugerido.', '', '']],
    },
    { kind: 'text', title: '07 · Como resolver', text: txt(c.proposal, 'Não informado.') },
    {
      kind: 'text',
      title: '08 · Próximo passo',
      text: `Mensagem sugerida para WhatsApp:\n${txt(c.messageShort, 'Não informada.')}`,
      highlight: true,
    },
  ]

  const bytes = await buildReportPdf({
    agency: AGENCY_NAME,
    leadName: lead.name,
    category: txt(lead.category, ''),
    location: `${txt(lead.city, '')}/${txt(lead.state, '')}`,
    date: new Date().toLocaleDateString('pt-BR'),
    blocks,
  })

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="relatorio-${lead.id}.pdf"`,
    },
  })
}
