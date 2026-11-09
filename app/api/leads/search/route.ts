export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { jobs, purgeOldJobs } from '@/lib/search-jobs'
import { checkRateLimit } from '@/lib/rate-limit'
/*import { generateDemoLeads } from '@/lib/demo-leads' */

// Limites por usuário para proteger os créditos da SerpAPI e o custo do app.
const MAX_RESULTS_PER_SEARCH = 20 // máximo de leads por busca (SerpAPI aceita até ~20)
const SEARCHES_PER_HOUR = 10 // buscas por usuário por hora
const DAILY_LEAD_LIMIT = 300 // leads coletados por usuário por dia

export async function POST(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  try {
    const body = await request.json().catch(() => null)
    const { city, state, segment, keyword } = body ?? {}

    // Sanitiza entradas: remove espaços e limita o tamanho.
    const clean = (v: unknown, max: number) =>
      typeof v === 'string' ? v.trim().slice(0, max) : ''
    const cityClean = clean(city, 120)
    const stateClean = clean(state, 60)
    const segmentClean = clean(segment, 120)
    const keywordClean = clean(keyword, 120)

    if (!cityClean || !stateClean || !segmentClean) {
      return NextResponse.json({ error: 'Cidade, estado e segmento são obrigatórios' }, { status: 400 })
    }

    // Quantidade pedida fica entre 1 e 20 para não estourar créditos da SerpAPI.
    const requested = parseInt(String(body?.limit ?? 10), 10)
    let maxResults = Number.isFinite(requested) ? requested : 10
    maxResults = Math.min(Math.max(maxResults, 1), MAX_RESULTS_PER_SEARCH)

    // Limites por usuário (administrador não tem limite).
    if (!user.isAdmin) {
      const perHour = checkRateLimit(`search:${user.id}`, SEARCHES_PER_HOUR, 60 * 60 * 1000)
      if (!perHour.allowed) {
        const minutos = Math.ceil(perHour.retryAfterSec / 60)
        return NextResponse.json(
          { error: `Você atingiu o limite de ${SEARCHES_PER_HOUR} buscas por hora. Tente novamente em ${minutos} min.` },
          { status: 429 },
        )
      }

      // Teto diário medido no banco (sobrevive a reinícios do servidor).
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      const collectedToday = await prisma.lead.count({
        where: { userId: user.id, createdAt: { gte: startOfDay } },
      })
      if (collectedToday >= DAILY_LEAD_LIMIT) {
        return NextResponse.json(
          { error: `Você atingiu o limite diário de ${DAILY_LEAD_LIMIT} leads. O contador zera à meia-noite.` },
          { status: 429 },
        )
      }
      // Não deixa esta busca passar do teto diário.
      maxResults = Math.min(maxResults, DAILY_LEAD_LIMIT - collectedToday)
    }

    purgeOldJobs()
    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    jobs.set(jobId, { ownerId: user.id, startedAt: Date.now(), progress: 0, messages: ['Iniciando prospecção...'], leadIds: [], done: false })

    // Process in background
    processSearchJob(jobId, cityClean, stateClean, segmentClean, keywordClean || null, maxResults, user.id).catch((err: any) => {
      const job = jobs.get(jobId)
      if (job) {
        job.error = err?.message || 'Erro desconhecido'
        job.done = true
      }
    })

    return NextResponse.json({ jobId })
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao iniciar busca' }, { status: 500 })
  }
}

async function processSearchJob(jobId: string, city: string, state: string, segment: string, keyword: string | null, limit: number, ownerId: string) {
  const job = jobs.get(jobId)
  if (!job) return

  // Check for SerpAPI key
  const serpApiKey = await prisma.setting.findUnique({ where: { key: 'serpapi_key' } })

  let rawLeads: any[] = []

  if (serpApiKey?.value) {
    job.messages.push('🔍 Buscando empresas via Google Maps...')
    job.progress = 10
    try {
      const query = `${segment} ${keyword ?? ''} em ${city} ${state}`.trim()
      const res = await fetch(`https://serpapi.com/search.json?engine=google_maps&type=search&q=${encodeURIComponent(query)}&hl=pt-br&num=${limit}&api_key=${encodeURIComponent(serpApiKey.value)}`,  
      {  
        signal: AbortSignal.timeout(15000)  
      }  
)
      if (res.ok) {
        const data = await res.json()  
  
        if (data?.error) {  
          throw new Error('A SerpAPI retornou um erro na resposta.')  
        }  
  
        const places = data?.local_results ?? []  
  
        if (!Array.isArray(places)) {  
          throw new Error('A SerpAPI retornou resultados em formato inválido.')  
        }  
  
        if (places.length === 0) {  
          job.messages.push('Nenhuma empresa encontrada para esta busca.')  
          job.progress = 100  
          job.done = true  
          return  
        }
        // A SerpAPI (engine=google_maps) ignora o parâmetro `num` e devolve um
        // pacote fixo (até ~20). Fatiamos aqui para respeitar a quantidade pedida.
        rawLeads = places.slice(0, limit).map((p: any) => ({
          name: p?.title ?? 'Empresa',
          category: segment,
          city,
          state,
          neighborhood: p?.address?.split(',')?.[1]?.trim() ?? '',
          address: p?.address ?? '',
          phone: p?.phone ?? null,
          whatsapp: p?.phone ?? null,
          website: p?.website ?? null,
          instagram: null,
          facebook: null,
          googleBusiness: p?.place_id ? `https://maps.google.com/?cid=${p.place_id}` : null,
          email: null,
          description: p?.description ?? `${segment} em ${city}`,
          rating: p?.rating ?? null,
          reviewCount: p?.reviews ?? 0,
          source: 'serpapi',
        }))
        job.messages.push(`✅ Encontradas ${rawLeads.length} empresas no Google Maps`)
      } else {
        throw new Error('SerpAPI retornou erro')
      }
    /*} catch {
      job.messages.push('⚠️ Erro na busca via API. Usando modo demonstração...')
      rawLeads = generateDemoLeads(city, state, segment, limit)
    } */

    } catch {  
      job.error =  
        'A busca na SerpAPI falhou. Verifique a chave salva e tente novamente.'  
      job.messages.push(`❌ ${job.error}`)  
      job.done = true  
      return  
    }    
  /*} else {
    job.messages.push('ℹ️ SerpAPI não configurada. Gerando leads de demonstração...')
    job.progress = 10
    rawLeads = generateDemoLeads(city, state, segment, limit)
    job.messages.push(`✅ Gerados ${rawLeads.length} leads de demonstração`)
  } */

    } else {  
    job.error = 'Configure e salve sua chave da SerpAPI nas configurações.'  
    job.messages.push(`❌ ${job.error}`)  
    job.done = true  
    return  
  }

  job.progress = 30

  // Save leads to database
  for (let i = 0; i < rawLeads.length; i++) {
    const raw = rawLeads[i]
    if (!raw) continue
    try {
      const lead = await prisma.lead.create({ data: { ...raw, status: 'pending', userId: ownerId } })
      job.leadIds.push(lead.id)
      await prisma.leadEvent.create({
        data: { leadId: lead.id, eventType: 'created', description: `Lead coletado via ${raw.source}` },
      })
      job.progress = 30 + Math.round(((i + 1) / rawLeads.length) * 70)
      job.messages.push(`📊 Lead salvo: ${raw.name} (${i + 1}/${rawLeads.length})`)
    } catch (err: any) {
      job.messages.push(`⚠️ Erro ao salvar ${raw.name}: ${err?.message ?? 'desconhecido'}`)
    }
  }

  job.progress = 100
  job.messages.push(`🎉 Prospecção finalizada! ${job.leadIds.length} leads coletados.`)
  job.done = true
}
