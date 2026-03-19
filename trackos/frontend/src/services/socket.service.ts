import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export interface LocationUpdate {
  userId: string;
  lat: number;
  lng: number;
  speed?: number;
  heading?: number;
  accuracy?: number;
  timestamp: number;
}

export interface GeofenceAlert {
  geofenceId: string;
  geofenceName: string;
  userId: string;
  type: 'enter' | 'exit';
  timestamp: number;
}

class SocketService {
  private socket: Socket | null = null;

  connect(token: string): Socket {
    if (this.socket?.connected) return this.socket;

    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket?.id);
    });

    this.socket.on('connect_error', (err) => {
      console.error('[Socket] Connection error:', err.message);
    });

    this.socket.on('disconnect', (reason) => {
      console.warn('[Socket] Disconnected:', reason);
    });

    return this.socket;
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
  }

  // Emit current GPS location
  sendLocation(payload: Omit<LocationUpdate, 'userId'>) {
    this.socket?.emit('location:update', payload);
  }

  // Subscribe to another user's live location
  watchUser(userId: string) {
    this.socket?.emit('watch:user', userId);
  }

  unwatchUser(userId: string) {
    this.socket?.emit('unwatch:user', userId);
  }

  // Request snapshot of all online users
  requestSnapshot() {
    this.socket?.emit('snapshot:all');
  }

  // Register handlers
  onLocationUpdate(cb: (data: LocationUpdate) => void) {
    this.socket?.on('location:updated', cb);
    return () => this.socket?.off('location:updated', cb);
  }

  onSnapshot(cb: (data: LocationUpdate[]) => void) {
    this.socket?.on('snapshot:all', cb);
    return () => this.socket?.off('snapshot:all', cb);
  }

  onGeofenceAlert(cb: (alert: GeofenceAlert) => void) {
    this.socket?.on('geofence:alert', cb);
    return () => this.socket?.off('geofence:alert', cb);
  }

  onPresenceUpdate(cb: (data: { userId: string; status: 'online' | 'offline' }) => void) {
    this.socket?.on('presence:update', cb);
    return () => this.socket?.off('presence:update', cb);
  }

  get isConnected() {
    return this.socket?.connected ?? false;
  }
}

// Singleton
export const socketService = new SocketService();
