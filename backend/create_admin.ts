import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  // 1. Hash the password
  const password = await bcrypt.hash('password123', 10)

  try {
    // 2. Create the User
    const user = await prisma.user.create({
      data: {
        email: 'owner@gkgroups.com',
        password,
        name: 'GK Owner',
        role: 'OWNER',
        status: 'ACTIVE',
        phoneNumber: '1234567890'
      }
    })
    console.log('✅ SUCCESS: Created user:', user.email)
  } catch (e) {
    console.error('❌ ERROR:', e)
  }
}

main()
  .then(async () => {
    await prisma.()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.()
    process.exit(1)
  })
