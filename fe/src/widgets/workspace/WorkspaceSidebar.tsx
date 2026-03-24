import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../shared/store/authStore';
import { logOut } from '../../shared/api/auth';
import { createCategory, updateCategory, deleteCategory, type CategoryNoteResponse } from '../../shared/api/category';
import { useAlertStore } from '../../shared/store/alertStore';
import { useConfirmStore } from '../../shared/store/confirmStore';
import UserProfileModal from './UserProfileModal';

interface WorkspaceSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  categories: CategoryNoteResponse[];
  onNoteSelect: (noteId: string) => void;
  onRefresh: () => void;
  onCreateNoteInCategory: (categoryId: number | null) => void;
  onDeleteNote: (noteId: number, noteTitle: string) => void;
  isExpandedView?: boolean;
}

const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({ isOpen, onToggle, categories, onNoteSelect, onRefresh, onCreateNoteInCategory, onDeleteNote, isExpandedView }) => {
  const navigate = useNavigate();
  const logoutStore = useAuthStore(state => state.logout);

  const handleLogoutClick = async () => {
    try {
      await logOut();
    } catch (e) {
      console.error('Logout API err:', e);
    }
    logoutStore();
    navigate('/');
  };
  const [isAdding, setIsAdding] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const folders = [...categories].filter(c => c.categoryId !== null).sort((a, b) => (a.categoryName || '').localeCompare(b.categoryName || ''));
  const uncategorizedCategory = categories.find(c => c.categoryId === null);
  const uncategorizedNotes = uncategorizedCategory ? uncategorizedCategory.notes : [];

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

  return (
    <div className={`h-full bg-[#0d121f]/95 backdrop-blur-md flex flex-col transition-all duration-300 text-slate-300 shrink-0 relative border-r border-white/5 shadow-[2px_0_10px_rgba(0,0,0,0.5)] ${isOpen ? 'w-64' : 'w-12'}`}>

      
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
            {/* Profile Circle (with subtle inner shadow) */}
            <div 
              className="w-10 h-10 rounded-full bg-slate-700 shadow-[inset_0_2px_4px_rgba(0,0,0,0.6)] flex items-center justify-center cursor-pointer hover:bg-slate-600 transition-colors ring-1 ring-white/10"
              onClick={() => setIsProfileModalOpen(true)}
              title="User Profile Settings"
            >
              <svg className="w-6 h-6 text-slate-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" /></svg>
            </div>
            
            <button onClick={onToggle} className="text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-1.5 rounded" title="Collapse Sidebar">
               <svg className="w-5 h-5 pr-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            </button>
          </div>
          <div className="bg-[#1a2133] rounded-md px-3 py-2 flex items-center border border-white/5 shadow-inner">
            <svg className="w-4 h-4 text-slate-500 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input 
              type="text" 
              placeholder="Search" 
              className="w-full bg-transparent text-sm placeholder-slate-500 focus:outline-none text-slate-200"
            />
          </div>
        </div>

      {/* Notes Header */}
      <div className="px-5 py-2 text-[11px] uppercase tracking-wider font-semibold text-slate-400 bg-[#141b2b] border-y border-white/5 flex justify-between items-center shadow-sm">
        <span>{isExpandedView ? 'Expanded Notes' : 'Notes'}</span>
        {!isExpandedView && (
          <button 
            onClick={() => setIsAdding(true)}
            className="hover:text-white hover:bg-white/10 rounded px-1 transition-colors text-slate-500"
            title="새 폴더 추가"
          >
            ➕
          </button>
        )}
      </div>

      {/* Notes List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
        {isAdding && (
          <div className="flex flex-col space-y-1 px-2 mb-2">
            <input 
              autoFocus
              className="text-sm px-2 py-1.5 bg-[#1a2133] border border-slate-600 text-slate-200 rounded outline-none w-full focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-light"
              placeholder="폴더 이름"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateCategory();
                if (e.key === 'Escape') setIsAdding(false);
              }}
              onBlur={() => setIsAdding(false)}
            />
          </div>
        )}

        {folders.map(category => (
          <div key={category.categoryId} className="group/folder mb-1">
            <div className="flex items-center space-x-2 text-[13px] text-slate-300 cursor-pointer hover:bg-white/5 hover:text-white px-2 py-1.5 rounded transition-all group/item" title={category.categoryName || '미분류'}>
              <svg className="w-4 h-4 text-slate-400 group-hover/item:text-slate-300" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" /></svg>
              
              <div className="flex-1 min-w-0">
                {editingId === category.categoryId ? (
                  <input 
                    autoFocus
                    className="text-[13px] px-1.5 py-0.5 bg-[#1a2133] border border-slate-600 rounded outline-none w-full focus:border-blue-500 font-light text-slate-200"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleUpdateCategory(category.categoryId!);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    onBlur={() => setEditingId(null)}
                  />
                ) : (
                  <span className="font-light tracking-wide truncate block">
                    {category.categoryName}
                  </span>
                )}
              </div>
              
              {/* Hover Actions */}
              {!isExpandedView && (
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
              )}
            </div>
            
            <div className="ml-5 flex flex-col pl-2 border-l border-white/10 space-y-0.5 text-slate-400">
              {category.notes.map(note => (
                <div 
                  key={note.noteId}
                  className="group/note flex items-center justify-between cursor-pointer hover:bg-white/5 px-2 py-1.5 rounded transition-colors"
                  onClick={() => onNoteSelect(note.noteId.toString())}
                >
                  <div className="flex items-center truncate min-w-0 pr-2">
                    <svg className="w-3.5 h-3.5 mr-2 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    <span className="truncate text-xs font-light" title={note.title}>
                      {note.title.length > 15 ? note.title.substring(0, 15) + '...' : note.title}
                    </span>
                  </div>
                  {!isExpandedView && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); onDeleteNote(note.noteId, note.title); }}
                      className="hidden group-hover/note:flex items-center text-slate-500 hover:text-red-400 hover:bg-white/10 rounded p-1 transition-colors"
                      title="노트 삭제"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Uncategorized Notes (rendered at root level without folder wrap) */}
        {uncategorizedNotes.length > 0 && (
          <div className="mt-2 flex flex-col space-y-0.5 text-slate-400 border-t border-white/5 pt-3 mb-4 pl-1">
            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold mb-2 px-3">Uncategorized</span>
            {uncategorizedNotes.map(note => (
              <div 
                key={note.noteId}
                className="group/note flex items-center justify-between cursor-pointer hover:bg-white/5 px-3 py-1.5 mx-1 rounded transition-colors"
                onClick={() => onNoteSelect(note.noteId.toString())}
              >
                <div className="flex items-center truncate min-w-0 pr-2">
                  <svg className="w-3.5 h-3.5 mr-2 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  <span className="truncate text-xs font-light text-slate-300" title={note.title}>
                    {note.title.length > 15 ? note.title.substring(0, 15) + '...' : note.title}
                  </span>
                </div>
                {!isExpandedView && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); onDeleteNote(note.noteId, note.title); }}
                    className="hidden group-hover/note:flex items-center text-slate-500 hover:text-red-400 hover:bg-white/10 p-1 rounded transition-colors"
                    title="노트 삭제"
                  >
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer / Settings Pin */}
      <div className="p-4 flex items-center justify-between border-t border-white/5 mt-auto bg-[#0a0f18]/50">
        <button className="text-slate-500 hover:text-white hover:bg-white/10 p-2 rounded transition-colors" title="Settings">
           <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        </button>
        {isOpen && (
          <button 
            onClick={handleLogoutClick}
            className="text-slate-500 hover:text-red-400 transition-colors text-xs tracking-wide font-medium px-3 py-1.5 rounded hover:bg-red-500/10 flex items-center" 
            title="Log out"
          >
             <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
             Logout
          </button>
        )}
      </div>
      </div>

      {/* User Profile Modal */}
      <UserProfileModal 
        isOpen={isProfileModalOpen} 
        onClose={() => setIsProfileModalOpen(false)} 
      />
    </div>
  );
};

export default WorkspaceSidebar;
