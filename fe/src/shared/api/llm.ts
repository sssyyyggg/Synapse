export interface LLMRequest {
  noteIds: string[];
  prompt: string;
}

export interface LLMResponse {
  success: boolean;
  message: string;
  data?: any;
}

/**
 * Mock API function to send selected notes and a prompt to the LLM.
 * This will be replaced with real API call later.
 */
export const sendToLLM = async (data: LLMRequest): Promise<LLMResponse> => {
  return new Promise((resolve) => {
    console.log('--- [MOCK API] sendToLLM called ---');
    console.log('Sending note IDs:', data.noteIds);
    console.log('Prompt:', data.prompt);
    
    setTimeout(() => {
      resolve({
        success: true,
        message: '메시지가 성공적으로 전송되었습니다.',
        data: {
          response: 'LLM의 응답 예시입니다.',
        }
      });
    }, 1000);
  });
};
