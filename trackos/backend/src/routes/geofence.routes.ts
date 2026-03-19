import { Router, Request, Response } from 'express';
import { Geofence } from '../models/Geofence';
import { authorize } from '../middleware/authenticate';
import Joi from 'joi';

const router = Router();

const geofenceSchema = Joi.object({
  name: Joi.string().min(2).max(80).required(),
  description: Joi.string().max(300),
  lat: Joi.number().min(-90).max(90).required(),
  lng: Joi.number().min(-180).max(180).required(),
  radiusMeters: Joi.number().min(50).max(50000).required(),
  alertOnEnter: Joi.boolean().default(true),
  alertOnExit: Joi.boolean().default(true),
  notifyUserIds: Joi.array().items(Joi.string()).default([]),
  color: Joi.string().default('#00e5a0'),
});

// GET /api/geofences
router.get('/', async (req: Request, res: Response) => {
  const geofences = await Geofence.find({ isActive: true }).lean();
  res.json(geofences);
});

// POST /api/geofences  (admin only)
router.post('/', authorize('admin'), async (req: Request, res: Response) => {
  const { error, value } = geofenceSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  const gf = await Geofence.create({
    ...value,
    ownerId: (req as any).user.userId,
    center: { type: 'Point', coordinates: [value.lng, value.lat] },
  });
  res.status(201).json(gf);
});

// DELETE /api/geofences/:id  (admin only)
router.delete('/:id', authorize('admin'), async (req: Request, res: Response) => {
  await Geofence.findByIdAndUpdate(req.params.id, { isActive: false });
  res.json({ message: 'Geofence deactivated' });
});

export default router;
