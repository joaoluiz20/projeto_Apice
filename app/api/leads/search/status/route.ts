export const dynamic = 'force-dynamic'

import { NextRequest } from 'next/server'
import { getSessionUser } from '@/lib/authz'
import { jobs } from '@/lib/search-jobs'

export async function GET(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) {
    return new Response('Não autorizado', { status: 401 })
  }

  const jobId = request.nextUrl.searchParams.get('jobId')
  if (!jobId) {
    return new Response('jobId obrigatório', { status: 400 })
  }

  const existingJob = jobs.get(jobId)
  if (existingJob && existingJob.ownerId !== user.id && !user.isAdmin) {
    return new Response('Não autorizado', { status: 403 })
  }

  const encoder = new TextEncoder()
  let closed = false

  const stream = new ReadableStream({
    async start(controller) {
      let lastMessageIndex = 0

      const interval = setInterval(() => {
        if (closed) {
          clearInterval(interval)
          return
        }
        const job = jobs.get(jobId)
        if (!job) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: 'Job não encontrado' })}\n\n`))
          clearInterval(interval)
          controller.close()
          closed = true
          return
        }

        const newMessages = (job.messages ?? []).slice(lastMessageIndex)
        lastMessageIndex = job.messages?.length ?? 0

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({
          progress: job.progress ?? 0,
          messages: newMessages,
          leadIds: job.leadIds ?? [],
          done: job.done ?? false,
          error: job.error ?? null,
        })}\n\n`))

        if (job.done) {
          clearInterval(interval)
          controller.close()
          closed = true
          jobs.delete(jobId)
        }
      }, 500)

      // Timeout after 2 minutes
      setTimeout(() => {
        if (!closed) {
          clearInterval(interval)
          controller.close()
          closed = true
        }
      }, 120000)
    },
    cancel() {
      closed = true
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
