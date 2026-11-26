// Rótulos e estilos de status de lead — fonte única para dashboard, lista e detalhe.

export type StatusMeta = { label: string; dot: string; badge: string }

const META: Record<string, StatusMeta> = {
  pending: {
    label: 'Pendente',
    dot: 'bg-warning',
    badge: 'bg-[hsl(var(--warning)/0.12)] text-warning',
  },
  analyzing: {
    label: 'Analisando',
    dot: 'bg-primary',
    badge: 'bg-[hsl(var(--primary)/0.12)] text-primary',
  },
  analyzed: {
    label: 'Analisado',
    dot: 'bg-muted-foreground',
    badge: 'bg-secondary text-muted-foreground',
  },
  notified: {
    label: 'Notificado',
    dot: 'bg-[hsl(var(--chart-4))]',
    badge: 'bg-[hsl(var(--chart-4)/0.12)] text-[hsl(var(--chart-4))]',
  },
  approved: {
    label: 'Aprovado',
    dot: 'bg-success',
    badge: 'bg-[hsl(var(--success)/0.12)] text-success',
  },
  rejected: {
    label: 'Rejeitado',
    dot: 'bg-destructive',
    badge: 'bg-[hsl(var(--destructive)/0.12)] text-destructive',
  },
}

export function statusMeta(status?: string | null): StatusMeta {
  return META[status ?? 'pending'] ?? { label: status ?? '—', dot: 'bg-muted-foreground', badge: 'bg-secondary text-muted-foreground' }
}

export function scoreTone(score: number): 'low' | 'medium' | 'high' {
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

export function scoreTextClass(score: number): string {
  return score >= 70 ? 'text-success' : score >= 40 ? 'text-warning' : 'text-destructive'
}

export function scoreBarClass(score: number): string {
  return score >= 70 ? 'bg-success' : score >= 40 ? 'bg-warning' : 'bg-destructive'
}
