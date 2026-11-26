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
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {PLANS.map((plan, i) => {
        const isCurrent = plan.id === currentPlan
        return (
          <motion.article
            key={plan.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.3 }}
            className={cn(
              'flex flex-col overflow-hidden rounded-lg border bg-card',
              isCurrent ? 'border-primary' : 'border-border',
            )}
          >
            {/* Faixa colorida com o nome do plano */}
            <header className={cn('px-6 py-5 text-center', plan.accent)}>
              <h2 className={cn('font-display text-lg font-bold uppercase tracking-[0.16em]', plan.accentText)}>
                {plan.name}
              </h2>
            </header>

            <div className="flex flex-1 flex-col px-6 pb-6 pt-7">
              <p className="text-center font-display text-4xl font-bold tracking-tight">
                {plan.priceLabel}
                <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">/mês</span>
              </p>
              <p className="mt-2 text-center text-xs text-muted-foreground">{plan.tagline}</p>

              <hr className="my-6 border-border" />

              <ul className="flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm">
                    <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full', plan.accent)}>
                      <Check className={cn('h-2.5 w-2.5', plan.accentText)} />
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              {isCurrent && (
                <p className="mt-6 text-center text-xs text-muted-foreground">
                  Uso neste mês: {leadsUsed}/{plan.leadsPerMonth} leads · {analysesUsed}/{plan.analysesPerMonth} análises
                </p>
              )}

              <button
                onClick={() => subscribe(plan.name)}
                disabled={isCurrent}
                className={cn(
                  'mt-4 w-full rounded-md px-4 py-2.5 text-sm font-semibold uppercase tracking-[0.1em] transition-opacity',
                  isCurrent
                    ? 'cursor-default bg-secondary text-muted-foreground'
                    : cn(plan.accent, plan.accentText, 'hover:opacity-90'),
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
