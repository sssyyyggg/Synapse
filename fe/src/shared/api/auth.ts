import { apiClient } from './apiClient';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errorCode: string | null;
}

export interface SignUpRequest {
  email: string;
  password: string;
  nickname: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  accessToken: string;
}

/**
 * Handle fetch response by parsing ApiResponse
 */
const handleResponse = async <T>(response: Response): Promise<ApiResponse<T>> => {
  const result: ApiResponse<T> = await response.json();
  if (!response.ok || !result.success) {
    // Throw an error with the result object to access errorCode in components
    throw result;
  }
  return result;
};

export const signUp = async (data: SignUpRequest) => {
  if (import.meta.env.DEV) {
    console.log('[DEV MODE] Mock Signup Success');
    return new Promise<ApiResponse<null>>((resolve) => setTimeout(() => resolve({ success: true, message: 'Dev mode signup', data: null, errorCode: null }), 300));
  }

  const response = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<null>(response);
};

export const logIn = async (data: LoginRequest) => {
  if (import.meta.env.DEV) {
    console.log('[DEV MODE] Mock Login Success');
    return new Promise<ApiResponse<TokenResponse>>((resolve) => setTimeout(() => resolve({ success: true, message: 'Dev mode login', data: { accessToken: 'dev-mock-token' }, errorCode: null }), 300));
  }

  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<TokenResponse>(response);
};

export const logOut = async () => {
  return apiClient<void>('/api/auth/logout', { method: 'POST' });
};

