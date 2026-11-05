'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { validateEmail } from '@/lib/email'

export default function SetupPage() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    fetch('/api/admin/setup')
      .then((r) => r.json())
      .then((d) => {
        if (d?.needsSetup) setChecking(false)
        else router.replace('/login')
      })
      .catch(() => toast.error('Erro ao verificar configuração'))
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) {
      toast.error(emailError)
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error ?? 'Erro ao criar administrador')
      setDone(true)
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao criar administrador')
    } finally {
      setSaving(false)
    }
  }

  const field =
    'mt-2 w-full border-0 border-b border-border bg-transparent px-0 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-0 transition-colors'

  if (checking) {
    return <div className="h-72 w-full max-w-md rounded-lg shimmer border border-border" />
  }

  return (
    <motion.div
      className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-lg border border-border bg-card md:grid-cols-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      <aside className="hidden md:flex md:col-span-2 flex-col justify-between bg-primary p-10 text-primary-foreground">
        <span className="font-display text-sm font-bold uppercase tracking-[0.18em]">Apice</span>
        <p className="font-display text-2xl font-bold leading-tight tracking-tight">
          Primeiro acesso. Crie a conta que vai administrar o sistema.
        </p>
        <p className="text-[11px] uppercase tracking-[0.14em] opacity-70">Configuração inicial</p>
      </aside>

      <div className="md:col-span-3 p-8 sm:p-12">
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground md:hidden">Apice</p>
        <h1 className="font-display mt-2 text-2xl font-bold tracking-tight md:mt-0">Criar administrador</h1>

        {done ? (
          <div className="mt-10 space-y-6">
            <p className="text-sm text-muted-foreground">
              Administrador criado. Agora você pode entrar com este email e senha e acessar o painel de usuários.
            </p>
            <button
              onClick={() => router.replace('/login')}
              className="w-full rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Ir para o login
            </button>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              Esta tela só aparece enquanto não existe nenhum administrador. Se o email já tiver conta, informe a senha dela para torná-la administradora.
            </p>
            <form onSubmit={handleSubmit} className="mt-10 space-y-8">
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Nome</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={field}
                  placeholder="Seu nome"
                />
              </label>
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={field}
                  placeholder="voce@empresa.com"
                  required
                />
              </label>
              <label className="block">
                <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Senha (mínimo 8 caracteres)</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={field}
                  placeholder="••••••••"
                  minLength={8}
                  required
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {saving ? 'Criando…' : 'Criar administrador'}
              </button>
            </form>
            <p className="mt-8 text-sm text-muted-foreground">
              <Link href="/login" className="text-foreground underline underline-offset-4 decoration-border hover:decoration-primary transition-colors">
                Voltar ao login
              </Link>
            </p>
          </>
        )}
      </div>
    </motion.div>
  )
}
