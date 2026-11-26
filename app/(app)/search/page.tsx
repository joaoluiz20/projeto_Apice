'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Loader2, CheckCircle2, Zap, ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import { BRAZILIAN_STATES } from '@/lib/demo-leads'
import { UpgradeDialog } from '../_components/upgrade-dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { Panel, PanelHeader } from '@/components/ui/panel'
import { cn } from '@/lib/utils'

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

  const locked = searching && !done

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
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">Nova busca</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Defina cidade e segmento. A coleta roda em segundo plano e você acompanha o progresso ao lado.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Formulário */}
        <Panel className="lg:col-span-3">
          <PanelHeader title="Parâmetros da busca" description="Campos com * são obrigatórios." />
          <form onSubmit={handleSearch} className="space-y-4 px-5 py-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
              <Field label="Cidade *" htmlFor="city">
                <Input
                  id="city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ex: São Paulo"
                  required
                  disabled={locked}
                />
              </Field>
              <Field label="Estado *" htmlFor="state">
                <Select
                  id="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  required
                  disabled={locked}
                >
                  <option value="">UF</option>
                  {BRAZILIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="Bairro (opcional)" htmlFor="neighborhood">
              <Input
                id="neighborhood"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Ex: Centro"
                disabled={locked}
              />
            </Field>

            <Field label="Segmento *" htmlFor="segment">
              <Select
                id="segment"
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                required
                disabled={locked}
              >
                <option value="">Selecione o segmento</option>
                {SEGMENTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="custom">Personalizado…</option>
              </Select>
              {segment === 'custom' && (
                <Input
                  type="text"
                  value={customSegment}
                  onChange={(e) => setCustomSegment(e.target.value)}
                  className="mt-2"
                  placeholder="Digite o segmento"
                  required
                />
              )}
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Palavra-chave" htmlFor="keyword" hint="Opcional. Refina o resultado.">
                <Input
                  id="keyword"
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Ex: delivery"
                  disabled={locked}
                />
              </Field>
              <Field label="Quantidade" htmlFor="limit" hint="Máximo de 20 por busca.">
                <Select
                  id="limit"
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  disabled={locked}
                >
                  {[5, 10, 15, 20].map((n) => (
                    <option key={n} value={n}>{n} leads</option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <button
                type="submit"
                disabled={locked}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {locked ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Prospectando…
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4" /> Iniciar prospecção
                  </>
                )}
              </button>
              {done && (
                <button
                  type="button"
                  onClick={() => router.push('/leads')}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-border px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <CheckCircle2 className="h-4 w-4" /> Ver leads
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>
        </Panel>

        {/* Progresso */}
        <Panel className="lg:col-span-2 lg:self-start">
          <PanelHeader
            title="Progresso"
            actions={
              <span
                className={cn(
                  'num font-mono text-xs',
                  done ? 'text-success' : searching ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                {progress}%
              </span>
            }
          />
          <div className="px-5 pt-4">
            <div className="h-1 w-full overflow-hidden rounded-full bg-secondary">
              <motion.div
                className={cn('h-full rounded-full', done ? 'bg-success' : 'bg-primary')}
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>
          <div
            ref={logRef}
            className="mx-5 my-4 h-72 overflow-y-auto rounded-md border border-border bg-background/60 p-3 font-mono text-[11px] leading-relaxed"
            aria-live="polite"
          >
            {messages.length === 0 ? (
              <p className="text-muted-foreground">Aguardando início da busca…</p>
            ) : (
              messages.map((msg, i) => (
                <p key={i} className="text-foreground/75">{msg}</p>
              ))
            )}
          </div>
        </Panel>
      </div>

      <UpgradeDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        description={upgradeMessage || undefined}
      />
    </div>
  )
}
