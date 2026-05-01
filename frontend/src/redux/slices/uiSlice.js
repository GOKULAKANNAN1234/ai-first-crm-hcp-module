import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { authApi, unwrap } from '../../services/api.js';

export const login = createAsyncThunk('ui/login', async (payload) => {
  const response = await authApi.login(payload);
  const data = unwrap(response);
  localStorage.setItem('crm_token', data.access_token);
  let user = { username: payload.username, role: 'manager' };
  try {
    user = unwrap(await authApi.me());
  } catch {
    user = { username: payload.username, role: 'manager' };
  }
  return { token: data.access_token, user };
});

export const loadCurrentUser = createAsyncThunk('ui/loadCurrentUser', async () => {
  const response = await authApi.me();
  return unwrap(response);
}, {
  condition: (_, { getState }) => Boolean(getState().ui.token)
});

const loadPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem('ai_prefs')) || {
      extraction: true,
      recommendations: true,
      insights: true
    };
  } catch {
    return { extraction: true, recommendations: true, insights: true };
  }
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    token: localStorage.getItem('crm_token'),
    authStatus: 'idle',
    authError: null,
    currentUser: null,
    notifications: [],
    activePage: 'Dashboard',
    isOffline: !navigator.onLine,
    aiPrefs: loadPrefs()
  },
  reducers: {
    logout(state) {
      state.token = null;
      state.currentUser = null;
      localStorage.removeItem('crm_token');
    },
    setActivePage(state, action) {
      state.activePage = action.payload;
    },
    setOffline(state, action) {
      state.isOffline = action.payload;
    },
    setAiPref(state, action) {
      state.aiPrefs[action.payload.key] = action.payload.value;
      localStorage.setItem('ai_prefs', JSON.stringify(state.aiPrefs));
    },
    addToast: {
      reducer(state, action) {
        state.notifications.push(action.payload);
      },
      prepare({ type = 'info', message }) {
        return {
          payload: {
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            type,
            message
          }
        };
      }
    },
    removeToast(state, action) {
      state.notifications = state.notifications.filter((toast) => toast.id !== action.payload);
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.authStatus = 'loading';
        state.authError = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.authStatus = 'succeeded';
        state.token = action.payload.token;
        state.currentUser = action.payload.user;
      })
      .addCase(login.rejected, (state, action) => {
        state.authStatus = 'failed';
        state.authError = action.error.message;
      })
      .addCase(loadCurrentUser.fulfilled, (state, action) => {
        state.currentUser = action.payload;
      });
  }
});

export const { addToast, logout, removeToast, setActivePage, setAiPref, setOffline } = uiSlice.actions;
export default uiSlice.reducer;
