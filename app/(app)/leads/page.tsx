'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Users, Search, Filter, Download, ArrowUpDown,
  ChevronRight, Loader2, Trash2, X, Phone, Globe, CircleOff, Camera,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

function getScoreColor(score: number) {
  if (score >= 70) return 'text-green-400'
  if (score >= 40) return 'text-yellow-400'
  return 'text-red-400'
}

function getScoreBg(score: number) {
  if (score >= 70) return 'bg-green-500'
  if (score >= 40) return 'bg-yellow-500'
  return 'bg-red-500'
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

export default function LeadsPage() {
  const [leads, setLeads] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [nicheFilter, setNicheFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [clearOpen, setClearOpen] = useState(false)
  const [clearing, setClearing] = useState(false)

  useEffect(() => {
    fetchLeads()
  }, [])

  const fetchLeads = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ sortBy: 'score', sortDir: 'desc' })
      const res = await fetch(`/api/leads?${params}`)
      const data = await res.json()
      setLeads(Array.isArray(data) ? data : [])
    } catch {
      toast.error('Erro ao buscar leads')
    } finally {
      setLoading(false)
    }
  }

  // Nichos = segmentos pesquisados, lidos dos próprios leads
  const niches = useMemo(
    () => Array.from(new Set(leads.map((l: any) => l?.category).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [leads],
  )

  const hasFilters = searchQuery !== '' || nicheFilter !== 'all' || statusFilter !== 'all'

  const clearFilters = () => {
    setSearchQuery('')
    setNicheFilter('all')
    setStatusFilter('all')
  }

  const filteredLeads = useMemo(() => {
    let result = [...(leads ?? [])]
    if (searchQuery) {
      result = result.filter((l: any) =>
        (l?.name ?? '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    }
    if (nicheFilter !== 'all') result = result.filter((l: any) => l?.category === nicheFilter)
    if (statusFilter !== 'all') result = result.filter((l: any) => (l?.status ?? 'pending') === statusFilter)
    result.sort((a: any, b: any) => sortDir === 'desc' ? (b?.score ?? 0) - (a?.score ?? 0) : (a?.score ?? 0) - (b?.score ?? 0))
    return result
  }, [leads, searchQuery, nicheFilter, statusFilter, sortDir])

  // Limpa os leads que estão visíveis com os filtros atuais (sem filtro = todos)
  const clearLeads = async () => {
    const ids = filteredLeads.map((l: any) => l?.id).filter((id: unknown) => typeof id === 'number')
    if (ids.length === 0) return
    setClearing(true)
    try {
      const res = await fetch('/api/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error ?? 'Erro')
      toast.success(`${data.deleted} lead(s) removido(s)`)
      setClearOpen(false)
      await fetchLeads()
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao limpar leads')
    } finally {
      setClearing(false)
    }
  }

  const exportCSV = () => {
    if (filteredLeads.length === 0) {
      toast.error('Nenhum lead para exportar')
      return
    }
    const headers = ['Nome', 'Categoria', 'Cidade', 'Estado', 'Score', 'Status', 'Telefone', 'Website', 'Email']
    const rows = filteredLeads.map((l: any) => [
      l?.name ?? '', l?.category ?? '', l?.city ?? '', l?.state ?? '',
      l?.score ?? 0, l?.status ?? '', l?.phone ?? '', l?.website ?? '', l?.email ?? '',
    ])
    const csv = [headers.join(','), ...rows.map((r: any[]) => r.map((v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads_apice_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exportado!')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <Users className="w-7 h-7 text-primary" />
            Leads
          </h1>
          <p className="text-muted-foreground mt-1">{filteredLeads.length} leads encontrados</p>
        </div>
        <button
          onClick={exportCSV}
          className="inline-flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-colors"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-card rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="Buscar por nome..."
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={nicheFilter}
            onChange={(e) => setNicheFilter(e.target.value)}
            className="px-3 py-2.5 bg-card rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Todos os nichos</option>
            {niches.map((niche) => (
              <option key={niche} value={niche}>{niche}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 bg-card rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Todos os status</option>
            <option value="pending">Pendentes</option>
            <option value="analyzed">Analisados</option>
            <option value="approved">Aprovados</option>
            <option value="rejected">Rejeitados</option>
          </select>
          <button
            onClick={() => setSortDir((d) => d === 'desc' ? 'asc' : 'desc')}
            className="px-3 py-2.5 bg-card rounded-lg border border-border text-sm hover:bg-secondary transition-colors flex items-center gap-1.5"
          >
            <ArrowUpDown className="w-4 h-4" />
            Score {sortDir === 'desc' ? '↓' : '↑'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 -mt-2">
        <button
          onClick={clearFilters}
          disabled={!hasFilters}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <X className="w-4 h-4" />
          Limpar filtros
        </button>
        <button
          onClick={() => setClearOpen(true)}
          disabled={filteredLeads.length === 0 || clearing}
          className="inline-flex items-center gap-2 px-4 py-2 bg-red-500/15 text-red-400 rounded-lg text-sm font-medium hover:bg-red-500/25 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          {hasFilters ? `Limpar ${filteredLeads.length} lead(s) filtrado(s)` : 'Limpar todos os leads'}
        </button>
      </div>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {filteredLeads.length} lead(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              {hasFilters
                ? 'Serão removidos apenas os leads que aparecem com os filtros atuais.'
                : 'Serão removidos todos os leads visíveis para você.'}{' '}
              Análises, conteúdos, notas e histórico desses leads também serão apagados. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={clearing}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                clearLeads()
              }}
              disabled={clearing}
              className="bg-red-600 hover:bg-red-700"
            >
              {clearing ? 'Removendo...' : 'Remover'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Leads Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 rounded-xl border border-border shimmer" />
          ))}
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl">
          <Filter className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">Nenhum lead encontrado</p>
          <Link href="/search" className="text-primary text-sm hover:underline mt-2 inline-block">
            Iniciar uma busca
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLeads.map((lead: any, i: number) => (
            <motion.div
              key={lead?.id ?? i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              transition={{ delay: Math.min(i, 12) * 0.03, duration: 0.3, ease: 'easeOut' }}
            >
              <Link
                href={`/leads/${lead?.id}`}
                className="block bg-card rounded-xl border border-border p-5 shadow-sm hover:shadow-md hover:border-primary/30 transition-all group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                      {lead?.name ?? 'Lead'}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      {lead?.category ?? ''} • {lead?.city ?? ''}/{lead?.state ?? ''}
                    </p>
                    {lead?.phone && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                        <Phone className="w-3 h-3 shrink-0" />
                        {lead.phone}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={`font-mono text-lg font-bold ${getScoreColor(lead?.score ?? 0)}`}>
                      {lead?.score ?? 0}
                    </span>
                    {getStatusBadge(lead?.status ?? 'pending')}
                  </div>
                </div>
                {/* Score bar */}
                <div className="mt-3 h-1.5 bg-secondary rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${getScoreBg(lead?.score ?? 0)}`}
                    style={{ width: `${Math.min(lead?.score ?? 0, 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="flex items-center gap-3 text-xs text-muted-foreground">
                    {lead?.website ? (
                      <span className="flex items-center gap-1"><Globe className="w-3 h-3" />Site</span>
                    ) : (
                      <span className="flex items-center gap-1 text-red-400/90"><CircleOff className="w-3 h-3" />Sem site</span>
                    )}
                    {lead?.instagram && (
                      <span className="flex items-center gap-1"><Camera className="w-3 h-3" />Instagram</span>
                    )}
                  </span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
