import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { insightsApi, unwrap } from '../../services/api.js';

const isFresh = (lastFetched) => lastFetched && Date.now() - lastFetched < 30000;

export const loadInsights = createAsyncThunk('insights/load', async (params = {}) => {
  const { force, ...queryParams } = params || {};
  const response = await insightsApi.list(queryParams);
  return { data: unwrap(response), queryKey: JSON.stringify(queryParams) };
}, {
  condition: (params = {}, { getState }) => {
    const { status, lastFetched, lastQueryKey } = getState().insights;
    const { force, ...queryParams } = params || {};
    const queryKey = JSON.stringify(queryParams);
    if (status === 'loading') return false;
    if (!force && lastQueryKey === queryKey && isFresh(lastFetched)) return false;
    return true;
  }
});

export const loadInsightsSummary = createAsyncThunk('insights/loadSummary', async (arg = {}) => {
  const response = await insightsApi.summary();
  return unwrap(response);
}, {
  condition: (arg = {}, { getState }) => {
    const { summaryStatus, summaryLastFetched } = getState().insights;
    if (summaryStatus === 'loading') return false;
    if (!arg.force && isFresh(summaryLastFetched)) return false;
    return true;
  }
});

const insightsSlice = createSlice({
  name: 'insights',
  initialState: {
    items: [],
    total: 0,
    limit: 20,
    offset: 0,
    hasMore: false,
    summary: {},
    status: 'idle',
    summaryStatus: 'idle',
    error: null,
    summaryError: null,
    lastFetched: null,
    summaryLastFetched: null,
    lastQueryKey: null
  },
  reducers: {
    resetInsightsCache(state) {
      state.lastFetched = null;
      state.summaryLastFetched = null;
      state.lastQueryKey = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadInsights.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadInsights.fulfilled, (state, action) => {
        const payload = action.payload.data;
        state.status = 'succeeded';
        state.items = payload.items || payload;
        state.total = payload.total || state.items.length;
        state.limit = payload.limit || state.limit;
        state.offset = payload.offset || 0;
        state.hasMore = Boolean(payload.has_more);
        state.lastFetched = Date.now();
        state.lastQueryKey = action.payload.queryKey;
      })
      .addCase(loadInsights.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message;
      })
      .addCase(loadInsightsSummary.pending, (state) => {
        state.summaryStatus = 'loading';
        state.summaryError = null;
      })
      .addCase(loadInsightsSummary.fulfilled, (state, action) => {
        state.summaryStatus = 'succeeded';
        state.summary = action.payload;
        state.summaryLastFetched = Date.now();
      })
      .addCase(loadInsightsSummary.rejected, (state, action) => {
        state.summaryStatus = 'failed';
        state.summaryError = action.error.message;
      });
  }
});

export const { resetInsightsCache } = insightsSlice.actions;
export default insightsSlice.reducer;
