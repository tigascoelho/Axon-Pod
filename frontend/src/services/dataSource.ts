import { podApi } from './podApi';
import { mockBackendApi } from './backendApi';



console.log("[DataSource] Pod: REAL");
console.log("[DataSource] Backend: MOCK (local)");

export const api = {
  pod: podApi,
  backend: mockBackendApi // Force mock backend so UI doesn't crash on dummy supabase url
};
