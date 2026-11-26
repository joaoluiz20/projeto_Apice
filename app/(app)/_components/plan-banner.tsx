'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

type PlanInfo = {
  plan: {
    id: string
    name: string
    priceLabel: string
    leadsPerMonth: number
    analysesPerMonth: number
    canPdf: boolean
    canSite: boolean
    canWhatsapp: boolean
  }
  leadsUsed: number
  analysesUsed: number
  leadsLeft: number
  analysesLeft: number
  isAdmin: boolean
}

function UsageBar({ label, used, total }: { label: string; used: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
  const full = used >= total
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
        <span className={cn('num font-mono text-[11px]', full ? 'text-destructive' : 'text-muted-foreground')}>
          {used}/{total}
        </span>
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn('h-full rounded-full transition-all duration-normal', full ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function PlanBanner() {
  const [info, setInfo] = useState<PlanInfo | null>(null)

  useEffect(() => {
    fetch('/api/plan')
      .then((r) => r.json())
      .then((d) => setInfo(d?.plan ? d : null))
      .catch(() => setInfo(null))
  }, [])

  if (!info) return null

  const isPro = info.plan.id === 'pro'
  const exhausted = info.leadsLeft <= 0 || info.analysesLeft <= 0

  return (
    <section
      aria-label="Seu plano"
      className="rounded-lg border border-border bg-card px-5 py-4"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Plano atual</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-base font-semibold tracking-tight">{info.plan.name}</span>
            <span className="num font-mono text-[11px] text-muted-foreground">{info.plan.priceLabel}/mês</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {info.isAdmin
              ? 'Administrador — sem limites de plano.'
              : exhausted
                ? 'Limite do mês atingido. Faça upgrade para continuar.'
                : isPro
                  ? 'PDF, criação de site e WhatsApp liberados.'
                  : info.plan.canWhatsapp
                    ? 'WhatsApp liberado. PDF e criação de site estão no plano Pro.'
                    : 'WhatsApp, PDF e criação de site não estão incluídos no Free.'}
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 lg:w-[340px]">
          <UsageBar label="Leads" used={info.leadsUsed} total={info.plan.leadsPerMonth} />
          <UsageBar label="Análises" used={info.analysesUsed} total={info.plan.analysesPerMonth} />
        </div>

        <Link
          href="/plans"
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-md border border-border px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary lg:self-auto"
        >
          {isPro ? 'Ver planos' : 'Fazer upgrade'}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  )
}
