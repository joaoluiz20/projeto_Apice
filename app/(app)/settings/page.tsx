'use client'

import { useEffect, useState } from 'react'
import { Loader2, Save, TestTube } from 'lucide-react'
import { toast } from 'sonner'
import { Field, Input } from '@/components/ui/field'
import { Panel, PanelHeader, PanelBody } from '@/components/ui/panel'
import { cn } from '@/lib/utils'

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
      <div className="space-y-5">
        <div className="h-12 w-56 shimmer rounded-md" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-44 shimmer rounded-lg border border-border" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">Configurações</h1>
          <p className="mt-1 text-sm text-muted-foreground">Integrações, perfil e serviços oferecidos.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 self-start rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:self-auto"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Salvar alterações
        </button>
      </header>

      {isAdmin && (
        <Panel>
          <PanelHeader
            title="Integrações"
            description="Chaves de serviço usadas pelas buscas e notificações."
          />
          <PanelBody>
            <Field
              label="SerpAPI Key"
              htmlFor="serpapi_key"
              hint="Obtenha em serpapi.com. Sem a chave, o sistema gera leads de demonstração."
            >
              <Input
                id="serpapi_key"
                type="password"
                value={settings?.serpapi_key ?? ''}
                onChange={(e) => updateSetting('serpapi_key', e.target.value)}
                placeholder="Deixe vazio para modo demonstração"
                autoComplete="off"
              />
            </Field>
          </PanelBody>
        </Panel>
      )}

      {isAdmin && (
        <Panel>
          <PanelHeader
            title="WhatsApp"
            description="Destino das notificações de leads. Sem webhook, o sistema gera links wa.me."
            actions={
              <button
                onClick={testWebhook}
                disabled={testingWebhook}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-muted-foreground/40 hover:text-foreground disabled:opacity-50"
              >
                {testingWebhook ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TestTube className="h-3.5 w-3.5" />}
                Testar conexão
              </button>
            }
          />
          <PanelBody className="space-y-4">
            <Field label="URL do webhook" htmlFor="whatsapp_webhook_url" hint="Evolution API, Z-API, Twilio e similares.">
              <Input
                id="whatsapp_webhook_url"
                type="url"
                value={settings?.whatsapp_webhook_url ?? ''}
                onChange={(e) => updateSetting('whatsapp_webhook_url', e.target.value)}
                placeholder="https://api.exemplo.com/send-message"
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Token de autorização" htmlFor="whatsapp_webhook_token">
                <Input
                  id="whatsapp_webhook_token"
                  type="password"
                  value={settings?.whatsapp_webhook_token ?? ''}
                  onChange={(e) => updateSetting('whatsapp_webhook_token', e.target.value)}
                  placeholder="Bearer token"
                  autoComplete="off"
                />
              </Field>
              <Field label="Número de destino" htmlFor="whatsapp_dest_number" hint="Com DDI, apenas dígitos.">
                <Input
                  id="whatsapp_dest_number"
                  type="text"
                  inputMode="numeric"
                  value={settings?.whatsapp_dest_number ?? ''}
                  onChange={(e) => updateSetting('whatsapp_dest_number', e.target.value)}
                  placeholder="5511999999999"
                />
              </Field>
            </div>
          </PanelBody>
        </Panel>
      )}

      <Panel>
        <PanelHeader title="Perfil" description="Aparece nos relatórios e mensagens geradas." />
        <PanelBody>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nome" htmlFor="profile_name">
              <Input
                id="profile_name"
                type="text"
                value={settings?.profile_name ?? 'João Hilário'}
                onChange={(e) => updateSetting('profile_name', e.target.value)}
              />
            </Field>
            <Field label="Empresa" htmlFor="profile_company">
              <Input
                id="profile_company"
                type="text"
                value={settings?.profile_company ?? 'Projeto APICE'}
                onChange={(e) => updateSetting('profile_company', e.target.value)}
              />
            </Field>
            <Field label="WhatsApp para contato" htmlFor="profile_whatsapp" className="sm:col-span-2">
              <Input
                id="profile_whatsapp"
                type="text"
                inputMode="numeric"
                value={settings?.profile_whatsapp ?? ''}
                onChange={(e) => updateSetting('profile_whatsapp', e.target.value)}
                placeholder="5511999999999"
              />
            </Field>
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader
          title="Serviços oferecidos"
          description="Usados para casar o seu portfólio com as necessidades de cada lead."
          actions={
            <span className="num font-mono text-xs text-muted-foreground">
              {selectedServices.length}/{SERVICES_LIST.length}
            </span>
          }
        />
        <PanelBody>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SERVICES_LIST.map((service) => {
              const checked = selectedServices.includes(service)
              return (
                <label
                  key={service}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 text-sm transition-colors',
                    checked
                      ? 'border-primary/40 bg-[hsl(var(--primary)/0.08)] text-foreground'
                      : 'border-border text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleService(service)}
                    className="h-3.5 w-3.5 accent-[hsl(var(--primary))]"
                  />
                  <span className="truncate">{service}</span>
                </label>
              )
            })}
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}
