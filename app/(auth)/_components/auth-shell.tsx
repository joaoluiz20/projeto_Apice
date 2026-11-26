import { cn } from '@/lib/utils'

export function AuthShell({
  title,
  description,
  children,
  footer,
  className,
}: {
  title: string
  description: string
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'grid w-full max-w-4xl overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[300px_1fr]',
        className,
      )}
    >
      <aside className="hidden flex-col justify-between border-r border-border bg-secondary/30 p-8 md:flex">
        <span className="font-display text-sm font-bold uppercase tracking-[0.2em]">Apice</span>
        <div>
          <div className="h-px w-10 bg-primary" />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Prospecção comercial para agências digitais: busca, análise e abordagem em um só lugar.
          </p>
        </div>
        <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">Uso interno</p>
      </aside>

      <div className="p-7 sm:p-10">
        <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground md:hidden">Apice</p>
        <h1 className="font-display mt-2 text-xl font-semibold tracking-tight md:mt-0">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
      </div>
    </div>
  )
}
