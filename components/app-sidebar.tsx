'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { motion } from 'framer-motion'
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
import { useState } from 'react'
import { cn } from '@/lib/utils'

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/search', label: 'Nova Busca', icon: Search },
  { href: '/leads', label: 'Leads', icon: Users },
  { href: '/plans', label: 'Planos', icon: CreditCard },
  { href: '/settings', label: 'Configurações', icon: Settings },
]

export function AppSidebar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const items = isAdmin ? [...navItems, { href: '/admin', label: 'Usuários', icon: ShieldCheck }] : navItems

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-50 md:hidden p-2 rounded-lg bg-card text-foreground shadow-lg"
        aria-label="Abrir menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 h-full w-60 bg-card border-r border-border z-50 flex flex-col transition-transform duration-300',
          'md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-6 h-16 border-b border-border">
          <Link href="/" className="flex flex-col leading-none">
            <span className="font-display font-bold text-[15px] tracking-[0.18em] uppercase">Apice</span>
            <span className="mt-1.5 text-[10px] tracking-[0.12em] uppercase text-muted-foreground">Prospecção</span>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-6">
          <ul>
            {items.map((item, index) => {
              const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group relative flex items-baseline gap-4 px-6 py-2.5 text-sm transition-colors duration-fast',
                      isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-bar"
                        className="absolute left-0 top-0 bottom-0 w-[2px] bg-primary"
                        transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                      />
                    )}
                    <span className={cn('num text-[11px] w-4', isActive ? 'text-primary' : 'text-muted-foreground/60')}>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className={cn('flex-1', isActive && 'font-semibold')}>{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="px-6 py-5 border-t border-border">
          <button
            onClick={async () => {
              try {
                await signOut({ redirect: false })
              } finally {
                window.location.assign('/login')
              }
            }}
            className="group flex w-full items-center justify-between text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Sair da conta
            <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
          </button>
        </div>
      </aside>
    </>
  )
}
