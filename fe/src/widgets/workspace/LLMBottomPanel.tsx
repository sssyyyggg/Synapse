import React, { useState, useRef, useEffect } from 'react';
import { sendToLLM, type NotesAnswerResult } from '../../shared/api/llm';

interface LLMBottomPanelProps {
  isVisible: boolean;
  isMultiSelectMode: boolean;
  selectedNodeIds: string[];
  onClearAll?: () => void;
  onCancelMode?: () => void;
  onSendComplete?: (result: NotesAnswerResult) => void;
  onDeleteAll?: () => void;
  onManualConnect?: () => void;
  onManualDisconnect?: () => void;
  existingEdges?: any[];
  isSending?: boolean;
  setIsSending?: (val: boolean) => void;
  editorMode?: 'hidden' | 'side' | 'full';
  editorWidth?: number;
}

const LLMBottomPanel: React.FC<LLMBottomPanelProps> = ({
  isVisible,
  isMultiSelectMode,
  selectedNodeIds,
  onClearAll,
  onCancelMode,
  onSendComplete,
  onDeleteAll,
  onManualConnect,
  onManualDisconnect,
  existingEdges = [],
  isSending = false,
  setIsSending,
  editorMode = 'hidden',
  editorWidth = 520
}) => {
  const [prompt, setPrompt] = useState('');
  const MAX_PROMPT_LIMIT = 1000;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // 💡 LLM 전송 최대 개수 설정
  const MAX_LLM_NODES = 6;
  const isOverLimit = selectedNodeIds.length > MAX_LLM_NODES;

  const handleSend = async () => {
    // 💡 6개 초과 시 또는 프롬프트 길이 초과 시 전송 차단 로직 추가
    if (!prompt.trim() || selectedNodeIds.length === 0 || isOverLimit || prompt.length > MAX_PROMPT_LIMIT) return;
    
    // 💡 이전 요청이 진행 중이면 취소
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    const controller = new AbortController();
    abortControllerRef.current = controller;
    
    if (setIsSending) setIsSending(true);
    try {
      const res = await sendToLLM({
        noteIds: selectedNodeIds,
        prompt: prompt.trim()
      }, controller.signal);
      
      if (res.success && res.data) {
        if (onSendComplete) onSendComplete(res.data.result);
        setPrompt('');
      } else {
        // 💡 취소된 요청에 대한 얼럿은 생략
        if (res.message !== '요청이 취소되었습니다.') {
          alert(res.message || 'LLM 요청 실패');
        }
      }
    } catch (e: any) {
      if (e.name === 'AbortError' || controller.signal.aborted) {
        console.log('LLM request aborted');
      } else {
        console.error('Failed to send to LLM', e);
        alert('LLM 요청 중 오류가 발생했습니다.');
      }
    } finally {
      if (abortControllerRef.current === controller) {
        if (setIsSending) setIsSending(false);
        abortControllerRef.current = null;
      }
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setPrompt(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'; // 💡 높이 초기화 후 실제 scrollHeight 계산
      const nextHeight = Math.min(Math.max(textareaRef.current.scrollHeight, 80), 300);
      textareaRef.current.style.height = nextHeight + 'px';
      
      // 💡 300px(최대 높이)를 넘을 때만 스크롤바가 생기도록 동적 제어
      textareaRef.current.style.overflowY = textareaRef.current.scrollHeight > 300 ? 'auto' : 'hidden';
    }
  };

  useEffect(() => {
    if (prompt === '' && textareaRef.current) {
      textareaRef.current.style.height = '80px';
      textareaRef.current.style.overflowY = 'hidden'; // 💡 초기화 시 스크롤 제거
    }
  }, [prompt]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      handleSend(); // 💡 handleSend 내부에 isOverLimit 방어 로직이 있으므로 엔터키도 안전하게 막힘
    }
  };

  // Check if an edge exists between the first two selected nodes
  const isConnected = selectedNodeIds.length === 2 && existingEdges.some(edge => {
    const s = edge.sourceNoteId.toString();
    const t = edge.targetNoteId.toString();
    const id1 = selectedNodeIds[0];
    const id2 = selectedNodeIds[1];
    return (s === id1 && t === id2) || (s === id2 && t === id1);
  });

  // 💡 Compute dynamic position based on editor state
  const isEditorSide = editorMode === 'side';
  const containerStyle: React.CSSProperties = {
    // 💡 사이드바(0)로부터 최소한 자신의 절반 너비(400px)만큼은 떨어져 있도록 보장하여 가려짐 방지
    left: isEditorSide ? `calc(max(400px, 50% - ${editorWidth / 2}px))` : '50%',
    width: '800px',
    maxWidth: isEditorSide ? `calc(100vw - ${editorWidth}px - 60px)` : '95vw'
  };

  return (
    <div 
      className={`absolute bottom-10 -translate-x-1/2 z-50 flex flex-col items-center gap-3 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] select-none
        ${isVisible && editorMode !== 'full' ? 'translate-y-0 opacity-100 pointer-events-auto' : 'translate-y-12 opacity-0 pointer-events-none'}`}
      style={containerStyle}
    >
      
      {/* Selection Info & Controls */}
      <div className="flex justify-between items-center w-full px-2">
        {/* 💡 카운팅 및 6개 초과 시 붉은색 경고 UI 변경 */}
        <span className={`text-[18px] font-medium bg-slate-800/80 backdrop-blur-md px-4 py-1.5 rounded-full border shadow-lg flex items-center gap-1.5 transition-colors
          ${isOverLimit ? 'border-red-500/50 text-red-200' : 'border-slate-700 text-slate-300'}`}
        >
          선택된 노트: 
          <span className={`font-bold text-[21px] ${isOverLimit ? 'text-red-400' : 'text-sky-400'}`}>
            {selectedNodeIds.length}
          </span>
          개
          {isOverLimit ? (
            <span className="text-[14px] font-bold text-red-400 ml-1 tracking-wide animate-pulse">
              (LLM 요청은 최대 {MAX_LLM_NODES}개까지만 가능)
            </span>
          ) : (
            <span className="text-[16px] text-slate-500 ml-1">
              / LLM 최대 {MAX_LLM_NODES}개
            </span>
          )}
        </span>
        
        {isMultiSelectMode && (
          <div className="flex gap-2">
            {selectedNodeIds.length === 2 && (
              isConnected ? (
                <button
                  onClick={onManualDisconnect}
                  disabled={isSending}
                  className={`text-[16px] font-bold text-white bg-gradient-to-r from-red-600 to-orange-500 backdrop-blur-md px-3 py-1.5 rounded-full border border-red-500 transition-all shadow-[0_0_15px_rgba(239,68,68,0.4)] shrink-0 
                    ${isSending ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}`}
                >
                  연결 해제
                </button>
              ) : (
                <button
                  onClick={onManualConnect}
                  disabled={isSending}
                  className={`text-[16px] font-bold text-white bg-gradient-to-r from-purple-600 to-pink-500 backdrop-blur-md px-3 py-1.5 rounded-full border border-purple-500 transition-all shadow-[0_0_15px_rgba(168,85,247,0.4)] shrink-0
                    ${isSending ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105'}`}
                >
                  수동 연결
                </button>
              )
            )}
            <button 
              onClick={onDeleteAll}
              disabled={isSending}
              className={`text-[16px] font-bold text-red-300 bg-red-900/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-red-800 transition-all shadow-lg shrink-0
                ${isSending ? 'opacity-50 cursor-not-allowed' : 'hover:bg-red-800 hover:text-white'}`}
            >
              모두 삭제
            </button>
            <button 
              onClick={onClearAll}
              disabled={isSending}
              className={`text-[16px] font-medium text-slate-300 bg-slate-800/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-700 transition-all shadow-lg shrink-0
                ${isSending ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-700 hover:text-white'}`}
            >
              모두 해제
            </button>
            <button 
              onClick={onCancelMode}
              disabled={isSending}
              className={`text-[16px] font-medium text-red-300 bg-red-900/40 backdrop-blur-md px-3 py-1.5 rounded-full border border-red-800/50 transition-all shadow-lg shrink-0
                ${isSending ? 'opacity-50 cursor-not-allowed' : 'hover:bg-red-800/60 hover:text-red-100'}`}
            >
              취소
            </button>
          </div>
        )}
      </div>

      {/* Main Panel */}
      <div className="w-full bg-slate-900/90 backdrop-blur-xl border border-slate-600/60 shadow-[0_12px_48px_rgba(0,0,0,0.7)] rounded-[24px] p-4 flex items-center gap-5 transition-all">

        {/* Text Input */}
        <div className="flex-1 relative flex items-center min-h-[80px]">
          <textarea
            ref={textareaRef}
            className="w-full bg-slate-950/50 border border-slate-700 text-slate-100 placeholder-slate-400 rounded-2xl px-6 py-[22px] pr-28 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/50 transition-all shadow-inner resize-none leading-relaxed text-[26px] select-text overflow-hidden custom-scrollbar"
            style={{ height: '80px', minHeight: '80px', maxHeight: '300px' }}
            placeholder={isOverLimit ? `전송은 최대 ${MAX_LLM_NODES}개까지만 가능합니다.` : "노트들에 대해 질문하거나 지시하세요..."}
            value={prompt}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            rows={1}
            maxLength={MAX_PROMPT_LIMIT}
          />
          <div className={`absolute right-6 bottom-5 text-[18px] font-mono transition-colors ${prompt.length >= MAX_PROMPT_LIMIT ? 'text-red-400' : 'text-slate-500'}`}>
            {prompt.length}/{MAX_PROMPT_LIMIT}
          </div>
        </div>

        {/* Send Button */}
        <button
          onClick={handleSend}
          disabled={!prompt.trim() || selectedNodeIds.length === 0 || isSending || isOverLimit || prompt.length > MAX_PROMPT_LIMIT}
          className={`h-20 ${isSending ? 'w-auto px-8' : 'w-20'} flex items-center justify-center rounded-2xl transition-all duration-300 shrink-0
            ${!prompt.trim() || selectedNodeIds.length === 0 || isSending || isOverLimit
              ? 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed opacity-50' 
              : 'bg-blue-600 hover:bg-blue-500 border border-blue-400 text-white shadow-[0_0_25px_rgba(37,99,235,0.5)] hover:scale-105 active:scale-95'
          }`}
        >
          {isSending ? (
            <div className="flex items-center gap-3 px-2 whitespace-nowrap">
              <svg className="animate-spin w-8 h-8 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span className="text-[20px] font-bold text-white hidden sm:inline">분속 중...</span>
            </div>
          ) : (
            <svg className="w-10 h-10 ml-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
};

export default LLMBottomPanel;