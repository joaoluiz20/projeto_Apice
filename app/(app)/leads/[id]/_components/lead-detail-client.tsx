'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Building2, MapPin, Phone, Globe, Star, Mail,
  CheckCircle, XCircle, AlertTriangle, Lightbulb, Copy,
  ExternalLink, Download, Send, MessageSquare, Clock,
  Shield, Eye, Loader2, RefreshCw, Maximize2, FileText,
  TrendingUp, Zap, BarChart3, Camera, Share2, Lock,
} from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { UpgradeDialog } from '../../../_components/upgrade-dialog'

interface LeadDetailProps {
  leadId: string
}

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
    <span className={`px-3 py-1 rounded-full text-xs font-medium ${styles[status] ?? 'bg-muted text-muted-foreground'}`}>
      {labels[status] ?? status}
    </span>
  )
}

function AuditItem({ label, value, type }: { label: string; value: boolean | null | undefined; type?: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
      <span className="text-sm text-foreground/80">{label}</span>
      {value === true ? (
        <span className="flex items-center gap-1 text-green-400 text-xs font-medium"><CheckCircle className="w-3.5 h-3.5" /> OK</span>
      ) : value === false ? (
        <span className="flex items-center gap-1 text-red-400 text-xs font-medium"><XCircle className="w-3.5 h-3.5" /> Problema</span>
      ) : (
        <span className="flex items-center gap-1 text-yellow-400 text-xs font-medium"><AlertTriangle className="w-3.5 h-3.5" /> N/A</span>
      )}
    </div>
  )
}

export function LeadDetailClient({ leadId }: LeadDetailProps) {
  const router = useRouter()
  const [lead, setLead] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('resumo')
  const [generating, setGenerating] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [genProgress, setGenProgress] = useState(0)
  const [noteText, setNoteText] = useState('')
  const [actionLoading, setActionLoading] = useState('')
  const [fullscreenProto, setFullscreenProto] = useState(false)
  const [canPro, setCanPro] = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradeMessage, setUpgradeMessage] = useState('')

  // PDF e criação de site são exclusivos do plano Pro (o servidor também valida).
  useEffect(() => {
    fetch('/api/plan')
      .then((r) => r.json())
      .then((d) => setCanPro(Boolean(d?.plan?.canPdf) || Boolean(d?.isAdmin)))
      .catch(() => setCanPro(false))
  }, [])

  const fetchLead = useCallback(async () => {
    try {
      const res = await fetch(`/api/leads/${leadId}`)
      if (!res.ok) throw new Error('Not found')
      const data = await res.json()
      setLead(data)
    } catch {
      toast.error('Lead não encontrado')
      router.push('/leads')
    } finally {
      setLoading(false)
    }
  }, [leadId, router])

  useEffect(() => { fetchLead() }, [fetchLead])

  const handleAnalyze = async () => {
    setAnalyzing(true)
    try {
      const res = await fetch(`/api/leads/${leadId}/analyze`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        toast.success(`Análise concluída! Score: ${data?.score}/100`)
        fetchLead()
      } else if (data?.code === 'plan_limit') {
        setUpgradeMessage(data?.error ?? '')
        setUpgradeOpen(true)
      } else {
        toast.error(data?.error ?? 'Erro na análise')
      }
    } catch {
      toast.error('Erro na análise')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleReport = async () => {
    if (!canPro) {
      setUpgradeMessage('O relatório em PDF é exclusivo do plano Pro.')
      setUpgradeOpen(true)
      return
    }
    try {
      const res = await fetch(`/api/leads/${leadId}/report`)
      if (!res.ok) {
        toast.error((await res.text()) || 'Erro ao gerar relatório')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const slug = (lead?.name ?? 'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cliente'
      a.download = `relatorio-${slug}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Erro ao gerar relatório')
    }
  }

  const handleGenerate = async () => {
    if (!canPro) {
      setUpgradeMessage('A criação de site é exclusiva do plano Pro.')
      setUpgradeOpen(true)
      return
    }
    setGenerating(true)
    setGenProgress(0)
    try {
      const res = await fetch(`/api/leads/${leadId}/generate`, { method: 'POST' })
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        toast.error(data?.error ?? 'Erro ao gerar conteúdo')
        setGenerating(false)
        return
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let partialRead = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        partialRead += decoder.decode(value, { stream: true })
        const lines = partialRead.split('\n')
        partialRead = lines.pop() ?? ''
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            try {
              const parsed = JSON.parse(data)
              if (parsed?.status === 'processing') {
                setGenProgress(Math.min(parsed?.progress ?? genProgress + 1, 99))
              } else if (parsed?.status === 'completed') {
                toast.success('Conteúdo gerado com sucesso!')
                fetchLead()
                setGenerating(false)
                return
              } else if (parsed?.status === 'error') {
                toast.error(parsed?.message ?? 'Erro na geração')
                setGenerating(false)
                return
              }
            } catch {}
          }
        }
      }
      fetchLead()
    } catch {
      toast.error('Erro ao gerar conteúdo')
    } finally {
      setGenerating(false)
    }
  }

  const handleAction = async (action: string) => {
    setActionLoading(action)
    try {
      const res = await fetch(`/api/leads/${leadId}/${action}`, { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        if (action === 'notify' && data?.waLink) {
          window.open(data.waLink, '_blank')
        }
        toast.success(action === 'approve' ? 'Lead aprovado!' : action === 'reject' ? 'Lead rejeitado' : 'Notificação enviada!')
        fetchLead()
      } else {
        toast.error(data?.error ?? 'Erro')
      }
    } catch {
      toast.error('Erro')
    } finally {
      setActionLoading('')
    }
  }

  const handleNote = async () => {
    if (!noteText.trim()) return
    try {
      const res = await fetch(`/api/leads/${leadId}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: noteText }),
      })
      if (res.ok) {
        toast.success('Nota adicionada!')
        setNoteText('')
        fetchLead()
      }
    } catch {
      toast.error('Erro ao adicionar nota')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text ?? '').then(() => toast.success('Copiado!')).catch(() => toast.error('Erro ao copiar'))
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-secondary rounded animate-pulse" />
        <div className="h-64 bg-card rounded-xl animate-pulse" />
      </div>
    )
  }

  if (!lead) return null

  const analysis = lead?.analyses?.[0]
  const content = lead?.content?.[0]
  const events = lead?.events ?? []
  const notes = lead?.notes ?? []

  const tabs = [
    { key: 'resumo', label: 'Resumo', icon: Building2 },
    { key: 'auditoria', label: 'Auditoria', icon: Shield },
    { key: 'recomendacao', label: 'Recomendação', icon: Lightbulb },
    { key: 'mensagem', label: 'Mensagem', icon: MessageSquare },
    { key: 'prototipo', label: 'Protótipo', icon: Eye },
    { key: 'status', label: 'Status', icon: Clock },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <button onClick={() => router.push('/leads')} className="text-muted-foreground hover:text-foreground text-sm flex items-center gap-1 mb-2">
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight">{lead?.name ?? 'Lead'}</h1>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {getStatusBadge(lead?.status ?? 'pending')}
            <span className="text-sm text-muted-foreground">{lead?.category ?? ''}</span>
            <span className="text-sm text-muted-foreground flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> {lead?.city ?? ''}/{lead?.state ?? ''}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={`font-mono text-4xl font-bold ${getScoreColor(lead?.score ?? 0)}`}>
            {lead?.score ?? 0}
          </span>
          <span className="text-xs text-muted-foreground">Score</span>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-2">
        {!analysis && (
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
            Analisar
          </button>
        )}
        <button
          onClick={handleGenerate}
          disabled={generating || !canPro}
          title={canPro ? undefined : 'Exclusivo do plano Pro'}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : canPro ? <Zap className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          {generating ? `Gerando... ${genProgress}%` : 'Gerar Conteúdo IA'}
        </button>
        <button
          onClick={handleReport}
          disabled={!canPro}
          title={canPro ? undefined : 'Exclusivo do plano Pro'}
          className="px-4 py-2 border rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50">
            {canPro ? <FileText className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            Relatório PDF
        </button>
        <button
          onClick={() => handleAction('approve')}
          disabled={actionLoading === 'approve'}
          className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
        >
          <CheckCircle className="w-4 h-4" /> Aprovar
        </button>
        <button
          onClick={() => handleAction('reject')}
          disabled={actionLoading === 'reject'}
          className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
        >
          <XCircle className="w-4 h-4" /> Rejeitar
        </button>
        <button
          onClick={() => handleAction('notify')}
          disabled={actionLoading === 'notify'}
          className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
        >
          <Send className="w-4 h-4" /> Notificar WhatsApp
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto bg-card rounded-xl border border-border p-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        {activeTab === 'resumo' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm space-y-3">
              <h3 className="font-semibold text-sm flex items-center gap-2"><Building2 className="w-4 h-4 text-primary" /> Informações</h3>
              <div className="space-y-2 text-sm">
                {lead?.address && <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="w-3.5 h-3.5 shrink-0" /> {lead.address}</p>}
                {lead?.phone && <p className="flex items-center gap-2 text-muted-foreground"><Phone className="w-3.5 h-3.5 shrink-0" /> <span suppressHydrationWarning>{lead.phone}</span></p>}
                {lead?.email && <p className="flex items-center gap-2 text-muted-foreground"><Mail className="w-3.5 h-3.5 shrink-0" /> <span suppressHydrationWarning>{lead.email}</span></p>}
                {lead?.website && <a href={lead.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline"><Globe className="w-3.5 h-3.5 shrink-0" /> {lead.website}</a>}
                {lead?.instagram && <p className="flex items-center gap-2 text-muted-foreground"><Camera className="w-3.5 h-3.5 shrink-0" /> {lead.instagram}</p>}
                {lead?.facebook && <p className="flex items-center gap-2 text-muted-foreground"><Share2 className="w-3.5 h-3.5 shrink-0" /> {lead.facebook}</p>}
                {lead?.rating != null && <p className="flex items-center gap-2 text-muted-foreground"><Star className="w-3.5 h-3.5 text-yellow-400" /> {lead.rating} ({lead?.reviewCount ?? 0} avaliações)</p>}
              </div>
            </div>
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
              <h3 className="font-semibold text-sm flex items-center gap-2 mb-3"><TrendingUp className="w-4 h-4 text-primary" /> Score Breakdown</h3>
              {analysis?.scoreBreakdown ? (
                <div className="space-y-3">
                  {Object.entries(analysis.scoreBreakdown as Record<string, number>).map(([key, val]: [string, any]) => (
                    <div key={key}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="capitalize text-muted-foreground">{key?.replace(/([A-Z])/g, ' $1')}</span>
                        <span className="font-mono">{val ?? 0}/25</span>
                      </div>
                      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${getScoreBg((val ?? 0) * 4)}`} style={{ width: `${((val ?? 0) / 25) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Execute a análise para ver o breakdown do score.</p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'auditoria' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Globe className="w-4 h-4 text-primary" /> Website</h3>
              {analysis ? (
                <>
                  <AuditItem label="Possui website" value={analysis?.hasWebsite} />
                  <AuditItem label="Site funcionando" value={analysis?.websiteWorking} />
                  <AuditItem label="HTTPS" value={analysis?.websiteHttps} />
                  <AuditItem label="Responsivo" value={analysis?.websiteResponsive} />
                  <AuditItem label="CTA visível" value={analysis?.websiteHasCta} />
                  <AuditItem label="Botão WhatsApp" value={analysis?.websiteHasWhatsapp} />
                  <AuditItem label="Formulários" value={analysis?.websiteHasForms} />
                  <div className="flex justify-between py-2 text-sm">
                    <span className="text-muted-foreground">SEO Score</span>
                    <span className="font-mono">{analysis?.websiteSeoScore ?? 0}/100</span>
                  </div>
                  <div className="flex justify-between py-2 text-sm">
                    <span className="text-muted-foreground">Velocidade</span>
                    <span className="font-mono">{analysis?.websiteSpeedScore ?? 0}/100</span>
                  </div>
                </>
              ) : <p className="text-sm text-muted-foreground">Análise não realizada ainda.</p>}
            </div>
            <div className="space-y-6">
              <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Star className="w-4 h-4 text-yellow-400" /> Google & Redes</h3>
                {analysis ? (
                  <>
                    <AuditItem label="Fotos no Google" value={analysis?.googleHasPhotos} />
                    <AuditItem label="Instagram" value={analysis?.hasInstagram} />
                    <AuditItem label="Facebook" value={analysis?.hasFacebook} />
                    <AuditItem label="Investe em Ads" value={analysis?.runsAds} />
                  </>
                ) : <p className="text-sm text-muted-foreground">Análise não realizada ainda.</p>}
              </div>
              {analysis && (
                <>
                  <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                    <h3 className="font-semibold text-sm mb-3 flex items-center gap-2 text-red-400"><XCircle className="w-4 h-4" /> Problemas</h3>
                    <ul className="space-y-1">
                      {(analysis?.problems as string[] ?? []).map((p: string, i: number) => (
                        <li key={i} className="text-xs text-red-300 flex items-start gap-1.5"><XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {p}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                    <h3 className="font-semibold text-sm mb-3 flex items-center gap-2 text-green-400"><Lightbulb className="w-4 h-4" /> Oportunidades</h3>
                    <ul className="space-y-1">
                      {(analysis?.opportunities as string[] ?? []).map((o: string, i: number) => (
                        <li key={i} className="text-xs text-green-300 flex items-start gap-1.5"><CheckCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {o}</li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'recomendacao' && (
          <div className="space-y-6">
            {content ? (
              <>
                <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                  <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Lightbulb className="w-4 h-4 text-primary" /> Recomendação Comercial</h3>
                  <p className="text-sm text-foreground/80 whitespace-pre-wrap">{content?.recommendation ?? 'N/A'}</p>
                </div>
                <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                  <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Zap className="w-4 h-4 text-primary" /> Serviços Recomendados</h3>
                  <div className="space-y-3">
                    {(content?.servicesRecommended as any[] ?? []).map((s: any, i: number) => (
                      <div key={i} className="bg-secondary/50 rounded-lg p-3">
                        <div className="flex justify-between items-start">
                          <h4 className="text-sm font-medium">{s?.service ?? 'Serviço'}</h4>
                          <span className="text-xs text-primary font-mono">{s?.priceRange ?? ''}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{s?.justification ?? ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                  <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-primary" /> Proposta de Valor</h3>
                  <p className="text-sm text-foreground/80 whitespace-pre-wrap">{content?.proposal ?? 'N/A'}</p>
                </div>
              </>
            ) : (
              <div className="bg-card rounded-xl border border-border p-8 text-center">
                <Lightbulb className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Clique em "Gerar Conteúdo IA" para criar a recomendação comercial.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'mensagem' && (
          <div className="space-y-6">
            {content ? (
              <>
                <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-sm flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary" /> Mensagem Curta</h3>
                    <button onClick={() => copyToClipboard(content?.messageShort ?? '')} className="text-xs text-primary flex items-center gap-1 hover:underline">
                      <Copy className="w-3.5 h-3.5" /> Copiar
                    </button>
                  </div>
                  <p className="text-sm text-foreground/80 whitespace-pre-wrap bg-secondary/50 p-3 rounded-lg">{content?.messageShort ?? 'N/A'}</p>
                  {lead?.whatsapp && (
                    <a
                      href={`https://wa.me/${(lead.whatsapp ?? '').replace(/\D/g, '')}?text=${encodeURIComponent(content?.messageShort ?? '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:opacity-90"
                    >
                      <ExternalLink className="w-4 h-4" /> Abrir no WhatsApp
                    </a>
                  )}
                </div>
                <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-sm flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary" /> Mensagem Completa (Follow-up)</h3>
                    <button onClick={() => copyToClipboard(content?.messageFull ?? '')} className="text-xs text-primary flex items-center gap-1 hover:underline">
                      <Copy className="w-3.5 h-3.5" /> Copiar
                    </button>
                  </div>
                  <p className="text-sm text-foreground/80 whitespace-pre-wrap bg-secondary/50 p-3 rounded-lg">{content?.messageFull ?? 'N/A'}</p>
                </div>
              </>
            ) : (
              <div className="bg-card rounded-xl border border-border p-8 text-center">
                <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Clique em "Gerar Conteúdo IA" para criar as mensagens.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'prototipo' && (
          <div className="space-y-4">
            {content?.prototypeHtml ? (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm flex items-center gap-2"><Eye className="w-4 h-4 text-primary" /> Preview do Site</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setFullscreenProto(!fullscreenProto)}
                      className="px-3 py-1.5 bg-secondary rounded-lg text-xs font-medium hover:bg-secondary/80 flex items-center gap-1"
                    >
                      <Maximize2 className="w-3.5 h-3.5" /> {fullscreenProto ? 'Sair' : 'Tela cheia'}
                    </button>
                    <button
                      onClick={() => {
                        const blob = new Blob([content.prototypeHtml ?? ''], { type: 'text/html' })
                        const url = URL.createObjectURL(blob)
                        const a = document.createElement('a')
                        a.href = url
                        a.download = `${(lead?.name ?? 'site').replace(/[^a-zA-Z0-9]/g, '_')}_prototipo.html`
                        a.click()
                        URL.revokeObjectURL(url)
                        toast.success('HTML baixado!')
                      }}
                      className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> Download HTML
                    </button>
                  </div>
                </div>
                <div className={fullscreenProto ? 'fixed inset-0 z-50 bg-background p-4' : ''}>
                  {fullscreenProto && (
                    <button
                      onClick={() => setFullscreenProto(false)}
                      className="absolute top-6 right-6 z-50 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:opacity-90"
                    >
                      Fechar
                    </button>
                  )}
                  <iframe
                    srcDoc={content.prototypeHtml}
                    className={`w-full border border-border rounded-xl bg-white ${fullscreenProto ? 'h-full' : 'h-[600px]'}`}
                    sandbox="allow-scripts"
                    title="Protótipo do site"
                  />
                </div>
              </>
            ) : (
              <div className="bg-card rounded-xl border border-border p-8 text-center">
                <Eye className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">Clique em "Gerar Conteúdo IA" para criar o protótipo do site.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'status' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
                <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-primary" /> Timeline</h3>
                <div className="space-y-3">
                  {events.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum evento registrado</p>
                  ) : (
                    events.map((ev: any) => (
                      <div key={ev?.id} className="flex items-start gap-3 text-sm">
                        <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                        <div>
                          <p className="text-foreground/80">{ev?.description ?? ev?.eventType ?? ''}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {ev?.createdAt ? new Date(ev.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {lead?.status === 'approved' && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-5">
                  <h3 className="font-semibold text-sm text-green-400 mb-2">Próximos Passos</h3>
                  <p className="text-sm text-foreground/80 mb-3">Lead aprovado! Inicie o contato comercial.</p>
                  {lead?.whatsapp && (
                    <a
                      href={`https://wa.me/${(lead.whatsapp ?? '').replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:opacity-90"
                    >
                      <ExternalLink className="w-4 h-4" /> Contatar via WhatsApp
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary" /> Notas Internas</h3>
              <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
                {notes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma nota</p>
                ) : (
                  notes.map((n: any) => (
                    <div key={n?.id} className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-sm">{n?.note ?? ''}</p>
                      <p className="text-xs text-muted-foreground mt-1 font-mono">
                        {n?.createdAt ? new Date(n.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleNote()}
                  className="flex-1 px-3 py-2 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Adicionar nota..."
                />
                <button
                  onClick={handleNote}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      <UpgradeDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        description={upgradeMessage || undefined}
      />
    </div>
  )
}
