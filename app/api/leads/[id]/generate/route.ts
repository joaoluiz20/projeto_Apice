export const dynamic = 'force-dynamic'

import { NextRequest } from 'next/server'
import { getSessionUser, leadScope } from '@/lib/authz'
import { prisma } from '@/lib/db'
import { SEGMENTS_CONFIG } from '@/lib/demo-leads'
import { PROTOTYPE_DESIGN_RULES, describeVariant, pickPrototypeVariant } from '@/lib/prototype-variant'
import { checkRateLimit } from '@/lib/rate-limit'
import { getUserPlan } from '@/lib/plans'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser()
  if (!user) {
    return new Response(JSON.stringify({ error: 'Não autorizado' }), { status: 401, headers: { 'Content-Type': 'application/json' } })
  }

  // A geração usa LLM: 40 por usuário por hora (admin sem limite).
  if (!user.isAdmin) {
    const plan = await getUserPlan(user.id)
    if (!plan.canSite) {
      return new Response(
        JSON.stringify({ error: 'A criação de site é exclusiva do plano Pro. Faça upgrade para liberar.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      )
    }
    const rl = checkRateLimit(`generate:${user.id}`, 40, 60 * 60 * 1000)
    if (!rl.allowed) {
      const minutos = Math.ceil(rl.retryAfterSec / 60)
      return new Response(
        JSON.stringify({ error: `Limite de 40 gerações por hora atingido. Tente novamente em ${minutos} min.` }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      )
    }
  }

  const { id } = await params
  const leadId = parseInt(id, 10)
  if (isNaN(leadId)) {
    return new Response(JSON.stringify({ error: 'ID inválido' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }

  const lead = await prisma.lead.findFirst({
    where: { id: leadId, ...leadScope(user) },
    include: { analyses: { take: 1, orderBy: { analyzedAt: 'desc' } } },
  })
  if (!lead) {
    return new Response(JSON.stringify({ error: 'Lead não encontrado' }), { status: 404, headers: { 'Content-Type': 'application/json' } })
  }

  const analysis = lead.analyses?.[0]
  const segConfig = SEGMENTS_CONFIG[lead.category ?? ''] ?? { colors: '#2563EB,#FFFFFF', style: 'profissional' }
  // Visual próprio deste lead: paleta, fontes, hero e cards variam entre leads do mesmo nicho.
  const variant = pickPrototypeVariant({ id: lead.id, name: lead.name })

  const prompt = `Você é um consultor comercial especializado em serviços digitais. Analise esta empresa e gere todo o conteúdo necessário para prospecção.

EMPRESA:
- Nome: ${lead.name}
- Categoria: ${lead.category ?? 'Geral'}
- Cidade: ${lead.city ?? ''}/${lead.state ?? ''}
- Endereço: ${lead.address ?? 'N/A'}
- Telefone: ${lead.phone ?? 'N/A'}
- WhatsApp: ${lead.whatsapp ?? 'N/A'}
- Website: ${lead.website ?? 'Não possui'}
- Instagram: ${lead.instagram ?? 'Não possui'}
- Facebook: ${lead.facebook ?? 'Não possui'}
- Nota Google: ${lead.rating ?? 'N/A'}
- Avaliações: ${lead.reviewCount ?? 0}
- Score: ${lead.score}/100

ANÁLISE:
- Problemas: ${JSON.stringify(analysis?.problems ?? [])}
- Oportunidades: ${JSON.stringify(analysis?.opportunities ?? [])}

SERVIÇOS DISPONÍVEIS: Sites institucionais, Landing pages, Automação WhatsApp (chatbot), Tráfego pago (Google/Meta Ads), Gestão de redes sociais, Funis de vendas, SEO, Integrações e automações com IA.

Gere um JSON com:
{
  "recommendation": "Texto de recomendação comercial detalhada (2-3 parágrafos)",
  "servicesRecommended": [
    { "service": "Nome do serviço", "justification": "Por que este serviço", "priceRange": "R$ X - R$ Y" }
  ],
  "proposal": "Proposta de valor completa (3-4 parágrafos com formatação)",
  "messageShort": "Mensagem curta para WhatsApp (max 300 chars, primeira abordagem)",
  "messageFull": "Mensagem completa para WhatsApp (follow-up detalhado com proposta)",
  "prototypeHtml": "Código HTML5+CSS3+JS puro completo para um site para esta empresa, com cara de site feito sob medida por estúdio de design, e não de template. Tom do segmento: ${segConfig.style}. ${describeVariant(variant)} Use somente as cores da paleta informada, declaradas como variáveis CSS em :root. Siga a composição obrigatória indicada acima e não reproduza a ordem padrão de seções de um template. Inclua sempre: nome da empresa, cidade, endereço, telefone, contato por WhatsApp (${lead.whatsapp ?? lead.phone ?? ''}), serviços e uma seção de contato. Mostre avaliações somente se a nota Google e o número de avaliações forem informados. ${PROTOTYPE_DESIGN_RULES} DEVE ser auto-contido em um único HTML, responsivo, com fontes do Google Fonts via CDN. NÃO use React/Vue/Angular.
}

IMPORTANTE: O prototypeHtml DEVE ser um HTML completo e funcional, começando com <!DOCTYPE html>.
Responda com raw JSON apenas, sem code blocks.`

  const encoder = new TextEncoder()
  let streamClosed = false

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = await fetch('https://apps.abacus.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.ABACUSAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'gpt-5.4-mini',
            messages: [{ role: 'user', content: prompt }],
            response_format: { type: 'json_object' },
            stream: true,
            max_tokens: 12000,
          }),
        })

        if (!response.ok) {
          const errText = await response.text().catch(() => 'Unknown error')
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: `LLM API error: ${response.status}` })}\n\n`))
          controller.close()
          streamClosed = true
          return
        }

        const reader = response.body?.getReader()
        if (!reader) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'No response body' })}\n\n`))
          controller.close()
          streamClosed = true
          return
        }

        const decoder = new TextDecoder()
        let buffer = ''
        let partialRead = ''
        let chunkCount = 0

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          partialRead += decoder.decode(value, { stream: true })
          const lines = partialRead.split('\n')
          partialRead = lines.pop() ?? ''

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6)
              if (data === '[DONE]') {
                // Parse and save the complete result
                try {
                  const finalResult = JSON.parse(buffer)
                  await prisma.leadContent.create({
                    data: {
                      leadId,
                      recommendation: finalResult?.recommendation ?? '',
                      servicesRecommended: finalResult?.servicesRecommended ?? [],
                      proposal: finalResult?.proposal ?? '',
                      messageShort: finalResult?.messageShort ?? '',
                      messageFull: finalResult?.messageFull ?? '',
                      prototypeHtml: finalResult?.prototypeHtml ?? '',
                    },
                  })
                  await prisma.lead.update({ where: { id: leadId }, data: { status: 'analyzed' } })
                  await prisma.leadEvent.create({
                    data: { leadId, eventType: 'content_generated', description: 'Conteúdo gerado pela IA' },
                  })

                  if (!streamClosed) {
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'completed', result: finalResult })}\n\n`))
                  }
                } catch (parseErr: any) {
                  if (!streamClosed) {
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'Erro ao processar resposta da IA' })}\n\n`))
                  }
                }
                if (!streamClosed) {
                  controller.close()
                  streamClosed = true
                }
                return
              }
              try {
                const parsed = JSON.parse(data)
                buffer += parsed?.choices?.[0]?.delta?.content ?? ''
                chunkCount++
                if (chunkCount % 5 === 0 && !streamClosed) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'processing', progress: Math.min(95, chunkCount) })}\n\n`))
                }
              } catch {}
            }
          }
        }

        // If we reach here without [DONE], try to parse buffer
        if (buffer && !streamClosed) {
          try {
            const finalResult = JSON.parse(buffer)
            await prisma.leadContent.create({
              data: {
                leadId,
                recommendation: finalResult?.recommendation ?? '',
                servicesRecommended: finalResult?.servicesRecommended ?? [],
                proposal: finalResult?.proposal ?? '',
                messageShort: finalResult?.messageShort ?? '',
                messageFull: finalResult?.messageFull ?? '',
                prototypeHtml: finalResult?.prototypeHtml ?? '',
              },
            })
            await prisma.lead.update({ where: { id: leadId }, data: { status: 'analyzed' } })
            await prisma.leadEvent.create({
              data: { leadId, eventType: 'content_generated', description: 'Conteúdo gerado pela IA' },
            })
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'completed', result: finalResult })}\n\n`))
          } catch {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: 'Erro ao processar resposta' })}\n\n`))
          }
          controller.close()
          streamClosed = true
        }
      } catch (error: any) {
        if (!streamClosed) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'error', message: error?.message ?? 'Erro interno' })}\n\n`))
          controller.close()
          streamClosed = true
        }
      }
    },
    cancel() {
      streamClosed = true
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
