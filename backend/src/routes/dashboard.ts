import express from 'express';
import prisma from '../lib/prisma';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = express.Router();

// Get admin dashboard data
router.get('/admin', authenticate, authorize('OWNER', 'MANAGER'), async (_req: AuthRequest, res) => {
  try {
    // Get user statistics
    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({ where: { isActive: true } });

    // Get chit statistics
    const totalChits = await prisma.chit.count();
    const activeChits = await prisma.chit.count({ where: { status: 'ACTIVE' } });

    // Get loan statistics
    const totalLoans = await prisma.loan.count();
    const pendingLoans = await prisma.loan.count({ where: { status: 'PENDING' } });
    const loanAmounts = await prisma.loan.aggregate({
      _sum: { amount: true }
    });

    // Get recent users
    const recentUsers = await prisma.user.findMany({
      take: 4,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true
      }
    });

    // Get recent chits
    const recentChits = await prisma.chit.findMany({
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        totalAmount: true,
        status: true,
        memberCount: true,
        createdAt: true,
        _count: {
          select: {
            memberships: true
          }
        }
      }
    });

    // Calculate growth rates (simplified)
    const userGrowthRate = 8.5; // This would be calculated from historical data
    const revenueGrowthRate = 15.8; // This would be calculated from historical data
    const monthlyRevenue = 1500000; // This would be calculated from actual transactions

    const stats = {
      totalUsers,
      activeUsers,
      totalChits,
      activeChits,
      totalLoans,
      totalLoanAmount: loanAmounts._sum.amount || 0,
      pendingLoans,
      monthlyRevenue,
      userGrowthRate,
      revenueGrowthRate
    };

    const recentUsersFormatted = recentUsers.map(user => ({
      id: user.id,
      name: `${user.firstName} ${user.lastName}`,
      email: user.email,
      role: user.role,
      status: user.isActive ? 'Active' : 'Inactive',
      joinDate: user.createdAt.toISOString().split('T')[0]
    }));

    const recentChitsFormatted = recentChits.map(chit => ({
      id: chit.id,
      name: chit.name,
      members: chit._count.memberships,
      amount: `₹${chit.totalAmount.toLocaleString()}`,
      status: chit.status
    }));

    return res.json({
      success: true,
      data: {
        stats,
        recentUsers: recentUsersFormatted,
        recentChits: recentChitsFormatted
      }
    });
  } catch (_error) {
    console.error('Admin dashboard error:', _error);
    console.error('Error details:', JSON.stringify(_error, null, 2));
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch admin dashboard data',
      error: _error instanceof Error ? _error.message : 'Unknown error'
    });
  }
});

// Get user dashboard data
router.get('/user', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Get user's chit memberships
    const userChits = await prisma.chitMembership.findMany({
      where: { userId },
      include: {
        chit: {
          select: {
            id: true,
            name: true,
            status: true,
            totalAmount: true
          }
        }
      }
    });

    // Get user's loans
    const userLoans = await prisma.loan.findMany({
      where: { userId },
      select: {
        id: true,
        amount: true,
        status: true,
        interestRate: true,
        termMonths: true
      }
    });

    // Calculate monthly payment for each loan
    const calculateMonthlyPayment = (amount: number, interestRate: number, termMonths: number) => {
      if (interestRate === 0) return amount / termMonths;
      const monthlyRate = interestRate / 100 / 12;
      return (amount * monthlyRate * Math.pow(1 + monthlyRate, termMonths)) /
        (Math.pow(1 + monthlyRate, termMonths) - 1);
    };

    const totalChits = userChits.length;
    const activeChits = userChits.filter(uc => uc.chit.status === 'ACTIVE').length;
    const totalLoans = userLoans.length;
    const totalLoanAmount = userLoans.reduce((sum, loan) => sum + Number(loan.amount), 0);
    const monthlyPayments = userLoans.reduce((sum, loan) => {
      const monthlyPayment = calculateMonthlyPayment(Number(loan.amount), Number(loan.interestRate), loan.termMonths);
      return sum + monthlyPayment;
    }, 0);

    // Get recent activity (simplified)
    const recentActivity = [
      {
        id: '1',
        type: 'chit_joined',
        message: 'Joined Monthly Chit Fund',
        timestamp: new Date().toISOString()
      },
      {
        id: '2',
        type: 'loan_applied',
        message: 'Applied for Personal Loan',
        timestamp: new Date(Date.now() - 86400000).toISOString()
      }
    ];

    return res.json({
      success: true,
      data: {
        stats: {
          totalChits,
          activeChits,
          totalLoans,
          totalLoanAmount,
          monthlyPayments
        },
        recentActivity
      }
    });
  } catch (_error) {
    console.error('User dashboard error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch user dashboard data'
    });
  }
});

export default router;
