'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Zap, Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { validateEmail } from '@/lib/email'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [code, setCode] = useState('')
  const [sendingCode, setSendingCode] = useState(false)
  const [codeSent, setCodeSent] = useState(false)

  const handleSendCode = async () => {
    const emailError = validateEmail(email)
    if (emailError) {
      toast.error(emailError)
      return
    }
    setSendingCode(true)
    try {
      const res = await fetch('/api/signup/code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error(data?.error || 'Não foi possível enviar o código')
        return
      }
      setCodeSent(true)
      toast.success('Código enviado. Confira sua caixa de entrada e o spam.')
    } catch {
      toast.error('Não foi possível enviar o código')
    } finally {
      setSendingCode(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) {
      toast.error(emailError)
      return
    }
    if (!codeSent) {
      toast.error('Envie o código para o seu email antes de criar a conta')
      return
    }
    if (!/^\d{6}$/.test(code)) {
      toast.error('Informe o código de 6 dígitos')
      return
    }
    if (password.length < 6) {
      toast.error('A senha deve ter pelo menos 6 caracteres')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name, code }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data?.error || 'Erro ao criar conta')
        return
      }
      const result = await signIn('credentials', { email, password, redirect: false })
      if (result?.error) {
        toast.error('Conta criada! Faça login.')
        router.push('/login')
      } else {
        router.replace('/')
      }
    } catch {
      toast.error('Erro ao criar conta')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="text-center mb-8">
        <div className="w-14 h-14 rounded-xl bg-primary mx-auto mb-4 flex items-center justify-center">
          <Zap className="w-8 h-8 text-primary-foreground" />
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Criar Conta</h1>
        <p className="text-muted-foreground mt-2">Junte-se ao Projeto APICE</p>
      </div>

      <div className="bg-card rounded-xl border border-border p-6 shadow-lg border border-border">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Nome</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-secondary rounded-lg border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                placeholder="Seu nome"
                required
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-secondary rounded-lg border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                placeholder="seu@email.com"
                required
              />
            </div>
            <button
              type="button"
              onClick={handleSendCode}
              disabled={sendingCode || !email}
              className="mt-2 w-full py-2 border border-border rounded-lg text-sm font-medium hover:bg-secondary transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {sendingCode ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {codeSent ? 'Reenviar código' : 'Enviar código para este email'}
            </button>
          </div>
          {codeSent && (
            <div>
              <label className="text-sm font-medium mb-1.5 block">Código de verificação</label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-4 py-2.5 bg-secondary rounded-lg border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary text-sm font-mono tracking-[0.4em]"
                placeholder="000000"
                required
              />
              <p className="mt-1.5 text-xs text-muted-foreground">Digite os 6 dígitos enviados para {email}. Válido por 10 minutos.</p>
            </div>
          )}
          <div>
            <label className="text-sm font-medium mb-1.5 block">Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-secondary rounded-lg border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                placeholder="Mín. 6 caracteres"
                required
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            Criar conta
          </button>
        </form>
        <p className="text-center text-sm text-muted-foreground mt-4">
          Já tem uma conta?{' '}
          <Link href="/login" className="text-primary hover:underline">Entrar</Link>
        </p>
      </div>
    </div>
  )
}
