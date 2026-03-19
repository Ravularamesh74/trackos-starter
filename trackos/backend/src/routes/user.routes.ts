import { Router, Request, Response } from 'express';
import { User } from '../models/User';
import { authorize } from '../middleware/authenticate';

const router = Router();

// GET /api/users  (admin/viewer)
router.get('/', authorize('admin', 'viewer'), async (_req: Request, res: Response) => {
  const users = await User.find({ isActive: true }).select('-password').lean();
  res.json(users);
});

// GET /api/users/me
router.get('/me', async (req: Request, res: Response) => {
  const user = await User.findById((req as any).user.userId).select('-password').lean();
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// PATCH /api/users/:id  (admin only)
router.patch('/:id', authorize('admin'), async (req: Request, res: Response) => {
  const allowed = ['name', 'role', 'isActive', 'avatar'];
  const updates: Record<string, any> = {};
  allowed.forEach((k) => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

  const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

export default router;
