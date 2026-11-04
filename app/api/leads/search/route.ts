export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/authz'
import { prisma } from '@/lib/db'
/*import { generateDemoLeads } from '@/lib/demo-leads' */

// In-memory job tracking
const jobs = new Map<string, { ownerId: string; progress: number; messages: string[]; leadIds: number[]; done: boolean; error?: string }>()

export { jobs }

export async function POST(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  try {
    const body = await request.json()
    const { city, state, segment, keyword, limit = 10 } = body ?? {}

    if (!city || !state || !segment) {
      return NextResponse.json({ error: 'Cidade, estado e segmento são obrigatórios' }, { status: 400 })
    }

    const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    jobs.set(jobId, { ownerId: user.id, progress: 0, messages: ['Iniciando prospecção...'], leadIds: [], done: false })

    // Process in background
    processSearchJob(jobId, city, state, segment, keyword, limit, user.id).catch((err: any) => {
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
        rawLeads = places.map((p: any) => ({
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
