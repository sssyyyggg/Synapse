import { apiClient } from './apiClient';

export interface ManualEdgeRequest {
  noteId1: number;
  noteId2: number;
  type: 'CONNECT' | 'DISCONNECT';
}

export interface NodeResponse {
  nodeId: number;
  noteId: number | null;
  title: string;
  isCore: boolean;
}

export interface EdgeResponse {
  source: string; // From backend: maybe a string representation of ID, but we map to D3 string
  target: string;
}

export interface PersonalGraphResponse {
  userId: number;
  nodes: NodeResponse[];
  edges: EdgeResponse[];
}

export const getPersonalGraph = async (userId: number) => {
  return apiClient<PersonalGraphResponse>(`/api/graph/personal/${userId}`, { method: 'GET' });
};

export const connectNotes = async (userId: number, request: ManualEdgeRequest) => {
  return apiClient<void>(`/api/graph/link?userId=${userId}`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
};

export const disconnectNotes = async (userId: number, request: ManualEdgeRequest) => {
  return apiClient<void>(`/api/graph/unlink?userId=${userId}`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
};
