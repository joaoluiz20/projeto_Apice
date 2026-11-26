import { auth } from '@/auth'
import { redirect } from 'next/navigation'

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (session?.user) {
    redirect('/')
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-6">
      {children}
    </div>
  )
}
