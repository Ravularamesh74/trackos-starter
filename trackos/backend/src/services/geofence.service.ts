import { Geofence } from '../models/Geofence';
import { redisClient } from '../config/redis';
import { logger } from '../config/logger';

interface GeofenceAlert {
  geofenceId: string;
  geofenceName: string;
  type: 'enter' | 'exit';
  lat: number;
  lng: number;
  timestamp: number;
  notifyUserIds: string[];
}

export class GeofenceService {
  /**
   * Check all active geofences for a user's new position.
   * Uses Redis to track previous inside/outside state to fire enter/exit events.
   */
  static async checkAll(userId: string, lat: number, lng: number): Promise<GeofenceAlert[]> {
    const alerts: GeofenceAlert[] = [];

    try {
      // Find all geofences this point falls within (MongoDB 2dsphere)
      const insideNow = await Geofence.find({
        isActive: true,
        center: {
          $near: {
            $geometry: { type: 'Point', coordinates: [lng, lat] },
            $maxDistance: 0, // We use radiusMeters per-doc check below
          },
        },
      }).lean();

      // Filter by individual radius (MongoDB $near doesn't support per-doc radius)
      const activeInside = await Geofence.find({
        isActive: true,
        center: {
          $geoWithin: {
            $centerSphere: [[lng, lat], 0], // placeholder — we use per-doc below
          },
        },
      }).lean();

      // Proper per-document radius check
      const allGeofences = await Geofence.find({ isActive: true }).lean();
      const currentlyInside = allGeofences.filter((gf) => {
        const dist = haversineMeters(lat, lng,
          gf.center.coordinates[1], gf.center.coordinates[0]);
        return dist <= gf.radiusMeters;
      });

      for (const gf of allGeofences) {
        const inside = currentlyInside.some((g) => String(g._id) === String(gf._id));
        const stateKey = `gf:${userId}:${gf._id}`;
        const prevState = await redisClient.get(stateKey);
        const wasInside = prevState === '1';

        if (inside && !wasInside && gf.alertOnEnter) {
          alerts.push({
            geofenceId: String(gf._id),
            geofenceName: gf.name,
            type: 'enter',
            lat, lng,
            timestamp: Date.now(),
            notifyUserIds: gf.notifyUserIds,
          });
        } else if (!inside && wasInside && gf.alertOnExit) {
          alerts.push({
            geofenceId: String(gf._id),
            geofenceName: gf.name,
            type: 'exit',
            lat, lng,
            timestamp: Date.now(),
            notifyUserIds: gf.notifyUserIds,
          });
        }

        // Update state in Redis (TTL 24h)
        await redisClient.set(stateKey, inside ? '1' : '0', { EX: 86400 });
      }
    } catch (err) {
      logger.error('GeofenceService.checkAll error:', err);
    }

    return alerts;
  }
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
