export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import type { Lead } from '@prisma/client'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { Block, buildReportPdf, ReportDocument, Section } from '@/lib/report-pdf'
import { lookupCnpj, normalizeCnpj } from '@/lib/cnpj'
import { InstagramScan, instagramHandle, scanInstagram, scanSite, SiteScan } from '@/lib/social-scan'

// Identidade da agência usada na capa, no rodapé e no contato final.
const AGENCY = {
  brand: 'Bastidores', // troque pelo nome da sua agência
  site: 'somosbastidoresmkt.com.br',
  whatsapp: '', // ex.: '(11) 99999-9999'; vazio = não aparece no PDF
  slogan: 'Enquanto você toca o negócio, a gente resolve o resto.',
  credit: 'Feito por',
}

const QUESTIONS = [
  'Hoje, de onde vem a maior parte dos seus clientes novos?',
  'Quanto tempo por semana você consegue dedicar às redes e ao atendimento online?',
  'Qual serviço dá mais margem e deveria aparecer primeiro?',
  'Existe verba mensal para anúncios ou o crescimento precisa ser orgânico no começo?',
]

const txt = (v: unknown, fallback = 'Não informado') =>
  v === null || v === undefined || v === '' ? fallback : String(v)
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((i) => String(i)).filter(Boolean) : [])
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)
const num = (n?: number | null) => (typeof n === 'number' ? n.toLocaleString('pt-BR') : '—')
const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '—')

function siteText(website: string | null, site: SiteScan | null): string {
  if (!website) return 'Falta o site: não há site cadastrado para este negócio.'
  if (!site?.ok) return `O site ${website} não respondeu durante a coleta.`
  const parts = [`Site ${site.url}`]
  if (site.title) parts.push(`título "${cut(site.title, 90)}"`)
  if (site.description) parts.push(`descrição: ${cut(site.description, 220)}`)
  parts.push(
    `WhatsApp no site: ${site.hasWhatsapp ? 'sim' : 'não'}; formulário de contato: ${site.hasForm ? 'sim' : 'não'}.`,
  )
  return parts.join(' · ')
}

function instagramText(handle: string | null, ig: InstagramScan | null): string {
  if (!handle) {
    return 'Falta o Instagram: não encontramos perfil no cadastro nem no site. Para esse tipo de negócio, o Instagram costuma ser a vitrine principal antes do contato.'
  }
  if (!ig?.ok) return `Perfil @${handle} cadastrado, mas o Instagram não liberou os dados públicos durante a coleta.`
  const parts = [`Instagram @${ig.handle}: ${num(ig.followers)} seguidores, ${num(ig.posts)} publicações`]
  if (ig.category) parts.push(`categoria "${ig.category}"`)
  if (ig.bio) parts.push(`bio: ${cut(ig.bio, 200)}`)
  return parts.join(' · ')
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

  // Coleta pública: site primeiro (pode revelar o Instagram), depois Instagram.
  const site = await scanSite(lead.website)
  const handle = instagramHandle(lead.instagram) ?? instagramHandle(site?.instagramLink)
  const ig = handle ? await scanInstagram(handle) : null
  // Contato oficial: CNPJ do cadastro ou o que aparece no site (rodapé).
  const cnpjNum = normalizeCnpj(lead.cnpj) ?? site?.cnpj ?? null
  const company = cnpjNum ? await lookupCnpj(cnpjNum) : null

  // Mercado e concorrentes: outros leads da mesma categoria e cidade já cadastrados.
  const peers: Lead[] = await prisma.lead.findMany({
    where: {
      ...leadScope(user),
      id: { not: lead.id },
      ...(lead.category ? { category: { equals: lead.category, mode: 'insensitive' as const } } : {}),
      ...(lead.city ? { city: { equals: lead.city, mode: 'insensitive' as const } } : {}),
    },
    orderBy: [{ reviewCount: 'desc' }],
    take: 100,
  })

  const city = lead.city ?? 'sua cidade'
  const category = lead.category ?? 'negócios do mesmo segmento'
  const all = [lead, ...peers]
  const rated = all.filter((l) => typeof l.rating === 'number')
  const avgRating = rated.length ? rated.reduce((s, l) => s + (l.rating ?? 0), 0) / rated.length : null
  const avgReviews = all.length ? Math.round(all.reduce((s, l) => s + (l.reviewCount ?? 0), 0) / all.length) : 0
  const rank =
    [...all].sort((x, y) => (y.reviewCount ?? 0) - (x.reviewCount ?? 0)).findIndex((l) => l.id === lead.id) + 1

  const problems = list(a?.problems)
  const opportunities = list(a?.opportunities)
  const services: Array<{ service?: string; justification?: string; priceRange?: string }> = Array.isArray(
    c.servicesRecommended,
  )
    ? c.servicesRecommended
    : []
  const today = new Date().toLocaleDateString('pt-BR')

  const contact: Block[] = company
    ? [
        { type: 'label', text: 'Contato oficial (Receita Federal)' },
        {
          type: 'table',
          table: {
            headers: ['Campo', 'Dado'],
            widths: [1, 2.6],
            rows: [
              ['Razão social', txt(company.razaoSocial)],
              ['Telefone cadastrado', company.phones.length ? company.phones.join(' · ') : 'Não cadastrado na Receita'],
              ['E-mail cadastrado', txt(company.email, 'Não cadastrado')],
              [
                'Responsável(is)',
                company.socios.length
                  ? company.socios.slice(0, 3).map((s) => (s.cargo ? `${s.nome} (${s.cargo})` : s.nome)).join('; ')
                  : 'Não informado',
              ],
              ['Situação cadastral', txt(company.situacao)],
            ],
          },
        },
      ]
    : [
        { type: 'label', text: 'Contato oficial' },
        {
          type: 'paragraph',
          text: `Falta o CNPJ: não encontramos o CNPJ no cadastro nem no site de ${lead.name}. Sem ele, não há telefone oficial na base pública. Cadastre o CNPJ no lead para o relatório trazer o telefone da Receita.`,
        },
      ]

  const portrait: Block[] = [
    {
      type: 'metrics',
      items: [
        {
          value: lead.rating ? lead.rating.toFixed(1).replace('.', ',') : '—',
          label: 'nota no Google',
          source: `${num(lead.reviewCount)} avaliações`,
        },
        { value: `${lead.score}`, label: 'score digital', source: 'de 0 a 100' },
        {
          value: ig?.ok ? num(ig.followers) : '—',
          label: 'seguidores no Instagram',
          source: handle ? `@${handle}` : 'falta o Instagram',
        },
        { value: ig?.ok ? num(ig.posts) : '—', label: 'publicações no Instagram' },
      ],
    },
    { type: 'label', text: 'Site' },
    { type: 'paragraph', text: siteText(lead.website, site) },
    { type: 'label', text: 'Instagram' },
    handle
      ? { type: 'paragraph', text: instagramText(handle, ig) }
      : { type: 'highlight', text: instagramText(null, null) },
    ...contact,
    { type: 'label', text: 'Leitura geral' },
    { type: 'paragraph', text: cut(txt(c.recommendation, 'Recomendação ainda não gerada.'), 700) },
  ]

  const market: Block[] = [
    {
      type: 'metrics',
      items: [
        { value: `${all.length}`, label: `negócios de ${category} na base` },
        { value: avgRating ? avgRating.toFixed(1).replace('.', ',') : '—', label: 'nota média no Google' },
        { value: num(avgReviews), label: 'avaliações em média' },
        { value: rank ? `${rank}º` : '—', label: 'posição por nº de avaliações' },
        { value: pct(all.filter((l) => l.website).length, all.length), label: 'têm site' },
        { value: pct(all.filter((l) => l.instagram).length, all.length), label: 'têm Instagram' },
        { value: pct(all.filter((l) => l.whatsapp).length, all.length), label: 'têm WhatsApp cadastrado' },
        { value: pct(all.filter((l) => (l.rating ?? 0) >= 4.5).length, all.length), label: 'com nota 4,5 ou mais' },
      ],
    },
    peers.length
      ? {
          type: 'paragraph',
          text: `Comparação feita com ${peers.length} negócios de ${category} em ${city} já levantados pelo sistema.`,
        }
      : {
          type: 'highlight',
          text: `Ainda não há outros negócios de ${category} em ${city} na base. Faça uma busca desse segmento para enriquecer este comparativo.`,
        },
    { type: 'sources', text: `Fonte: dados públicos do Google coletados pelo sistema até ${today}.` },
  ]

  const trends: Block[] = opportunities.length
    ? opportunities.slice(0, 4).flatMap((o, i): Block[] => [
        { type: 'label', text: `Tendência ${i + 1}` },
        { type: 'paragraph', text: cut(o, 320) },
      ])
    : [{ type: 'paragraph', text: 'A análise ainda não listou oportunidades para este negócio.' }]
  trends.push({
    type: 'highlight',
    text: handle
      ? `Quem é escolhido hoje é quem aparece bem no Google e mantém o Instagram ativo. ${lead.name} já tem os dois canais: o próximo passo é usá-los com constância.`
      : `Quem é escolhido hoje é quem aparece bem no Google e mantém o Instagram ativo. Falta o Instagram de ${lead.name}: esse é o primeiro canal a abrir.`,
  })

  const top = peers.slice(0, 5)
  const better = top.filter((p) => (p.reviewCount ?? 0) > (lead.reviewCount ?? 0))
  const competitors: Block[] = [
    top.length
      ? {
          type: 'table',
          table: {
            headers: ['Negócio', 'Nota', 'Avaliações', 'Site', 'Instagram'],
            widths: [2.2, 0.7, 1, 0.8, 0.9],
            rows: [lead, ...top].map((p) => [
              p.id === lead.id ? `${p.name} (você)` : p.name,
              p.rating ? p.rating.toFixed(1).replace('.', ',') : '—',
              num(p.reviewCount),
              p.website ? 'Sim' : 'Não',
              p.instagram ? 'Sim' : 'Falta',
            ]),
          },
        }
      : { type: 'paragraph', text: `Nenhum concorrente de ${category} em ${city} foi levantado ainda.` },
    { type: 'label', text: 'Onde eles estão na frente' },
    {
      type: 'bullets',
      items: better.length
        ? better.slice(0, 3).map((p) => `${p.name}: ${num(p.reviewCount)} avaliações contra ${num(lead.reviewCount)}.`)
        : ['Nenhum concorrente da base tem mais avaliações que você.'],
    },
    { type: 'label', text: 'Onde você pode ganhar' },
    {
      type: 'bullets',
      items: [
        !handle ? 'Falta o Instagram: abrir o perfil já coloca você no mesmo jogo dos concorrentes.' : null,
        !lead.website ? 'Ter um site simples com WhatsApp coloca você à frente de quem só tem rede social.' : null,
        ...opportunities.slice(0, 2),
      ]
        .filter((i): i is string => !!i)
        .slice(0, 3),
    },
  ]
  const captures = [
    site?.image ? { url: site.image, caption: `Site de ${lead.name}` } : null,
    ig?.image ? { url: ig.image, caption: `Instagram @${handle}` } : null,
  ].filter((i): i is { url: string; caption: string } => !!i)
  if (captures.length) competitors.push({ type: 'images', items: captures })

  // Uma seção por problema real da análise; sem problema, não há página vazia.
  const changeSection = (i: number): Section | null => {
    const problem = problems[i]
    const fix = opportunities[i]
    const svc = services[i]
    if (!problem) return null
    const blocks: Block[] = [
      { type: 'label', text: 'O que está travando clientes' },
      { type: 'paragraph', text: cut(problem, 600) },
      { type: 'label', text: 'O que você ganha ao resolver' },
      {
        type: 'paragraph',
        text: cut(txt(svc?.justification, 'Cada ponto sem resolver é um cliente que escolhe o concorrente.'), 600),
      },
      { type: 'label', text: 'O que mudar' },
      { type: 'highlight', text: cut(txt(fix, svc?.service ?? 'Revisar este ponto na próxima conversa.'), 500) },
    ]
    if (svc?.service) {
      blocks.push({
        type: 'paragraph',
        text: `Serviço sugerido: ${svc.service}${svc.priceRange ? ` (${svc.priceRange})` : ''}.`,
      })
    }
    return { number: '', title: `Mudança ${i + 1}`, subtitle: cut(problem, 70), blocks }
  }
  const changes = [0, 1, 2, 3].map(changeSection).filter((s): s is Section => !!s)

  const summary: Block[] = [
    {
      type: 'metrics',
      items: [
        {
          value: lead.rating ? lead.rating.toFixed(1).replace('.', ',') : '—',
          label: 'nota no Google',
          source: `${num(lead.reviewCount)} avaliações`,
        },
        {
          value: rank ? `${rank}º` : '—',
          label: `posição entre ${all.length} negócios de ${category}`,
          source: 'por número de avaliações',
        },
        { value: `${problems.length}`, label: 'pontos que hoje afastam clientes', source: 'levantados na análise' },
      ],
    },
    { type: 'label', text: 'O que mais está custando clientes' },
    {
      type: 'bullets',
      items: problems.slice(0, 3).map((p) => cut(p, 180)),
    },
    { type: 'label', text: 'O que muda com o plano' },
    {
      type: 'bullets',
      items: opportunities.slice(0, 3).map((o) => cut(o, 180)),
    },
    {
      type: 'highlight',
      text: `Quem é encontrado, avaliado e chamado primeiro fecha a venda. Este documento mostra, por ordem de impacto, o que ${lead.name} pode ajustar para atrair mais clientes em ${city}.`,
    },
  ]

  const nextStep = `Próximo passo: responda esta proposta ou fale com a gente em ${AGENCY.site}${AGENCY.whatsapp ? ` ou pelo WhatsApp ${AGENCY.whatsapp}` : ''}. Em uma conversa rápida, definimos as prioridades e o que entra no primeiro mês.`

  const order: Block[] = [
    {
      type: 'table',
      table: {
        headers: ['Ordem', 'O que fazer', 'Por que', 'Investimento'],
        widths: [0.6, 1.6, 2.4, 1.1],
        rows: services.length
          ? services
              .slice(0, 4)
              .map((s, i) => [
                `${i + 1}º`,
                txt(s.service, '—'),
                cut(txt(s.justification, '—'), 160),
                txt(s.priceRange, '—'),
              ])
          : [['—', 'Nenhum serviço sugerido.', '', '']],
      },
    },
    { type: 'label', text: 'Para decidirmos juntos' },
    { type: 'numbered', items: QUESTIONS },
    { type: 'highlight', text: nextStep },
  ]

  const body: Section[] = [
    { number: '', title: 'Resumo para decisão', subtitle: 'o que está em jogo e por onde começar', blocks: summary },
    { number: '', title: 'Como você aparece hoje', subtitle: 'como o negócio aparece para quem procura', blocks: portrait },
    { number: '', title: `Mercado em ${city}`, subtitle: `o tamanho do jogo em ${category}`, blocks: market },
    { number: '', title: 'Pra onde o mercado vai', subtitle: 'o que muda nos próximos meses', blocks: trends },
    { number: '', title: 'Quem disputa seu cliente', subtitle: 'o que a concorrência faz para aparecer primeiro', blocks: competitors },
    ...changes,
    { number: '', title: 'Seu plano de ação', subtitle: 'por onde começar', blocks: order },
  ]
  const sections: Section[] = body.map((s, i) => ({ ...s, number: String(i + 1).padStart(2, '0') }))

  const report: ReportDocument = {
    brand: AGENCY.brand,
    footerLabel: `Plano de crescimento · ${lead.name}`,
    onePagePerSection: true, // capa + uma página por seção
    cover: {
      kicker: AGENCY.brand,
      title: 'mais clientes',
      subtitle: 'diagnóstico e plano de ação',
      business: lead.name,
      intro: `Um plano prático para ${lead.name} ser encontrado, escolhido e lembrado por mais clientes em ${city}.`,
      groups: [
        {
          label: 'O que olhamos',
          text: `Google, site${lead.website ? '' : ' (falta)'}, Instagram${handle ? '' : ' (falta)'} e concorrentes de ${category} em ${city}.`,
        },
        {
          label: 'Como ler',
          text: 'Comece pelo resumo. Depois veja cada mudança sugerida. A última página traz o plano e o próximo passo.',
        },
        { label: 'Data', text: `Levantamento feito em ${today}. Alguns números podem mudar com o tempo.` },
      ],
      credit: AGENCY.credit,
      site: AGENCY.site,
      slogan: AGENCY.slogan,
    },
    sections,
  }

  const bytes = await buildReportPdf(report)

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="relatorio-${lead.id}.pdf"`,
    },
  })
}
