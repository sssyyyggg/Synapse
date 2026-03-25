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

export const checkEmail = async (email: string) => {
  const response = await fetch(`/api/auth/check-email?email=${encodeURIComponent(email)}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  return handleResponse<boolean>(response);
};

export const signUp = async (data: SignUpRequest) => {
  const response = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<null>(response);
};

export const logIn = async (data: LoginRequest) => {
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

export interface ResetPasswordRequestData {
  email: string;
}

export interface ResetPasswordData {
  token: string;
  newPassword: string;
}

export const resetPasswordRequest = async (data: ResetPasswordRequestData) => {
  const response = await fetch('/api/auth/password/reset-request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<string>(response);
};

export const resetPassword = async (data: ResetPasswordData) => {
  const response = await fetch('/api/auth/password/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return handleResponse<string>(response);
};
