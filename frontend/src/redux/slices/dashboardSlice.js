import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { dashboardApi, unwrap } from '../../services/api.js';

const isFresh = (lastFetched) => lastFetched && Date.now() - lastFetched < 30000;

export const loadDashboard = createAsyncThunk('dashboard/load', async () => {
  const [stats, topHcps, alerts, trends] = await Promise.all([
    dashboardApi.stats(),
    dashboardApi.topHcps(),
    dashboardApi.alerts(),
    dashboardApi.trends()
  ]);
  return {
    stats: unwrap(stats),
    topHcps: unwrap(topHcps),
    alerts: unwrap(alerts),
    trends: unwrap(trends)
  };
}, {
  condition: (arg = {}, { getState }) => {
    const { status, lastFetched } = getState().dashboard;
    if (status === 'loading') return false;
    if (!arg.force && isFresh(lastFetched)) return false;
    return true;
  }
});

export const loadAnalytics = createAsyncThunk('dashboard/loadAnalytics', async () => {
  const [trends, engagement, interactionTypes, weeklyComparison] = await Promise.all([
    dashboardApi.trends(),
    dashboardApi.hcpEngagement(),
    dashboardApi.interactionTypes(),
    dashboardApi.weeklyComparison()
  ]);
  return {
    trends: unwrap(trends),
    engagement: unwrap(engagement),
    interactionTypes: unwrap(interactionTypes),
    weeklyComparison: unwrap(weeklyComparison)
  };
}, {
  condition: (arg = {}, { getState }) => {
    const { analyticsStatus, analyticsLastFetched } = getState().dashboard;
    if (analyticsStatus === 'loading') return false;
    if (!arg.force && isFresh(analyticsLastFetched)) return false;
    return true;
  }
});

export const loadEngagement = createAsyncThunk('dashboard/loadEngagement', async () => {
  const response = await dashboardApi.hcpEngagement();
  return unwrap(response);
}, {
  condition: (arg = {}, { getState }) => {
    const { engagementStatus, engagementLastFetched } = getState().dashboard;
    if (engagementStatus === 'loading') return false;
    if (!arg.force && isFresh(engagementLastFetched)) return false;
    return true;
  }
});

const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState: {
    stats: {},
    topHcps: [],
    alerts: {},
    trends: [],
    engagement: [],
    interactionTypes: [],
    weeklyComparison: {},
    status: 'idle',
    analyticsStatus: 'idle',
    engagementStatus: 'idle',
    error: null,
    analyticsError: null,
    lastFetched: null,
    analyticsLastFetched: null,
    engagementLastFetched: null
  },
  reducers: {
    resetDashboardCache(state) {
      state.lastFetched = null;
      state.analyticsLastFetched = null;
      state.engagementLastFetched = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadDashboard.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadDashboard.fulfilled, (state, action) => {
        state.status = 'succeeded';
        Object.assign(state, action.payload);
        state.lastFetched = Date.now();
      })
      .addCase(loadDashboard.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message;
      })
      .addCase(loadAnalytics.pending, (state) => {
        state.analyticsStatus = 'loading';
        state.analyticsError = null;
      })
      .addCase(loadAnalytics.fulfilled, (state, action) => {
        state.analyticsStatus = 'succeeded';
        Object.assign(state, action.payload);
        state.analyticsLastFetched = Date.now();
      })
      .addCase(loadAnalytics.rejected, (state, action) => {
        state.analyticsStatus = 'failed';
        state.analyticsError = action.error.message;
      })
      .addCase(loadEngagement.pending, (state) => {
        state.engagementStatus = 'loading';
      })
      .addCase(loadEngagement.fulfilled, (state, action) => {
        state.engagementStatus = 'succeeded';
        state.engagement = action.payload;
        state.engagementLastFetched = Date.now();
      })
      .addCase(loadEngagement.rejected, (state, action) => {
        state.engagementStatus = 'failed';
        state.analyticsError = action.error.message;
      });
  }
});

export const { resetDashboardCache } = dashboardSlice.actions;
export default dashboardSlice.reducer;
