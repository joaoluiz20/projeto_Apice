'use client'

import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { PLANS, type PlanId } from '@/lib/plans-config'
import { cn } from '@/lib/utils'

type Props = {
  currentPlan: PlanId
  leadsUsed: number
  analysesUsed: number
}

export function PlanCards({ currentPlan, leadsUsed, analysesUsed }: Props) {
  const subscribe = (name: string) => {
    toast.info(`Checkout do plano ${name} em integração com o Asaas. Fale com o administrador para ativar.`)
  }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
      {PLANS.map((plan, i) => {
        const isCurrent = plan.id === currentPlan
        return (
          <motion.article
            key={plan.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.28 }}
            className={cn(
              'flex flex-col overflow-hidden rounded-lg border bg-card',
              isCurrent ? 'border-primary/60' : 'border-border',
            )}
          >
            <header className={cn('flex items-center justify-between px-5 py-3', plan.accent)}>
              <h2 className={cn('text-xs font-bold uppercase tracking-[0.16em]', plan.accentText)}>
                {plan.name}
              </h2>
              {isCurrent && (
                <span className={cn('text-[10px] uppercase tracking-[0.1em] opacity-80', plan.accentText)}>
                  Atual
                </span>
              )}
            </header>

            <div className="flex flex-1 flex-col px-5 pb-5 pt-6">
              <p className="font-display text-3xl font-semibold tracking-tight">
                {plan.priceLabel}
                <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">/mês</span>
              </p>
              <p className="mt-1.5 text-xs text-muted-foreground">{plan.tagline}</p>

              <hr className="my-5 border-border" />

              <ul className="flex-1 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-[13px] leading-relaxed">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {isCurrent && (
                <p className="num mt-5 font-mono text-[11px] text-muted-foreground">
                  {leadsUsed}/{plan.leadsPerMonth} leads · {analysesUsed}/{plan.analysesPerMonth} análises
                </p>
              )}

              <button
                onClick={() => subscribe(plan.name)}
                disabled={isCurrent}
                className={cn(
                  'mt-4 w-full rounded-md px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] transition-colors',
                  isCurrent
                    ? 'cursor-default border border-border bg-transparent text-muted-foreground'
                    : 'bg-primary text-primary-foreground hover:opacity-90',
                )}
              >
                {isCurrent ? 'Plano atual' : plan.price === 0 ? 'Começar grátis' : 'Assinar'}
              </button>
            </div>
          </motion.article>
        )
      })}
    </div>
  )
}
