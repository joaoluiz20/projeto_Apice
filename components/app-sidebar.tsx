'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import {
  LayoutDashboard,
  Search,
  Users,
  Settings,
  CreditCard,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> }

const groups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Operação',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/search', label: 'Nova busca', icon: Search },
      { href: '/leads', label: 'Leads', icon: Users },
    ],
  },
  {
    label: 'Conta',
    items: [
      { href: '/plans', label: 'Planos', icon: CreditCard },
      { href: '/settings', label: 'Configurações', icon: Settings },
    ],
  },
]

export function AppSidebar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  // Fecha o menu ao navegar
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  // Trava o scroll do corpo enquanto o menu mobile está aberto
  useEffect(() => {
    if (!mobileOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileOpen])

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : Boolean(pathname?.startsWith(href))

  const renderGroup = (group: { label: string; items: NavItem[] }) => (
    <div key={group.label} className="px-3">
      <p className="px-2 pb-2 pt-5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
        {group.label}
      </p>
      <ul className="space-y-0.5">
        {group.items.map((item) => {
          const active = isActive(item.href)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors duration-fast',
                  active
                    ? 'bg-secondary font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                )}
              >
                <item.icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                  )}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )

  const nav = (
    <>
      <div className="flex h-14 items-center justify-between border-b border-border px-5">
        <Link href="/dashboard" className="flex items-baseline gap-2">
          <span className="font-display text-sm font-bold uppercase tracking-[0.2em]">Apice</span>
          <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Prospecção</span>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground md:hidden"
          aria-label="Fechar menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto pb-4">
        {groups.map(renderGroup)}
        {isAdmin && (
          <div className="px-3">
            <p className="px-2 pb-2 pt-5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
              Administração
            </p>
            <ul className="space-y-0.5">
              <li>
                <Link
                  href="/admin"
                  aria-current={isActive('/admin') ? 'page' : undefined}
                  className={cn(
                    'group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors duration-fast',
                    isActive('/admin')
                      ? 'bg-secondary font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                  )}
                >
                  <ShieldCheck
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive('/admin') ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                    )}
                  />
                  Usuários
                </Link>
              </li>
            </ul>
          </div>
        )}
      </nav>

      <div className="border-t border-border p-3">
        <button
          onClick={async () => {
            try {
              await signOut({ redirect: false })
            } finally {
              window.location.assign('/login')
            }
          }}
          className="group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-muted-foreground transition-colors duration-fast hover:bg-secondary/60 hover:text-foreground"
        >
          <LogOut className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-x-0.5" />
          Sair da conta
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Barra superior mobile */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-md md:hidden">
        <Link href="/dashboard" className="flex items-baseline gap-2">
          <span className="font-display text-sm font-bold uppercase tracking-[0.2em]">Apice</span>
        </Link>
        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Abrir menu"
          aria-expanded={mobileOpen}
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Overlay mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[232px] flex-col border-r border-border bg-card transition-transform duration-normal ease-out',
          'md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {nav}
      </aside>
    </>
  )
}
