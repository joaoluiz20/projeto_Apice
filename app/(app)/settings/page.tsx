'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Settings, Key, MessageCircle, User, Briefcase, Save,
  Loader2, CheckCircle, TestTube,
} from 'lucide-react'
import { toast } from 'sonner'

const SERVICES_LIST = [
  'Sites Institucionais',
  'Landing Pages',
  'Automação WhatsApp (Chatbot)',
  'Tráfego Pago (Google/Meta Ads)',
  'Gestão de Redes Sociais',
  'Funis de Vendas',
  'SEO',
  'Integrações e Automações com IA',
]

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testingWebhook, setTestingWebhook] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => setSettings(d ?? {}))
      .catch(() => toast.error('Erro ao carregar configurações'))
      .finally(() => setLoading(false))
    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((s) => setIsAdmin(s?.user?.role === 'admin'))
      .catch(() => setIsAdmin(false))
  }, [])

  const updateSetting = (key: string, value: string) => {
    setSettings((prev) => ({ ...(prev ?? {}), [key]: value }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      })
      if (res.ok) {
        toast.success('Configurações salvas!')
      } else {
        toast.error('Erro ao salvar')
      }
    } catch {
      toast.error('Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const testWebhook = async () => {
    const url = settings?.whatsapp_webhook_url
    if (!url) {
      toast.error('Configure a URL do webhook primeiro')
      return
    }
    setTestingWebhook(true)
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (settings?.whatsapp_webhook_token) {
        headers['Authorization'] = `Bearer ${settings.whatsapp_webhook_token}`
      }
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ test: true, message: 'Teste de conexão - Projeto APICE' }),
      })
      if (res.ok) {
        toast.success('Conexão com webhook OK!')
      } else {
        toast.error(`Webhook retornou status ${res.status}`)
      }
    } catch (err: any) {
      toast.error('Falha na conexão com webhook')
    } finally {
      setTestingWebhook(false)
    }
  }

  const selectedServices = (settings?.services ?? '').split(',').filter(Boolean)
  const toggleService = (service: string) => {
    const current = new Set(selectedServices)
    if (current.has(service)) {
      current.delete(service)
    } else {
      current.add(service)
    }
    updateSetting('services', Array.from(current).join(','))
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 bg-secondary rounded animate-pulse" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-48 bg-card rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-3">
            <Settings className="w-7 h-7 text-primary" />
            Configurações
          </h1>
          <p className="text-muted-foreground mt-1">Gerencie suas integrações e preferências</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Salvar
        </button>
      </div>

      {/* Integrations */}
      {isAdmin && (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <h2 className="font-semibold text-sm flex items-center gap-2 mb-4">
          <Key className="w-4 h-4 text-primary" /> Integrações
        </h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">SerpAPI Key (Busca Google Maps)</label>
            <input
              type="password"
              value={settings?.serpapi_key ?? ''}
              onChange={(e) => updateSetting('serpapi_key', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Deixe vazio para modo demonstração"
            />
            <p className="text-xs text-muted-foreground mt-1">Obtenha em serpapi.com. Sem a chave, o sistema gera leads de demonstração.</p>
          </div>
        </div>
      </motion.div>
      )}

      {/* WhatsApp (só admin: define para onde as notificações de leads vão) */}
      {isAdmin && (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <h2 className="font-semibold text-sm flex items-center gap-2 mb-4">
          <MessageCircle className="w-4 h-4 text-green-400" /> WhatsApp
        </h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">URL do Webhook (Evolution API, Z-API, Twilio, etc.)</label>
            <input
              type="url"
              value={settings?.whatsapp_webhook_url ?? ''}
              onChange={(e) => updateSetting('whatsapp_webhook_url', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="https://api.exemplo.com/send-message"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Token de Autorização</label>
            <input
              type="password"
              value={settings?.whatsapp_webhook_token ?? ''}
              onChange={(e) => updateSetting('whatsapp_webhook_token', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="Bearer token"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Número de Destino (com DDI)</label>
            <input
              type="text"
              value={settings?.whatsapp_dest_number ?? ''}
              onChange={(e) => updateSetting('whatsapp_dest_number', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="5511999999999"
            />
          </div>
          <button
            onClick={testWebhook}
            disabled={testingWebhook}
            className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:opacity-90 flex items-center gap-2 disabled:opacity-50"
          >
            {testingWebhook ? <Loader2 className="w-4 h-4 animate-spin" /> : <TestTube className="w-4 h-4" />}
            Testar Conexão
          </button>
          <p className="text-xs text-muted-foreground">Sem webhook configurado, o sistema gera links wa.me como fallback.</p>
        </div>
      </motion.div>
      )}

      {/* Profile */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <h2 className="font-semibold text-sm flex items-center gap-2 mb-4">
          <User className="w-4 h-4 text-primary" /> Perfil
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Nome</label>
            <input
              type="text"
              value={settings?.profile_name ?? 'João Hilário'}
              onChange={(e) => updateSetting('profile_name', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Empresa</label>
            <input
              type="text"
              value={settings?.profile_company ?? 'Projeto APICE'}
              onChange={(e) => updateSetting('profile_company', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">WhatsApp para Contato</label>
            <input
              type="text"
              value={settings?.profile_whatsapp ?? ''}
              onChange={(e) => updateSetting('profile_whatsapp', e.target.value)}
              className="w-full px-3 py-2.5 bg-secondary rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="5511999999999"
            />
          </div>
        </div>
      </motion.div>

      {/* Services */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="bg-card rounded-xl border border-border p-6 shadow-sm">
        <h2 className="font-semibold text-sm flex items-center gap-2 mb-4">
          <Briefcase className="w-4 h-4 text-primary" /> Serviços Oferecidos
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SERVICES_LIST.map((service) => (
            <label
              key={service}
              className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary cursor-pointer transition-colors"
            >
              <input
                type="checkbox"
                checked={selectedServices.includes(service)}
                onChange={() => toggleService(service)}
                className="w-4 h-4 rounded border-border text-primary focus:ring-primary"
              />
              <span className="text-sm">{service}</span>
            </label>
          ))}
        </div>
      </motion.div>
    </div>
  )
}
