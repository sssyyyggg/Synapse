import { apiClient } from './apiClient';

export interface CategoryRequest {
  categoryName: string;
}

export interface CategoryResponse {
  categoryId: number;
  categoryName: string;
}

export interface NodeBriefResponse {
  noteId: number;
  title: string;
  content?: string;
  visibility?: 'PUBLIC' | 'PRIVATE';
  authorName?: string; // 💡 검색 필터링을 위한 필드 추가
}

export interface CategoryNoteResponse {
  categoryId: number | null;
  categoryName: string | null;
  notes: NodeBriefResponse[];
}

export const getCategories = () => {
  return apiClient<CategoryResponse[]>('/api/categories', { method: 'GET' });
};

export const getCategoryNotes = () => {
  return apiClient<CategoryNoteResponse[]>('/api/categories/notes', { method: 'GET' });
};

export const createCategory = (data: CategoryRequest) => {
  return apiClient<CategoryResponse>('/api/categories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateCategory = (categoryId: number, data: CategoryRequest) => {
  return apiClient<CategoryResponse>(`/api/categories/${categoryId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const deleteCategory = (categoryId: number) => {
  return apiClient<void>(`/api/categories/${categoryId}`, { method: 'DELETE' });
};
