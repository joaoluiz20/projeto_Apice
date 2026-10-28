export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db'

const AGENCY_NAME = 'Bastidores' // troque pelo nome da sua agência

function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function ul(items: unknown): string {
  const arr = Array.isArray(items) ? items : []
  if (arr.length === 0) return '<p class="muted">Nenhum item identificado.</p>'
  return `<ul>${arr.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
}

const yn = (v: unknown) => (v ? 'Sim' : 'Não')

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  const userId = (session?.user as any)?.id as string | undefined
  if (!userId) return new NextResponse('Não autorizado', { status: 401 })

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) return new NextResponse('ID inválido', { status: 400 })

  // Dono checado na própria consulta: lead de outra conta vira 404
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, userId },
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
  ]
    .map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v ?? '—')}/25</td></tr>`)
    .join('')

  const today = new Date().toLocaleDateString('pt-BR')

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Relatório - ${esc(lead.name)}</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: Inter, Roboto, Arial, sans-serif; color: #1F2937; font-size: 13px; line-height: 1.5; margin: 0; }
  .cover { text-align: center; padding: 120px 0 80px; page-break-after: always; }
  .cover h1 { font-size: 30px; margin: 0 0 8px; }
  .cover .sub { font-size: 16px; color: #6B7280; }
  .cover .brand { margin-top: 160px; font-weight: 700; letter-spacing: 2px; color: #111827; }
  h2 { font-size: 16px; text-transform: uppercase; border-bottom: 2px solid #111827; padding-bottom: 4px; margin-top: 28px; }
  h3 { font-size: 14px; margin: 16px 0 6px; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; }
  th, td { border: 1px solid #D1D5DB; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #F3F4F6; font-weight: 700; }
  tr:nth-child(even) td { background: #FAFAFA; }
  .box { border: 1px solid #D1D5DB; border-radius: 6px; padding: 10px 12px; margin: 8px 0; }
  .highlight { background: #EFF6FF; border-left: 4px solid #2563EB; padding: 10px 12px; margin: 10px 0; }
  .muted { color: #6B7280; }
  ul { padding-left: 18px; }
  li { margin-bottom: 4px; }
  .header { border-bottom: 1px solid #E5E7EB; font-size: 11px; color: #6B7280; margin-bottom: 12px; padding-bottom: 4px; }
  .toolbar { position: fixed; top: 10px; right: 10px; }
  .toolbar button { padding: 8px 14px; background: #2563EB; color: #fff; border: 0; border-radius: 6px; cursor: pointer; }
  .section { page-break-inside: avoid; }
  @media print { .toolbar { display: none; } }
</style>
</head>
<body>
<div class="toolbar"><button onclick="window.print()">Salvar como PDF</button></div>

<div class="cover">
  <h1>Diagnóstico Digital</h1>
  <div class="sub">${esc(lead.name)}</div>
  <p class="sub">${esc(lead.category ?? '')} · ${esc(lead.city ?? '')}/${esc(lead.state ?? '')}</p>
  <p class="sub">Data: ${esc(today)}</p>
  <p class="brand">${esc(AGENCY_NAME)}</p>
</div>

<div class="header">Diagnóstico Digital · ${esc(lead.name)} · ${esc(AGENCY_NAME)}</div>

<div class="section">
<h2>01 · Retrato de hoje</h2>
<table>
  <tr><th>Campo</th><th>Situação</th></tr>
  <tr><td>Endereço</td><td>${esc(lead.address ?? 'Não informado')}</td></tr>
  <tr><td>Telefone / WhatsApp</td><td>${esc(lead.phone ?? 'Não informado')} / ${esc(lead.whatsapp ?? 'Não informado')}</td></tr>
  <tr><td>Website</td><td>${esc(lead.website ?? 'Não possui')}</td></tr>
  <tr><td>Instagram</td><td>${yn(a?.hasInstagram ?? lead.instagram)}</td></tr>
  <tr><td>Facebook</td><td>${yn(a?.hasFacebook ?? lead.facebook)}</td></tr>
  <tr><td>Nota no Google</td><td>${esc(lead.rating ?? 'N/A')} (${esc(lead.reviewCount ?? 0)} avaliações)</td></tr>
  <tr><td>Score geral</td><td>${esc(lead.score ?? '—')}/100</td></tr>
</table>
</div>

<div class="section">
<h2>02 · Análise do site</h2>
<table>
  <tr><th>Item</th><th>Resultado</th></tr>
  <tr><td>Site funcionando</td><td>${yn(a?.websiteWorking)}</td></tr>
  <tr><td>HTTPS</td><td>${yn(a?.websiteHttps)}</td></tr>
  <tr><td>Responsivo</td><td>${yn(a?.websiteResponsive)}</td></tr>
  <tr><td>Chamada para ação (CTA)</td><td>${yn(a?.websiteHasCta)}</td></tr>
  <tr><td>WhatsApp no site</td><td>${yn(a?.websiteHasWhatsapp)}</td></tr>
  <tr><td>Formulário de contato</td><td>${yn(a?.websiteHasForms)}</td></tr>
  <tr><td>SEO</td><td>${esc(a?.websiteSeoScore ?? '—')}/100</td></tr>
  <tr><td>Velocidade</td><td>${esc(a?.websiteSpeedScore ?? '—')}/100</td></tr>
  <tr><td>Fotos no Google</td><td>${yn(a?.googleHasPhotos)}</td></tr>
  <tr><td>Anúncios pagos</td><td>${yn(a?.runsAds)}</td></tr>
</table>
<h3>Pontuação</h3>
<table><tr><th>Dimensão</th><th>Pontos</th></tr>${scoreRows}</table>
</div>

<div class="section">
<h2>03 · Problemas identificados</h2>
${ul(a?.problems)}
</div>

<div class="section">
<h2>04 · Oportunidades</h2>
${ul(a?.opportunities)}
</div>

<div class="section">
<h2>05 · Recomendação</h2>
<div class="highlight">${esc(c.recommendation)}</div>
</div>

<div class="section">
<h2>06 · Serviços recomendados</h2>
<table>
  <tr><th>Serviço</th><th>Por que</th><th>Faixa de preço</th></tr>
  ${services.map((s) => `<tr><td>${esc(s.service)}</td><td>${esc(s.justification)}</td><td>${esc(s.priceRange)}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Nenhum serviço sugerido.</td></tr>'}
</table>
</div>

<div class="section">
<h2>07 · Como resolver</h2>
<div class="box">${esc(c.proposal).replace(/\n/g, '<br>')}</div>
</div>

<div class="section">
<h2>08 · Próximo passo</h2>
<div class="box"><strong>Mensagem sugerida para WhatsApp:</strong><br>${esc(c.messageShort)}</div>
</div>
</body>
</html>`

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `inline; filename="relatorio-${lead.id}.html"`,
    },
  })
}