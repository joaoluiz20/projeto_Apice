'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowUpRight, Sparkles } from 'lucide-react'

type PlanInfo = {
  plan: { id: string; name: string; priceLabel: string; leadsPerMonth: number; analysesPerMonth: number; canPdf: boolean; canSite: boolean }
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
        <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
        <span className={`num font-mono text-xs ${full ? 'text-destructive' : 'text-muted-foreground'}`}>
          {used}/{total}
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={`h-full rounded-full transition-all duration-normal ${full ? 'bg-destructive' : 'bg-primary'}`}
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
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      aria-label="Seu plano"
      className="rounded-lg border border-border bg-card p-5"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary">
            <Sparkles className="h-4 w-4 text-primary" />
          </span>
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Plano atual</p>
            <p className="font-display text-lg font-semibold tracking-tight">
              {info.plan.name}
              <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{info.plan.priceLabel}/mês</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {info.isAdmin
                ? 'Administrador: sem limites de plano.'
                : exhausted
                  ? 'Limite do mês atingido. Faça upgrade para continuar prospectando.'
                  : isPro
                    ? 'Relatório em PDF e criação de site liberados.'
                    : 'Relatório em PDF e criação de site estão no plano Pro.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 md:min-w-[360px]">
          <UsageBar label="Leads no mês" used={info.leadsUsed} total={info.plan.leadsPerMonth} />
          <UsageBar label="Análises no mês" used={info.analysesUsed} total={info.plan.analysesPerMonth} />
        </div>

        <Link
          href="/plans"
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 md:self-auto"
        >
          {isPro ? 'Ver planos' : 'Fazer upgrade'}
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </motion.section>
  )
}
