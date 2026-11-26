// Configuração dos planos — sem dependências de servidor (pode ser importada no cliente).

export type PlanId = 'free' | 'basic' | 'pro'

export type Plan = {
  id: PlanId
  name: string
  price: number
  priceLabel: string
  tagline: string
  leadsPerMonth: number
  analysesPerMonth: number
  canPdf: boolean
  canSite: boolean
  canWhatsapp: boolean
  features: string[]
  /** Classes do topo do cartão (cor de destaque de cada plano). */
  accent: string
  accentText: string
}

// Limites mensais por plano. Análises do Básico = metade dos leads, como pedido.
export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    priceLabel: 'R$ 0',
    tagline: 'Para experimentar o app',
    leadsPerMonth: 10,
    analysesPerMonth: 2,
    canPdf: false,
    canSite: false,
    canWhatsapp: false,
    features: [
      '10 leads por mês',
      '2 análises por mês',
      'Dashboard e gestão de leads',
    ],
    accent: 'bg-secondary',
    accentText: 'text-foreground',
  },
  {
    id: 'basic',
    name: 'Básico',
    price: 97,
    priceLabel: 'R$ 97',
    tagline: 'Para quem prospecta toda semana',
    leadsPerMonth: 100,
    analysesPerMonth: 50,
    canPdf: false,
    canSite: false,
    canWhatsapp: true,
    features: [
      '100 leads por mês',
      '50 análises por mês',
      'Dashboard e gestão de leads',
      'Notificação por WhatsApp',
      'Histórico completo de leads',
    ],
    accent: 'bg-[hsl(var(--warning))]',
    accentText: 'text-[hsl(var(--warning-foreground))]',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 197,
    priceLabel: 'R$ 197',
    tagline: 'Para fechar mais clientes',
    leadsPerMonth: 300,
    analysesPerMonth: 150,
    canPdf: true,
    canSite: true,
    canWhatsapp: true,
    features: [
      '300 leads por mês',
      '150 análises por mês',
      'Relatório em PDF ilimitado',
      'Criação de site (protótipo) por lead',
      'Tudo dos planos anteriores',
    ],
    accent: 'bg-primary',
    accentText: 'text-primary-foreground',
  },
]

const PLAN_IDS = PLANS.map((p) => p.id)

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && (PLAN_IDS as string[]).includes(value)
}

export function getPlan(id: string | null | undefined): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0]
}
