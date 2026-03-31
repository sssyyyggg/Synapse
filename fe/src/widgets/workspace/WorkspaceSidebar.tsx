import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../shared/store/authStore';
import { logOut } from '../../shared/api/auth';
import { createCategory, updateCategory, deleteCategory, type CategoryNoteResponse } from '../../shared/api/category';
import { updateNoteCategory, updateNoteVisibility } from '../../shared/api/note';
import { useAlertStore } from '../../shared/store/alertStore';
import { useConfirmStore } from '../../shared/store/confirmStore';
import UserProfileModal from './UserProfileModal';
import SettingsModal from './SettingsModal'; 
import { DndContext, type DragEndEvent, useDraggable, useDroppable, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useQuery } from '@tanstack/react-query';
import { getUserIdFromToken } from '../../shared/utils/jwt';
import { getUserInfo } from '../../shared/api/user';

// dnd-kit을 위해 분리된 컴포넌트
const DroppableFolder = ({ categoryId, children, isUncategorized }: { categoryId: number | null, children: React.ReactNode, isUncategorized?: boolean }) => {
  const { isOver, setNodeRef } = useDroppable({
    id: `folder-${categoryId === null ? 'null' : categoryId}`,
    data: { categoryId }
  });
  return (
    <div ref={setNodeRef} className={`rounded transition-colors ${isOver ? 'bg-blue-500/20 ring-1 ring-blue-500/50' : ''} ${isUncategorized ? 'mt-2 border-t border-white/5 pt-3 mb-4 pl-1' : 'mb-1'}`}>
      {children}
    </div>
  );
};

// 검색어 하이라이팅 컴포넌트
const HighlightText = ({ text, term }: { text: string, term: string }) => {
  if (!term || !term.trim()) return <>{text}</>;
  try {
    const parts = text.split(new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === term.toLowerCase() ? (
            <mark key={i} className="bg-yellow-500/30 text-yellow-200 rounded-sm px-0.5">{part}</mark>
          ) : (
            part
          )
        )}
      </>
    );
  } catch (e) {
    return <>{text}</>;
  }
};

const DraggableNote = ({ note, onSelect, onDoubleClick, onDelete, onToggleVisibility, isSelected, searchTerm, isLLMAnalyzing = false }: { note: any, onSelect: () => void, onDoubleClick?: () => void, onDelete: () => void, onToggleVisibility: (noteId: number, currentVis: string) => void, isSelected?: boolean, searchTerm?: string, isLLMAnalyzing?: boolean }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `note-${note.noteId}`,
    data: { note }
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    zIndex: 50,
    opacity: 0.8,
  } : undefined;

  const isPublic = note.visibility === 'PUBLIC';

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-note-id={note.noteId}
      className={`group/note flex items-center justify-between cursor-grab px-2 py-1.5 rounded transition-colors ${isSelected ? 'bg-blue-500/20 ring-1 ring-blue-500/50' : 'hover:bg-white/5'} ${isDragging ? 'bg-white/10 shadow-lg cursor-grabbing' : ''}`}
      onClick={onSelect}
      onDoubleClick={onDoubleClick}
    >
      <div className="flex items-center truncate min-w-0 pr-2">
        {isPublic ? (
          <svg className="w-3.5 h-3.5 mr-2 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
        ) : (
          <svg className="w-3.5 h-3.5 mr-2 text-yellow-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><title>Private</title><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
        )}
        <span className="truncate text-[20px] font-light" title={note.title}>
          <HighlightText text={note.title} term={searchTerm || ''} />
        </span>
      </div>
      <div className="hidden group-hover/note:flex items-center shrink-0">
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (isLLMAnalyzing) return;
            onToggleVisibility(note.noteId, note.visibility || 'PRIVATE');
          }}
          disabled={isLLMAnalyzing}
          className={`text-slate-500 rounded p-1 transition-colors mr-0.5 ${isLLMAnalyzing ? 'opacity-30 cursor-not-allowed' : 'hover:text-blue-400 hover:bg-white/10'}`}
          title={isLLMAnalyzing ? "AI 분석 중에는 변경할 수 없습니다" : (isPublic ? "비공개로 변경" : "공개로 변경")}
        >
          {isPublic ? (
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
          ) : (
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          )}
        </button>
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (isLLMAnalyzing) return;
            onDelete();
          }}
          disabled={isLLMAnalyzing}
          className={`text-slate-500 rounded p-1 transition-colors ${isLLMAnalyzing ? 'opacity-30 cursor-not-allowed' : 'hover:text-red-400 hover:bg-white/10'}`}
          title={isLLMAnalyzing ? "AI 분석 중에는 삭제할 수 없습니다" : "노트 삭제"}
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
  );
};

interface WorkspaceSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  categories: CategoryNoteResponse[];
  onNoteSelect: (noteId: string, title?: string, options?: { isCtrl?: boolean, shouldFocusGraph?: boolean, shouldOpenEditor?: boolean, categoryId?: number | null } | boolean) => void;
  onOpenEditor?: (noteId: string, title?: string, categoryId?: number | null) => void;
  onRefresh: () => void;
  onCreateNoteInCategory: (categoryId: number | null) => void;
  onDeleteNote: (noteId: number, noteTitle: string) => void;
  onToggleVisibility?: (noteId: number, currentVis: string) => void;
  selectedNodeId?: string | null;
  focusEvent?: { id: string, timestamp: number } | null;
  isMultiSelectMode?: boolean;
  multiSelectedNodeIds?: string[];
  isLLMAnalyzing?: boolean;
}

const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({ isOpen, onToggle, categories, onNoteSelect, onOpenEditor, onRefresh, onCreateNoteInCategory, onDeleteNote, onToggleVisibility, selectedNodeId, focusEvent, isMultiSelectMode, multiSelectedNodeIds, isLLMAnalyzing = false }) => {
  const navigate = useNavigate();
  const token = useAuthStore(state => state.accessToken);
  const userId = getUserIdFromToken(token);
  const logoutStore = useAuthStore(state => state.logout);

  // Fetch user info for initial avatar
  const { data: userDataResponse } = useQuery({
    queryKey: ['userInfo', userId],
    queryFn: () => getUserInfo(userId!),
    enabled: !!userId,
  });
  const userData = userDataResponse?.data;

  const handleLogoutClick = async () => {
    try {
      await logOut();
    } catch (e) {
      console.error('Logout API err:', e);
    }
    logoutStore();
    navigate('/');
  };

  // Sync focusEvent with sidebar expansion and scroll
  React.useEffect(() => {
    if (!focusEvent) return;
    const targetNodeId = focusEvent.id;

    // 1. Find the folder containing the selected note
    let targetCategoryId: string | null = null;
    for (const category of categories) {
      if (category.notes.some(n => n.noteId.toString() === targetNodeId)) {
        targetCategoryId = category.categoryId === null ? 'uncategorized' : category.categoryId.toString();
        break;
      }
    }

    // 2. Expand the folder if it's not already expanded
    if (targetCategoryId) {
      setExpandedCategories(prev => {
        if (prev[targetCategoryId!] === false) {
          return { ...prev, [targetCategoryId!]: true };
        }
        return prev;
      });
    }

    // 3. Scroll into view (defer to allow expansion animation if any)
    const timer = setTimeout(() => {
      const element = document.querySelector(`[data-note-id="${targetNodeId}"]`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [focusEvent, categories]);

  const [isAdding, setIsAdding] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false); // 💡 설정 모달 상태 추가
  const [searchTerm, setSearchTerm] = useState('');

  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const toggleCategory = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedCategories(prev => ({ ...prev, [id]: prev[id] === undefined ? false : !prev[id] }));
  };
  const isCategoryExpanded = (id: string) => {
    if (searchTerm) return true;
    return expandedCategories[id] !== false;
  };

  const folders = [...categories].filter(c => c.categoryId !== null).sort((a, b) => (a.categoryName || '').localeCompare(b.categoryName || ''));
  const uncategorizedCategory = categories.find(c => c.categoryId === null);
  const uncategorizedNotes = uncategorizedCategory ? uncategorizedCategory.notes : [];

  // 검색어에 따른 필터링 적용
  const filteredFolders = folders.map(folder => {
    if (!searchTerm) return folder;

    const term = searchTerm.toLowerCase();
    const matchFolder = (folder.categoryName || '').toLowerCase().includes(term);

    const matchedNotes = folder.notes.filter(note => {
      const matchTitle = note.title.toLowerCase().includes(term);
      const matchContent = (note.content || '').toLowerCase().includes(term);
      // 저자 검색 추가 (있는 경우)
      const matchAuthor = (note.authorName || '').toLowerCase().includes(term);
      return matchTitle || matchContent || matchAuthor;
    });

    if (matchFolder || matchedNotes.length > 0) {
      // 폴더명이 일치하면 모든 노트를 보여주고, 아니면 필터링된 노트만 보여줌
      return { ...folder, notes: matchFolder ? folder.notes : matchedNotes };
    }
    return null;
  }).filter(Boolean) as CategoryNoteResponse[];

  const filteredUncategorizedNotes = uncategorizedNotes.filter(note => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const matchTitle = note.title.toLowerCase().includes(term);
    const matchContent = (note.content || '').toLowerCase().includes(term);
    const matchAuthor = (note.authorName || '').toLowerCase().includes(term);
    const matchUncategorized = "미분류".includes(term) || "uncategorized".includes(term);

    return matchTitle || matchContent || matchAuthor || matchUncategorized;
  });

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
      setIsAdding(false);
      return;
    }
    // Check for duplicate name
    if (categories.some(c => c.categoryName === newCategoryName.trim())) {
      useAlertStore.getState().showAlert('이미 사용 중인 폴더 이름입니다.', 'warning');
      setNewCategoryName('');
      setIsAdding(false);
      return;
    }
    if (newCategoryName.trim().length > 20) {
      useAlertStore.getState().showAlert('카테고리 이름은 20자를 넘을 수 없습니다.', 'warning');
      return;
    }
    try {
      await createCategory({ categoryName: newCategoryName.trim() });
      setNewCategoryName('');
      setIsAdding(false);
      onRefresh();
    } catch (e: any) {
      if (e.errorCode === 'CT02') {
        useAlertStore.getState().showAlert('이미 사용 중인 폴더 이름입니다.', 'warning');
      }
    }
  };

  const handleUpdateCategory = async (categoryId: number) => {
    if (!editName.trim()) {
      setEditingId(null);
      return;
    }
    // Check for duplicate name excluding self
    if (categories.some(c => c.categoryId !== categoryId && c.categoryName === editName.trim())) {
      useAlertStore.getState().showAlert('이미 사용 중인 폴더 이름입니다.', 'warning');
      setEditName('');
      return;
    }
    if (editName.trim().length > 20) {
      useAlertStore.getState().showAlert('카테고리 이름은 20자를 넘을 수 없습니다.', 'warning');
      return;
    }
    try {
      await updateCategory(categoryId, { categoryName: editName.trim() });
      setEditingId(null);
      onRefresh();
    } catch (e: any) {
      if (e.errorCode === 'CT02') {
        useAlertStore.getState().showAlert('이미 사용 중인 폴더 이름입니다.', 'warning');
      }
    }
  };

  const handleDeleteCategory = async (categoryId: number, categoryName: string) => {
    const confirmed = await useConfirmStore.getState().showConfirm(`'${categoryName}' 폴더를 정말 삭제하시겠습니까?\n안의 노트들은 미분류로 이동됩니다.`);
    if (confirmed) {
      try {
        await deleteCategory(categoryId);
        onRefresh();
      } catch (e) {
        console.error('Delete failed', e);
      }
    }
  };

  const handleToggleVisibility = async (noteId: number, currentVis: string) => {
    if (onToggleVisibility) {
      onToggleVisibility(noteId, currentVis);
    } else {
      // Fallback if not provided (shouldn't happen with new sync logic)
      const nextVis = currentVis === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
      try {
        await updateNoteVisibility(noteId, { visibility: nextVis });
        onRefresh();
      } catch (e) {
        console.error('Failed to change note visibility', e);
        useAlertStore.getState().showAlert('공개 범위 변경에 실패했습니다.', 'error');
      }
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 드래그 취급 전 최소 이동 거리 (클릭 이벤트와 분리)
      },
    })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const note = active.data.current?.note;
    const dropFolderId = over.data.current?.categoryId;

    // 만약 드래그한 노트가 이미 드롭된 폴더에 있다면 무시
    if (note && note.categoryId !== dropFolderId) {
      try {
        await updateNoteCategory(note.noteId, { categoryId: dropFolderId });
        onRefresh();
      } catch (e) {
        console.error('Failed to move note category', e);
        // 만약 실패하면 UI Alert 표시
        useAlertStore.getState().showAlert('노트 이동에 실패했습니다.', 'error');
      }
    }
  };

  return (
    <div className={`select-none h-full bg-[#0d121f]/95 backdrop-blur-md flex flex-col transition-all duration-300 text-slate-300 shrink-0 relative border-r border-white/5 shadow-[2px_0_10px_rgba(0,0,0,0.5)] ${isOpen ? 'w-64' : 'w-12'}`}>

      {/* Toggle Button for Closed State */}
      <div className={`absolute top-4 left-0 w-12 flex justify-center transition-opacity duration-300 ${isOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 delay-150'}`}>
        <button onClick={onToggle} className="text-slate-400 hover:text-white mt-2 bg-white/5 hover:bg-white/10 p-2 rounded w-8 h-8 flex items-center justify-center transition-colors">
          <svg className="w-5 h-5 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
        </button>
      </div>

      {/* Main Content container with fixed width to prevent squishing during animation */}
      <div className={`w-64 h-full flex flex-col transition-opacity duration-300 overflow-hidden ${isOpen ? 'opacity-100 delay-100' : 'opacity-0 pointer-events-none'}`}>
        {/* Top Part: User info & Search */}
        <div className="p-4 pt-6 shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div
              className="w-10 h-10 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center cursor-pointer hover:bg-blue-500/20 transition-all ring-1 ring-blue-500/10 shadow-[0_0_10px_rgba(59,130,246,0.1)] overflow-hidden"
              onClick={() => setIsProfileModalOpen(true)}
              title="User Profile Settings"
            >
              {userData?.profileImage ? (
                <img src={userData.profileImage} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span className="text-[22px] font-bold text-blue-400 uppercase">
                  {userData?.nickname ? userData.nickname.charAt(0) : (
                    <svg className="w-5 h-5 text-slate-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
                  )}
                </span>
              )}
            </div>

            <button onClick={onToggle} className="text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-1.5 rounded" title="Collapse Sidebar">
              <svg className="w-5 h-5 pr-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            </button>
          </div>
          <div className="bg-[#1a2133] rounded-md px-3 py-2 flex items-center border border-white/5 shadow-inner">
            <svg className="w-4 h-4 text-slate-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="text"
              placeholder="Search keys..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent text-[22px] placeholder-slate-500 focus:outline-none text-slate-200"
            />
          </div>
        </div>

        {/* Notes Header */}
        <div className="px-5 py-2 text-[20px] uppercase tracking-wider font-semibold text-slate-400 bg-[#141b2b] border-y border-white/5 flex justify-between items-center shadow-sm">
          <div className="flex items-center space-x-2">
            <span>Notes</span>
            {isMultiSelectMode && (
              <span className="bg-blue-500/80 text-white text-[14px] px-1.5 py-0.5 rounded-sm animate-pulse">MULTI</span>
            )}
          </div>
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center space-x-1 hover:text-white hover:bg-white/10 rounded px-1.5 py-0.5 transition-colors text-slate-500"
            title="새 폴더 추가"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
          </button>
        </div>

        {/* Notes List */}
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
            {isAdding && (
              <div className="flex flex-col space-y-1 px-2 mb-2">
                <input
                  autoFocus
                  maxLength={20}
                  className={`text-[22px] px-2 py-1.5 bg-[#1a2133] border text-slate-200 rounded outline-none w-full transition-all font-light ${newCategoryName.length >= 20 ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500'}`}
                  placeholder="폴더 이름"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value.slice(0, 20))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateCategory();
                    if (e.key === 'Escape') setIsAdding(false);
                  }}
                  onBlur={() => {
                    // 글자수가 초과된 상태에서 blur되면 창을 닫지 않고 유지하여 수정을 유도하거나, 
                    // 혹은 짧을 때만 닫히게 하려면 로직 추가 가능. 
                    // 여기서는 기본 로직 유지하되 경고창이 뜰 수 있도록 함.
                    if (newCategoryName.length <= 20) setIsAdding(false);
                  }}
                />
                {newCategoryName.length >= 20 && (
                  <span className="text-[17px] text-red-500 mt-1 pl-1 animation-pulse">
                    최대 20자까지 입력 가능합니다. ({newCategoryName.length}/20)
                  </span>
                )}
              </div>
            )}

            {filteredFolders.map(category => (
              <DroppableFolder key={category.categoryId} categoryId={category.categoryId}>
                <div
                  className="flex items-center space-x-1.5 text-[21px] text-slate-300 cursor-pointer hover:bg-white/5 hover:text-white px-2 py-1.5 rounded transition-colors group/item select-none"
                  title={category.categoryName || '미분류'}
                  onClick={() => toggleCategory(category.categoryId!.toString())}
                >
                  <svg className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isCategoryExpanded(category.categoryId!.toString()) ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  <svg className="w-4 h-4 text-slate-400 group-hover/item:text-slate-300 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" /></svg>

                  <div className="flex-1 min-w-0">
                    {editingId === category.categoryId ? (
                      <>
                        <input
                          autoFocus
                          maxLength={20}
                          onClick={(e) => e.stopPropagation()}
                          className={`text-[17px] px-1.5 py-0.5 bg-[#1a2133] border rounded outline-none w-full font-light text-slate-200 ${editName.length >= 20 ? 'border-red-500 focus:border-red-500' : 'border-slate-600 focus:border-blue-500'}`}
                          value={editName}
                          onChange={e => setEditName(e.target.value.slice(0, 20))}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleUpdateCategory(category.categoryId!);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          onBlur={() => {
                            if (editName.length <= 20) setEditingId(null);
                          }}
                        />
                        {editName.length >= 20 && (
                          <div className="absolute top-full left-0 mt-1 bg-red-500/90 text-white text-[14px] px-1.5 py-0.5 rounded shadow-lg z-50">
                            20자 도달 ({editName.length}/20)
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="font-light tracking-wide truncate block">
                        {category.categoryName}
                      </span>
                    )}
                  </div>

                  {/* Hover Actions */}
                  <div className="hidden group-hover/item:flex items-center shrink-0 text-slate-400">
                    <button
                      onClick={(e) => { e.stopPropagation(); onCreateNoteInCategory(category.categoryId); }}
                      className="hover:text-white hover:bg-white/10 p-1 rounded transition-colors"
                      title="이 폴더에 새 노트 만들기"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    </button>
                    {editingId !== category.categoryId && (
                      <>
                        <button
                          onClick={(e) => { e.stopPropagation(); setEditName(category.categoryName || ''); setEditingId(category.categoryId!); }}
                          className="hover:text-amber-300 hover:bg-white/10 p-1 rounded transition-colors"
                          title="이름 변경"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteCategory(category.categoryId!, category.categoryName!); }}
                          className="hover:text-red-400 hover:bg-white/10 p-1 rounded transition-colors ml-0.5"
                          title="삭제"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isCategoryExpanded(category.categoryId!.toString()) && (
                  <div className="ml-5 flex flex-col pl-2 border-l border-white/10 space-y-0.5 text-slate-400">
                    {category.notes.map(note => (
                      <DraggableNote
                        key={note.noteId}
                        note={note}
                        onSelect={() => onNoteSelect(note.noteId.toString(), note.title, { shouldOpenEditor: true, categoryId: category.categoryId })}
                        onDoubleClick={() => onOpenEditor && onOpenEditor(note.noteId.toString(), note.title, category.categoryId)}
                        onDelete={() => onDeleteNote(note.noteId, note.title)}
                        onToggleVisibility={handleToggleVisibility}
                        isSelected={selectedNodeId === note.noteId.toString() || multiSelectedNodeIds?.includes(note.noteId.toString())}
                        searchTerm={searchTerm}
                        isLLMAnalyzing={isLLMAnalyzing}
                      />
                    ))}
                  </div>
                )}
              </DroppableFolder>
            ))}

            {/* Uncategorized Notes */}
            {(!searchTerm || filteredUncategorizedNotes.length > 0) && (
              <DroppableFolder categoryId={null} isUncategorized={true}>
                <div
                  className="flex items-center space-x-1 cursor-pointer group mb-1 px-1 hover:bg-white/5 py-1.5 rounded transition-colors select-none"
                  onClick={() => toggleCategory('uncategorized')}
                >
                  <svg
                    className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-200 ${isCategoryExpanded('uncategorized') ? 'rotate-90' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-[21px] uppercase tracking-widest text-slate-500 font-semibold flex-1 block">Uncategorized</span>
                </div>
                {isCategoryExpanded('uncategorized') && (
                  <div className="flex flex-col space-y-0.5 ml-1">
                    {filteredUncategorizedNotes.map(note => (
                      <DraggableNote
                        key={note.noteId}
                        note={note}
                        onSelect={() => onNoteSelect(note.noteId.toString(), note.title, { shouldOpenEditor: true, categoryId: null })}
                        onDoubleClick={() => onOpenEditor && onOpenEditor(note.noteId.toString(), note.title, null)}
                        onDelete={() => onDeleteNote(note.noteId, note.title)}
                        onToggleVisibility={handleToggleVisibility}
                        isSelected={selectedNodeId === note.noteId.toString() || multiSelectedNodeIds?.includes(note.noteId.toString())}
                        searchTerm={searchTerm}
                        isLLMAnalyzing={isLLMAnalyzing}
                      />
                    ))}
                  </div>
                )}
              </DroppableFolder>
            )}
          </div>
        </DndContext>

      </div>

      {/* Footer moved strictly to the bottom of the outer container so it persists when closed */}
      <div className="mt-auto px-2 py-4 flex items-center justify-between border-t border-white/10 bg-[#0a0f18]/50 w-full">
        {isOpen && (
          <button
            onClick={() => setIsSettingsModalOpen(true)} // 💡 설정 모달 띄우기 함수 연결
            className="text-slate-500 hover:text-white hover:bg-white/10 p-2 rounded transition-colors"
            title="Settings"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </button>
        )}
        {isOpen ? (
          <button
            onClick={handleLogoutClick}
            className="text-slate-500 hover:text-red-400 transition-colors text-[20px] tracking-wide font-medium px-3 py-1.5 rounded hover:bg-red-500/10 flex items-center"
            title="Log out"
          >
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            Logout
          </button>
        ) : (
          <button
            onClick={handleLogoutClick}
            className="w-8 h-8 flex items-center justify-center rounded text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="Log out"
          >
            <svg className="w-5 h-5 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          </button>
        )}
      </div>

      {/* User Profile Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />

      {/* 💡 Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />
    </div>
  );
};

export default WorkspaceSidebar;