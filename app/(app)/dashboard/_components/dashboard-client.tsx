'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { ArrowUpRight } from 'lucide-react'
import { PlanBanner } from '../../_components/plan-banner'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { scoreTextClass, statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'

const StatusChart = dynamic(() => import('./status-chart'), {
  ssr: false,
  loading: () => <div className="h-full w-full shimmer rounded-md" />,
})

interface DashboardStats {
  total: number
  approved: number
  pending: number
  rejected: number
  analyzed: number
  avgScore: number
  recentLeads: any[]
  statusData: any[]
}

const metrics = [
  { key: 'total', label: 'Leads' },
  { key: 'pending', label: 'Pendentes' },
  { key: 'analyzed', label: 'Analisados' },
  { key: 'approved', label: 'Aprovados' },
  { key: 'avgScore', label: 'Score médio' },
] as const

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    let start = 0
    const increment = Math.max(1, Math.floor(value / 30))
    const timer = setInterval(() => {
      start += increment
      if (start >= value) {
        setDisplay(value)
        clearInterval(timer)
      } else {
        setDisplay(start)
      }
    }, 30)
    return () => clearInterval(timer)
  }, [value])
  return <span className="num">{display}</span>
}

export function DashboardClient() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/dashboard/stats')
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-12 w-64 shimmer rounded-md" />
        <div className="h-24 shimmer rounded-lg border border-border" />
        <div className="h-64 shimmer rounded-lg border border-border" />
      </div>
    )
  }

  const recent = stats?.recentLeads ?? []
  const today = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] capitalize tracking-wide text-muted-foreground">{today}</p>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight md:text-[28px]">Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/leads"
            className="rounded-md border border-border px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-muted-foreground/40 hover:text-foreground"
          >
            Ver leads
          </Link>
          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Nova busca
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <PlanBanner />

      {/* Indicadores */}
      <section
        aria-label="Indicadores"
        className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card md:grid-cols-5"
      >
        {metrics.map((m, i) => (
          <div
            key={m.key}
            className={cn(
              'px-5 py-4',
              i % 2 === 1 && 'border-l border-border',
              i > 1 && 'border-t border-border md:border-t-0',
              i > 0 && 'md:border-l md:border-border',
            )}
          >
            <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{m.label}</p>
            <p
              className={cn(
                'num mt-2 font-mono text-2xl font-semibold tracking-tight',
                m.key === 'avgScore' && scoreTextClass(stats?.avgScore ?? 0),
              )}
            >
              <AnimatedNumber value={(stats as any)?.[m.key] ?? 0} />
              {m.key === 'avgScore' && (
                <span className="ml-0.5 font-sans text-xs font-normal text-muted-foreground">/100</span>
              )}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-2">
          <PanelHeader
            title="Distribuição por status"
            actions={<span className="num font-mono text-xs text-muted-foreground">{stats?.total ?? 0} leads</span>}
          />
          <div className="h-64 px-3 py-4">
            <StatusChart data={stats?.statusData ?? []} />
          </div>
        </Panel>

        <Panel className="lg:col-span-3">
          <PanelHeader
            title="Leads recentes"
            actions={
              <Link
                href="/leads"
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                Ver todos
              </Link>
            }
          />
          {recent.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <p className="text-sm text-muted-foreground">Nenhum lead ainda.</p>
              <Link
                href="/search"
                className="mt-3 inline-block text-sm font-medium text-primary hover:underline"
              >
                Iniciar uma busca
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((lead: any) => {
                const meta = statusMeta(lead?.status)
                return (
                  <li key={lead?.id}>
                    <Link
                      href={`/leads/${lead?.id}`}
                      className="group grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-3 transition-colors hover:bg-secondary/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium transition-colors group-hover:text-primary">
                          {lead?.name ?? 'Lead'}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {[lead?.category, lead?.city].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
                          <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
                          {meta.label}
                        </span>
                        <span
                          className={cn(
                            'num w-7 text-right font-mono text-sm font-semibold',
                            scoreTextClass(lead?.score ?? 0),
                          )}
                        >
                          {lead?.score ?? 0}
                        </span>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
