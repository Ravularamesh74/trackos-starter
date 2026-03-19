import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';

// ─── Types ──────────────────────────────────────────────────────────────────
export interface UserLocation {
  userId: string;
  lat: number;
  lng: number;
  speed?: number;
  heading?: number;
  accuracy?: number;
  timestamp: number;
  status: 'online' | 'idle' | 'offline';
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'viewer' | 'tracker';
}

// ─── Auth Slice ──────────────────────────────────────────────────────────────
const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null as AuthUser | null,
    accessToken: localStorage.getItem('accessToken') || null,
    refreshToken: localStorage.getItem('refreshToken') || null,
    loading: false,
    error: null as string | null,
  },
  reducers: {
    setCredentials(state, action: PayloadAction<{ user: AuthUser; accessToken: string; refreshToken: string }>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      localStorage.setItem('accessToken', action.payload.accessToken);
      localStorage.setItem('refreshToken', action.payload.refreshToken);
      state.error = null;
    },
    setAccessToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
      localStorage.setItem('accessToken', action.payload);
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
    },
    setAuthLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setAuthError(state, action: PayloadAction<string>) {
      state.error = action.payload;
      state.loading = false;
    },
  },
});

// ─── Location Slice ──────────────────────────────────────────────────────────
const locationSlice = createSlice({
  name: 'locations',
  initialState: {
    live: {} as Record<string, UserLocation>,
    selectedUserId: null as string | null,
    alerts: [] as Array<{ id: string; message: string; type: string; timestamp: number }>,
  },
  reducers: {
    upsertLocation(state, action: PayloadAction<UserLocation>) {
      state.live[action.payload.userId] = action.payload;
    },
    batchUpsert(state, action: PayloadAction<UserLocation[]>) {
      action.payload.forEach(loc => { state.live[loc.userId] = loc; });
    },
    setUserOffline(state, action: PayloadAction<string>) {
      if (state.live[action.payload]) {
        state.live[action.payload].status = 'offline';
      }
    },
    selectUser(state, action: PayloadAction<string | null>) {
      state.selectedUserId = action.payload;
    },
    addAlert(state, action: PayloadAction<Omit<(typeof locationSlice.getInitialState)['alerts'][0], 'id'>>) {
      state.alerts.unshift({ ...action.payload, id: crypto.randomUUID() });
      if (state.alerts.length > 50) state.alerts.pop();
    },
    clearAlerts(state) {
      state.alerts = [];
    },
  },
});

// ─── Store ───────────────────────────────────────────────────────────────────
export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    locations: locationSlice.reducer,
  },
});

export const { setCredentials, setAccessToken, logout, setAuthLoading, setAuthError } = authSlice.actions;
export const { upsertLocation, batchUpsert, setUserOffline, selectUser, addAlert, clearAlerts } = locationSlice.actions;

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
