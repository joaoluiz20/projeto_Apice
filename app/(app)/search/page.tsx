'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Search, MapPin, Building2, Tag, Hash, Loader2, CheckCircle2,
  AlertCircle, Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { BRAZILIAN_STATES } from '@/lib/demo-leads'
import { UpgradeDialog } from '../_components/upgrade-dialog'

const SEGMENTS = [
  'Dentistas','Clínicas','Restaurantes','Imobiliárias','Academias',
  'Salões de Beleza','Barbearias','Estéticas','Oficinas','Escritórios',
  'Hotéis','Pousadas','Escolas','Cursos','Profissionais Liberais','Empresas B2B',
]

export default function SearchPage() {
  const router = useRouter()
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [segment, setSegment] = useState('')
  const [customSegment, setCustomSegment] = useState('')
  const [keyword, setKeyword] = useState('')
  const [limit, setLimit] = useState(10)
  const [searching, setSearching] = useState(false)
  const [progress, setProgress] = useState(0)
  const [messages, setMessages] = useState<string[]>([])
  const [done, setDone] = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradeMessage, setUpgradeMessage] = useState('')
  const logRef = useRef<HTMLDivElement>(null)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    const finalSegment = segment === 'custom' ? customSegment : segment
    if (!city || !state || !finalSegment) {
      toast.error('Preencha cidade, estado e segmento')
      return
    }

    setSearching(true)
    setProgress(0)
    setMessages([])
    setDone(false)

    try {
      const res = await fetch('/api/leads/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ city, state, segment: finalSegment, keyword: keyword || null, limit }),
      })
      const data = await res.json()
      if (!res.ok) {
        // Limite do plano: abre a janela de upgrade em vez de só avisar.
        if (data?.code === 'plan_limit') {
          setUpgradeMessage(data?.error ?? '')
          setUpgradeOpen(true)
        } else {
          toast.error(data?.error ?? 'Erro ao iniciar busca')
        }
        setSearching(false)
        return
      }

      // Listen to SSE
      const eventSource = new EventSource(`/api/leads/search/status?jobId=${data.jobId}`)
      eventSource.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data)
          setProgress(parsed?.progress ?? 0)
          if (parsed?.messages?.length > 0) {
            setMessages((prev) => [...prev, ...(parsed.messages ?? [])])
            setTimeout(() => {
              logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' })
            }, 100)
          }
          if (parsed?.done) {
            setDone(true)
            eventSource.close()
            if (parsed?.error) {
              toast.error(parsed.error)
            } else {
              toast.success(`Prospecção finalizada! ${parsed?.leadIds?.length ?? 0} leads coletados.`)
            }
          }
        } catch {}
      }
      eventSource.onerror = () => {
        eventSource.close()
        setDone(true)
      }
    } catch {
      toast.error('Erro ao iniciar busca')
      setSearching(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
          <Search className="w-7 h-7 text-primary" />
          Nova Busca
        </h1>
        <p className="text-muted-foreground mt-1">Encontre empresas e gere leads qualificados automaticamente</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Search Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-xl border border-border p-6 shadow-sm"
        >
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-primary" /> Cidade *
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Ex: São Paulo"
                  required
                  disabled={searching && !done}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Estado *</label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  required
                  disabled={searching && !done}
                >
                  <option value="">Selecione</option>
                  {BRAZILIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-1.5 block flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary" /> Bairro (opcional)
              </label>
              <input
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder="Ex: Centro"
                disabled={searching && !done}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1.5 block flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-primary" /> Segmento *
              </label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                required
                disabled={searching && !done}
              >
                <option value="">Selecione</option>
                {SEGMENTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="custom">Personalizado...</option>
              </select>
              {segment === 'custom' && (
                <input
                  type="text"
                  value={customSegment}
                  onChange={(e) => setCustomSegment(e.target.value)}
                  className="w-full mt-2 px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Digite o segmento"
                  required
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium mb-1.5 block flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-primary" /> Palavra-chave
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Opcional"
                  disabled={searching && !done}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1.5 block">Quantidade</label>
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  disabled={searching && !done}
                >
                  {[5, 10, 15, 20].map((n) => (
                    <option key={n} value={n}>{n} leads</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={searching && !done}
              className="w-full py-3 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {searching && !done ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Prospectando...</>
              ) : (
                <><Zap className="w-4 h-4" /> Iniciar Prospecção</>
              )}
            </button>

            {done && (
              <button
                type="button"
                onClick={() => router.push('/leads')}
                className="w-full py-3 bg-green-600 text-white rounded-lg font-medium text-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" /> Ver Leads Coletados
              </button>
            )}
          </form>
        </motion.div>

        {/* Progress Panel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card rounded-xl border border-border p-6 shadow-sm"
        >
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-primary" />
            Progresso da Busca
          </h2>

          {/* Progress bar */}
          <div className="mb-4">
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>Progresso</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>

          {/* Log messages */}
          <div
            ref={logRef}
            className="h-72 overflow-y-auto bg-background/50 rounded-lg p-3 space-y-1 font-mono text-xs"
          >
            {messages.length === 0 ? (
              <p className="text-muted-foreground">Aguardando início da busca...</p>
            ) : (
              messages.map((msg, i) => (
                <p key={i} className="text-foreground/80">{msg}</p>
              ))
            )}
          </div>
        </motion.div>
      </div>

      <UpgradeDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        description={upgradeMessage || undefined}
      />
    </div>
  )
}
