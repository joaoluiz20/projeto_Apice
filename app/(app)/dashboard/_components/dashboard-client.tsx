'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import dynamic from 'next/dynamic'
import { ArrowUpRight } from 'lucide-react'
import { PlanBanner } from '../../_components/plan-banner'

const StatusChart = dynamic(() => import('./status-chart'), { ssr: false, loading: () => <div className="h-full w-full shimmer rounded-md" /> })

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
  { key: 'approved', label: 'Aprovados' },
  { key: 'rejected', label: 'Rejeitados' },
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

function getScoreColor(score: number) {
  if (score >= 70) return 'text-green-400'
  if (score >= 40) return 'text-yellow-400'
  return 'text-red-400'
}

const STATUS: Record<string, { label: string; dot: string }> = {
  pending: { label: 'Pendente', dot: 'bg-yellow-400' },
  analyzing: { label: 'Analisando', dot: 'bg-blue-400' },
  analyzed: { label: 'Analisado', dot: 'bg-blue-400' },
  notified: { label: 'Notificado', dot: 'bg-purple-400' },
  approved: { label: 'Aprovado', dot: 'bg-green-400' },
  rejected: { label: 'Rejeitado', dot: 'bg-red-400' },
}

function StatusText({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, dot: 'bg-muted-foreground' }
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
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
      <div className="space-y-10">
        <div className="h-16 w-72 shimmer rounded-md" />
        <div className="h-28 shimmer rounded-md border border-border" />
        <div className="h-72 shimmer rounded-md border border-border" />
      </div>
    )
  }

  const recent = stats?.recentLeads ?? []
  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })

  return (
    <motion.div
      className="space-y-12"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      {/* Cabeçalho */}
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground capitalize">{today}</p>
          <h1 className="font-display mt-2 text-3xl md:text-4xl font-bold tracking-tight">Prospecção</h1>
        </div>
        <Link
          href="/search"
          className="inline-flex items-center gap-2 self-start sm:self-auto rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          Nova busca
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </header>

      {/* Banner do plano: aparece logo após o login */}
      <PlanBanner />

      {/* Métricas em faixa única */}
      <section aria-label="Indicadores" className="grid grid-cols-2 md:grid-cols-5 border-y border-border">
        {metrics.map((m, i) => (
          <div
            key={m.key}
            className={[
              'py-6 px-5',
              i % 2 === 1 ? 'border-l border-border' : '',
              i > 1 ? 'border-t border-border md:border-t-0' : '',
              i > 0 ? 'md:border-l md:border-border' : '',
            ].join(' ')}
          >
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{m.label}</p>
            <p className={`mt-3 font-mono text-3xl font-semibold tracking-tight num ${m.key === 'avgScore' ? getScoreColor(stats?.avgScore ?? 0) : ''}`}>
              <AnimatedNumber value={(stats as any)?.[m.key] ?? 0} />
              {m.key === 'avgScore' && <span className="text-sm text-muted-foreground font-normal"> /100</span>}
            </p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-5">
        {/* Gráfico */}
        <section className="lg:col-span-2">
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold">Distribuição por status</h2>
            <span className="text-xs text-muted-foreground num">{stats?.total ?? 0} leads</span>
          </div>
          <div className="h-64 mt-6">
            <StatusChart data={stats?.statusData ?? []} />
          </div>
        </section>

        {/* Leads recentes */}
        <section className="lg:col-span-3">
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold">Leads recentes</h2>
            <Link href="/leads" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
              Ver todos
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="py-12 text-sm text-muted-foreground">Nenhum lead ainda. Comece por uma busca.</p>
          ) : (
            <ul>
              {recent.map((lead: any, i: number) => (
                <motion.li
                  key={lead?.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 + i * 0.04, duration: 0.3 }}
                  className="border-b border-border/70"
                >
                  <Link
                    href={`/leads/${lead?.id}`}
                    className="group grid grid-cols-[1fr_auto] items-center gap-4 py-4 transition-colors hover:text-primary"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{lead?.name ?? 'Lead'}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[lead?.category, lead?.city].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-5">
                      <StatusText status={lead?.status ?? 'pending'} />
                      <span className={`w-8 text-right font-mono text-sm font-semibold num ${getScoreColor(lead?.score ?? 0)}`}>
                        {lead?.score ?? 0}
                      </span>
                    </div>
                  </Link>
                </motion.li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </motion.div>
  )
}
