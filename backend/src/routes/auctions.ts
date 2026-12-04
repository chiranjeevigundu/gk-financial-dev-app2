import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = express.Router();

const transformBid = (bid: any) => ({
  ...bid,
  amount: bid.amount ? Number(bid.amount) : bid.amount,
  increment: bid.increment ? Number(bid.increment) : bid.increment
});

const transformAuction = (auction: any) => {
  if (!auction) return null;
  return {
    ...auction,
    winningBid: auction.winningBid ? Number(auction.winningBid) : auction.winningBid,
    chit: auction.chit ? {
      ...auction.chit,
      totalAmount: auction.chit.totalAmount ? Number(auction.chit.totalAmount) : auction.chit.totalAmount,
      monthlyAmount: auction.chit.monthlyAmount ? Number(auction.chit.monthlyAmount) : auction.chit.monthlyAmount,
    } : auction.chit,
    bids: auction.bids?.map(transformBid)
  };
};

// Validation schemas
const joinAuctionSchema = z.object({
  auctionId: z.string().min(1, 'Auction ID is required'),
  roomCode: z.string().min(1, 'Room code is required')
});

const placeBidSchema = z.object({
  auctionId: z.string().min(1, 'Auction ID is required'),
  amount: z.number().positive('Bid amount must be positive'),
  increment: z.number().positive('Increment must be positive')
});

// List all auctions (optionally filtered by chitId or status)
router.get('/', authenticate, async (req, res) => {
  try {
    const { chitId, status } = req.query;
    const where: Record<string, unknown> = {};
    if (chitId) where.chitId = String(chitId);
    if (status && ['WAITING', 'ACTIVE', 'ENDED', 'CANCELLED'].includes(String(status))) {
      where.status = String(status);
    }

    const auctions = await prisma.auction.findMany({
      where,
      include: {
        chit: {
          select: {
            id: true,
            name: true,
            totalAmount: true,
            monthlyAmount: true,
            memberCount: true,
          }
        },
        winner: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        bids: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            }
          },
          orderBy: { amount: 'desc' },
          take: 10
        }
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }]
    });

    return res.json({
      success: true,
      data: { auctions: auctions.map(transformAuction) }
    });
  } catch (_error) {
    console.error('List auctions error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get auction by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const id = String(req.params.id);

    const auction = await prisma.auction.findUnique({
      where: { id },
      include: {
        chit: {
          select: {
            id: true,
            name: true,
            totalAmount: true,
            monthlyAmount: true
          }
        },
        winner: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        bids: {
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            }
          },
          orderBy: { timestamp: 'desc' }
        }
      }
    });

    if (!auction) {
      return res.status(404).json({
        success: false,
        message: 'Auction not found'
      });
    }

    return res.json({
      success: true,
      data: { auction: transformAuction(auction) }
    });
  } catch (_error) {
    console.error('Get auction error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Join auction
router.post('/join', authenticate, async (req: AuthRequest, res) => {
  try {
    const validatedData = joinAuctionSchema.parse(req.body);
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const auction = await prisma.auction.findUnique({
      where: { id: validatedData.auctionId },
      include: {
        chit: {
          include: {
            memberships: {
              where: { userId }
            }
          }
        }
      }
    });

    if (!auction) {
      return res.status(404).json({
        success: false,
        message: 'Auction not found'
      });
    }

    if (auction.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Auction is not active'
      });
    }

    // Check if user is a member of the chit
    if (auction.chit.memberships.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this chit'
      });
    }

    return res.json({
      success: true,
      message: 'Successfully joined auction',
      data: { auction: transformAuction(auction) }
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Join auction error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Place bid
router.post('/bid', authenticate, async (req: AuthRequest, res) => {
  try {
    const validatedData = placeBidSchema.parse(req.body);
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const auction = await prisma.auction.findUnique({
      where: { id: validatedData.auctionId },
      include: {
        chit: {
          include: {
            memberships: {
              where: { userId }
            }
          }
        },
        bids: {
          orderBy: { timestamp: 'desc' },
          take: 1
        }
      }
    });

    if (!auction) {
      return res.status(404).json({
        success: false,
        message: 'Auction not found'
      });
    }

    if (auction.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Auction is not active'
      });
    }

    // Check if user is a member of the chit (admins allowed)
    const isAdmin = req.user?.role === 'OWNER' || req.user?.role === 'MANAGER';
    if (!isAdmin && auction.chit.memberships.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this chit'
      });
    }

    // Check if bid is higher than current highest bid
    const highestExistingBid = await prisma.bid.findFirst({
      where: { auctionId: validatedData.auctionId },
      orderBy: { amount: 'desc' }
    });
    if (highestExistingBid) {
      if (validatedData.amount <= Number(highestExistingBid.amount)) {
        return res.status(400).json({
          success: false,
          message: 'Bid amount must be higher than current highest bid'
        });
      }
    }

    // Create bid
    const bid = await prisma.bid.create({
      data: {
        auctionId: validatedData.auctionId,
        userId,
        amount: validatedData.amount,
        increment: validatedData.increment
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

    const transformedBid = transformBid(bid);
    const io = req.app.get('io');
    if (io) {
      io.to(`auction-${validatedData.auctionId}`).emit('new-bid', {
        bid: transformedBid,
        timestamp: new Date()
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Bid placed successfully',
      data: { bid: transformedBid }
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Place bid error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get auction leaderboard
router.get('/:id/leaderboard', authenticate, async (req, res) => {
  try {
    const id = String(req.params.id);
    const limitQuery = req.query.limit;
    const limit = limitQuery ? Number(String(limitQuery)) : 10;

    const bids = await prisma.bid.findMany({
      where: { auctionId: id },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: { amount: 'desc' },
      take: Number(limit)
    });

    return res.json({
      success: true,
      data: { leaderboard: bids.map(transformBid) }
    });
  } catch (_error) {
    console.error('Get leaderboard error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Start auction (Admin only)
router.post('/:id/start', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);

    const auction = await prisma.auction.findUnique({
      where: { id },
      include: {
        chit: true
      }
    });

    if (!auction) {
      return res.status(404).json({
        success: false,
        message: 'Auction not found'
      });
    }

    if (auction.status !== 'WAITING') {
      return res.status(400).json({
        success: false,
        message: 'Auction is not in waiting status'
      });
    }

    // Update auction status
    const updatedAuction = await prisma.auction.update({
      where: { id },
      data: {
        status: 'ACTIVE',
        startTime: new Date()
      }
    });

    const transformed = transformAuction(updatedAuction);
    const io = req.app.get('io');
    if (io) {
      io.to(`auction-${id}`).emit('auction-started', { auction: transformed });
    }

    return res.json({
      success: true,
      message: 'Auction started successfully',
      data: { auction: transformed }
    });
  } catch (_error) {
    console.error('Start auction error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// End auction (Admin only)
router.post('/:id/end', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);

    const auction = await prisma.auction.findUnique({
      where: { id },
      include: {
        bids: {
          orderBy: { amount: 'desc' },
          take: 1,
          include: {
            user: true
          }
        }
      }
    });

    if (!auction) {
      return res.status(404).json({
        success: false,
        message: 'Auction not found'
      });
    }

    if (auction.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: 'Auction is not active'
      });
    }

    // Determine winner
    let winnerId = null;
    let winningBid = null;

    if (auction.bids.length > 0) {
      const winningBidData = auction.bids[0];
      winnerId = winningBidData.userId;
      winningBid = winningBidData.amount;
    }

    // Update auction status
    const updatedAuction = await prisma.auction.update({
      where: { id },
      data: {
        status: 'ENDED',
        endTime: new Date(),
        winnerId,
        winningBid
      }
    });

    const transformed = transformAuction(updatedAuction);
    const io = req.app.get('io');
    if (io) {
      io.to(`auction-${id}`).emit('auction-ended', { auction: transformed });
    }

    return res.json({
      success: true,
      message: 'Auction ended successfully',
      data: { auction: transformed }
    });
  } catch (_error) {
    console.error('End auction error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
