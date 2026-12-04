const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seeding (JS version)...');

    // Create users with specific passwords
    const hashedPassword = await bcrypt.hash('password123', 12);
    const user123Password = await bcrypt.hash('User123!', 12);
    const admin123Password = await bcrypt.hash('Admin123!', 12);
    const manager123Password = await bcrypt.hash('Manager123!', 12);

    // Helper to upsert user
    const upsertUser = async (email, firstName, lastName, role, password, phone) => {
        return prisma.user.upsert({
            where: { email },
            update: { password, role, firstName, lastName, phone }, // Update details if needed
            create: {
                email,
                password,
                firstName,
                lastName,
                phone,
                role,
                isActive: true
            }
        });
    };

    // Demo accounts with specified passwords
    const admin = await upsertUser('admin@gkgroups.com', 'Admin', 'Owner', 'OWNER', admin123Password, '+1234567888');
    const owner = await upsertUser('owner@gkgroups.com', 'Owner', 'User', 'OWNER', hashedPassword, '+1234567890');
    const manager = await upsertUser('manager@gkgroups.com', 'Manager', 'User', 'MANAGER', manager123Password, '+1234567891');

    // User account with specified password
    const customUser = await upsertUser('user@gkgroups.com', 'Test', 'User', 'USER', user123Password, '+1999999999');

    const users = await Promise.all([
        upsertUser('ravi@gkgroups.com', 'Ravi', 'Kumar', 'USER', hashedPassword, '+1234567892'),
        upsertUser('anita@gkgroups.com', 'Anita', 'Sharma', 'USER', hashedPassword, '+1234567893'),
        upsertUser('rajesh@gkgroups.com', 'Rajesh', 'Patel', 'USER', hashedPassword, '+1234567894'),
        upsertUser('priya@gkgroups.com', 'Priya', 'Singh', 'USER', hashedPassword, '+1234567895')
    ]);

    // Additional users for analytics
    const additionalUsers = await Promise.all([
        upsertUser('suresh@gkgroups.com', 'Suresh', 'Reddy', 'USER', hashedPassword, '+1234567896'),
        upsertUser('meera@gkgroups.com', 'Meera', 'Joshi', 'USER', hashedPassword, '+1234567897'),
        upsertUser('vijay@gkgroups.com', 'Vijay', 'Gupta', 'USER', hashedPassword, '+1234567898'),
    ]);

    console.log('✅ Users created');

    // Create chits
    const chit1 = await prisma.chit.upsert({
        where: { id: 'chit_jan_2024' }, // Using fixed ID to avoid duplicates if re-run
        update: {},
        create: {
            id: 'chit_jan_2024',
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

    const chit2 = await prisma.chit.upsert({
        where: { id: 'chit_q1_2024' },
        update: {},
        create: {
            id: 'chit_q1_2024',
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

    // Memberships
    const allUsers = [admin, owner, manager, customUser, ...users, ...additionalUsers];

    // Add some memberships randomly or fixed
    for (const user of allUsers.slice(0, 10)) {
        try {
            await prisma.chitMembership.create({
                data: { userId: user.id, chitId: chit1.id }
            });
        } catch (e) { /* Ignore unique constraint */ }
    }

    console.log('✅ Chit memberships created');

    // Wallets
    console.log('💰 Creating wallets...');
    for (const user of allUsers) {
        const wallet = await prisma.wallet.upsert({
            where: { userId: user.id },
            update: {},
            create: {
                userId: user.id,
                balance: 50000 + Math.floor(Math.random() * 100000)
            }
        });

        // Add initial deposit transaction if not exists
        const txCount = await prisma.transaction.count({ where: { walletId: wallet.id } });
        if (txCount === 0) {
            await prisma.transaction.create({
                data: {
                    walletId: wallet.id,
                    amount: wallet.balance,
                    type: 'DEPOSIT',
                    status: 'COMPLETED',
                    description: 'Initial deposit'
                }
            });
        }
    }

    console.log('🎉 Database seeding completed successfully!');
}

main()
    .catch((e) => {
        console.error('❌ Error during seeding:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
