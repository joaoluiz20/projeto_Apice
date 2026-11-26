'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

type AdminUser = {
  id: string
  name: string | null
  email: string
  role: string
  plan: string
  createdAt: string
  _count: { leads: number }
}

export function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/admin/users')
      .then(async (r) => {
        const data = await r.json()
        if (!r.ok) throw new Error(data?.error ?? 'Erro ao carregar usuários')
        setUsers(Array.isArray(data) ? data : [])
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false))
  }, [])

  const changeRole = async (user: AdminUser, role: string) => {
    if (role === user.role) return
    setSavingId(user.id)
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error ?? 'Erro ao alterar papel')
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, role: data.role } : u)))
      toast.success(`${user.email} agora é ${data.role === 'admin' ? 'administrador' : 'usuário comum'}`)
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao alterar papel')
    } finally {
      setSavingId(null)
    }
  }

  const changePlan = async (user: AdminUser, plan: string) => {
    if (plan === user.plan) return
    setSavingId(user.id)
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error ?? 'Erro ao alterar plano')
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, plan: data.plan } : u)))
      toast.success(`Plano de ${user.email} alterado para ${data.plan}`)
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao alterar plano')
    } finally {
      setSavingId(null)
    }
  }

  const admins = users.filter((u) => u.role === 'admin').length

  return (
    <div className="space-y-10">
      <header>
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Administração</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight">Usuários</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {users.length} conta(s) · {admins} administrador(es). Administradores veem todos os leads; usuários comuns veem só os próprios.
        </p>
      </header>

      <section className="border-y border-border">
        {loading ? (
          <div className="py-10 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-12 shimmer rounded-md" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <p className="py-12 text-sm text-muted-foreground">Nenhum usuário encontrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="py-3 pr-4 font-medium">Nome</th>
                  <th className="py-3 pr-4 font-medium">Email</th>
                  <th className="py-3 pr-4 font-medium num">Leads</th>
                  <th className="py-3 pr-4 font-medium">Cadastro</th>
                  <th className="py-3 font-medium">Papel</th>
                  <th className="py-3 pl-4 font-medium">Plano</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUserId
                  return (
                    <tr key={u.id} className="border-b border-border/70 last:border-0">
                      <td className="py-4 pr-4 font-medium">
                        {u.name || '—'}
                        {isSelf && <span className="ml-2 text-[11px] text-muted-foreground">(você)</span>}
                      </td>
                      <td className="py-4 pr-4 text-muted-foreground">{u.email}</td>
                      <td className="py-4 pr-4 num">{u._count?.leads ?? 0}</td>
                      <td className="py-4 pr-4 text-muted-foreground num">
                        {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="py-4">
                        <select
                          value={u.role}
                          disabled={isSelf || savingId === u.id}
                          title={isSelf ? 'Você não pode remover o seu próprio acesso de administrador' : undefined}
                          onChange={(e) => changeRole(u, e.target.value)}
                          className="rounded-md border border-border bg-secondary px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                        >
                          <option value="admin">Administrador</option>
                          <option value="user">Usuário</option>
                        </select>
                      </td>
                      <td className="py-4 pl-4">
                        <select
                          value={u.plan ?? 'free'}
                          disabled={savingId === u.id}
                          onChange={(e) => changePlan(u, e.target.value)}
                          className="rounded-md border border-border bg-secondary px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
                        >
                          <option value="free">Free</option>
                          <option value="basic">Básico</option>
                          <option value="pro">Pro</option>
                        </select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
