# TrackOS — Real-Time Location Tracking Platform

A production-grade SaaS location tracking platform built with React, Node.js, Socket.IO, MongoDB, and Redis.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript |
| State | Redux Toolkit |
| Real-time client | Socket.IO-client |
| Backend | Node.js + Express + TypeScript |
| WebSocket gateway | Socket.IO |
| Database | MongoDB (geo-indexed) |
| Cache / Pub-Sub | Redis |
| Auth | JWT (access + refresh tokens) |
| Containerization | Docker + Docker Compose |

---

## Folder Structure

```
trackos/
├── docker-compose.yml
├── package.json               # Root monorepo
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/           # Google Maps integration
│   │   │   ├── Sidebar/       # Tracker list
│   │   │   ├── Topbar/        # Status bar
│   │   │   └── RightPanel/    # Analytics + alerts
│   │   ├── hooks/
│   │   │   └── useLocationTracking.ts   # Socket + GPS hook
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   └── Login.tsx
│   │   ├── services/
│   │   │   ├── api.service.ts           # Axios + auto-refresh
│   │   │   └── socket.service.ts        # Socket.IO singleton
│   │   ├── store/
│   │   │   └── index.ts                 # Redux slices
│   │   └── App.tsx
│   ├── .env.example
│   └── vite.config.ts
│
└── backend/
    └── src/
        ├── index.ts                     # Entry point
        ├── app.ts                       # Express app
        ├── gateway/
        │   └── socket.ts               # Socket.IO gateway ⚡
        ├── routes/
        │   ├── auth.routes.ts
        │   ├── location.routes.ts
        │   ├── geofence.routes.ts
        │   └── user.routes.ts
        ├── models/
        │   ├── User.ts                  # Mongoose schema
        │   ├── Location.ts              # 2dsphere geo-indexed
        │   └── Geofence.ts
        ├── services/
        │   ├── location.service.ts
        │   └── geofence.service.ts
        ├── middleware/
        │   ├── authenticate.ts          # JWT guard
        │   └── errorHandler.ts
        └── config/
            ├── database.ts
            ├── redis.ts
            └── logger.ts
```

---

## Quick Start

### Option A — Docker (recommended)

```bash
git clone <repo>
cd trackos
cp backend/.env.example backend/.env   # fill in secrets
docker-compose up --build
```

Frontend → http://localhost:3000  
Backend  → http://localhost:4000  
Health   → http://localhost:4000/health

---

### Option B — Local dev

**Prerequisites:** Node 18+, MongoDB 7, Redis 7

```bash
# 1. Install all dependencies
npm run install:all

# 2. Set up environment
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Edit both files with your secrets + API keys

# 3. Start both servers in parallel
npm run dev
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_SECRET` | Secret for access tokens (32+ chars) |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens |
| `CLIENT_URL` | Frontend origin for CORS |
| `GOOGLE_MAPS_API_KEY` | For server-side validation (optional) |
| `FIREBASE_*` | Push notification credentials |

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend base URL |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps JavaScript API key |

---

## Real-Time Data Flow

```
Client GPS → socket.emit('location:update')
                    ↓
           Socket.IO Gateway (Node)
                    ↓
        ┌───────────┴───────────┐
        │                       │
   MongoDB (persist)      Redis (cache, 90s TTL)
        │                       │
        └───────────┬───────────┘
                    ↓
     socket.to('watching:userId').emit('location:updated')
                    ↓
         Subscribers update map in <1s
```

---

## API Endpoints

### Auth
| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login, returns JWT pair |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Revoke refresh token |

### Locations
| Method | Route | Auth |
|---|---|---|
| GET | `/api/locations/:userId/history` | viewer, admin |
| GET | `/api/locations/:userId/latest` | viewer, admin |
| GET | `/api/locations/:userId/export` | admin only |

### Geofences
| Method | Route | Auth |
|---|---|---|
| GET | `/api/geofences` | all |
| POST | `/api/geofences` | admin |
| DELETE | `/api/geofences/:id` | admin |

---

## Socket Events

### Client → Server
| Event | Payload | Description |
|---|---|---|
| `location:update` | `{ lat, lng, speed, heading, accuracy, timestamp }` | Send GPS position |
| `watch:user` | `userId` | Subscribe to user's live location |
| `unwatch:user` | `userId` | Unsubscribe |
| `snapshot:all` | — | Request all current positions |

### Server → Client
| Event | Payload | Description |
|---|---|---|
| `location:updated` | `LocationUpdate` | New position for watched user |
| `snapshot:all` | `LocationUpdate[]` | Bulk current positions |
| `geofence:alert` | `GeofenceAlert` | Enter/exit event |
| `presence:update` | `{ userId, status }` | Online/offline change |

---

## Role Permissions

| Role | Track self | Watch others | Manage users | Manage geofences |
|---|---|---|---|---|
| `tracker` | ✅ | ❌ | ❌ | ❌ |
| `viewer` | ❌ | ✅ | ❌ | ❌ |
| `admin` | ✅ | ✅ | ✅ | ✅ |

---

## Next Steps

- [ ] Add Google Maps component (`frontend/src/components/Map/MapView.tsx`)
- [ ] Wire up Sidebar and RightPanel to Redux store
- [ ] Configure Firebase for push notifications
- [ ] Add route playback timeline component
- [ ] Set up Prometheus + Grafana monitoring
- [ ] Add E2E tests with Playwright
