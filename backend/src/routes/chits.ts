import express from 'express';
import { z } from 'zod';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { chitService, createChitSchema, joinChitSchema } from '../services/chitService';

const router = express.Router();

// Get all chits
router.get('/', authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const result = await chitService.getAllChits(
      Number(page),
      Number(limit),
      status ? String(status) : undefined,
      search ? String(search) : undefined
    );

    return res.json({
      success: true,
      data: result
    });
  } catch (_error) {
    console.error('Get chits error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get user's chits
router.get('/my-chits', authenticate, async (req: AuthRequest, res) => {
  try {
    const { page = 1, limit = 10, status, search } = req.query;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const result = await chitService.getAllChits(
      Number(page),
      Number(limit),
      status ? String(status) : undefined,
      search ? String(search) : undefined,
      userId
    );

    return res.json({
      success: true,
      data: result
    });
  } catch (_error) {
    console.error('Get my chits error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get chit by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const id = String(req.params.id);
    const chit = await chitService.getChitById(id);

    if (!chit) {
      return res.status(404).json({
        success: false,
        message: 'Chit not found'
      });
    }

    return res.json({
      success: true,
      data: { chit }
    });
  } catch (_error) {
    console.error('Get chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create chit (Admin only)
router.post('/', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const validatedData = createChitSchema.parse(req.body);
    const chit = await chitService.createChit(validatedData);

    return res.status(201).json({
      success: true,
      message: 'Chit created successfully',
      data: { chit }
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Create chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update chit (Admin only)
router.put('/:id', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const validatedData = createChitSchema.partial().parse(req.body);
    const chit = await chitService.updateChit(id, validatedData);

    return res.json({
      success: true,
      message: 'Chit updated successfully',
      data: { chit }
    });
  } catch (_error) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    console.error('Update chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete chit (Admin only)
router.delete('/:id', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);
    await chitService.deleteChit(id);

    return res.json({
      success: true,
      message: 'Chit deleted successfully'
    });
  } catch (_error) {
    console.error('Delete chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Join chit
router.post('/join', authenticate, async (req: AuthRequest, res) => {
  try {
    const validatedData = joinChitSchema.parse(req.body);
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const membership = await chitService.joinChit(userId, validatedData.chitId);

    return res.status(201).json({
      success: true,
      message: 'Successfully joined chit',
      data: { membership }
    });
  } catch (_error: any) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    // Handle service logic errors
    if (_error.message === 'Chit not found') {
      return res.status(404).json({ success: false, message: _error.message });
    }
    if (
      _error.message === 'Chit is not active for joining' ||
      _error.message === 'You are already a member of this chit' ||
      _error.message === 'Chit is full'
    ) {
      return res.status(400).json({ success: false, message: _error.message });
    }

    console.error('Join chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Leave chit
router.post('/leave', authenticate, async (req: AuthRequest, res) => {
  try {
    const validatedData = joinChitSchema.parse(req.body);
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    await chitService.leaveChit(userId, validatedData.chitId);

    return res.json({
      success: true,
      message: 'Successfully left chit'
    });
  } catch (_error: any) {
    if (_error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: _error.issues
      });
    }

    if (_error.message === 'You are not a member of this chit') {
      return res.status(404).json({ success: false, message: _error.message });
    }

    console.error('Leave chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Start chit (Admin only)
router.post('/:id/start', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const chit = await chitService.startChit(id);

    return res.json({
      success: true,
      message: 'Chit started successfully',
      data: { chit }
    });
  } catch (_error: any) {
    if (_error.message === 'Chit not found') {
      return res.status(404).json({ success: false, message: _error.message });
    }
    if (
      _error.message === 'Chit is not in draft status' ||
      _error.message === 'Chit does not have enough members'
    ) {
      return res.status(400).json({ success: false, message: _error.message });
    }

    console.error('Start chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// End chit (Admin only)
router.post('/:id/end', authenticate, authorize('OWNER', 'MANAGER'), async (req, res) => {
  try {
    const id = String(req.params.id);
    const chit = await chitService.endChit(id);

    return res.json({
      success: true,
      message: 'Chit ended successfully',
      data: { chit }
    });
  } catch (_error: any) {
    if (_error.message === 'Chit not found') {
      return res.status(404).json({ success: false, message: _error.message });
    }
    if (_error.message === 'Chit is not active') {
      return res.status(400).json({ success: false, message: _error.message });
    }

    console.error('End chit error:', _error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

export default router;
