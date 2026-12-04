import { z } from 'zod';

export const createLoanSchema = z.object({
    userId: z.string().min(1, 'User ID is required'),
    amount: z.number().positive('Amount must be positive'),
    interestRate: z.number().positive('Interest rate must be positive'),
    termMonths: z.number().int().min(1, 'Term must be at least 1 month'),
});

export const updateLoanSchema = z.object({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED', 'DEFAULTED']).optional(),
    approvedAt: z.string().datetime().optional(),
    dueDate: z.string().datetime().optional(),
});

export type CreateLoanInput = z.infer<typeof createLoanSchema>;
export type UpdateLoanInput = z.infer<typeof updateLoanSchema>;
