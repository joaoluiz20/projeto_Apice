// Define o papel de um usuário: "admin" (vê todos os leads) ou "user" (vê só os próprios).
// Uso: npx tsx --require dotenv/config scripts/set-role.ts seu@email.com admin
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const [email, role] = process.argv.slice(2)
  if (!email || (role !== 'admin' && role !== 'user')) {
    console.error('Uso: tsx scripts/set-role.ts <email> <admin|user>')
    process.exit(1)
  }

  const user = await prisma.user.update({ where: { email }, data: { role } })
  console.log(`OK: ${user.email} agora tem o papel "${user.role}".`)
}

main()
  .catch((err) => {
    console.error(err?.code === 'P2025' ? 'Usuário não encontrado.' : err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
