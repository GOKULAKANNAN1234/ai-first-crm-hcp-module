import { configureStore } from '@reduxjs/toolkit';
import dashboardReducer from './slices/dashboardSlice.js';
import hcpReducer from './slices/hcpSlice.js';
import insightsReducer from './slices/insightsSlice.js';
import interactionReducer from './slices/interactionSlice.js';
import uiReducer from './slices/uiSlice.js';

export const store = configureStore({
  reducer: {
    dashboard: dashboardReducer,
    hcps: hcpReducer,
    insights: insightsReducer,
    interactions: interactionReducer,
    ui: uiReducer
  }
});
