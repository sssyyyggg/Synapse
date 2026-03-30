import { useAuthStore } from '../store/authStore';

export interface LLMRequest {
  noteIds: string[];
  prompt: string;
}

export interface LLMResponse {
  success: boolean;
  message: string;
  data?: {
    result: NotesAnswerResult;
  };
}

export interface JobCreateRequest {
  note_ids: number[];
  user_prompt: string;
}

export interface JobCreateResponse {
  job_id: number;
  status: string;
}

export interface NotesAnswerResult {
  title: string;
  answer: string;
}

export interface JobStatusResponse {
  job_id: number;
  status: 'queued' | 'running' | 'done' | 'failed';
  created_at: string;
  started_at?: string;
  finished_at?: string;
  result?: NotesAnswerResult;
  error_message?: string;
}

const llmFetch = async (url: string, options: RequestInit = {}, signal?: AbortSignal) => {
  const token = useAuthStore.getState().accessToken;
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(url, { ...options, headers, signal });
  if (!response.ok) {
    const text = await response.text();

    throw new Error(
      `LLM API Error ${response.status}: ${text}`
    );
  }
  return response.json();
};

export const sendToLLM = async (data: LLMRequest, signal?: AbortSignal): Promise<LLMResponse> => {
  try {
    const numNoteIds = data.noteIds.map(id => parseInt(id, 10)).filter(id => !isNaN(id));

    if (numNoteIds.length === 0) {
      return { success: false, message: '유효한 노트가 선택되지 않았습니다.' };
    }

    if (numNoteIds.length !== data.noteIds.length) {
      return { success: false, message: '잘못된 노트 ID가 포함되어 있습니다.' };
    }

    // 1. Create Job
    const jobReq: JobCreateRequest = {
      note_ids: numNoteIds,
      user_prompt: data.prompt
    };

    const createRes: JobCreateResponse = await llmFetch('/api/notes/answer/jobs', {
      method: 'POST',
      body: JSON.stringify(jobReq)
    }, signal);

    if (!createRes?.job_id) {
      return { success: false, message: '작업 생성에 실패했습니다.' };
    }

    const jobId = createRes.job_id;

    const maxAttempts = 30; // 약 60초 내외
    let attempts = 0;

    // 2. Poll Status
    while (attempts < maxAttempts) {
      if (signal?.aborted) {
        throw new Error('요청이 취소되었습니다.');
      }

      attempts++;

      const delay = Math.min(1000 * 2 ** attempts, 10000);
      const sleep = (ms: number, signal?: AbortSignal) =>
        new Promise((res, rej) => {
          const id = setTimeout(res, ms);
          signal?.addEventListener('abort', () => {
            clearTimeout(id);
            rej(new Error('aborted'));
          });
        });

      await sleep(delay, signal);

      const statusRes: JobStatusResponse = await llmFetch(`/api/notes/answer/jobs/${jobId}`, {}, signal);

      if (statusRes.status === 'done') {
        const result = statusRes.result;

        if (!result || typeof result.answer !== 'string') {
          return {
            success: false,
            message: '응답 형식이 올바르지 않습니다.'
          };
        }

        return {
          success: true,
          message: '답변 생성이 완료되었습니다.',
          data: {
            result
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

    return {
      success: false,
      message: '응답 생성 시간이 초과되었습니다.'
    };
  } catch (error: any) {
    if (error.name === 'AbortError' || signal?.aborted) {
      return { success: false, message: '요청이 취소되었습니다.' };
    }
    console.error('LLM polling error:', error);
    return {
      success: false,
      message: error.message || '요청 중 문제가 발생했습니다.'
    };
  }
};
