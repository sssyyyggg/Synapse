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

export interface NoteResponse {
  noteId: number;
  title: string;
  content: string;
  categoryId: number | null;
  visibility: string;
  isCore: boolean;
  createdAt: string;
  updatedAt: string;
}

export const createNote = (data: NoteCreateRequest) => {
  if (import.meta.env.DEV) {
    console.log('[DEV MODE] Mock Create Note Success:', data);
    return new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          message: 'Dev mode note creation success',
          data: {
            noteId: Date.now(),
            title: data.title,
            content: data.content,
            categoryId: data.categoryId || null,
            visibility: data.visibility || 'PRIVATE',
            isCore: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          errorCode: null,
        });
      }, 300);
    });
  }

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

export const updateNoteVisibility = (noteId: number, data: NoteVisibilityRequest) => {
  return apiClient<NoteResponse>(`/api/notes/${noteId}/visibility`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
};
