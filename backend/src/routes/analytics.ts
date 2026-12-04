import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = express.Router();

// Analytics filters schema
const analyticsFiltersSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
  groupBy: z.string().optional(),
});

// Helper to safely extract string from query param
const getString = (val: unknown): string | undefined => {
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'string') return val[0];
  return undefined;
};

type AnalyticsFilters = z.infer<typeof analyticsFiltersSchema>;

// Get complete analytics data
router.get('/', authenticate, authorize('OWNER', 'MANAGER'), async (req: AuthRequest, res) => {
  try {
    const query = req.query;

    const filters = analyticsFiltersSchema.parse({
      startDate: getString(query.startDate),
      endDate: getString(query.endDate),
      period: getString(query.period),
      groupBy: getString(query.groupBy),
    });

    // Get overview data
    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({ where: { isActive: true } });
    const totalChits = await prisma.chit.count();
    const activeChits = await prisma.chit.count({ where: { status: 'ACTIVE' } });
    const totalLoans = await prisma.loan.count();
    const totalLoanAmount = await prisma.loan.aggregate({
      _sum: { amount: true }
    });

    // Calculate monthly revenue (simplified)
    const monthlyRevenue = 1500000; // Sample data
    const growthRate = 12.5; // Sample data

    const overview = {
      totalUsers,
      activeUsers,
      totalChits,
      activeChits,
      totalLoans,
      totalLoanAmount: totalLoanAmount._sum.amount || 0,
      monthlyRevenue,
      growthRate,
    };

    // Get user analytics
    const usersByRole = await prisma.user.groupBy({
      by: ['role'],
      _count: { role: true }
    });

    const usersByStatus = await prisma.user.groupBy({
      by: ['isActive'],
      _count: { isActive: true }
    });

    const monthlyUserRegistrations = await getMonthlyUserRegistrations(filters);

    const users = {
      totalUsers,
      newUsersThisMonth: await getNewUsersThisMonth(),
      activeUsers,
      userGrowthRate: 8.5, // Sample data
      usersByRole: {
        OWNER: usersByRole.find(u => u.role === 'OWNER')?._count.role || 0,
        MANAGER: usersByRole.find(u => u.role === 'MANAGER')?._count.role || 0,
        USER: usersByRole.find(u => u.role === 'USER')?._count.role || 0,
      },
      usersByStatus: {
        active: usersByStatus.find(u => u.isActive === true)?._count.isActive || 0,
        inactive: usersByStatus.find(u => u.isActive === false)?._count.isActive || 0,
        pending: 0, // No pending status in current schema
      },
      monthlyUserRegistrations,
    };

    // Get chit analytics
    const chitsByStatus = await prisma.chit.groupBy({
      by: ['status'],
      _count: { status: true }
    });

    const chitAmounts = await prisma.chit.aggregate({
      _sum: { totalAmount: true },
      _avg: { totalAmount: true }
    });

    const monthlyChitActivity = await getMonthlyChitActivity(filters);

    const chits = {
      totalChits,
      activeChits,
      completedChits: chitsByStatus.find(c => c.status === 'COMPLETED')?._count.status || 0,
      totalChitAmount: chitAmounts._sum.totalAmount || 0,
      averageChitSize: chitAmounts._avg.totalAmount || 0,
      chitsByStatus: {
        active: chitsByStatus.find(c => c.status === 'ACTIVE')?._count.status || 0,
        completed: chitsByStatus.find(c => c.status === 'COMPLETED')?._count.status || 0,
        pending: chitsByStatus.find(c => (c.status as string) === 'PENDING')?._count.status || 0,
      },
      monthlyChitActivity,
      chitParticipationRate: 85.5, // Sample data
    };

    // Get loan analytics
    const loansByStatus = await prisma.loan.groupBy({
      by: ['status'],
      _count: { status: true }
    });

    const loanAmounts = await prisma.loan.aggregate({
      _sum: { amount: true },
      _avg: { amount: true }
    });

    const monthlyLoanActivity = await getMonthlyLoanActivity(filters);

    const loans = {
      totalLoans,
      totalLoanAmount: loanAmounts._sum.amount || 0,
      averageLoanAmount: loanAmounts._avg.amount || 0,
      loansByStatus: {
        pending: loansByStatus.find(l => l.status === 'PENDING')?._count.status || 0,
        approved: loansByStatus.find(l => l.status === 'APPROVED')?._count.status || 0,
        rejected: loansByStatus.find(l => l.status === 'REJECTED')?._count.status || 0,
        disbursed: loansByStatus.find(l => (l.status as string) === 'DISBURSED')?._count.status || 0,
        completed: loansByStatus.find(l => l.status === 'COMPLETED')?._count.status || 0,
      },
      monthlyLoanActivity,
      averageProcessingTime: 3.2, // Sample data (days)
      defaultRate: 2.1, // Sample data (%)
    };

    // Get revenue analytics
    const revenue = {
      totalRevenue: 25000000, // Sample data
      monthlyRevenue,
      revenueGrowthRate: 15.8, // Sample data
      revenueBySource: {
        chitFees: 8000000,
        loanInterest: 12000000,
        processingFees: 3000000,
        other: 2000000,
      },
      monthlyRevenueTrend: await getMonthlyRevenueTrend(filters),
      averageTransactionValue: 25000, // Sample data
    };

    // Get system analytics
    const system = {
      totalTransactions: 15420, // Sample data
      systemUptime: 99.9, // Sample data
      averageResponseTime: 120, // Sample data (ms)
      errorRate: 0.1, // Sample data (%)
      activeSessions: 45, // Sample data
      peakConcurrentUsers: 120, // Sample data
      dailyActiveUsers: 89, // Sample data
      weeklyActiveUsers: 156, // Sample data
      monthlyActiveUsers: 234, // Sample data
    };

    const analyticsData = {
      overview,
      users,
      chits,
      loans,
      revenue,
      system,
      lastUpdated: new Date().toISOString(),
    };

    return res.json({
      success: true,
      data: analyticsData,
    });
  } catch (_error) {
    console.error('Analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch analytics data',
    });
  }
});

// Get user analytics
router.get('/users', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const query = req.query;
    const filters = analyticsFiltersSchema.parse({
      startDate: getString(query.startDate),
      endDate: getString(query.endDate),
      period: getString(query.period),
      groupBy: getString(query.groupBy),
    });

    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({ where: { isActive: true } });

    const usersByRole = await prisma.user.groupBy({
      by: ['role'],
      _count: { role: true }
    });

    const usersByStatus = await prisma.user.groupBy({
      by: ['isActive'],
      _count: { isActive: true }
    });

    const monthlyUserRegistrations = await getMonthlyUserRegistrations(filters);

    const userAnalytics = {
      totalUsers,
      newUsersThisMonth: await getNewUsersThisMonth(),
      activeUsers,
      userGrowthRate: 8.5,
      usersByRole: {
        OWNER: usersByRole.find(u => u.role === 'OWNER')?._count.role || 0,
        MANAGER: usersByRole.find(u => u.role === 'MANAGER')?._count.role || 0,
        USER: usersByRole.find(u => u.role === 'USER')?._count.role || 0,
      },
      usersByStatus: {
        active: usersByStatus.find(u => u.isActive === true)?._count.isActive || 0,
        inactive: usersByStatus.find(u => u.isActive === false)?._count.isActive || 0,
        pending: 0,
      },
      monthlyUserRegistrations,
    };

    return res.json({
      success: true,
      data: userAnalytics,
    });
  } catch (_error) {
    console.error('User analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch user analytics',
    });
  }
});

// Get chit analytics
router.get('/chits', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const query = req.query;
    const filters = analyticsFiltersSchema.parse({
      startDate: getString(query.startDate),
      endDate: getString(query.endDate),
      period: getString(query.period),
      groupBy: getString(query.groupBy),
    });

    const totalChits = await prisma.chit.count();
    const activeChits = await prisma.chit.count({ where: { status: 'ACTIVE' } });

    const chitsByStatus = await prisma.chit.groupBy({
      by: ['status'],
      _count: { status: true }
    });

    const chitAmounts = await prisma.chit.aggregate({
      _sum: { totalAmount: true },
      _avg: { totalAmount: true }
    });

    const monthlyChitActivity = await getMonthlyChitActivity(filters);

    const chitAnalytics = {
      totalChits,
      activeChits,
      completedChits: chitsByStatus.find(c => c.status === 'COMPLETED')?._count.status || 0,
      totalChitAmount: chitAmounts._sum.totalAmount || 0,
      averageChitSize: chitAmounts._avg.totalAmount || 0,
      chitsByStatus: {
        active: chitsByStatus.find(c => c.status === 'ACTIVE')?._count.status || 0,
        completed: chitsByStatus.find(c => c.status === 'COMPLETED')?._count.status || 0,
        pending: chitsByStatus.find(c => (c.status as string) === 'PENDING')?._count.status || 0,
      },
      monthlyChitActivity,
      chitParticipationRate: 85.5,
    };

    return res.json({
      success: true,
      data: chitAnalytics,
    });
  } catch (_error) {
    console.error('Chit analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch chit analytics',
    });
  }
});

// Get loan analytics
router.get('/loans', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const query = req.query;
    const filters = analyticsFiltersSchema.parse({
      startDate: getString(query.startDate),
      endDate: getString(query.endDate),
      period: getString(query.period),
      groupBy: getString(query.groupBy),
    });

    const totalLoans = await prisma.loan.count();

    const loansByStatus = await prisma.loan.groupBy({
      by: ['status'],
      _count: { status: true }
    });

    const loanAmounts = await prisma.loan.aggregate({
      _sum: { amount: true },
      _avg: { amount: true }
    });

    const monthlyLoanActivity = await getMonthlyLoanActivity(filters);

    const loanAnalytics = {
      totalLoans,
      totalLoanAmount: loanAmounts._sum.amount || 0,
      averageLoanAmount: loanAmounts._avg.amount || 0,
      loansByStatus: {
        pending: loansByStatus.find(l => l.status === 'PENDING')?._count.status || 0,
        approved: loansByStatus.find(l => l.status === 'APPROVED')?._count.status || 0,
        rejected: loansByStatus.find(l => l.status === 'REJECTED')?._count.status || 0,
        disbursed: loansByStatus.find(l => (l.status as string) === 'DISBURSED')?._count.status || 0,
        completed: loansByStatus.find(l => l.status === 'COMPLETED')?._count.status || 0,
      },
      monthlyLoanActivity,
      averageProcessingTime: 3.2,
      defaultRate: 2.1,
    };

    return res.json({
      success: true,
      data: loanAnalytics,
    });
  } catch (_error) {
    console.error('Loan analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch loan analytics',
    });
  }
});

// Get revenue analytics
router.get('/revenue', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const query = req.query;
    const filters = analyticsFiltersSchema.parse({
      startDate: getString(query.startDate),
      endDate: getString(query.endDate),
      period: getString(query.period),
      groupBy: getString(query.groupBy),
    });

    const revenueAnalytics = {
      totalRevenue: 25000000,
      monthlyRevenue: 1500000,
      revenueGrowthRate: 15.8,
      revenueBySource: {
        chitFees: 8000000,
        loanInterest: 12000000,
        processingFees: 3000000,
        other: 2000000,
      },
      monthlyRevenueTrend: await getMonthlyRevenueTrend(filters),
      averageTransactionValue: 25000,
    };

    return res.json({
      success: true,
      data: revenueAnalytics,
    });
  } catch (_error) {
    console.error('Revenue analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch revenue analytics',
    });
  }
});

// Get system analytics
router.get('/system', authenticate, authorize('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    const systemAnalytics = {
      totalTransactions: 15420,
      systemUptime: 99.9,
      averageResponseTime: 120,
      errorRate: 0.1,
      activeSessions: 45,
      peakConcurrentUsers: 120,
      dailyActiveUsers: 89,
      weeklyActiveUsers: 156,
      monthlyActiveUsers: 234,
    };

    return res.json({
      success: true,
      data: systemAnalytics,
    });
  } catch (_error) {
    console.error('System analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch system analytics',
    });
  }
});

// Get real-time metrics
router.get('/realtime', authenticate, authorize('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    const realTimeMetrics = {
      activeUsers: 45,
      activeSessions: 45,
      systemUptime: 99.9,
      averageResponseTime: 120,
    };

    return res.json({
      success: true,
      data: realTimeMetrics,
    });
  } catch (_error) {
    console.error('Real-time metrics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch real-time metrics',
    });
  }
});

// Get dashboard summary
router.get('/dashboard-summary', authenticate, authorize('OWNER', 'MANAGER'), async (_req, res) => {
  try {
    const totalUsers = await prisma.user.count();
    const activeChits = await prisma.chit.count({ where: { status: 'ACTIVE' } });
    const pendingLoans = await prisma.loan.count({ where: { status: 'PENDING' } });

    const summary = {
      totalUsers,
      activeChits,
      pendingLoans,
      monthlyRevenue: 1500000,
      userGrowthRate: 8.5,
      revenueGrowthRate: 15.8,
    };

    return res.json({
      success: true,
      data: summary,
    });
  } catch (_error) {
    console.error('Dashboard summary error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard summary',
    });
  }
});

// Export analytics data
router.get('/export', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const query = req.query;
    analyticsFiltersSchema.parse({
      startDate: getString(query.startDate),
      endDate: getString(query.endDate),
      period: getString(query.period),
      groupBy: getString(query.groupBy),
    });

    // For now, return a simple CSV response
    // In a real implementation, you would generate actual CSV/Excel files
    const csvData = 'Date,Users,Chits,Loans,Revenue\n2024-01-01,100,10,5,100000\n2024-01-02,105,12,7,120000';

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="analytics.csv"');
    return res.send(csvData);
  } catch (_error) {
    console.error('Export analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Failed to export analytics data',
    });
  }
});

// Helper functions
async function getMonthlyUserRegistrations(_filters: AnalyticsFilters) {
  // Sample data - in real implementation, query actual data
  return [
    { month: '2024-01', count: 25 },
    { month: '2024-02', count: 32 },
    { month: '2024-03', count: 28 },
    { month: '2024-04', count: 35 },
    { month: '2024-05', count: 42 },
    { month: '2024-06', count: 38 },
  ];
}

async function getMonthlyChitActivity(_filters: AnalyticsFilters) {
  // Sample data - in real implementation, query actual data
  return [
    { month: '2024-01', created: 5, completed: 2 },
    { month: '2024-02', created: 8, completed: 3 },
    { month: '2024-03', created: 6, completed: 4 },
    { month: '2024-04', created: 10, completed: 5 },
    { month: '2024-05', created: 7, completed: 6 },
    { month: '2024-06', created: 9, completed: 4 },
  ];
}

async function getMonthlyLoanActivity(_filters: AnalyticsFilters) {
  // Sample data - in real implementation, query actual data
  return [
    { month: '2024-01', applications: 15, approved: 12, disbursed: 10 },
    { month: '2024-02', applications: 18, approved: 15, disbursed: 12 },
    { month: '2024-03', applications: 22, approved: 18, disbursed: 15 },
    { month: '2024-04', applications: 20, approved: 16, disbursed: 14 },
    { month: '2024-05', applications: 25, approved: 20, disbursed: 18 },
    { month: '2024-06', applications: 28, approved: 22, disbursed: 20 },
  ];
}

async function getMonthlyRevenueTrend(_filters: AnalyticsFilters) {
  // Sample data - in real implementation, query actual data
  return [
    { month: '2024-01', revenue: 1200000 },
    { month: '2024-02', revenue: 1350000 },
    { month: '2024-03', revenue: 1420000 },
    { month: '2024-04', revenue: 1380000 },
    { month: '2024-05', revenue: 1480000 },
    { month: '2024-06', revenue: 1500000 },
  ];
}

async function getNewUsersThisMonth() {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  return await prisma.user.count({
    where: {
      createdAt: {
        gte: startOfMonth,
      },
    },
  });
}

export default router;
