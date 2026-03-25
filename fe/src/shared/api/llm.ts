import { useAuthStore } from '../store/authStore';

export interface LLMRequest {
  noteIds: string[];
  prompt: string;
}

export interface LLMResponse {
  success: boolean;
  message: string;
  data?: any;
}

export interface JobCreateRequest {
  note_ids: number[];
  user_prompt: string;
}

export interface JobCreateResponse {
  job_id: number;
  status: string;
}

export interface JobStatusResponse {
  job_id: number;
  status: 'queued' | 'running' | 'done' | 'failed';
  created_at: string;
  started_at?: string;
  finished_at?: string;
  result?: string;
  error_message?: string;
}

const llmFetch = async (url: string, options: RequestInit = {}) => {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    throw new Error(`LLM API Error: ${response.status}`);
  }
  return response.json();
};

export const sendToLLM = async (data: LLMRequest): Promise<LLMResponse> => {
  try {
    const numNoteIds = data.noteIds.map(id => parseInt(id, 10)).filter(id => !isNaN(id));
    if (numNoteIds.length === 0) {
      return { success: false, message: '유효한 노트가 선택되지 않았습니다.' };
    }

    // 1. Create Job
    const jobReq: JobCreateRequest = {
      note_ids: numNoteIds,
      user_prompt: data.prompt
    };

    const createRes: JobCreateResponse = await llmFetch('/api/notes/answer/jobs', {
      method: 'POST',
      body: JSON.stringify(jobReq)
    });

    const jobId = createRes.job_id;

    // 2. Poll Status
    while (true) {
      await new Promise(res => setTimeout(res, 2000)); // Poll every 2s
      
      const statusRes: JobStatusResponse = await llmFetch(`/api/notes/answer/jobs/${jobId}`);
      
      if (statusRes.status === 'done') {
        return {
          success: true,
          message: '답변 생성이 완료되었습니다.',
          data: {
            response: statusRes.result || '응답 내용이 없습니다.',
          }
        };
      } else if (statusRes.status === 'failed') {
        return {
          success: false,
          message: statusRes.error_message || '답변 생성 중 오류가 발생했습니다.'
        };
      }
      // if 'queued' or 'running', continue polling...
    }
  } catch (error: any) {
    console.error('LLM polling error:', error);
    return {
      success: false,
      message: error.message || '요청 중 문제가 발생했습니다.'
    };
  }
};
