import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../store';
import { useLocationTracking } from '../hooks/useLocationTracking';
import { socketService } from '../services/socket.service';

// Layout components (create these next or stub them)
// import Topbar from '../components/Topbar/Topbar';
// import Sidebar from '../components/Sidebar/Sidebar';
// import MapView from '../components/Map/MapView';
// import RightPanel from '../components/RightPanel/RightPanel';

export default function Dashboard() {
  const { liveLocations, startBroadcasting } = useLocationTracking();
  const user = useSelector((s: RootState) => s.auth.user);
  const alerts = useSelector((s: RootState) => s.locations.alerts);

  // Trackers broadcast their own location
  useEffect(() => {
    if (user?.role === 'tracker') {
      const stop = startBroadcasting();
      return stop;
    }
  }, [user, startBroadcasting]);

  // Subscribe to watch all online users (admin/viewer)
  useEffect(() => {
    if (user?.role !== 'tracker') {
      socketService.requestSnapshot();
    }
  }, [user]);

  const onlineCount = Object.values(liveLocations).filter(l => l.status === 'online').length;

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '260px 1fr 280px',
      gridTemplateRows: '52px 1fr',
      height: '100vh',
      background: '#0a0c10',
      color: '#e2e8f0',
      fontFamily: "'Syne', sans-serif",
    }}>
      {/* 
        Plug in your components here:
        <Topbar onlineCount={onlineCount} alerts={alerts} />
        <Sidebar locations={liveLocations} />
        <MapView locations={liveLocations} />
        <RightPanel alerts={alerts} />
        
        The live dashboard widget in the chat shows the full UI.
        See /src/components/ for individual component files.
      */}
      <div style={{
        gridColumn: '1/-1', gridRow: '1/-1',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 12,
      }}>
        <div style={{ fontSize: 48, fontWeight: 900, color: '#00e5a0' }}>
          TRACK<span style={{ color: '#fff' }}>OS</span>
        </div>
        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, color: '#4a5568' }}>
          {onlineCount} units live · Socket {socketService.isConnected ? '🟢 connected' : '🔴 connecting...'}
        </div>
        <div style={{ fontSize: 11, color: '#2a3045', fontFamily: "'IBM Plex Mono', monospace", marginTop: 8 }}>
          Replace this placeholder with Topbar + Sidebar + MapView + RightPanel
        </div>
      </div>
    </div>
  );
}
