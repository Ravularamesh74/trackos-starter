import { Router, Request, Response } from 'express';
import { Location } from '../models/Location';
import { authorize } from '../middleware/authenticate';

const router = Router();

// GET /api/locations/:userId/history
router.get('/:userId/history', async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { from, to, limit = '500' } = req.query;

  try {
    const query: any = { userId };
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from as string);
      if (to) query.timestamp.$lte = new Date(to as string);
    }

    const locations = await Location
      .find(query)
      .sort({ timestamp: 1 })
      .limit(Math.min(Number(limit), 5000))
      .lean();

    res.json({ count: locations.length, data: locations });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// GET /api/locations/:userId/latest
router.get('/:userId/latest', async (req: Request, res: Response) => {
  try {
    const latest = await Location
      .findOne({ userId: req.params.userId })
      .sort({ timestamp: -1 })
      .lean();

    if (!latest) return res.status(404).json({ error: 'No location found' });
    res.json(latest);
  } catch {
    res.status(500).json({ error: 'Failed to fetch latest location' });
  }
});

// GET /api/locations/:userId/export  (admin only)
router.get('/:userId/export', authorize('admin'), async (req: Request, res: Response) => {
  const { format = 'json', from, to } = req.query;

  try {
    const query: any = { userId: req.params.userId };
    if (from) query.timestamp = { $gte: new Date(from as string) };
    if (to) query.timestamp = { ...(query.timestamp || {}), $lte: new Date(to as string) };

    const locations = await Location.find(query).sort({ timestamp: 1 }).lean();

    if (format === 'csv') {
      const headers = 'userId,lat,lng,speed,accuracy,timestamp\n';
      const rows = locations.map(l =>
        `${l.userId},${l.lat},${l.lng},${l.speed || ''},${l.accuracy || ''},${l.timestamp.toISOString()}`
      ).join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="locations-${req.params.userId}.csv"`);
      return res.send(headers + rows);
    }

    res.json(locations);
  } catch {
    res.status(500).json({ error: 'Export failed' });
  }
});

export default router;
