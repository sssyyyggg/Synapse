import { apiClient } from './apiClient';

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
