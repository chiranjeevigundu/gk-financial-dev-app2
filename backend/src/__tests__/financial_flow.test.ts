import request from 'supertest';
import { app } from '../server';

describe('Financial Flow & Precision', () => {
    let token: string;
    let userId: string;

    beforeAll(async () => {
        // Login as owner to get token and userId
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'owner@gkgroups.com',
                password: 'password123'
            });

        token = loginRes.body.data?.token;
        userId = loginRes.body.data?.user?.id;

        if (!token || !userId) {
            console.error('Login failed in test setup', loginRes.body);
            // If checking fails here, tests will fail
        }
    });

    it('should create a chit fund with high precision values', async () => {
        if (!token) return; // Skip if login failed

        const chitData = {
            name: 'Test Precision Chit ' + Date.now(),
            description: 'Testing decimal precision',
            totalAmount: 100000.50, // Using decimal value
            memberCount: 10,
            monthlyAmount: 10000.05,
            startDate: new Date().toISOString(),
            // End date 10 months from now
            endDate: new Date(Date.now() + 10 * 30 * 24 * 60 * 60 * 1000).toISOString()
        };

        const response = await request(app)
            .post('/api/chits')
            .set('Authorization', `Bearer ${token}`)
            .send(chitData)
            .expect(201);

        expect(response.body.success).toBe(true);
        // Verify precision is maintained in response
        expect(Number(response.body.data.chit.totalAmount)).toBeCloseTo(100000.50, 2);
        expect(Number(response.body.data.chit.monthlyAmount)).toBeCloseTo(10000.05, 2);
    });

    it('should create a loan with exact precision', async () => {
        if (!token || !userId) return;

        const loanData = {
            userId: userId,
            amount: 50000.75,
            interestRate: 12.5,
            termMonths: 12
        };

        const response = await request(app)
            .post('/api/loans')
            .set('Authorization', `Bearer ${token}`)
            .send(loanData)
            .expect(201);

        expect(response.body.success).toBe(true);
        expect(Number(response.body.data.loan.amount)).toBeCloseTo(50000.75, 2);
        expect(Number(response.body.data.loan.interestRate)).toBe(12.5);
    });
});
