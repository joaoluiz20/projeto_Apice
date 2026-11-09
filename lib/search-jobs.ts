export type SearchJob = {
  ownerId: string
  startedAt: number
  progress: number
  messages: string[]
  leadIds: number[]
  done: boolean
  error?: string
}

export const jobs = new Map<string, SearchJob>()

// Uma busca legítima termina em ~1 minuto; jobs mais antigos que isso
// (aba fechada antes de acompanhar, erro travado) podem ser descartados.
const JOB_TTL_MS = 2 * 60 * 60 * 1000

// Remove jobs antigos para a memória não crescer sem limite.
// Jobs finalizados ganham 10 min de carência (o cliente ainda pode estar lendo);
// os travados (nunca terminaram) caem fora depois de 2 h.
export function purgeOldJobs() {
  const now = Date.now()
  const doneCutoff = now - 10 * 60 * 1000
  const stuckCutoff = now - JOB_TTL_MS
  for (const [id, job] of jobs) {
    if (job.done ? job.startedAt < doneCutoff : job.startedAt < stuckCutoff) jobs.delete(id)
  }
}
