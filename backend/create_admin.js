const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('⏳ Hashing password...');
  const password = await bcrypt.hash('password123', 10);

  try {
    console.log('⏳ Creating user...');
    const user = await prisma.user.create({
      data: {
        email: 'owner@gkgroups.com',
        password,
        name: 'GK Owner',
        role: 'OWNER',
        status: 'ACTIVE',
        phoneNumber: '1234567890'
      }
    });
    console.log('✅ SUCCESS: Created user:', user.email);
  } catch (e) {
    if (e.code === 'P2002') {
      console.log('ℹ️ User already exists (This is good!)');
    } else {
      console.error('❌ ERROR:', e);
    }
  } finally {
    await prisma.();
  }
}

main();
