// Limites de uso em memória (por instância). Simples e sem migração de banco;
// suficiente para o deploy atual de instância única.

const buckets = new Map<string, number[]>()

export type RateResult = {
  allowed: boolean
  /** Segundos até o limite liberar de novo (quando bloqueado). */
  retryAfterSec: number
}

// Janela máxima usada no app (1 hora) para a limpeza periódica.
const MAX_WINDOW_MS = 60 * 60 * 1000
let lastCleanup = Date.now()

function cleanup() {
  const cutoff = Date.now() - MAX_WINDOW_MS
  for (const [key, hits] of buckets) {
    const recent = hits.filter((t) => t > cutoff)
    if (recent.length === 0) buckets.delete(key)
    else buckets.set(key, recent)
  }
}

// Verifica se a chave (ex.: "search:userId" ou "login:ip") pode passar.
export function checkRateLimit(key: string, max: number, windowMs: number): RateResult {
  const now = Date.now()
  if (now - lastCleanup > 10 * 60 * 1000) {
    lastCleanup = now
    cleanup()
  }

  const windowStart = now - windowMs
  const hits = (buckets.get(key) ?? []).filter((t) => t > windowStart)

  if (hits.length >= max) {
    const retryAfterSec = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000))
    buckets.set(key, hits)
    return { allowed: false, retryAfterSec }
  }

  hits.push(now)
  buckets.set(key, hits)
  return { allowed: true, retryAfterSec: 0 }
}

// IP do cliente (o app roda atrás de proxy/preview, então usar x-forwarded-for).
export function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'desconhecido'
}
