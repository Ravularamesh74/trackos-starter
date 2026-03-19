import { useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { socketService } from '../services/socket.service';
import { upsertLocation, batchUpsert, setUserOffline, addAlert } from '../store';
import type { RootState } from '../store';

export function useLocationTracking() {
  const dispatch = useDispatch();
  const accessToken = useSelector((s: RootState) => s.auth.accessToken);
  const liveLocations = useSelector((s: RootState) => s.locations.live);

  useEffect(() => {
    if (!accessToken) return;

    const socket = socketService.connect(accessToken);

    // On connect — request full snapshot
    socket.on('connect', () => {
      socketService.requestSnapshot();
    });

    // Live location updates
    const offUpdate = socketService.onLocationUpdate((data) => {
      dispatch(upsertLocation({ ...data, status: 'online' }));
    });

    // Bulk snapshot on initial load
    const offSnapshot = socketService.onSnapshot((data) => {
      dispatch(batchUpsert(data.map(d => ({ ...d, status: 'online' as const }))));
    });

    // Geofence alerts
    const offAlert = socketService.onGeofenceAlert((alert) => {
      dispatch(addAlert({
        message: `${alert.userId} ${alert.type === 'enter' ? 'entered' : 'exited'} ${alert.geofenceName}`,
        type: alert.type === 'enter' ? 'warning' : 'info',
        timestamp: alert.timestamp,
      }));
    });

    // Presence changes
    const offPresence = socketService.onPresenceUpdate(({ userId, status }) => {
      if (status === 'offline') dispatch(setUserOffline(userId));
      else dispatch(upsertLocation({ userId, status: 'online', lat: 0, lng: 0, timestamp: Date.now() }));
    });

    return () => {
      offUpdate();
      offSnapshot();
      offAlert();
      offPresence();
    };
  }, [accessToken, dispatch]);

  // Start broadcasting own location (for tracker role)
  const startBroadcasting = useCallback(() => {
    if (!navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        socketService.sendLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          speed: pos.coords.speed ?? undefined,
          heading: pos.coords.heading ?? undefined,
          altitude: pos.coords.altitude ?? undefined,
          timestamp: pos.timestamp,
        });
      },
      (err) => console.error('Geolocation error:', err),
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  return { liveLocations, startBroadcasting };
}
