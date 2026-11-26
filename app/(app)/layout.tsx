import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { AppSidebar } from '@/components/app-sidebar'
import { PageTransition } from '@/components/page-transition'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  const user = session?.user as { role?: string } | undefined
  if (!user) {
    return redirect('/login')
  }
  return (
    <div className="min-h-screen bg-background">
      <AppSidebar isAdmin={user.role === 'admin'} />
      <div className="md:pl-[232px]">
        <main className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-20 sm:px-6 md:px-10 md:pt-10">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  )
}
