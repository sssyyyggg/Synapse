import { apiClient } from './apiClient';

export interface UserResponse {
  userId: number;
  email: string;
  nickname: string;
  profileImage: string | null;
  socialType: string; // NONE, GOOGLE, KAKAO
  createdAt: string;
}

export interface UserUpdateRequest {
  nickname?: string;
  profileImage?: string;
}

export interface PasswordChangeRequest {
  currentPassword?: string;
  newPassword?: string;
}

export const getUserInfo = async (userId: number) => {
  return apiClient<UserResponse>(`/api/users/${userId}`, { method: 'GET' });
};

export const updateUserInfo = async (userId: number, data: UserUpdateRequest) => {
  return apiClient<UserResponse>(`/api/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const changePassword = async (userId: number, data: PasswordChangeRequest) => {
  return apiClient<void>(`/api/users/${userId}/password`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const withdrawUser = async (userId: number) => {
  return apiClient<void>(`/api/users/${userId}`, {
    method: 'DELETE',
  });
};
