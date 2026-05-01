import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { interactionApi, unwrap } from '../../services/api.js';

export const loadInteractions = createAsyncThunk('interactions/load', async (params = {}) => {
  const { force, ...queryParams } = params || {};
  const response = await interactionApi.list(queryParams);
  return { data: unwrap(response), queryKey: JSON.stringify(queryParams) };
}, {
  condition: (params = {}, { getState }) => {
    const { status, lastFetched, lastQueryKey } = getState().interactions;
    const { force, ...queryParams } = params || {};
    const queryKey = JSON.stringify(queryParams);
    if (status === 'loading') return false;
    if (!force && lastQueryKey === queryKey && lastFetched && Date.now() - lastFetched < 30000) return false;
    return true;
  }
});

export const createInteraction = createAsyncThunk('interactions/create', async (payload) => {
  const response = await interactionApi.create(payload);
  return unwrap(response);
});

export const updateInteraction = createAsyncThunk('interactions/update', async ({ id, payload }) => {
  const response = await interactionApi.update(id, payload);
  return unwrap(response);
});

export const deleteInteraction = createAsyncThunk('interactions/delete', async (id) => {
  await interactionApi.delete(id);
  return id;
});

export const processChat = createAsyncThunk('interactions/processChat', async (payload) => {
  const response = await interactionApi.processChat(payload);
  return unwrap(response);
});

export const loadInteractionInsights = createAsyncThunk('interactions/loadInsights', async (id) => {
  const response = await interactionApi.insights(id);
  return { id, data: unwrap(response) };
});

export const loadInteractionHistory = createAsyncThunk('interactions/loadHistory', async (id) => {
  const response = await interactionApi.history(id);
  return { id, data: unwrap(response) };
});

const interactionSlice = createSlice({
  name: 'interactions',
  initialState: {
    items: [],
    total: 0,
    chatResult: null,
    acceptedAIData: null,
    insightsByInteraction: {},
    historyByInteraction: {},
    status: 'idle',
    saveStatus: 'idle',
    deleteStatus: 'idle',
    chatStatus: 'idle',
    error: null,
    saveError: null,
    chatError: null,
    optimisticBackup: null,
    lastFetched: null,
    lastQueryKey: null
  },
  reducers: {
    clearChatResult(state) {
      state.chatResult = null;
      state.chatError = null;
    },
    acceptAIData(state, action) {
      state.acceptedAIData = action.payload;
    },
    clearAcceptedAIData(state) {
      state.acceptedAIData = null;
    },
    resetInteractionCache(state) {
      state.lastFetched = null;
      state.lastQueryKey = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadInteractions.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadInteractions.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload.data.items || action.payload.data;
        state.total = action.payload.data.total || state.items.length;
        state.lastFetched = Date.now();
        state.lastQueryKey = action.payload.queryKey;
      })
      .addCase(loadInteractions.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message;
      })
      .addCase(createInteraction.pending, (state) => {
        state.saveStatus = 'loading';
        state.saveError = null;
      })
      .addCase(createInteraction.fulfilled, (state, action) => {
        state.saveStatus = 'succeeded';
        state.items.unshift(action.payload);
        state.total += 1;
        state.lastFetched = null;
      })
      .addCase(createInteraction.rejected, (state, action) => {
        state.saveStatus = 'failed';
        state.saveError = action.error.message;
      })
      .addCase(updateInteraction.pending, (state) => {
        state.saveStatus = 'loading';
        state.saveError = null;
      })
      .addCase(updateInteraction.fulfilled, (state, action) => {
        state.saveStatus = 'succeeded';
        const index = state.items.findIndex((item) => item.id === action.payload.id);
        if (index !== -1) {
          state.items[index] = action.payload;
        }
        state.lastFetched = null;
      })
      .addCase(updateInteraction.rejected, (state, action) => {
        state.saveStatus = 'failed';
        state.saveError = action.error.message;
      })
      .addCase(deleteInteraction.pending, (state, action) => {
        state.deleteStatus = 'loading';
        state.optimisticBackup = state.items;
        state.items = state.items.filter((item) => item.id !== action.meta.arg);
        state.total = Math.max(0, state.total - 1);
      })
      .addCase(deleteInteraction.fulfilled, (state) => {
        state.deleteStatus = 'succeeded';
        state.optimisticBackup = null;
        state.lastFetched = null;
      })
      .addCase(deleteInteraction.rejected, (state, action) => {
        state.deleteStatus = 'failed';
        state.items = state.optimisticBackup || state.items;
        state.optimisticBackup = null;
        state.total = state.items.length;
        state.error = action.error.message;
      })
      .addCase(processChat.pending, (state) => {
        state.chatStatus = 'loading';
        state.chatError = null;
      })
      .addCase(processChat.fulfilled, (state, action) => {
        state.chatStatus = 'succeeded';
        state.chatResult = action.payload;
      })
      .addCase(processChat.rejected, (state, action) => {
        state.chatStatus = 'failed';
        state.chatError = action.error.message;
      })
      .addCase(loadInteractionInsights.fulfilled, (state, action) => {
        state.insightsByInteraction[action.payload.id] = action.payload.data;
      })
      .addCase(loadInteractionHistory.fulfilled, (state, action) => {
        state.historyByInteraction[action.payload.id] = action.payload.data;
      });
  }
});

export const { acceptAIData, clearAcceptedAIData, clearChatResult, resetInteractionCache } = interactionSlice.actions;
export default interactionSlice.reducer;
