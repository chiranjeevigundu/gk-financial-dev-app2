import { z } from 'zod';

export const createChitSchema = z.object({
    name: z.string().min(1, 'Chit name is required'),
    description: z.string().optional(),
    totalAmount: z.number().positive('Total amount must be positive'),
    memberCount: z.number().int().min(2, 'At least 2 members required'),
    monthlyAmount: z.number().positive('Monthly amount must be positive'),
    startDate: z.string().datetime('Invalid start date'),
    endDate: z.string().datetime('Invalid end date'),
});

export const joinChitSchema = z.object({
    chitId: z.string().min(1, 'Chit ID is required'),
});

export type CreateChitInput = z.infer<typeof createChitSchema>;
export type JoinChitInput = z.infer<typeof joinChitSchema>;
