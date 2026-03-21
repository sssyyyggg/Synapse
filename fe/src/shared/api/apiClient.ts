import { useAuthStore } from '../store/authStore';
import { useAlertStore } from '../store/alertStore';
import type { ApiResponse } from './auth';

/**
 * A generic fetch wrapper that handles:
 * 1. Attaching the JWT Access Token automatically
 * 2. Handling global A001 errors (session expiry) to logout and redirect
 */
export const apiClient = async <T>(url: string, options: RequestInit = {}): Promise<ApiResponse<T>> => {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(options.headers || {});
  
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...options, headers });
  const result: ApiResponse<T> = await response.json();

  if (!response.ok || !result.success) {
    // Global A001 Error Interceptor
    if (result.errorCode === 'A001') {
      useAuthStore.getState().logout();
      useAlertStore.getState().showAlert('세션이 만료되었습니다. 로그인을 다시 진행해주세요.', 'error', 2000);
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    }
    
    // Pass the error down to component boundaries
    throw result;
  }

  return result;
};
