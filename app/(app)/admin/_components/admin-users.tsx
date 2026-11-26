'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Select } from '@/components/ui/field'
import { Panel } from '@/components/ui/panel'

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
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">Usuários</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="num font-mono">{users.length}</span> conta(s) ·{' '}
          <span className="num font-mono">{admins}</span> administrador(es). Administradores veem todos os leads;
          usuários comuns veem apenas os próprios.
        </p>
      </header>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-10 shimmer rounded-md" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <p className="px-5 py-12 text-sm text-muted-foreground">Nenhum usuário encontrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="px-5 py-2.5 font-medium">Usuário</th>
                  <th className="px-4 py-2.5 font-medium num">Leads</th>
                  <th className="px-4 py-2.5 font-medium">Cadastro</th>
                  <th className="px-4 py-2.5 font-medium">Papel</th>
                  <th className="px-5 py-2.5 font-medium">Plano</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => {
                  const isSelf = u.id === currentUserId
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-secondary/30">
                      <td className="px-5 py-3">
                        <p className="font-medium">
                          {u.name || '—'}
                          {isSelf && (
                            <span className="ml-2 text-[11px] font-normal text-muted-foreground">(você)</span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{u.email}</p>
                      </td>
                      <td className="num px-4 py-3 font-mono text-xs">{u._count?.leads ?? 0}</td>
                      <td className="num px-4 py-3 font-mono text-xs text-muted-foreground">
                        {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={u.role}
                          disabled={isSelf || savingId === u.id}
                          title={isSelf ? 'Você não pode remover o seu próprio acesso de administrador' : undefined}
                          onChange={(e) => changeRole(u, e.target.value)}
                          className="h-8 w-auto min-w-[130px] text-xs"
                        >
                          <option value="admin">Administrador</option>
                          <option value="user">Usuário</option>
                        </Select>
                      </td>
                      <td className="px-5 py-3">
                        <Select
                          value={u.plan ?? 'free'}
                          disabled={savingId === u.id}
                          onChange={(e) => changePlan(u, e.target.value)}
                          className="h-8 w-auto min-w-[100px] text-xs"
                        >
                          <option value="free">Free</option>
                          <option value="basic">Básico</option>
                          <option value="pro">Pro</option>
                        </Select>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
