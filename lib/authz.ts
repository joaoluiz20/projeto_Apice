import { auth } from '@/auth'

export type SessionUser = { id: string; isAdmin: boolean }

// Usuário logado, ou null quando não há sessão.
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth()
  const user = session?.user as any
  if (!user?.id) return null
  return { id: user.id as string, isAdmin: user.role === 'admin' }
}

// Filtro Prisma: admin enxerga todos os leads; usuário comum só os próprios.
export function leadScope(user: SessionUser) {
  return user.isAdmin ? {} : { userId: user.id }
}
