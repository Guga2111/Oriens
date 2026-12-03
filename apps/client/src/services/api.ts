import { DashboardData } from '@/types/statistics';
import axios from 'axios';
import { assertWorkIdentity } from '@/lib/work-identity';
import { needsCsrf, readCsrfToken } from '@/features/auth/csrf';
import { authMode } from '@/features/auth/session';
import { legacyToken } from '@/features/auth/legacyJwt';

const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    // The session cookie is HttpOnly: the browser sends it, and JavaScript never holds a token (ADR 018).
    withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
    // Bearer only while the API runs with sessions off; the cookie mode never sends one (removed in PR5).
    const token = authMode() === 'legacy' ? legacyToken() : null;
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
    if (needsCsrf(config.method)) {
        const csrf = readCsrfToken();
        if (csrf) config.headers.set('X-XSRF-TOKEN', csrf);
    }
    return config;
});

apiClient.interceptors.response.use(response => {
    const path = response.config.url ?? '';
    if (/^\/(task|project)\//.test(path) && !/^\/task\/\d+\/attachments(?:\/|$)/.test(path)) {
        assertWorkIdentity(response.data);
    }
    return response;
});

export const getDashboardData = async (userId: string | number, signal?: AbortSignal): Promise<DashboardData> => {
    const response = await apiClient.get<DashboardData>(
        `/statistics/user/${userId}/dashboard`, { signal }
    );
    return response.data;
};

export default apiClient;
