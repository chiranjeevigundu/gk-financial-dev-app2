import express from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';

const router = express.Router();

// Validation schemas
const creditCardPortalConfigSchema = z.object({
  portalEnabled: z.boolean().default(true),
  portalUrl: z.string().url('Invalid portal URL').refine(url => url.startsWith('https://'), 'URL must use HTTPS'),
  fallbackUrl: z.string().url('Invalid fallback URL').optional(),
  maintenanceMessage: z.string().optional(),
  helpContacts: z.object({
    phones: z.array(z.string()).min(1, 'At least one phone number is required'),
    email: z.string().email('Invalid email address'),
    whatsapp: z.string().optional()
  }),
  utmParams: z.object({
    source: z.string().regex(/^[a-zA-Z0-9_-]+$/, 'UTM source can only contain letters, numbers, hyphens, and underscores').optional(),
    medium: z.string().regex(/^[a-zA-Z0-9_-]+$/, 'UTM medium can only contain letters, numbers, hyphens, and underscores').optional(),
    campaign: z.string().regex(/^[a-zA-Z0-9_-]+$/, 'UTM campaign can only contain letters, numbers, hyphens, and underscores').optional()
  }).optional(),
  allowDomains: z.array(z.string()).min(1, 'At least one allowed domain is required'),
  returnTo: z.string().regex(/^\/.*/, 'Return path must start with /').optional(),
  interstitialConfirm: z.boolean().default(true)
});

const cceventSchema = z.object({
  type: z.enum(['cc_viewed', 'cc_open_clicked', 'cc_open_failed', 'cc_returned']),
  userId: z.string().optional(),
  timestamp: z.number(),
  portalUrl: z.string().optional(),
  hasUtm: z.boolean().optional(),
  reason: z.string().optional(),
  status: z.enum(['success', 'failed', 'unknown']).optional(),
  txnId: z.string().optional()
});

// Default configuration
const defaultConfig = {
  portalEnabled: true,
  portalUrl: 'https://merchant.slpe.in/process-payment/3m98xDtWCnNArXMWTSvNf5Ckog8Edmy8',
  fallbackUrl: undefined,
  maintenanceMessage: undefined,
  helpContacts: {
    phones: ['+91 9876543210', '+91 9876543211'],
    email: 'support@gkgroups.com',
    whatsapp: '+91 9876543210'
  },
  utmParams: {
    source: 'gkgroups',
    medium: 'portal',
    campaign: 'payment-2024'
  },
  allowDomains: ['merchant.slpe.in'],
  returnTo: '/cc/return',
  interstitialConfirm: true
};

// Get portal configuration
router.get('/config', authenticate, async (_req: AuthRequest, res) => {
  try {
    let config = await prisma.creditCardConfig.findFirst();

    if (!config) {
      // Create default config if none exists
      config = await prisma.creditCardConfig.create({
        data: defaultConfig
      });
    }

    return res.json({
      success: true,
      data: config
    });
  } catch (_error) {
    console.error('Get portal config error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update portal configuration (Admin only)
router.put('/config', authenticate, authorize('OWNER', 'MANAGER'), async (req: AuthRequest, res) => {
  try {
    const validatedData = creditCardPortalConfigSchema.parse(req.body);

    // Validate URLs against allowed domains
    const validateUrl = (url: string, allowDomains: string[]) => {
      try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname;
        return allowDomains.some(domain =>
          hostname === domain || hostname.endsWith('.' + domain)
        );
      } catch {
        return false;
      }
    };

    if (!validateUrl(validatedData.portalUrl, validatedData.allowDomains)) {
      return res.status(400).json({
        success: false,
        message: 'Portal URL domain is not in the allowed list'
      });
    }

    if (validatedData.fallbackUrl && !validateUrl(validatedData.fallbackUrl, validatedData.allowDomains)) {
      return res.status(400).json({
        success: false,
        message: 'Fallback URL domain is not in the allowed list'
      });
    }

    const existingConfig = await prisma.creditCardConfig.findFirst();
    let updatedConfig;

    if (existingConfig) {
      updatedConfig = await prisma.creditCardConfig.update({
        where: { id: existingConfig.id },
        data: validatedData
      });
    } else {
      updatedConfig = await prisma.creditCardConfig.create({
        data: validatedData
      });
    }

    return res.json({
      success: true,
      data: updatedConfig,
      message: 'Configuration updated successfully'
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Update portal config error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Track portal events
router.post('/events', authenticate, async (req: AuthRequest, res) => {
  try {
    const validatedData = cceventSchema.parse(req.body);

    await prisma.creditCardEvent.create({
      data: {
        type: validatedData.type,
        userId: validatedData.userId,
        timestamp: new Date(validatedData.timestamp),
        metadata: validatedData as any // Store full event data
      }
    });

    return res.json({
      success: true,
      message: 'Event tracked successfully'
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Track event error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get analytics (Admin only)
router.get('/analytics', authenticate, authorize('OWNER', 'MANAGER'), async (_req: AuthRequest, res) => {
  try {
    const [totalViews, totalClicks, totalReturns] = await Promise.all([
      prisma.creditCardEvent.count({ where: { type: 'cc_viewed' } }),
      prisma.creditCardEvent.count({ where: { type: 'cc_open_clicked' } }),
      prisma.creditCardEvent.count({ where: { type: 'cc_returned' } })
    ]);

    const clickThroughRate = totalViews > 0 ? (totalClicks / totalViews) * 100 : 0;

    // Calculate simple success rate based on returned events vs clicked events
    // This is an estimation since we can't track successful payments directly without webhook
    const successRate = totalClicks > 0 ? (totalReturns / totalClicks) * 100 : 0;

    // Daily Data (last 7 days)
    const dailyData = [];
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const startOfDay = new Date(date.setHours(0, 0, 0, 0));
      const endOfDay = new Date(date.setHours(23, 59, 59, 999));

      const [views, clicks, returns] = await Promise.all([
        prisma.creditCardEvent.count({
          where: {
            type: 'cc_viewed',
            timestamp: { gte: startOfDay, lte: endOfDay }
          }
        }),
        prisma.creditCardEvent.count({
          where: {
            type: 'cc_open_clicked',
            timestamp: { gte: startOfDay, lte: endOfDay }
          }
        }),
        prisma.creditCardEvent.count({
          where: {
            type: 'cc_returned',
            timestamp: { gte: startOfDay, lte: endOfDay }
          }
        })
      ]);

      dailyData.push({
        date: startOfDay.toISOString().split('T')[0],
        views,
        clicks,
        returnsSuccess: returns,
        returnsFailed: 0 // Placeholder
      });
    }


    const analytics = {
      totalViews,
      totalClicks,
      clickThroughRate: Number(clickThroughRate.toFixed(1)),
      totalReturns,
      successRate: Number(successRate.toFixed(1)),
      dailyData
    };

    return res.json({
      success: true,
      data: analytics
    });
  } catch (_error) {
    console.error('Get analytics error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
