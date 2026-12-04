import express from 'express';
import { authenticate } from '../middleware/auth';
import * as authController from '../controllers/authController';

const router = express.Router();

// Register new user
router.post('/register', authController.register);

// Login user
router.post('/login', authController.login);

// Verify token
router.get('/verify', authenticate, authController.verifyToken);

// Get current user profile
router.get('/me', authenticate, authController.getMe);

export default router;
