import { Location, ILocation } from '../models/Location';
import { LocationPayload } from '../gateway/socket';

export class LocationService {
  static async save(userId: string, payload: LocationPayload): Promise<ILocation> {
    return Location.create({
      userId,
      coordinates: {
        type: 'Point',
        coordinates: [payload.lng, payload.lat], // GeoJSON: [lng, lat]
      },
      lat: payload.lat,
      lng: payload.lng,
      accuracy: payload.accuracy,
      speed: payload.speed,
      heading: payload.heading,
      altitude: payload.altitude,
      timestamp: new Date(payload.timestamp),
    });
  }

  static async getHistory(
    userId: string,
    from?: Date,
    to?: Date,
    limit = 500
  ): Promise<ILocation[]> {
    const query: any = { userId };
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = from;
      if (to) query.timestamp.$lte = to;
    }
    return Location.find(query).sort({ timestamp: 1 }).limit(limit).lean();
  }

  /** Find all users within radiusMeters of a point */
  static async findNearby(lat: number, lng: number, radiusMeters: number) {
    const cutoff = new Date(Date.now() - 60 * 1000); // within last 60s = "live"
    return Location.find({
      timestamp: { $gte: cutoff },
      coordinates: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: radiusMeters,
        },
      },
    }).lean();
  }

  /** Calculate total distance (meters) for a path of coordinates */
  static calcDistance(points: { lat: number; lng: number }[]): number {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += haversine(points[i - 1], points[i]);
    }
    return total;
  }
}

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000; // Earth radius in meters
  const φ1 = (a.lat * Math.PI) / 180;
  const φ2 = (b.lat * Math.PI) / 180;
  const Δφ = ((b.lat - a.lat) * Math.PI) / 180;
  const Δλ = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}
