import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import Link from '@tiptap/extension-link';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import './WorkspaceEditorView.css';
import Placeholder from '@tiptap/extension-placeholder';
import { useConfirmStore } from '../../shared/store/confirmStore';
import { useAlertStore } from '../../shared/store/alertStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getCategoryNotes, createCategory } from '../../shared/api/category';

import { useAuthStore } from '../../shared/store/authStore';
import { getUserIdFromToken } from '../../shared/utils/jwt';

import type { NoteResponse } from '../../shared/api/note';

const TITLE_MAX_LENGTH = 50;
const CONTENT_MAX_LENGTH = 5000;

const countChars = (value: string) => Array.from(value).length;

interface WorkspaceEditorViewProps {
  mode: 'hidden' | 'side' | 'full';
  onToggleFullWidth: () => void;
  onCloseEditor: () => void;
  note?: NoteResponse | null;
  isDirty?: boolean;
  isReadOnly?: boolean;
  onUpdateDraft?: (noteId: number, title: string, content: string, categoryId?: number | null, visibility?: 'PUBLIC' | 'PRIVATE') => void;
  onSaveNote: (noteId: number, title: string, content: string) => void;
  onDeleteNote?: (noteId: number) => void;
  onUpdateCategory?: (noteId: number, categoryId: number | null) => void;
  onUpdateVisibility?: (noteId: number, visibility: 'PUBLIC' | 'PRIVATE') => void;
  isLLMAnalyzing?: boolean;
}

const WorkspaceEditorView: React.FC<WorkspaceEditorViewProps> = ({ mode, onToggleFullWidth, onCloseEditor, note, isDirty, isReadOnly, onUpdateDraft, onSaveNote, onDeleteNote, onUpdateCategory, onUpdateVisibility, isLLMAnalyzing = false }) => {
  const [width, setWidth] = useState(440); // Adjusted default width to avoid overlap with search bar
  const isResizing = useRef(false);
  const isClosingRef = useRef(false);
  const limitMessageTimeoutRef = useRef<number | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastSyncedNoteIdRef = useRef<number | null>(null);
  const latestTitleRef = useRef(note?.title || '');
  const latestContentRef = useRef(note?.content || '');
  const latestVisibilityRef = useRef<'PUBLIC' | 'PRIVATE'>(note?.visibility as 'PUBLIC' | 'PRIVATE' || 'PRIVATE');
  const latestCategoryIdRef = useRef<number | null>(note?.categoryId ?? null);
  const queryClient = useQueryClient();
  const token = useAuthStore(state => state.accessToken);
  const userId = getUserIdFromToken(token);
  const categoryQueryKey = ['categories', userId];
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const [limitMessage, setLimitMessage] = useState<string | null>(null);

  // 💡 [배포 환경 대응] 부모의 콜백 함수를 Ref로 관리하여 클로저 문제 완벽 방지
  const onUpdateDraftRef = useRef(onUpdateDraft);
  useEffect(() => {
    onUpdateDraftRef.current = onUpdateDraft;
  }, [onUpdateDraft]);

  // Local state for auto-save
  const [localTitle, setLocalTitle] = useState('');
  const [localContent, setLocalContent] = useState('');

  const resetEditorScrollToTop = () => {
    const scrollContainer = scrollContainerRef.current;
    if (!scrollContainer) return;

    scrollContainer.scrollTop = 0;
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    });
  };

  const showLimitMessage = (message: string) => {
    setLimitMessage(message);
    if (limitMessageTimeoutRef.current) {
      window.clearTimeout(limitMessageTimeoutRef.current);
    }
    limitMessageTimeoutRef.current = window.setTimeout(() => {
      setLimitMessage(null);
      limitMessageTimeoutRef.current = null;
    }, 2000);
  };

  const editor = useEditor({
    editable: !isReadOnly,
    extensions: [
      Placeholder.configure({ placeholder: '여기에 내용을 작성하세요.' }),
      StarterKit,
      Markdown,
      Link.configure({ openOnClick: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: note?.content || '',
    onUpdate: ({ editor }) => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const markdown = (editor.storage as any)?.markdown?.getMarkdown?.() ?? editor.getHTML();
        const plainText = editor.getText({ blockSeparator: '\n' });

        if (countChars(plainText) > CONTENT_MAX_LENGTH) {
          editor.commands.setContent(latestContentRef.current, { emitUpdate: false });
          showLimitMessage(`본문은 ${CONTENT_MAX_LENGTH}자까지 입력할 수 있습니다.`);
          return;
        }

        if (markdown === latestContentRef.current) {
          return;
        }

        setLocalContent(markdown);
        latestContentRef.current = markdown;

        if (note && onUpdateDraftRef.current) {
          onUpdateDraftRef.current(
            note.noteId, 
            latestTitleRef.current || note.title || '', 
            markdown, 
            latestCategoryIdRef.current, 
            latestVisibilityRef.current
          );
        }
      } catch (err) {
        console.error('[Editor] Error in onUpdate:', err);
      }
    },
  }, [note?.noteId, note?.updatedAt, isReadOnly]);

  // Sync editor and local state when current note switches
  useEffect(() => {
    if (editor) {
      editor.setEditable(!isReadOnly);
    }
  }, [isReadOnly, editor]);

  useEffect(() => {
    if (note) {
      setLocalTitle(note.title || '');
      latestTitleRef.current = note.title || '';
      
      const safeContent = note.content || '';
      setLocalContent(safeContent);
      latestContentRef.current = safeContent;
      latestVisibilityRef.current = (note.visibility as 'PUBLIC' | 'PRIVATE') || 'PRIVATE';
      latestCategoryIdRef.current = note.categoryId;

      if (editor) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const currentMarkdown = (editor.storage as any).markdown?.getMarkdown?.() ?? '';
          const noteChanged = lastSyncedNoteIdRef.current !== note.noteId;

          // 💡 [수정] 강제 업데이트 조건을 단순 텍스트 비교 대신 정합성 위주로 변경 (로딩 문구 의존성 제거)
          const isInitialLoad = !lastSyncedNoteIdRef.current || lastSyncedNoteIdRef.current !== note.noteId;
          const shouldForceUpdate = isReadOnly || isInitialLoad;

          if (noteChanged || (currentMarkdown !== safeContent && (!editor.isFocused || shouldForceUpdate))) {
            editor.commands.setContent(safeContent, { emitUpdate: false });
            lastSyncedNoteIdRef.current = note.noteId;
          }
        } catch (e) {
          console.error('[Editor] Content Sync Error:', e);
        }
      }
    }
  }, [note?.noteId, note?.content, note?.title, editor, isReadOnly]);

  useLayoutEffect(() => {
    if (mode !== 'hidden' && note) {
      resetEditorScrollToTop();
    }
  }, [mode, note?.noteId]);

  useEffect(() => {
    return () => {
      if (limitMessageTimeoutRef.current) {
        window.clearTimeout(limitMessageTimeoutRef.current);
      }
    };
  }, []);


  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const newWidth = window.innerWidth - e.clientX;
      
      if (newWidth > 300 && newWidth < window.innerWidth - 450) {
        setWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      if (isResizing.current) {
        isResizing.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (mode === 'side' && editorRef.current && !editorRef.current.contains(e.target as Node)) {
        handleClose();
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mousedown', handleClickOutside, { capture: true }); 

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mousedown', handleClickOutside, { capture: true });
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [mode, isDirty, isReadOnly]); 

  const { data: categoryData } = useQuery({
    queryKey: categoryQueryKey,
    queryFn: getCategoryNotes,
    enabled: !!userId,
  });
  const allCategories = categoryData?.success ? categoryData.data : [];

  const [newCategoryName, setNewCategoryName] = useState('');
  const createCategoryMutation = useMutation({
    mutationFn: (data: { categoryName: string }) => createCategory(data),
    onSuccess: (res) => {
      if (res.success) {
        handleUpdateCategory(res.data.categoryId);
        setNewCategoryName('');
        queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      }
    }
  });

  const handleCreateCategory = async () => {
    const trimmedName = newCategoryName.trim();
    if (!trimmedName) return;

    // 💡 [추가] 중복 폴더명 체크 로직
    const isDuplicate = allCategories.some(c => c.categoryName === trimmedName);
    if (isDuplicate) {
      useAlertStore.getState().showAlert('이미 사용 중인 폴더 이름입니다.', 'warning');
      return;
    }

    createCategoryMutation.mutate({ categoryName: trimmedName });
  };

  // 💡 [수정] 사이드바와 연동을 위해 노트 드래프트의 categoryId를 우선적으로 참조하며, 문자열 기반으로 매칭하여 타입 불일치를 해결합니다.
  const isSameId = (id1: any, id2: any) => {
    if (id1 === id2) return true;
    if ((id1 === null || id1 === undefined) && (id2 === null || id2 === undefined)) return true;
    if (id1 === null || id1 === undefined || id2 === null || id2 === undefined) return false;
    return String(id1) === String(id2);
  };
  const currentCategory = allCategories.find(c => isSameId(c.categoryId, note?.categoryId));

  const isHidden = mode === 'hidden';
  const isFull = mode === 'full';

  const viewStyle: React.CSSProperties = {
    width: isFull ? '100%' : `${width}px`,
    transform: isHidden ? 'translateX(100%)' : 'translateX(0)',
    opacity: isHidden ? 0 : 1,
    pointerEvents: isHidden ? 'none' : 'auto'
  };

  const handleUpdateCategory = (catId: number | null) => {
    if (note) {
      latestCategoryIdRef.current = catId;
      // 1. 드래프트 즉시 반영
      if (onUpdateDraftRef.current) {
        onUpdateDraftRef.current(note.noteId, latestTitleRef.current || localTitle, latestContentRef.current || localContent, catId, latestVisibilityRef.current);
      }

      // 2. 서버 저장 및 사이드바 동기화 (부모 Mutation 호출)
      if (onUpdateCategory && note.noteId >= 0) {
        onUpdateCategory(note.noteId, catId);
      }
      
      setIsCategoryPickerOpen(false);
    }
  };

  const handleUpdateVisibility = (newVisibility: 'PUBLIC' | 'PRIVATE') => {
    if (note) {
      latestVisibilityRef.current = newVisibility;
      // 1. 드래프트 즉시 반영
      if (onUpdateDraftRef.current) {
        onUpdateDraftRef.current(note.noteId, latestTitleRef.current || localTitle, latestContentRef.current || localContent, latestCategoryIdRef.current, newVisibility);
      }
      
      // 2. 서버 저장 및 사이드바 동기화 (부모 Mutation 호출)
      if (onUpdateVisibility && note.noteId >= 0) {
        onUpdateVisibility(note.noteId, newVisibility);
      }
    }
  };

  const handleClose = async () => {
    if (isClosingRef.current) return;
    
    if (!isReadOnly && isDirty) {
      isClosingRef.current = true;
      const confirmed = await useConfirmStore.getState().showConfirm(
        "저장되지 않은 변경 사항이 있습니다. \n정말 에디터를 닫으시겠습니까?"
      );
      isClosingRef.current = false;
      if (!confirmed) return;
    }
    onCloseEditor();
  };

  const titleCharCount = countChars(localTitle);
  const contentCharCount = countChars(editor?.getText({ blockSeparator: '\n' }) || '');
  const isTitleAtLimit = titleCharCount >= TITLE_MAX_LENGTH;
  const isContentAtLimit = contentCharCount >= CONTENT_MAX_LENGTH;

  return (
    <div
      ref={editorRef}
      className={`absolute right-0 top-0 bottom-0 z-[150] h-full bg-[#0d121f]/95 backdrop-blur-md flex shrink-0 border-l border-white/10 shadow-2xl select-text ${!isResizing.current ? 'transition-all duration-500 ease-out' : 'transition-none'}`}
      style={viewStyle}
    >
      {!isFull && (
        <div
          className="w-2 h-full cursor-col-resize hover:bg-blue-500/30 active:bg-blue-500/50 absolute left-0 top-0 z-50 transition-colors"
          onMouseDown={(e) => {
            e.preventDefault();
            isResizing.current = true;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
          }}
        />
      )}

      <div className="flex-1 flex flex-col h-full relative overflow-hidden w-full">
        {/* Header Controls */}
        <div className="flex justify-between items-center p-4 border-b border-gray-100 text-gray-400">
          <div className="flex space-x-2">
            {!isFull && (
              <button onClick={handleClose} className="p-1 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors" title="Close Editor">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
              </button>
            )}
            <button
              onClick={onToggleFullWidth}
              className="p-1 hover:text-blue-400 hover:bg-white/10 rounded transition-all duration-300"
              title={isFull ? 'Collapse Editor' : 'Expand Editor'}
            >
              {isFull ? (
                /* Collapse Icon (Symmetric version) */
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 10h5V5m0 5L4 4" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 10h-5V5m0 5l5-5" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 14h5v5m0-5l-5 5" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 14h-5v5m0-5l5 5" />
                </svg>
              ) : (
                /* Expand Icon (Outward) */
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              )}
            </button>
          </div>
          <div className="flex items-center space-x-2">
            {!isReadOnly && isDirty && note && (
              <button
              onClick={() => onSaveNote(note.noteId, localTitle, localContent)}
                className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/40 text-blue-400 border border-blue-500/50 rounded shadow-[0_0_15px_rgba(59,130,246,0.2)] transition-all text-xs font-semibold flex items-center"
                title="Save Changes"
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                저장하기
              </button>
            )}
            {!isReadOnly && onDeleteNote && note && note.noteId >= 0 && (
              <button
                onClick={async () => {
                  if (isLLMAnalyzing) return;
                  const confirmed = await useConfirmStore.getState().showConfirm("이 노트를 삭제하시겠습니까?");
                  if (confirmed) {
                    onDeleteNote(note.noteId);
                  }
                }}
                disabled={isLLMAnalyzing}
                className={`p-1.5 rounded transition-colors ${isLLMAnalyzing ? 'opacity-30 cursor-not-allowed text-slate-500' : 'hover:text-red-400 hover:bg-white/10 text-gray-400'}`}
                title={isLLMAnalyzing ? "AI 분석 중에는 삭제할 수 없습니다" : "Delete Note"}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            )}
          </div>
        </div>

        {/* Editor Content Area */}
        {note ? (
            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="w-full max-w-4xl mx-auto p-8 lg:p-12">
                <input
                  type="text"
                  readOnly={isReadOnly}
                  maxLength={TITLE_MAX_LENGTH}
                  value={localTitle}
                  onChange={(e) => {
                    const rawTitle = e.target.value;
                    const newTitle = Array.from(rawTitle).slice(0, TITLE_MAX_LENGTH).join('');
                    if (countChars(rawTitle) > TITLE_MAX_LENGTH) {
                      showLimitMessage(`제목은 ${TITLE_MAX_LENGTH}자까지 입력할 수 있습니다.`);
                    }
                    setLocalTitle(newTitle);
                    latestTitleRef.current = newTitle;
                    if (note && onUpdateDraftRef.current) {
                      onUpdateDraftRef.current(note.noteId, newTitle, latestContentRef.current, note.categoryId, note.visibility as 'PUBLIC' | 'PRIVATE');
                    }
                  }}
                  className="w-full text-4xl lg:text-5xl font-bold text-slate-100 mb-4 focus:outline-none placeholder-slate-700 bg-transparent tracking-tight"
                  placeholder={isReadOnly ? "제목 없음" : "제목 없는 문서"}
                />
                <div className="mb-4 flex items-center justify-between gap-4 text-[11px]">
                  <span className={`transition-colors ${limitMessage ? 'text-amber-400' : 'text-slate-500'}`}>
                    {limitMessage || '제목 50자, 본문 5000자까지 입력할 수 있습니다.'}
                  </span>
                  <span className={`shrink-0 transition-colors ${isTitleAtLimit ? 'text-amber-400' : 'text-slate-500'}`}>
                    {titleCharCount}/{TITLE_MAX_LENGTH}
                  </span>
                </div>

                <div className="flex flex-col space-y-3 mb-8">
                  <div className="flex items-center">
                    <span className="text-[10px] w-16 font-bold text-slate-500 uppercase tracking-widest shrink-0">분류</span>
                    <div className="relative pl-2">
                      {currentCategory && currentCategory.categoryId !== null ? (
                        <div className="flex items-center px-1.5 py-0.5 rounded border border-blue-500/20 bg-blue-500/10 text-blue-400 text-[11px] font-medium transition-all group/tag">
                          <span
                            className={isReadOnly ? "" : "cursor-pointer hover:text-blue-300 hover:underline underline-offset-2"}
                            onClick={() => !isReadOnly && setIsCategoryPickerOpen(!isCategoryPickerOpen)}
                          >
                            {currentCategory.categoryName || '미분류'}
                          </span>
                          {!isReadOnly && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleUpdateCategory(null); }}
                              className="ml-1 opacity-40 hover:opacity-100 hover:text-red-400 transition-all"
                              title="분류 제거"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                          )}
                        </div>
                      ) : (
                        !isReadOnly ? (
                          <button
                            onClick={() => setIsCategoryPickerOpen(!isCategoryPickerOpen)}
                            className="text-[10px] font-bold text-slate-500 hover:text-slate-300 transition-colors uppercase tracking-widest border border-dashed border-white/10 px-1.5 py-0.5 rounded bg-white/5"
                          >
                            + ADD FOLDER
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1.5 py-0.5">
                            미분류
                          </span>
                        )
                      )}

                      {isCategoryPickerOpen && (
                        <>
                          <div className="fixed inset-0 z-[100]" onClick={() => setIsCategoryPickerOpen(false)} />
                          <div className="absolute top-full left-0 mt-2 w-56 bg-slate-900 border border-white/10 rounded-lg shadow-2xl z-[110] py-2 animate-in fade-in slide-in-from-top-1 duration-200 backdrop-blur-xl">
                            <div className="px-3 py-1.5 text-[9px] font-bold text-slate-500 uppercase tracking-widest border-b border-white/5 mb-1">Folder Operations</div>
                            <div className="px-3 py-2 border-b border-white/5 mb-2">
                              <div className="flex items-center space-x-1.5">
                                <div className="flex flex-col w-full">
                                  <div className="flex items-center space-x-1.5">
                                    <input
                                      type="text"
                                      maxLength={20}
                                      value={newCategoryName}
                                      onChange={(e) => setNewCategoryName(e.target.value.slice(0, 20))}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleCreateCategory();
                                      }}
                                      placeholder="새 폴더 이름..."
                                      className={`flex-1 bg-white/5 border rounded px-2 py-1 text-[11px] text-slate-200 focus:outline-none transition-all ${newCategoryName.length >= 20 ? 'border-red-500 focus:border-red-500' : 'border-white/10 focus:border-blue-500/50'}`}
                                    />
                                    <button
                                      onClick={handleCreateCategory}
                                      disabled={!newCategoryName.trim() || createCategoryMutation.isPending}
                                      className="p-1.5 bg-blue-500/20 hover:bg-blue-500/40 text-blue-400 rounded transition-all disabled:opacity-30"
                                      title="새 폴더 만들기"
                                    >
                                      {createCategoryMutation.isPending ? (
                                        <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                      ) : (
                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                      )}
                                    </button>
                                  </div>
                                  {newCategoryName.length >= 20 && (
                                    <p className="text-[9px] text-red-500 mt-1 pl-1 animation-pulse font-medium">
                                      최대 20자까지 입력 가능합니다. (20/20)
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="max-h-48 overflow-y-auto custom-scrollbar">
                              {allCategories
                                .filter(c => c.categoryId !== null)
                                .map(c => (
                                  <button
                                    key={c.categoryId}
                                    onClick={() => handleUpdateCategory(c.categoryId)}
                                    className={`w-full text-left px-4 py-2 text-xs hover:bg-white/5 transition-colors ${currentCategory?.categoryId === c.categoryId ? 'text-blue-400 font-bold bg-blue-500/5' : 'text-slate-400'}`}
                                  >
                                    {c.categoryName}
                                  </button>
                                ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center mb-4">
                    <span className="text-[10px] w-16 font-bold text-slate-500 uppercase tracking-widest shrink-0">공개 여부</span>
                    <div className="flex-1 flex items-center pl-2">
                      <div className="flex items-center bg-white/5 p-1 rounded-lg border border-white/10">
                        <button
                          onClick={() => !isReadOnly && handleUpdateVisibility('PRIVATE')}
                          className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${note?.visibility === 'PRIVATE'
                            ? 'bg-yellow-500/20 text-yellow-400 shadow-[0_0_10px_rgba(234,179,8,0.2)]'
                            : 'text-slate-500 hover:text-slate-300'}`}
                        >
                          PRIVATE
                        </button>
                        <button
                          onClick={() => !isReadOnly && handleUpdateVisibility('PUBLIC')}
                          className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${note?.visibility === 'PUBLIC'
                            ? 'bg-blue-500/20 text-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.2)]'
                            : 'text-slate-500 hover:text-slate-300'}`}
                        >
                          PUBLIC
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center">
                    <span className="text-[10px] w-16 font-bold text-slate-500 uppercase tracking-widest shrink-0">마지막 수정</span>
                    <span className="text-[10px] text-slate-400 font-medium pl-2 inline-block">
                      {new Date(note.updatedAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <hr className="border-white/10 mb-8" />

                <div className="w-full h-full min-h-[500px]">
                  <EditorContent editor={editor} />
                </div>
                <div className="mt-3 flex justify-end text-[11px]">
                  <span className={`transition-colors ${isContentAtLimit ? 'text-amber-400' : 'text-slate-500'}`}>
                    {contentCharCount}/{CONTENT_MAX_LENGTH}
                  </span>
                </div>
              </div>
            </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500 font-light">
            노트를 선택해주세요.
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkspaceEditorView;
