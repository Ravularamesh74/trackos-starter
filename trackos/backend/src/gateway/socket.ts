import { Server as HTTPServer } from 'http';
import { Server as SocketServer, Socket } from 'socket.io';
import { verifyToken } from '../middleware/authenticate';
import { redisClient } from '../config/redis';
import { LocationService } from '../services/location.service';
import { GeofenceService } from '../services/geofence.service';
import { logger } from '../config/logger';

export interface LocationPayload {
  lat: number;
  lng: number;
  accuracy?: number;
  speed?: number;
  heading?: number;
  altitude?: number;
  timestamp: number;
}

let io: SocketServer;

export function initSocket(server: HTTPServer) {
  io = new SocketServer(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 10000,
    pingInterval: 5000,
  });

  // Auth middleware for every socket connection
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) throw new Error('No token provided');

      const decoded = verifyToken(token);
      socket.data.userId = decoded.userId;
      socket.data.role = decoded.role;
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const { userId, role } = socket.data;
    logger.info(`Socket connected: ${socket.id} | user: ${userId}`);

    // Join personal room + role room
    socket.join(`user:${userId}`);
    socket.join(`role:${role}`);

    // Mark user online in Redis
    redisClient.set(`online:${userId}`, socket.id, { EX: 60 });
    broadcastPresence(userId, 'online');

    // ─── LOCATION UPDATE ────────────────────────────────────────────
    socket.on('location:update', async (payload: LocationPayload) => {
      try {
        // Validate payload
        if (!isValidLocation(payload)) {
          socket.emit('error', { code: 'INVALID_LOCATION', message: 'Bad location payload' });
          return;
        }

        // Persist to DB
        const location = await LocationService.save(userId, payload);

        // Cache latest position in Redis (TTL 90s)
        await redisClient.set(
          `loc:${userId}`,
          JSON.stringify({ ...payload, userId }),
          { EX: 90 }
        );

        // Broadcast to subscribers of this user
        socket.to(`watching:${userId}`).emit('location:updated', {
          userId,
          ...payload,
          locationId: location._id,
        });

        // Check geofences
        const alerts = await GeofenceService.checkAll(userId, payload.lat, payload.lng);
        if (alerts.length > 0) {
          alerts.forEach((alert) => {
            io.to(`user:${userId}`).emit('geofence:alert', alert);
            // Notify admins
            io.to('role:admin').emit('geofence:alert', { ...alert, userId });
          });
        }
      } catch (err) {
        logger.error('location:update error', err);
      }
    });

    // ─── SUBSCRIBE TO WATCH A USER ──────────────────────────────────
    socket.on('watch:user', async (targetUserId: string) => {
      // Permission check
      if (role !== 'admin' && role !== 'viewer') {
        socket.emit('error', { code: 'FORBIDDEN', message: 'Insufficient permissions' });
        return;
      }
      socket.join(`watching:${targetUserId}`);

      // Send last known position from Redis cache
      const cached = await redisClient.get(`loc:${targetUserId}`);
      if (cached) {
        socket.emit('location:snapshot', JSON.parse(cached));
      }

      logger.info(`${userId} is now watching ${targetUserId}`);
    });

    // ─── UNSUBSCRIBE ────────────────────────────────────────────────
    socket.on('unwatch:user', (targetUserId: string) => {
      socket.leave(`watching:${targetUserId}`);
    });

    // ─── REQUEST LIVE SNAPSHOT OF ALL ONLINE USERS ─────────────────
    socket.on('snapshot:all', async () => {
      const keys = await redisClient.keys('loc:*');
      const locations = await Promise.all(
        keys.map(async (key) => {
          const data = await redisClient.get(key);
          return data ? JSON.parse(data) : null;
        })
      );
      socket.emit('snapshot:all', locations.filter(Boolean));
    });

    // ─── DISCONNECT ─────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      await redisClient.del(`online:${userId}`);
      broadcastPresence(userId, 'offline');
      logger.info(`Socket disconnected: ${socket.id} | user: ${userId}`);
    });
  });

  logger.info('Socket.IO gateway initialized');
  return io;
}

function broadcastPresence(userId: string, status: 'online' | 'offline') {
  io.to('role:admin').emit('presence:update', { userId, status, timestamp: Date.now() });
}

function isValidLocation(p: LocationPayload): boolean {
  return (
    typeof p.lat === 'number' && p.lat >= -90 && p.lat <= 90 &&
    typeof p.lng === 'number' && p.lng >= -180 && p.lng <= 180 &&
    typeof p.timestamp === 'number'
  );
}

export { io };
