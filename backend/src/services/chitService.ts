import { Prisma, ChitStatus } from '@prisma/client';
import prisma from '../lib/prisma';

// Types
import { createChitSchema, joinChitSchema, CreateChitInput, JoinChitInput } from '../lib/schemas/chit.schema';

// Re-export for backward compatibility if needed, or just use the imported ones
export { createChitSchema, joinChitSchema };

export type CreateChitDTO = CreateChitInput;
export type JoinChitDTO = JoinChitInput;

export class ChitService {
    private transformToDto(chit: any) {
        if (!chit) return null;
        return {
            ...chit,
            totalAmount: chit.totalAmount ? Number(chit.totalAmount) : chit.totalAmount,
            monthlyAmount: chit.monthlyAmount ? Number(chit.monthlyAmount) : chit.monthlyAmount,
            // Handle nested objects if necessary, though Decimal fields are mostly on Chit
        };
    }

    async getAllChits(page: number, limit: number, status?: string, search?: string, userId?: string) {
        const skip = (page - 1) * limit;
        const take = limit;

        const where: Prisma.ChitWhereInput = {};

        if (status) {
            where.status = status as ChitStatus;
        }

        if (search) {
            where.name = { contains: search, mode: 'insensitive' };
        }

        if (userId) {
            where.memberships = {
                some: {
                    userId: userId
                }
            };
        }

        const [chits, total] = await Promise.all([
            prisma.chit.findMany({
                where,
                skip,
                take,
                include: {
                    memberships: {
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
                    },
                    _count: {
                        select: {
                            memberships: true
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            }),
            prisma.chit.count({ where })
        ]);

        return {
            chits: chits.map(chit => this.transformToDto(chit)),
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        };
    }

    async getChitById(id: string) {
        const chit = await prisma.chit.findUnique({
            where: { id },
            include: {
                memberships: {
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
                },
                auctions: {
                    include: {
                        winner: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true
                            }
                        },
                        _count: {
                            select: {
                                bids: true
                            }
                        }
                    },
                    orderBy: { month: 'asc' }
                },
                _count: {
                    select: {
                        memberships: true,
                        auctions: true
                    }
                }
            }
        });

        if (!chit) return null;

        // Also transform nested auctions if they have Decimal
        const transformedChit = this.transformToDto(chit);
        if (transformedChit.auctions) {
            transformedChit.auctions = transformedChit.auctions.map((auction: any) => ({
                ...auction,
                winningBid: auction.winningBid ? Number(auction.winningBid) : auction.winningBid
            }));
        }
        return transformedChit;
    }

    async createChit(data: CreateChitDTO) {
        const chit = await prisma.chit.create({
            data: {
                ...data,
                startDate: new Date(data.startDate),
                endDate: new Date(data.endDate)
            },
            include: {
                _count: {
                    select: {
                        memberships: true
                    }
                }
            }
        });
        return this.transformToDto(chit);
    }

    async updateChit(id: string, data: Partial<CreateChitDTO>) {
        const chit = await prisma.chit.update({
            where: { id },
            data: {
                ...data,
                ...(data.startDate && { startDate: new Date(data.startDate) }),
                ...(data.endDate && { endDate: new Date(data.endDate) })
            },
            include: {
                _count: {
                    select: {
                        memberships: true
                    }
                }
            }
        });
        return this.transformToDto(chit);
    }

    async deleteChit(id: string) {
        return prisma.chit.delete({
            where: { id }
        });
    }

    async joinChit(userId: string, chitId: string) {
        // Check if chit exists and is active
        const chit = await prisma.chit.findUnique({
            where: { id: chitId }
        });

        if (!chit) {
            throw new Error('Chit not found');
        }

        if (chit.status !== 'ACTIVE') {
            throw new Error('Chit is not active for joining');
        }

        // Check if user is already a member
        const existingMembership = await prisma.chitMembership.findUnique({
            where: {
                userId_chitId: {
                    userId,
                    chitId
                }
            }
        });

        if (existingMembership) {
            throw new Error('You are already a member of this chit');
        }

        // Check if chit has space
        const memberCount = await prisma.chitMembership.count({
            where: { chitId }
        });

        if (memberCount >= chit.memberCount) {
            throw new Error('Chit is full');
        }

        return prisma.chitMembership.create({
            data: {
                userId,
                chitId
            },
            include: {
                chit: true,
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
    }

    async leaveChit(userId: string, chitId: string) {
        const membership = await prisma.chitMembership.findUnique({
            where: {
                userId_chitId: {
                    userId,
                    chitId
                }
            }
        });

        if (!membership) {
            throw new Error('You are not a member of this chit');
        }

        return prisma.chitMembership.delete({
            where: {
                userId_chitId: {
                    userId,
                    chitId
                }
            }
        });
    }

    async startChit(id: string) {
        const chit = await prisma.chit.findUnique({
            where: { id },
            include: {
                memberships: true
            }
        });

        if (!chit) {
            throw new Error('Chit not found');
        }

        if (chit.status !== 'DRAFT') {
            throw new Error('Chit is not in draft status');
        }

        if (chit.memberships.length < chit.memberCount) {
            throw new Error('Chit does not have enough members');
        }

        const updatedChit = await prisma.chit.update({
            where: { id },
            data: { status: 'ACTIVE' }
        });
        return this.transformToDto(updatedChit);
    }

    async endChit(id: string) {
        const chit = await prisma.chit.findUnique({
            where: { id }
        });

        if (!chit) {
            throw new Error('Chit not found');
        }

        if (chit.status !== 'ACTIVE') {
            throw new Error('Chit is not active');
        }

        const updatedChit = await prisma.chit.update({
            where: { id },
            data: { status: 'COMPLETED' }
        });
        return this.transformToDto(updatedChit);
    }
}

export const chitService = new ChitService();
