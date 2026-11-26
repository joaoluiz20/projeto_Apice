'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Search, Filter, Download, ArrowUpDown, ArrowUp, ArrowDown,
  ChevronRight, Trash2, X, Globe, CircleOff, Camera, Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Input, Select } from '@/components/ui/field'
import { Panel } from '@/components/ui/panel'
import { scoreBarClass, scoreTextClass, statusMeta } from '@/lib/status'
import { cn } from '@/lib/utils'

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

  const niches = useMemo(
    () =>
      Array.from(new Set(leads.map((l: any) => l?.category).filter(Boolean) as string[])).sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      ),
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
      result = result.filter((l: any) => (l?.name ?? '').toLowerCase().includes(searchQuery.toLowerCase()))
    }
    if (nicheFilter !== 'all') result = result.filter((l: any) => l?.category === nicheFilter)
    if (statusFilter !== 'all') result = result.filter((l: any) => (l?.status ?? 'pending') === statusFilter)
    result.sort((a: any, b: any) =>
      sortDir === 'desc' ? (b?.score ?? 0) - (a?.score ?? 0) : (a?.score ?? 0) - (b?.score ?? 0),
    )
    return result
  }, [leads, searchQuery, nicheFilter, statusFilter, sortDir])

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
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">Leads</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="num font-mono">{filteredLeads.length}</span>
            {hasFilters ? ` de ${leads.length}` : ''} leads na sua carteira
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-muted-foreground/40 hover:text-foreground"
          >
            <Download className="h-4 w-4" />
            Exportar
          </button>
          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Nova busca
          </Link>
        </div>
      </header>

      {/* Filtros */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            placeholder="Buscar por nome"
            aria-label="Buscar leads por nome"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={nicheFilter}
            onChange={(e) => setNicheFilter(e.target.value)}
            aria-label="Filtrar por nicho"
            className="w-auto min-w-[150px]"
          >
            <option value="all">Todos os nichos</option>
            {niches.map((niche) => (
              <option key={niche} value={niche}>{niche}</option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filtrar por status"
            className="w-auto min-w-[150px]"
          >
            <option value="all">Todos os status</option>
            <option value="pending">Pendentes</option>
            <option value="analyzed">Analisados</option>
            <option value="approved">Aprovados</option>
            <option value="rejected">Rejeitados</option>
          </Select>
          <button
            onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:border-muted-foreground/40 hover:text-foreground"
            aria-label={`Ordenar por score ${sortDir === 'desc' ? 'decrescente' : 'crescente'}`}
          >
            <ArrowUpDown className="h-4 w-4" />
            Score
            {sortDir === 'desc' ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={clearFilters}
          disabled={!hasFilters}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <X className="h-3.5 w-3.5" />
          Limpar filtros
        </button>
        <button
          onClick={() => setClearOpen(true)}
          disabled={filteredLeads.length === 0 || clearing}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-[hsl(var(--destructive)/0.1)] disabled:pointer-events-none disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {hasFilters ? `Remover ${filteredLeads.length} filtrado(s)` : 'Remover todos'}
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {clearing ? 'Removendo...' : 'Remover'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {loading ? (
        <Panel className="divide-y divide-border">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-4">
              <div className="h-3 w-1/3 shimmer rounded" />
              <div className="ml-auto h-3 w-16 shimmer rounded" />
            </div>
          ))}
        </Panel>
      ) : filteredLeads.length === 0 ? (
        <Panel className="px-6 py-16 text-center">
          <Filter className="mx-auto mb-3 h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm font-medium">
            {hasFilters ? 'Nenhum lead com esses filtros' : 'Sua carteira está vazia'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
            {hasFilters
              ? 'Ajuste os filtros ou limpe a seleção para ver todos os leads.'
              : 'Faça uma busca por cidade e segmento para começar a prospectar.'}
          </p>
          <Link
            href={hasFilters ? '/leads' : '/search'}
            onClick={hasFilters ? clearFilters : undefined}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            {hasFilters ? 'Limpar filtros' : 'Iniciar busca'}
          </Link>
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          {/* Cabeçalho da tabela (desktop) */}
          <div className="hidden grid-cols-[1fr_120px_130px_120px_32px] items-center gap-4 border-b border-border px-5 py-2.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground md:grid">
            <span>Empresa</span>
            <span>Score</span>
            <span>Status</span>
            <span>Presença</span>
            <span />
          </div>

          <ul className="divide-y divide-border">
            {filteredLeads.map((lead: any, i: number) => {
              const meta = statusMeta(lead?.status)
              const score = lead?.score ?? 0
              return (
                <motion.li
                  key={lead?.id ?? i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: Math.min(i, 12) * 0.02, duration: 0.25 }}
                >
                  <Link
                    href={`/leads/${lead?.id}`}
                    className="group grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-secondary/40 md:grid-cols-[1fr_120px_130px_120px_32px]"
                  >
                    {/* Empresa */}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium transition-colors group-hover:text-primary">
                        {lead?.name ?? 'Lead'}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[lead?.category, [lead?.city, lead?.state].filter(Boolean).join('/')]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <div className="mt-2 flex items-center gap-3 md:hidden">
                        <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-medium', meta.badge)}>
                          {meta.label}
                        </span>
                        <span className={cn('num font-mono text-xs font-semibold', scoreTextClass(score))}>
                          {score}
                        </span>
                      </div>
                    </div>

                    {/* Score */}
                    <div className="hidden items-center gap-2 md:flex">
                      <span className={cn('num w-6 font-mono text-sm font-semibold', scoreTextClass(score))}>
                        {score}
                      </span>
                      <div className="h-1 w-14 overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn('h-full rounded-full', scoreBarClass(score))}
                          style={{ width: `${Math.min(score, 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Status */}
                    <div className="hidden md:block">
                      <span className={cn('inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium', meta.badge)}>
                        <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
                        {meta.label}
                      </span>
                    </div>

                    {/* Presença digital */}
                    <div className="hidden items-center gap-2.5 text-xs text-muted-foreground md:flex">
                      {lead?.website ? (
                        <span className="inline-flex items-center gap-1" title="Possui site">
                          <Globe className="h-3.5 w-3.5" />
                          Site
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-destructive/90" title="Sem site">
                          <CircleOff className="h-3.5 w-3.5" />
                          Sem site
                        </span>
                      )}
                      {lead?.instagram && (
                        <span className="inline-flex items-center gap-1" title="Possui Instagram">
                          <Camera className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-primary" />
                  </Link>
                </motion.li>
              )
            })}
          </ul>
        </Panel>
      )}
    </div>
  )
}
