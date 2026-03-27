import { apiClient } from './apiClient';

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export type NoteSearchType = 'TITLE' | 'CONTENT' | 'TITLE_CONTENT' | 'CATEGORY' | 'AUTHOR';

export interface NoteCreateRequest {
  title: string;
  content: string;
  categoryId?: number | null;
  visibility?: 'PRIVATE' | 'PUBLIC';
}

export interface NoteUpdateRequest {
  title: string;
  content: string;
  categoryId?: number | null;
}

export interface NoteVisibilityRequest {
  visibility: 'PRIVATE' | 'PUBLIC';
}

export interface NoteCategoryRequest {
  categoryId: number | null;
}

export interface NoteBulkDeleteRequest {
  noteIds: number[];
}

export interface NoteResponse {
  noteId: number;
  title: string;
  content: string;
  categoryId: number | null;
  visibility: string;
  isCore: boolean;
  authorId?: number | null;
  authorNickname?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const createNote = (data: NoteCreateRequest) => {
  return apiClient<NoteResponse>('/api/notes', {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const getNote = (noteId: number) => {
  return apiClient<NoteResponse>(`/api/notes/${noteId}`, { method: 'GET' });
};

export const updateNote = (noteId: number, data: NoteUpdateRequest) => {
  return apiClient<NoteResponse>(`/api/notes/${noteId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const deleteNote = (noteId: number) => {
  return apiClient<void>(`/api/notes/${noteId}`, { method: 'DELETE' });
};

export const deleteNotes = (data: NoteBulkDeleteRequest) => {
  return apiClient<void>('/api/notes', {
    method: 'DELETE',
    body: JSON.stringify(data),
  });
};

export const updateNoteVisibility = (noteId: number, data: NoteVisibilityRequest) => {
  return apiClient<NoteResponse>(`/api/notes/${noteId}/visibility`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const updateNoteCategory = async (noteId: number, data: NoteCategoryRequest) => {
  return apiClient<NoteResponse>(`/api/notes/${noteId}/category`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};

export const getPublicNotes = (keyword: string, type: NoteSearchType = 'TITLE_CONTENT', page = 0, size = 10) => {
  const params = new URLSearchParams({
    keyword,
    type,
    page: page.toString(),
    size: size.toString(),
  });
  return apiClient<Page<NoteResponse>>(`/api/notes/public?${params.toString()}`, {
    method: 'GET',
  });
};

export const appendPublicNote = (noteId: number, fromExpand = false) => {
  return apiClient<NoteResponse>(`/api/notes/public/append?noteId=${noteId}&fromExpand=${fromExpand}`, {
    method: 'POST',
  });
};
