import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { AppSidebar } from '@/components/app-sidebar'
import { PageTransition } from '@/components/page-transition'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) {
    redirect('/login')
  }
  return (
    <div className="min-h-screen bg-background">
      <AppSidebar isAdmin={(session.user as any)?.role === 'admin'} />
      <main className="md:ml-60 min-h-screen">
        <div className="p-4 md:p-8 max-w-[1200px] mx-auto">
          <PageTransition>{children}</PageTransition>
        </div>
      </main>
    </div>
  )
}
