import express from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = express.Router();

const transformLoan = (loan: any) => {
  if (!loan) return null;
  return {
    ...loan,
    amount: loan.amount ? Number(loan.amount) : loan.amount,
    interestRate: loan.interestRate ? Number(loan.interestRate) : loan.interestRate,
    payments: loan.payments?.map((p: any) => ({
      ...p,
      amount: p.amount ? Number(p.amount) : p.amount
    }))
  };
};

// Validation schemas
import { createLoanSchema, updateLoanSchema } from '../lib/schemas/loan.schema';

// Get all loans
router.get('/', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const { page = 1, limit = 10, status, userId } = req.query;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const where: Prisma.LoanWhereInput = {};

    if (status) {
      const statusStr = String(status);
      if (['PENDING', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED', 'DEFAULTED'].includes(statusStr)) {
        where.status = statusStr as 'PENDING' | 'APPROVED' | 'REJECTED' | 'ACTIVE' | 'COMPLETED' | 'DEFAULTED';
      }
    }

    if (userId) {
      where.userId = String(userId);
    }

    const [loans, total] = await Promise.all([
      prisma.loan.findMany({
        where,
        skip,
        take,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          payments: {
            orderBy: { dueDate: 'asc' }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.loan.count({ where })
    ]);

    return res.json({
      success: true,
      data: {
        loans: loans.map(transformLoan),
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      }
    });
  } catch (_error) {
    console.error('Get loans error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get user's loans
router.get('/my-loans', authenticate, async (req: AuthRequest, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    const { page = 1, limit = 10, status } = req.query;

    const skip = (Number(page) - 1) * Number(limit);
    const take = Number(limit);

    const where: Prisma.LoanWhereInput = { userId };

    if (status) {
      const statusStr = String(status);
      if (['PENDING', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED', 'DEFAULTED'].includes(statusStr)) {
        where.status = statusStr as 'PENDING' | 'APPROVED' | 'REJECTED' | 'ACTIVE' | 'COMPLETED' | 'DEFAULTED';
      }
    }

    const [loans, total] = await Promise.all([
      prisma.loan.findMany({
        where,
        skip,
        take,
        include: {
          payments: {
            orderBy: { dueDate: 'asc' }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.loan.count({ where })
    ]);

    return res.json({
      success: true,
      data: {
        loans: loans.map(transformLoan),
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit))
        }
      }
    });
  } catch (_error) {
    console.error('Get user loans error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get loan by ID
router.get('/:id', authenticate, async (req: AuthRequest, res) => {
  try {
    const id = String(req.params.id);
    const userId = req.user?.id;

    const loan = await prisma.loan.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        payments: {
          orderBy: { dueDate: 'asc' }
        }
      }
    });

    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    // Users can only view their own loans unless they're admin
    if (req.user && req.user.role === 'USER' && loan.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    return res.json({
      success: true,
      data: { loan: transformLoan(loan) }
    });
  } catch (_error) {
    console.error('Get loan error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create loan
router.post('/', authenticate, async (req: AuthRequest, res) => {
  try {
    const validatedData = createLoanSchema.parse(req.body);
    const userId = req.user?.id;

    // Users can only create loans for themselves unless they're admin
    if (req.user && req.user.role === 'USER' && validatedData.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const loan = await prisma.loan.create({
      data: {
        ...validatedData
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      }
    });

    return res.status(201).json({
      success: true,
      message: 'Loan created successfully',
      data: { loan: transformLoan(loan) }
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Create loan error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update loan (Admin only)
router.put('/:id', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const validatedData = updateLoanSchema.parse(req.body);

    const loan = await prisma.loan.update({
      where: { id },
      data: {
        ...validatedData,
        ...(validatedData.approvedAt && { approvedAt: new Date(validatedData.approvedAt) }),
        ...(validatedData.dueDate && { dueDate: new Date(validatedData.dueDate) })
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        payments: {
          orderBy: { dueDate: 'asc' }
        }
      }
    });

    return res.json({
      success: true,
      message: 'Loan updated successfully',
      data: { loan: transformLoan(loan) }
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Update loan error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Approve loan (Admin only)
router.post('/:id/approve', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);

    const loan = await prisma.loan.findUnique({
      where: { id }
    });

    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    if (loan.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: 'Loan is not pending'
      });
    }

    const updatedLoan = await prisma.loan.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedAt: new Date()
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      }
    });

    return res.json({
      success: true,
      message: 'Loan approved successfully',
      data: { loan: transformLoan(updatedLoan) }
    });
  } catch (_error) {
    console.error('Approve loan error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Reject loan (Admin only)
router.post('/:id/reject', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);

    const loan = await prisma.loan.findUnique({
      where: { id }
    });

    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found'
      });
    }

    if (loan.status !== 'PENDING') {
      return res.status(400).json({
        success: false,
        message: 'Loan is not pending'
      });
    }

    const updatedLoan = await prisma.loan.update({
      where: { id },
      data: {
        status: 'REJECTED'
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      }
    });

    return res.json({
      success: true,
      message: 'Loan rejected successfully',
      data: { loan: transformLoan(updatedLoan) }
    });
  } catch (_error) {
    console.error('Reject loan error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
