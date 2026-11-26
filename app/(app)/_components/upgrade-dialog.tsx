'use client'

import Link from 'next/link'
import { ArrowUpRight, Lock } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PLANS } from '@/lib/plans-config'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
}

// Janela de upgrade exibida quando o usuário atinge o limite do plano
// ou tenta usar um recurso exclusivo do Pro.
export function UpgradeDialog({ open, onOpenChange, title, description }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-md border border-border bg-secondary">
            <Lock className="h-4 w-4 text-primary" />
          </span>
          <DialogTitle className="font-display text-lg font-semibold tracking-tight">
            {title ?? 'Limite do plano atingido'}
          </DialogTitle>
          <DialogDescription className="pt-1 text-sm leading-relaxed text-muted-foreground">
            {description ?? 'Você usou todo o limite do seu plano neste mês. Faça upgrade para continuar prospectando.'}
          </DialogDescription>
        </DialogHeader>

        <ul className="mt-1 divide-y divide-border border-y border-border">
          {PLANS.filter((plan) => plan.price > 0).map((plan) => (
            <li key={plan.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{plan.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {plan.leadsPerMonth} leads · {plan.analysesPerMonth} análises
                  {plan.canWhatsapp ? ' · WhatsApp' : ''}
                  {plan.canPdf ? ' · PDF e site' : ''}
                </p>
              </div>
              <span className="num shrink-0 font-mono text-sm font-semibold">{plan.priceLabel}</span>
            </li>
          ))}
        </ul>

        <DialogFooter className="mt-4 gap-2 sm:justify-between">
          <button
            onClick={() => onOpenChange(false)}
            className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Agora não
          </button>
          <Link
            href="/plans"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            Ver planos
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
