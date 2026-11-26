export const dynamic = 'force-dynamic'

import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/authz'
import { AdminUsers } from './_components/admin-users'

export default async function AdminPage() {
  const user = await getSessionUser()
  if (!user || !user.isAdmin) return redirect('/')
  return <AdminUsers currentUserId={user.id} />
}
