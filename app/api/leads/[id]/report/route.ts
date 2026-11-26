export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import type { Lead } from '@prisma/client'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { checkRateLimit } from '@/lib/rate-limit'
import { getUserPlan } from '@/lib/plans'
import { Block, buildReportPdf, ReportDocument, Section } from '@/lib/report-pdf'
import { lookupCnpj, normalizeCnpj } from '@/lib/cnpj'
import { InstagramScan, instagramHandle, scanInstagram, scanSite, SiteScan } from '@/lib/social-scan'

// Identidade da agência usada na capa, no rodapé e no contato final.
const AGENCY = {
  brand: 'APICE',
  site: '', // a empresa ainda não possui site
  whatsapp: '', // ex.: '(11) 99999-9999'; vazio = não aparece no PDF
  slogan: '',
  credit: 'Feito por',
}

const QUESTIONS = [
  'Quantos clientes novos você quer por mês nos próximos 90 dias?',
  'Hoje, de onde vem a maior parte dos seus clientes? Vale ajustar esse canal primeiro.',
  'Qual serviço traz mais margem? Ele deve ser o primeiro que o cliente vê.',
  'Você tem verba para anúncios ou prefere começar pelo que é gratuito e crescer aos poucos?',
]

// Nome do arquivo baixado: "Padaria São José" -> "Padaria-Sao-Jose"
const fileSlug = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'cliente'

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

  // O relatório faz consultas de CNPJ e varredura de site/Instagram: 20 por usuário por hora.
  if (!user.isAdmin) {
    const plan = await getUserPlan(user.id)
    if (!plan.canPdf) {
      return new NextResponse(`O relatório em PDF é exclusivo do plano Pro. Faça upgrade para liberar.`, { status: 403 })
    }
    const rl = checkRateLimit(`report:${user.id}`, 20, 60 * 60 * 1000)
    if (!rl.allowed) {
      const minutos = Math.ceil(rl.retryAfterSec / 60)
      return new NextResponse(`Limite de 20 relatórios por hora atingido. Tente novamente em ${minutos} min.`, { status: 429 })
    }
  }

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

  const isEmptyFinding = (value: string) =>
    /\b(?:não encontrado|nenhum(?:a)?(?: problema| ponto| oportunidade)?(?: identificado|identificada| encontrado|encontrada)?|sem dados)\b/i.test(value) ||
    /^(?:pontos? (?:a |para )?melhorar:?\s*)?(?:n\/a|—|-)\.?$/i.test(value.trim())
  const analyzedProblems = list(a?.problems).filter((item) => !isEmptyFinding(item))
  const analyzedOpportunities = list(a?.opportunities).filter((item) => !isEmptyFinding(item))
  const salesPoints = [
    !lead.website
      ? {
          problem: 'A empresa ainda não possui um site cadastrado. Sem uma página própria, fica mais difícil apresentar os serviços com clareza e transformar visitas em pedidos de orçamento.',
          opportunity: 'Criar uma landing page profissional, responsiva e focada em conversão, com serviços, diferenciais, prova social e botão de contato.',
          service: 'Landing page',
        }
      : {
          problem: 'Com um site existente, vale verificar se o design, a leitura no celular e o caminho até o contato estão ajudando o visitante a dar o próximo passo.',
          opportunity: 'Revisar o design e a experiência da página, priorizando leitura em celular, apresentação objetiva dos serviços, chamadas para ação e contato simples.',
          service: 'Otimização de landing page',
        },
    a?.runsAds !== true
      ? {
          problem: 'A análise não identificou campanhas pagas ativas. Isso pode limitar a visibilidade da empresa para pessoas que já procuram esse serviço na região.',
          opportunity: 'Planejar tráfego pago no Google e/ou Meta, direcionando os anúncios para uma página de conversão e medindo contatos e pedidos de orçamento.',
          service: 'Tráfego pago (Google/Meta Ads)',
        }
      : null,
    {
      problem: 'Esta análise não dispõe de dados para confirmar se o WhatsApp já possui automação. Esse canal pode ser estruturado para agilizar a triagem e as primeiras respostas aos clientes.',
      opportunity: 'Avaliar um bot de automação para responder dúvidas frequentes, apresentar opções de serviço e coletar informações para agilizar o atendimento humano.',
      service: 'Automação WhatsApp (chatbot)',
    },
  ].filter((item): item is { problem: string; opportunity: string; service: string } => !!item)
  const problems = [
    ...salesPoints.map((item) => item.problem),
    ...analyzedProblems.filter((item) => !/site|anúncio|tráfego pago|whatsapp|chatbot|automação/i.test(item)),
  ]
  const opportunities = [
    ...salesPoints.map((item) => item.opportunity),
    ...analyzedOpportunities.filter((item) => !/landing page|site|anúncio|tráfego pago|whatsapp|chatbot|automação/i.test(item)),
  ]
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
      ? `O cliente de hoje pesquisa antes de ligar. Quem aparece bem no Google e mantém o Instagram ativo é lembrado. ${lead.name} já tem os dois canais: falta usá-los com constância para virar a primeira opção.`
      : `O cliente de hoje pesquisa antes de ligar. Quem aparece bem no Google e mantém o Instagram ativo é lembrado. Sem o Instagram, ${lead.name} fica fora dessa conversa. Abrir esse canal é o primeiro passo.`,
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
    { type: 'label', text: 'Onde a concorrência leva o seu cliente' },
    {
      type: 'bullets',
      items: better.length
        ? better.slice(0, 3).map((p) => `${p.name}: ${num(p.reviewCount)} avaliações contra ${num(lead.reviewCount)}.`)
        : ['Nenhum concorrente da base tem mais avaliações que você.'],
    },
    { type: 'label', text: 'Onde você pode ganhar a disputa' },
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

  // Uma seção por ponto de atenção ou oportunidade, incluindo recomendações comerciais inferidas dos dados.
  const changeSection = (i: number): Section | null => {
    const problem = problems[i]
    const fix = opportunities[i]
    const svc = i < salesPoints.length ? undefined : services[i - salesPoints.length]
    const suggestedService = salesPoints[i]?.service ?? svc?.service
    if (!problem) return null
    const blocks: Block[] = [
      { type: 'label', text: 'Ponto de atenção' },
      { type: 'paragraph', text: cut(problem, 600) },
      { type: 'label', text: 'Impacto potencial' },
      {
        type: 'paragraph',
        text: cut(
          txt(
            svc?.justification,
            'Uma jornada digital pouco clara pode dificultar o contato e levar potenciais clientes a procurar outras opções.',
          ),
          600,
        ),
      },
      { type: 'label', text: 'Como resolver' },
      { type: 'highlight', text: cut(txt(fix, svc?.service ?? 'Revisar este ponto na próxima conversa.'), 500) },
    ]
    if (suggestedService) {
      blocks.push({
        type: 'paragraph',
        text: `Serviço sugerido: ${suggestedService}${svc?.priceRange ? ` (${svc.priceRange})` : ''}.`,
      })
    }
    return { number: '', title: `Oportunidade ${i + 1}`, subtitle: cut(problem, 70), blocks }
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
        {
          value: `${problems.length}`,
          label: 'pontos de atenção e oportunidades',
          source: 'levantados na análise',
        },
      ],
    },
    { type: 'label', text: 'Pontos de atenção identificados e oportunidades de melhoria' },
    {
      type: 'bullets',
      items: problems.slice(0, 3).map((p) => cut(p, 180)),
    },
    { type: 'label', text: 'O que muda quando você ajustar' },
    {
      type: 'bullets',
      items: opportunities.slice(0, 3).map((o) => cut(o, 180)),
    },
    {
      type: 'highlight',
      text: `Em ${city}, quem aparece primeiro e responde rápido fica com o cliente. ${lead.name} já tem base para isso: o que falta são alguns ajustes de maior impacto, listados neste documento por ordem de prioridade.`,
    },
  ]

  const nextStep = `Vamos conversar? Responda esta proposta${AGENCY.site ? ` ou fale com a gente em ${AGENCY.site}` : ''}${AGENCY.whatsapp ? ` ou pelo WhatsApp ${AGENCY.whatsapp}` : ''}. Na primeira conversa, definimos as duas mudanças com maior retorno e o que entra no primeiro mês. Sem compromisso.`

  const priorityServices: Array<{ service?: string; justification?: string; priceRange?: string }> = [
    ...salesPoints.map(({ service, opportunity }) => ({ service, justification: opportunity })),
    ...services,
  ]
    .filter((service, index, all) => all.findIndex((item) => item.service === service.service) === index)
    .slice(0, 4)

  const order: Block[] = [
    {
      type: 'table',
      table: {
        headers: ['Ordem', 'O que fazer', 'Por que', 'Investimento'],
        widths: [0.6, 1.6, 2.4, 1.1],
        rows: priorityServices.length
          ? priorityServices.map((s, i) => [
              `${i + 1}º`,
              txt(s.service, '—'),
              cut(txt(s.justification, '—'), 160),
              txt(s.priceRange, 'A combinar'),
            ])
          : [['—', 'Nenhum serviço sugerido.', '', '']],
      },
    },
    { type: 'label', text: 'Para avançarmos' },
    { type: 'numbered', items: QUESTIONS },
    { type: 'highlight', text: nextStep },
  ]

  const body: Section[] = [
    { number: '', title: 'Onde você perde clientes', subtitle: 'o resumo do que está em jogo', blocks: summary },
    { number: '', title: 'Como o cliente te encontra', subtitle: 'a sua imagem para quem está procurando agora', blocks: portrait },
    { number: '', title: `Mercado em ${city}`, subtitle: `o tamanho do jogo em ${category}`, blocks: market },
    { number: '', title: 'Pra onde o mercado vai', subtitle: 'o que muda nos próximos meses', blocks: trends },
    { number: '', title: 'Quem disputa seu cliente', subtitle: 'o que a concorrência faz para aparecer primeiro', blocks: competitors },
    ...changes,
    { number: '', title: 'Seu plano para ganhar clientes', subtitle: 'por onde começar, na ordem certa', blocks: order },
  ]
  const sections: Section[] = body.map((s, i) => ({ ...s, number: String(i + 1).padStart(2, '0') }))

  const report: ReportDocument = {
    brand: AGENCY.brand,
    footerLabel: `Plano de crescimento · ${lead.name}`,
    onePagePerSection: true, // capa + uma página por seção
    cover: {
      kicker: AGENCY.brand,
      title: 'seus clientes procuram',
      subtitle: 'e você está perdendo a disputa',
      business: lead.name,
      intro: `Quem procura ${category} em ${city} escolhe em minutos. Este documento mostra onde ${lead.name} perde essa escolha e o que ajustar para ser o primeiro nome lembrado.`,
      groups: [
        {
          label: 'O que olhamos',
          text: `Google, site${lead.website ? '' : ' (falta)'}, Instagram${handle ? '' : ' (falta)'} e concorrentes de ${category} em ${city}.`,
        },
        {
          label: 'Como ler',
          text: 'Comece pelo resumo, onde estão as perdas. Depois veja cada ajuste sugerido. A última página traz o plano e como começar.',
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
      'Content-Disposition': `attachment; filename="relatorio-${fileSlug(lead.name)}.pdf"`,
    },
  })
}
