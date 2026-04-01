import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPublicNotes, type NoteResponse } from '../../shared/api/note';
import { FiSearch, FiX } from 'react-icons/fi';

interface GlobalSearchBarProps {
  onNoteSelect: (noteId: string, title?: string, options?: { isCtrl?: boolean, shouldFocusGraph?: boolean, shouldOpenEditor?: boolean } | boolean) => void;
  onAppend: (noteId: number) => void;
}

const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({ onNoteSelect, onAppend }) => {
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 💡 디바운싱: 성능 최적화 및 API 호출 횟수 제한
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword);
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  // 💡 전역 공용 노트 검색 API 연동
  const { data, isLoading } = useQuery({
    queryKey: ['publicSearch', debouncedKeyword],
    queryFn: () => getPublicNotes(debouncedKeyword),
    enabled: isExpanded && debouncedKeyword.trim().length > 1, // 2자 이상부터 검색
  });

  const results = data?.success ? data.data.content : [];

  // 💡 외부 클릭 시 드롭다운 닫기 및 버튼 모드로 복귀
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        if (keyword.trim() === '') {
          setIsExpanded(false);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [keyword]);

  // 확장 시 포커스
  useEffect(() => {
    if (isExpanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isExpanded]);

  return (
    <div
      ref={containerRef}
      onMouseDown={(e) => e.stopPropagation()}
      className="absolute top-24 left-1/2 -translate-x-1/2 z-[100] w-full max-w-4xl px-6 flex justify-center select-none"
    >
      {/* 💡 평소에는 '검색' 버튼이다가 클릭하면 활성화 */}
      {!isExpanded ? (
        <button
          onClick={() => setIsExpanded(true)}
          className="flex items-center space-x-3 bg-[#0f172a]/70 backdrop-blur-md rounded-full px-8 py-3.5 hover:bg-[#1e293b]/90 transition-all shadow-[0_8px_32px_rgba(0,0,0,0.5)] group outline-none ring-0 border border-white/5"
        >
          <div className="flex items-center px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 mr-2 shrink-0">
            <span className="text-[14px] font-bold text-blue-400 uppercase tracking-widest whitespace-nowrap">PUBLIC</span>
          </div>
          <FiSearch className="w-6 h-6 text-slate-400 group-hover:text-blue-400 transition-colors shrink-0" />
          <span className="text-[24px] text-slate-300 font-medium group-hover:text-white tracking-wide whitespace-nowrap">시스템 전체 검색</span>
        </button>
      ) : (
        <div className="w-full relative">
          {/* 💡 Google 스타일의 웅장한 검색 캡슐 */}
          <div className={`
            relative flex items-center bg-[#0d1117]/90 backdrop-blur-xl
            rounded-full px-8 py-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)] transition-all duration-300 outline-none border border-white/10
            ${isOpen ? 'ring-2 ring-blue-500/30 bg-[#000000]' : 'hover:bg-[#161b22]'}
          `}>
            <div className="flex items-center px-3 py-1 rounded-l-full bg-blue-500/20 mr-4 -ml-6 shrink-0">
              <span className="text-[14px] font-bold text-blue-400 uppercase tracking-[0.2em] leading-none whitespace-nowrap">PUBLIC</span>
            </div>
            <FiSearch className={`w-7 h-7 shrink-0 transition-colors ${isOpen ? 'text-blue-400' : 'text-slate-400'}`} />
            <input
              ref={inputRef}
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              placeholder="공개 노트 검색"
              className="w-full bg-transparent border-none focus:ring-0 focus:outline-none text-[28px] text-slate-100 px-5 placeholder-slate-600 font-medium"
            />
            <div className="flex items-center space-x-3">
              {isLoading && debouncedKeyword && (
                <svg className="animate-spin w-6 h-6 text-blue-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              {keyword && (
                <button
                  onClick={() => { setKeyword(''); setIsOpen(false); }}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <FiX className="w-7 h-7 text-slate-400 hover:text-white" />
                </button>
              )}
              {!keyword && (
                <button
                  onClick={() => setIsExpanded(false)}
                  className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                  <FiX className="w-7 h-7 text-slate-400" />
                </button>
              )}
            </div>
          </div>

          {/* 💡 검색 결과 드롭다운 */}
          {isOpen && (keyword.trim().length > 1 || results.length > 0) && (
            <div className="absolute top-full mt-3 left-0 right-0 bg-[#0d1117]/95 backdrop-blur-xl border border-transparent rounded-2xl shadow-2xl overflow-hidden max-h-[450px] overflow-y-auto custom-scrollbar animate-in fade-in slide-in-from-top-2 duration-200">
              {isLoading ? (
                <div className="p-12 flex flex-col items-center justify-center space-y-3">
                  <svg className="animate-spin w-6 h-6 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span className="text-[22px] text-slate-500 font-light italic">데이터베이스 탐색 중...</span>
                </div>
              ) : results.length > 0 ? (
                <div className="py-2">
                  <div className="px-6 py-4 text-[16px] uppercase tracking-[0.25em] font-bold text-slate-500 border-b border-white/5 mb-1 flex justify-between">
                    <span>공개 노트 결과</span>
                    <span className="text-blue-500/80">{data?.data?.totalElements}개 결과</span>
                  </div>
                  {results.map((note: NoteResponse) => (
                    <button
                      key={note.noteId}
                      onClick={() => {
                        onNoteSelect(note.noteId.toString(), note.title, { shouldOpenEditor: true });
                        setIsOpen(false);
                        setKeyword('');
                      }}
                      className="w-full px-5 py-4 flex flex-col items-start hover:bg-blue-500/10 transition-all group border-b border-white/5 last:border-0 relative"
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <div className="flex items-center flex-1 min-w-0 mr-4">
                          <span className="text-[22px] font-semibold text-slate-200 group-hover:text-blue-300 transition-colors truncate">
                            {note.title}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onAppend(note.noteId);
                            }}
                            className="px-2 py-0.5 rounded-full border border-cyan-400 text-[13px] text-cyan-300 font-bold hover:bg-cyan-400/20 transition-all opacity-0 group-hover:opacity-100"
                          >
                            노트 1개 추가
                          </button>
                          <span className="text-[16px] bg-white/5 px-2 py-0.5 rounded text-slate-500 group-hover:bg-blue-500/20 group-hover:text-blue-400 transition-all">
                            {note.authorNickname || '익명'}
                          </span>
                        </div>
                      </div>
                      <p className="text-[18px] text-slate-500 line-clamp-2 text-left font-light leading-relaxed group-hover:text-slate-400">
                        {note.content.replace(/[#*`]/g, '').substring(0, 150)}...
                      </p>
                    </button>
                  ))}
                  <div className="p-3 bg-white/5 text-center">
                    <span className="text-[13px] text-slate-500 uppercase tracking-widest">검색 결과 끝</span>
                  </div>
                </div>
              ) : debouncedKeyword ? (
                <div className="p-16 text-center">
                  <FiSearch className="w-8 h-8 text-slate-600 mx-auto mb-3 opacity-20" />
                  <p className="text-[18px] text-slate-500 font-light">'{debouncedKeyword}'에 대한 검색 결과가 없습니다.</p>
                  <p className="text-[13px] text-slate-600 mt-1">다른 키워드로 검색해 보세요.</p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GlobalSearchBar;
