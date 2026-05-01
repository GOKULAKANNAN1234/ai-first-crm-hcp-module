import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { hcpApi, unwrap } from '../../services/api.js';

const isFresh = (lastFetched) => lastFetched && Date.now() - lastFetched < 30000;

export const loadHcps = createAsyncThunk('hcps/load', async (params = {}) => {
  const response = await hcpApi.list(params);
  return { data: unwrap(response), queryKey: JSON.stringify(params || {}) };
}, {
  condition: (params = {}, { getState }) => {
    const { status, lastFetched, lastQueryKey } = getState().hcps;
    const queryKey = JSON.stringify(params || {});
    if (status === 'loading') return false;
    if (lastQueryKey === queryKey && isFresh(lastFetched)) return false;
    return true;
  }
});

export const loadHcp = createAsyncThunk('hcps/loadOne', async (id) => {
  const response = await hcpApi.get(id);
  return unwrap(response);
});

const hcpSlice = createSlice({
  name: 'hcps',
  initialState: {
    items: [],
    total: 0,
    selected: null,
    search: '',
    status: 'idle',
    selectedStatus: 'idle',
    error: null,
    lastFetched: null,
    lastQueryKey: null
  },
  reducers: {
    setSearch(state, action) {
      state.search = action.payload;
    },
    resetHcpCache(state) {
      state.lastFetched = null;
      state.lastQueryKey = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadHcps.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadHcps.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload.data.items || action.payload.data;
        state.total = action.payload.data.total || state.items.length;
        state.lastFetched = Date.now();
        state.lastQueryKey = action.payload.queryKey;
      })
      .addCase(loadHcps.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message;
      })
      .addCase(loadHcp.pending, (state) => {
        state.selectedStatus = 'loading';
        state.error = null;
      })
      .addCase(loadHcp.fulfilled, (state, action) => {
        state.selectedStatus = 'succeeded';
        state.selected = action.payload;
      })
      .addCase(loadHcp.rejected, (state, action) => {
        state.selectedStatus = 'failed';
        state.error = action.error.message;
      });
  }
});

export const { resetHcpCache, setSearch } = hcpSlice.actions;
export default hcpSlice.reducer;
