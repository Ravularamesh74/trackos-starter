import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import Joi from 'joi';
import { User } from '../models/User';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../middleware/authenticate';
import { redisClient } from '../config/redis';
import { logger } from '../config/logger';

const router = Router();

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(80).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  role: Joi.string().valid('admin', 'viewer', 'tracker').default('tracker'),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  const { error, value } = registerSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const exists = await User.findOne({ email: value.email });
    if (exists) return res.status(409).json({ error: 'Email already registered' });

    const hashed = await bcrypt.hash(value.password, 12);
    const user = await User.create({ ...value, password: hashed });

    const accessToken = signAccessToken({ userId: user.id, email: user.email, role: user.role });
    const refreshToken = signRefreshToken(user.id);

    // Store refresh token in Redis with 7d TTL
    await redisClient.set(`refresh:${user.id}`, refreshToken, { EX: 60 * 60 * 24 * 7 });

    res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    logger.error('Register error', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  try {
    const user = await User.findOne({ email: value.email }).select('+password');
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(value.password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const accessToken = signAccessToken({ userId: user.id, email: user.email, role: user.role });
    const refreshToken = signRefreshToken(user.id);

    await redisClient.set(`refresh:${user.id}`, refreshToken, { EX: 60 * 60 * 24 * 7 });

    res.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    logger.error('Login error', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// POST /api/auth/refresh
router.post('/refresh', async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ error: 'No refresh token' });

  try {
    const { userId } = verifyRefreshToken(refreshToken);

    // Validate against Redis
    const stored = await redisClient.get(`refresh:${userId}`);
    if (stored !== refreshToken) return res.status(401).json({ error: 'Token revoked' });

    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ error: 'User not found' });

    const accessToken = signAccessToken({ userId: user.id, email: user.email, role: user.role });

    res.json({ accessToken });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req: Request, res: Response) => {
  const { userId } = req.body;
  if (userId) await redisClient.del(`refresh:${userId}`);
  res.json({ message: 'Logged out' });
});

export default router;
