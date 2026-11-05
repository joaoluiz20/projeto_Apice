'use client'

import { signIn } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { motion } from 'framer-motion'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/admin/setup')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.needsSetup) router.replace('/setup')
      })
      .catch(() => {})
  }, [router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      })
      if (result?.error) {
        toast.error('Email ou senha inválidos')
      } else {
        router.replace('/')
      }
    } catch {
      toast.error('Erro ao fazer login')
    } finally {
      setLoading(false)
    }
  }

  const field =
    'mt-2 w-full border-0 border-b border-border bg-transparent px-0 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-0 transition-colors'

  return (
    <motion.div
      className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-lg border border-border bg-card md:grid-cols-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      {/* Painel de marca */}
      <aside className="hidden md:flex md:col-span-2 flex-col justify-between bg-primary p-10 text-primary-foreground">
        <span className="font-display text-sm font-bold uppercase tracking-[0.18em]">Apice</span>
        <div>
          <p className="font-display text-2xl font-bold leading-tight tracking-tight">
            Prospecção com critério, do primeiro contato ao fechamento.
          </p>
        </div>
        <p className="text-[11px] uppercase tracking-[0.14em] opacity-70">Uso interno</p>
      </aside>

      {/* Formulário */}
      <div className="md:col-span-3 p-8 sm:p-12">
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground md:hidden">Apice</p>
        <h1 className="font-display mt-2 text-2xl font-bold tracking-tight md:mt-0">Entrar</h1>
        <p className="mt-2 text-sm text-muted-foreground">Use o email e a senha da sua conta.</p>

        <form onSubmit={handleSubmit} className="mt-10 space-y-8">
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
            <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Senha</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={field}
              placeholder="••••••••"
              required
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-primary py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? 'Entrando…' : 'Entrar'}
          </button>
        </form>

        <p className="mt-8 text-sm text-muted-foreground">
          Sem conta?{' '}
          <Link href="/signup" className="text-foreground underline underline-offset-4 decoration-border hover:decoration-primary transition-colors">
            Criar acesso
          </Link>
        </p>
      </div>
    </motion.div>
  )
}
