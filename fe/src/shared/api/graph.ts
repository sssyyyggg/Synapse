import { apiClient } from './apiClient';

export interface ManualEdgeRequest {
  noteId1: number;
  noteId2: number;
  type: 'CONNECT' | 'DISCONNECT';
}

export interface NodeResponse {
  noteId: number;
  title: string;
  clusterId: number | null;
  isCore: boolean;
  categoryId: number | null;
  createdAt: string;
}

export interface EdgeResponse {
  edgeId: number | null;
  sourceNoteId: number;
  targetNoteId: number;
  similarity: number | null;
  type: 'AUTO' | 'MANUAL' | 'CANDIDATE';
}

export interface PersonalGraphResponse {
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

/* MVP 2: Expand Feature API */

export interface ExpandRequest {
  baseNoteId: number;
  threshold?: number;
}

export interface ExpandNodeDto {
  noteId: number;
  title: string;
  similarity: number;
  authorId: number | null;
}

export interface GraphEdgeDto {
  sourceNodeId: number;
  targetNodeId: number;
  similarity: number;
}

export interface ExpandResponse {
  baseNoteId: number;
  nodes: ExpandNodeDto[];
  edges: GraphEdgeDto[];
}

export interface ExpandAppendRequest {
  baseNoteId: number;
  targetNoteIds: number[];
}

export const expandGraph = async (request: ExpandRequest) => {
  return apiClient<ExpandResponse>(`/api/expand`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
};

export const appendExpandedNotes = async (request: ExpandAppendRequest) => {
  return apiClient<void>(`/api/expand/append`, {
    method: 'POST',
    body: JSON.stringify(request),
  });
};
