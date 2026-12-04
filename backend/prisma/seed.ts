import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  const existingChitCount = await prisma.chit.count();
  if (existingChitCount > 0) {
    console.log('✅ Database already seeded, skipping duplicate seed.');
    return;
  }

  // Create users
  const hashedPassword = await bcrypt.hash('password123', 12);

  const owner = await prisma.user.upsert({
    where: { email: 'owner@gkgroups.com' },
    update: {},
    create: {
      email: 'owner@gkgroups.com',
      password: hashedPassword,
      firstName: 'Owner',
      lastName: 'User',
      phone: '+1234567890',
      role: 'OWNER',
      isActive: true
    }
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager@gkgroups.com' },
    update: {},
    create: {
      email: 'manager@gkgroups.com',
      password: hashedPassword,
      firstName: 'Manager',
      lastName: 'User',
      phone: '+1234567891',
      role: 'MANAGER',
      isActive: true
    }
  });

  const users = await Promise.all([
    prisma.user.upsert({
      where: { email: 'ravi@gkgroups.com' },
      update: {},
      create: {
        email: 'ravi@gkgroups.com',
        password: hashedPassword,
        firstName: 'Ravi',
        lastName: 'Kumar',
        phone: '+1234567892',
        role: 'USER',
        isActive: true
      }
    }),
    prisma.user.upsert({
      where: { email: 'anita@gkgroups.com' },
      update: {},
      create: {
        email: 'anita@gkgroups.com',
        password: hashedPassword,
        firstName: 'Anita',
        lastName: 'Sharma',
        phone: '+1234567893',
        role: 'USER',
        isActive: true
      }
    }),
    prisma.user.upsert({
      where: { email: 'rajesh@gkgroups.com' },
      update: {},
      create: {
        email: 'rajesh@gkgroups.com',
        password: hashedPassword,
        firstName: 'Rajesh',
        lastName: 'Patel',
        phone: '+1234567894',
        role: 'USER',
        isActive: true
      }
    }),
    prisma.user.upsert({
      where: { email: 'priya@gkgroups.com' },
      update: {},
      create: {
        email: 'priya@gkgroups.com',
        password: hashedPassword,
        firstName: 'Priya',
        lastName: 'Singh',
        phone: '+1234567895',
        role: 'USER',
        isActive: true
      }
    })
  ]);

  console.log('✅ Users created');

  // Create chits
  const chit1 = await prisma.chit.create({
    data: {
      name: 'Monthly Chit Fund - January 2024',
      description: 'Monthly chit fund for January 2024',
      totalAmount: 100000,
      memberCount: 20,
      monthlyAmount: 5000,
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      status: 'ACTIVE'
    }
  });

  const chit2 = await prisma.chit.create({
    data: {
      name: 'Quarterly Chit Fund - Q1 2024',
      description: 'Quarterly chit fund for Q1 2024',
      totalAmount: 300000,
      memberCount: 15,
      monthlyAmount: 20000,
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-03-31'),
      status: 'ACTIVE'
    }
  });

  console.log('✅ Chits created');

  // Create chit memberships
  const allUsers = [owner, manager, ...users];
  const chit1Members = allUsers.slice(0, 10);
  const chit2Members = allUsers.slice(0, 8);

  await Promise.all([
    ...chit1Members.map(user =>
      prisma.chitMembership.create({
        data: {
          userId: user.id,
          chitId: chit1.id
        }
      })
    ),
    ...chit2Members.map(user =>
      prisma.chitMembership.create({
        data: {
          userId: user.id,
          chitId: chit2.id
        }
      })
    )
  ]);

  console.log('✅ Chit memberships created');

  // Create auctions for chit1
  const auctions = await Promise.all([
    prisma.auction.create({
      data: {
        chitId: chit1.id,
        month: 1,
        status: 'ENDED',
        startTime: new Date('2024-01-15T10:00:00Z'),
        endTime: new Date('2024-01-15T12:00:00Z'),
        winnerId: users[0].id,
        winningBid: 8500
      }
    }),
    prisma.auction.create({
      data: {
        chitId: chit1.id,
        month: 2,
        status: 'ACTIVE',
        startTime: new Date('2024-02-15T10:00:00Z')
      }
    }),
    prisma.auction.create({
      data: {
        chitId: chit1.id,
        month: 3,
        status: 'WAITING'
      }
    })
  ]);

  console.log('✅ Auctions created');

  // Create sample bids for the ended auction
  await Promise.all([
    prisma.bid.create({
      data: {
        auctionId: auctions[0].id,
        userId: users[0].id,
        amount: 8500,
        increment: 100
      }
    }),
    prisma.bid.create({
      data: {
        auctionId: auctions[0].id,
        userId: users[1].id,
        amount: 8200,
        increment: 100
      }
    }),
    prisma.bid.create({
      data: {
        auctionId: auctions[0].id,
        userId: users[2].id,
        amount: 8000,
        increment: 100
      }
    })
  ]);

  console.log('✅ Bids created');

  // Create sample loans
  await Promise.all([
    prisma.loan.create({
      data: {
        userId: users[0].id,
        amount: 50000,
        interestRate: 12,
        termMonths: 12,
        status: 'APPROVED',
        approvedAt: new Date('2024-01-01'),
        dueDate: new Date('2025-01-01')
      }
    }),
    prisma.loan.create({
      data: {
        userId: users[1].id,
        amount: 25000,
        interestRate: 15,
        termMonths: 6,
        status: 'PENDING'
      }
    })
  ]);

  console.log('✅ Loans created');

  // Create additional sample users for analytics
  const additionalUsers = await Promise.all([
    prisma.user.upsert({
      where: { email: 'anita@gkgroups.com' },
      update: {},
      create: {
        email: 'anita@gkgroups.com',
        password: hashedPassword,
        firstName: 'Anita',
        lastName: 'Sharma',
        phone: '+1234567893',
        role: 'USER',
        isActive: true,
        createdAt: new Date('2024-01-15')
      }
    }),
    prisma.user.upsert({
      where: { email: 'rajesh@gkgroups.com' },
      update: {},
      create: {
        email: 'rajesh@gkgroups.com',
        password: hashedPassword,
        firstName: 'Rajesh',
        lastName: 'Patel',
        phone: '+1234567894',
        role: 'USER',
        isActive: true,
        createdAt: new Date('2024-02-10')
      }
    }),
    prisma.user.upsert({
      where: { email: 'priya@gkgroups.com' },
      update: {},
      create: {
        email: 'priya@gkgroups.com',
        password: hashedPassword,
        firstName: 'Priya',
        lastName: 'Singh',
        phone: '+1234567895',
        role: 'USER',
        isActive: true,
        createdAt: new Date('2024-03-05')
      }
    }),
    prisma.user.upsert({
      where: { email: 'suresh@gkgroups.com' },
      update: {},
      create: {
        email: 'suresh@gkgroups.com',
        password: hashedPassword,
        firstName: 'Suresh',
        lastName: 'Reddy',
        phone: '+1234567896',
        role: 'USER',
        isActive: true,
        createdAt: new Date('2024-04-12')
      }
    }),
    prisma.user.upsert({
      where: { email: 'meera@gkgroups.com' },
      update: {},
      create: {
        email: 'meera@gkgroups.com',
        password: hashedPassword,
        firstName: 'Meera',
        lastName: 'Joshi',
        phone: '+1234567897',
        role: 'USER',
        isActive: true,
        createdAt: new Date('2024-05-20')
      }
    }),
    prisma.user.upsert({
      where: { email: 'vijay@gkgroups.com' },
      update: {},
      create: {
        email: 'vijay@gkgroups.com',
        password: hashedPassword,
        firstName: 'Vijay',
        lastName: 'Gupta',
        phone: '+1234567898',
        role: 'USER',
        isActive: true,
        createdAt: new Date('2024-06-08')
      }
    })
  ]);

  console.log('✅ Additional users created for analytics');

  // Create additional sample chits for analytics
  const additionalChits = await Promise.all([
    prisma.chit.upsert({
      where: { id: 'chit-analytics-1' },
      update: {},
      create: {
        id: 'chit-analytics-1',
        name: 'Monthly Chit Fund - February 2024',
        description: 'Monthly chit fund for February',
        totalAmount: 200000,
        monthlyAmount: 10000,
        memberCount: 20,
        startDate: new Date('2024-02-01'),
        endDate: new Date('2024-12-31'),
        status: 'ACTIVE',
        createdAt: new Date('2024-01-15')
      }
    }),
    prisma.chit.upsert({
      where: { id: 'chit-analytics-2' },
      update: {},
      create: {
        id: 'chit-analytics-2',
        name: 'Quarterly Chit Fund - Q1 2024',
        description: 'Quarterly chit fund for Q1',
        totalAmount: 600000,
        monthlyAmount: 20000,
        memberCount: 30,
        startDate: new Date('2024-01-01'),
        endDate: new Date('2024-10-31'),
        status: 'ACTIVE',
        createdAt: new Date('2024-01-01')
      }
    }),
    prisma.chit.upsert({
      where: { id: 'chit-analytics-3' },
      update: {},
      create: {
        id: 'chit-analytics-3',
        name: 'Personal Chit Fund - March 2024',
        description: 'Personal chit fund for March',
        totalAmount: 100000,
        monthlyAmount: 5000,
        memberCount: 20,
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-10-31'),
        status: 'COMPLETED',
        createdAt: new Date('2024-02-15')
      }
    }),
    prisma.chit.upsert({
      where: { id: 'chit-analytics-4' },
      update: {},
      create: {
        id: 'chit-analytics-4',
        name: 'Family Chit Fund - April 2024',
        description: 'Family chit fund for April',
        totalAmount: 300000,
        monthlyAmount: 15000,
        memberCount: 20,
        startDate: new Date('2024-04-01'),
        endDate: new Date('2024-11-30'),
        status: 'ACTIVE',
        createdAt: new Date('2024-03-20')
      }
    })
  ]);

  console.log('✅ Additional chits created for analytics');

  // Create additional sample loans for analytics
  const additionalLoans = await Promise.all([
    prisma.loan.upsert({
      where: { id: 'loan-analytics-1' },
      update: {},
      create: {
        id: 'loan-analytics-1',
        userId: additionalUsers[0].id,
        amount: 50000,
        status: 'APPROVED',
        interestRate: 12.5,
        termMonths: 24,
        createdAt: new Date('2024-02-15')
      }
    }),
    prisma.loan.upsert({
      where: { id: 'loan-analytics-2' },
      update: {},
      create: {
        id: 'loan-analytics-2',
        userId: additionalUsers[1].id,
        amount: 75000,
        status: 'ACTIVE',
        interestRate: 15.0,
        termMonths: 36,
        createdAt: new Date('2024-03-10')
      }
    }),
    prisma.loan.upsert({
      where: { id: 'loan-analytics-3' },
      update: {},
      create: {
        id: 'loan-analytics-3',
        userId: additionalUsers[2].id,
        amount: 30000,
        status: 'PENDING',
        interestRate: 10.5,
        termMonths: 18,
        createdAt: new Date('2024-04-05')
      }
    }),
    prisma.loan.upsert({
      where: { id: 'loan-analytics-4' },
      update: {},
      create: {
        id: 'loan-analytics-4',
        userId: additionalUsers[3].id,
        amount: 100000,
        status: 'COMPLETED',
        interestRate: 13.0,
        termMonths: 48,
        createdAt: new Date('2024-01-20')
      }
    }),
    prisma.loan.upsert({
      where: { id: 'loan-analytics-5' },
      update: {},
      create: {
        id: 'loan-analytics-5',
        userId: additionalUsers[4].id,
        amount: 40000,
        status: 'REJECTED',
        interestRate: 14.0,
        termMonths: 24,
        createdAt: new Date('2024-05-15')
      }
    })
  ]);

  console.log('✅ Additional loans created for analytics');


  // Create wallets for all users
  console.log('💰 Creating wallets...');

  const usersWithWallets = [owner, manager, ...users, ...additionalUsers];

  for (const user of usersWithWallets) {
    const wallet = await prisma.wallet.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        balance: 50000 + Math.floor(Math.random() * 100000) // Random balance between 50k and 150k
      }
    });

    // Add initial deposit transaction
    await prisma.transaction.create({
      data: {
        walletId: wallet.id,
        amount: wallet.balance,
        type: 'DEPOSIT',
        status: 'COMPLETED',
        description: 'Initial deposit'
      }
    });

    // Add a welcome notification
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Welcome to GK Groups!',
        message: 'Your account has been successfully set up. Start exploring chit funds and loans.',
        type: 'SUCCESS'
      }
    });
  }

  console.log('✅ Wallets and notifications created');

  console.log('🎉 Database seeding completed successfully!');
  console.log('\n📋 Demo Accounts:');
  console.log('Owner: owner@gkgroups.com / password123');
  console.log('Manager: manager@gkgroups.com / password123');
  console.log('Users: ravi@gkgroups.com, anita@gkgroups.com, rajesh@gkgroups.com, priya@gkgroups.com / password123');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
