import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  userRole?: string;
}

// Helper functions to broadcast updates
export const broadcastDashboardUpdate = (io: Server, data: unknown) => {
  io.to('dashboard-updates').emit('dashboard-updated', data);
};

export const broadcastAnalyticsUpdate = (io: Server, data: unknown) => {
  io.to('analytics-updates').emit('analytics-updated', data);
};

export const broadcastUserUpdate = (io: Server, userId: string, data: unknown) => {
  io.to(`user-${userId}`).emit('user-updated', data);
};

export const broadcastChitUpdate = (io: Server, chitId: string, data: unknown) => {
  io.to(`chit-${chitId}`).emit('chit-updated', data);
};

export const broadcastLoanUpdate = (io: Server, loanId: string, data: unknown) => {
  io.to(`loan-${loanId}`).emit('loan-updated', data);
};

export const setupSocketIO = (io: Server) => {
  // Authentication middleware for Socket.IO
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      // Verify JWT token
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        return next(new Error('Authentication error: JWT_SECRET not configured'));
      }
      const decoded = jwt.verify(token, secret) as { id: string };

      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, email: true, role: true, isActive: true }
      });

      if (!user || !user.isActive) {
        return next(new Error('Authentication error: Invalid user'));
      }

      socket.userId = user.id;
      socket.userRole = user.role;
      next();
    } catch (_error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket: AuthenticatedSocket) => {
    console.log(`User ${socket.userId} connected`);

    // Join auction room
    socket.on('join-auction', async (data: { auctionId: string; roomCode: string }) => {
      try {
        const { auctionId } = data;

        // Verify user has access to this auction
        const auction = await prisma.auction.findUnique({
          where: { id: auctionId },
          include: {
            chit: {
              include: {
                memberships: {
                  where: { userId: socket.userId }
                }
              }
            }
          }
        });

        if (!auction) {
          socket.emit('error', { message: 'Auction not found' });
          return;
        }

        const isAdmin = socket.userRole === 'OWNER' || socket.userRole === 'MANAGER';
        if (!isAdmin && auction.chit.memberships.length === 0) {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        // Join the auction room
        const roomName = `auction-${auctionId}`;
        socket.join(roomName);

        // Notify others in the room
        socket.to(roomName).emit('user-joined', {
          userId: socket.userId,
          timestamp: new Date()
        });

        // Send current auction state to the user
        const currentBids = await prisma.bid.findMany({
          where: { auctionId },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true
              }
            }
          },
          orderBy: { amount: 'desc' },
          take: 10
        });

        socket.emit('auction-state', {
          auction: {
            ...auction,
            winningBid: auction.winningBid ? Number(auction.winningBid) : auction.winningBid,
            chit: {
              ...auction.chit,
              totalAmount: Number(auction.chit.totalAmount),
              monthlyAmount: Number(auction.chit.monthlyAmount),
            }
          },
          bids: currentBids.map(b => ({
            ...b,
            amount: Number(b.amount),
            increment: Number(b.increment),
          }))
        });

        console.log(`User ${socket.userId} joined auction ${auctionId}`);
      } catch (_error) {
        console.error('Join auction error:', _error);
        socket.emit('error', { message: 'Failed to join auction' });
      }
    });

    // Leave auction room
    socket.on('leave-auction', (data: { auctionId: string }) => {
      const { auctionId } = data;
      const roomName = `auction-${auctionId}`;

      socket.leave(roomName);
      socket.to(roomName).emit('user-left', {
        userId: socket.userId,
        timestamp: new Date()
      });

      console.log(`User ${socket.userId} left auction ${auctionId}`);
    });

    // Place bid
    socket.on('place-bid', async (data: { auctionId: string; amount: number; increment: number }) => {
      try {
        const { auctionId, amount, increment } = data;

        // Verify auction is active
        const auction = await prisma.auction.findUnique({
          where: { id: auctionId }
        });

        if (!auction || auction.status !== 'ACTIVE') {
          socket.emit('bid-error', { message: 'Auction is not active' });
          return;
        }

        // Get current highest bid
        const currentHighestBid = await prisma.bid.findFirst({
          where: { auctionId },
          orderBy: { amount: 'desc' }
        });

        if (
          currentHighestBid &&
          typeof amount === 'number' &&
          amount <= Number(currentHighestBid.amount)
        ) {
          socket.emit('bid-error', { message: 'Bid amount must be higher than current highest bid' });
          return;
        }

        // Create bid
        const bid = await prisma.bid.create({
          data: {
            auctionId,
            userId: socket.userId!,
            amount,
            increment
          },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true
              }
            }
          }
        });

        // Broadcast new bid to all users in the auction room
        const roomName = `auction-${auctionId}`;
        io.to(roomName).emit('new-bid', {
          bid: {
            ...bid,
            amount: Number(bid.amount),
            increment: Number(bid.increment),
          },
          timestamp: new Date()
        });

        console.log(`User ${socket.userId} placed bid ${amount} in auction ${auctionId}`);
      } catch (_error) {
        console.error('Place bid error:', _error);
        socket.emit('bid-error', { message: 'Failed to place bid' });
      }
    });

    // Start auction timer (Admin only)
    socket.on('start-timer', async (data: { auctionId: string; duration: number }) => {
      try {
        if (socket.userRole !== 'OWNER' && socket.userRole !== 'MANAGER') {
          socket.emit('error', { message: 'Access denied' });
          return;
        }

        const { auctionId, duration } = data;
        const roomName = `auction-${auctionId}`;

        // Broadcast timer start to all users in the room
        io.to(roomName).emit('timer-started', {
          duration,
          startTime: new Date()
        });

        // Set up countdown
        let timeLeft = duration;
        const timer = setInterval(() => {
          timeLeft -= 1000;

          io.to(roomName).emit('timer-update', {
            timeLeft,
            isRunning: timeLeft > 0
          });

          if (timeLeft <= 0) {
            clearInterval(timer);
            io.to(roomName).emit('timer-ended', {
              timestamp: new Date()
            });
          }
        }, 1000);

        console.log(`Timer started for auction ${auctionId} with duration ${duration}ms`);
      } catch (_error) {
        console.error('Start timer error:', _error);
        socket.emit('error', { message: 'Failed to start timer' });
      }
    });

    // Dashboard updates
    socket.on('subscribe-dashboard', () => {
      socket.join('dashboard-updates');
      console.log(`User ${socket.userId} subscribed to dashboard updates`);
    });

    socket.on('unsubscribe-dashboard', () => {
      socket.leave('dashboard-updates');
      console.log(`User ${socket.userId} unsubscribed from dashboard updates`);
    });

    // Analytics updates
    socket.on('subscribe-analytics', () => {
      if (socket.userRole === 'OWNER' || socket.userRole === 'MANAGER') {
        socket.join('analytics-updates');
        console.log(`User ${socket.userId} subscribed to analytics updates`);
      }
    });

    socket.on('unsubscribe-analytics', () => {
      socket.leave('analytics-updates');
      console.log(`User ${socket.userId} unsubscribed from analytics updates`);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User ${socket.userId} disconnected`);
    });
  });
};
