'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  LayoutDashboard, Users, CheckCircle, XCircle, Clock, TrendingUp,
  Search, ArrowRight, Zap, BarChart3,
} from 'lucide-react'
import dynamic from 'next/dynamic'

const StatusChart = dynamic(() => import('./status-chart'), { ssr: false, loading: () => <div className="h-64 bg-secondary/50 rounded-lg animate-pulse" /> })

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

const metricCards = [
  { key: 'total', label: 'Total de Leads', icon: Users, color: 'text-blue-400' },
  { key: 'approved', label: 'Aprovados', icon: CheckCircle, color: 'text-green-400' },
  { key: 'pending', label: 'Pendentes', icon: Clock, color: 'text-yellow-400' },
  { key: 'rejected', label: 'Rejeitados', icon: XCircle, color: 'text-red-400' },
  { key: 'avgScore', label: 'Score Médio', icon: TrendingUp, color: 'text-primary' },
]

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
  return <span>{display}</span>
}

function getScoreColor(score: number) {
  if (score >= 70) return 'text-green-400'
  if (score >= 40) return 'text-yellow-400'
  return 'text-red-400'
}

function getStatusBadge(status: string) {
  const styles: Record<string, string> = {
    pending: 'bg-yellow-500/15 text-yellow-400',
    analyzing: 'bg-blue-500/15 text-blue-400',
    analyzed: 'bg-blue-500/15 text-blue-400',
    notified: 'bg-purple-500/15 text-purple-400',
    approved: 'bg-green-500/15 text-green-400',
    rejected: 'bg-red-500/15 text-red-400',
  }
  const labels: Record<string, string> = {
    pending: 'Pendente',
    analyzing: 'Analisando',
    analyzed: 'Analisado',
    notified: 'Notificado',
    approved: 'Aprovado',
    rejected: 'Rejeitado',
  }
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] ?? 'bg-muted text-muted-foreground'}`}>
      {labels[status] ?? status}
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
      <div className="space-y-6">
        <div className="h-10 w-64 bg-secondary rounded animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-border shimmer" />
          ))}
        </div>
        <div className="h-64 rounded-xl border border-border shimmer" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <LayoutDashboard className="w-7 h-7 text-primary" />
            Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">Visão geral da sua prospecção comercial</p>
        </div>
        <Link
          href="/search"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:opacity-90 transition-opacity"
        >
          <Search className="w-4 h-4" />
          Nova Busca
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {metricCards.map((card, i) => (
          <motion.div
            key={card.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -3, transition: { duration: 0.2, delay: 0 } }}
            transition={{ delay: i * 0.1, duration: 0.4, ease: 'easeOut' }}
            className="bg-card rounded-xl border border-border p-5 shadow-sm hover:shadow-md hover:border-primary/30 transition-[box-shadow,border-color]"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">{card.label}</span>
              <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-secondary/70">
                <card.icon className={`w-4 h-4 ${card.color}`} />
              </span>
            </div>
            <p className="text-2xl md:text-3xl font-bold font-mono tracking-tight">
              <AnimatedNumber value={(stats as any)?.[card.key] ?? 0} />
            </p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-card rounded-xl border border-border p-5 shadow-sm"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-primary" />
            Distribuição por Status
          </h2>
          <div className="h-64">
            <StatusChart data={stats?.statusData ?? []} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-card rounded-xl border border-border p-5 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              Leads Recentes
            </h2>
            <Link href="/leads" className="text-xs text-primary hover:underline flex items-center gap-1">
              Ver todos <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(stats?.recentLeads ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhum lead encontrado. Inicie uma busca!</p>
            ) : (
              (stats?.recentLeads ?? []).map((lead: any, i: number) => (
                <motion.div
                  key={lead?.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.45 + i * 0.05, duration: 0.3, ease: 'easeOut' }}
                >
                <Link
                  href={`/leads/${lead?.id}`}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-secondary/50 transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">{lead?.name ?? 'Lead'}</p>
                    <p className="text-xs text-muted-foreground">{lead?.category ?? ''} • {lead?.city ?? ''}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`font-mono text-sm font-bold ${getScoreColor(lead?.score ?? 0)}`}>
                      {lead?.score ?? 0}
                    </span>
                    {getStatusBadge(lead?.status ?? 'pending')}
                  </div>
                </Link>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>
      </div>
    </div>
  )
}
