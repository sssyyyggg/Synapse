import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../shared/store/authStore';
import { logOut } from '../../shared/api/auth';
import { createCategory, updateCategory, deleteCategory, type CategoryNoteResponse } from '../../shared/api/category';

interface WorkspaceSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  categories: CategoryNoteResponse[];
  onNoteSelect: (noteId: string) => void;
  onRefresh: () => void;
  onCreateNoteInCategory: (categoryId: number | null) => void;
  onDeleteNote: (noteId: number, noteTitle: string) => void;
}

const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({ isOpen, onToggle, categories, onNoteSelect, onRefresh, onCreateNoteInCategory, onDeleteNote }) => {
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

  const folders = [...categories].filter(c => c.categoryId !== null).sort((a, b) => (a.categoryName || '').localeCompare(b.categoryName || ''));
  const uncategorizedCategory = categories.find(c => c.categoryId === null);
  const uncategorizedNotes = uncategorizedCategory ? uncategorizedCategory.notes : [];

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) {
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
        alert('이미 사용 중인 폴더 이름입니다.');
      }
    }
  };

  const handleUpdateCategory = async (categoryId: number) => {
    if (!editName.trim()) {
      setEditingId(null);
      return;
    }
    try {
      await updateCategory(categoryId, { categoryName: editName.trim() });
      setEditingId(null);
      onRefresh();
    } catch (e: any) {
      if (e.errorCode === 'CT02') {
        alert('이미 사용 중인 폴더 이름입니다.');
      }
    }
  };

  const handleDeleteCategory = async (categoryId: number, categoryName: string) => {
    if (window.confirm(`'${categoryName}' 폴더를 정말 삭제하시겠습니까? 안의 노트들은 미분류로 이동됩니다.`)) {
      try {
        await deleteCategory(categoryId);
        onRefresh();
      } catch (e) {
        console.error('Delete failed', e);
      }
    }
  };

  return (
    <div className={`h-full bg-[#a3a3a3] flex flex-col transition-all duration-300 text-black shrink-0 relative ${isOpen ? 'w-64' : 'w-12 border-r border-gray-400'}`}>
      
      {/* Toggle Button for Closed State */}
      <div className={`absolute top-4 left-0 w-12 flex justify-center transition-opacity duration-300 ${isOpen ? 'opacity-0 pointer-events-none' : 'opacity-100 delay-150'}`}>
        <button onClick={onToggle} className="text-gray-700 hover:text-black mt-2 bg-white/20 p-2 rounded w-8 h-8 flex items-center justify-center">
          <svg className="w-5 h-5 ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
        </button>
      </div>

      {/* Main Content container with fixed width to prevent squishing during animation */}
      <div className={`w-64 h-full flex flex-col transition-opacity duration-300 overflow-hidden ${isOpen ? 'opacity-100 delay-100' : 'opacity-0 pointer-events-none'}`}>
        {/* Top Part: User info & Search */}
        <div className="p-4 pt-6 shrink-0">
          <div className="flex items-center justify-between mb-4">
            {/* Profile Circle */}
            <div className="w-10 h-10 rounded-full bg-gray-500 shadow-inner"></div>
            
            <button onClick={onToggle} className="text-gray-600 hover:text-black transition-colors bg-white/20 p-1.5 rounded" title="Collapse Sidebar">
               <svg className="w-5 h-5 pr-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
            </button>
          </div>
          <div className="bg-gray-200/80 rounded px-3 py-1.5 flex items-center">
            <input 
              type="text" 
              placeholder="Search" 
              className="w-full bg-transparent text-sm placeholder-gray-600 focus:outline-none text-black text-center"
            />
          </div>
        </div>

      {/* Notes Header */}
      <div className="px-4 py-1.5 bg-[#e5e5e5] text-xs font-semibold text-gray-800 border-y border-gray-300 shadow-sm flex justify-between items-center">
        <span>Notes</span>
        <button 
          onClick={() => setIsAdding(true)}
          className="hover:text-black hover:bg-gray-300 rounded px-1 transition-colors"
          title="새 폴더 추가"
        >
          ➕
        </button>
      </div>

      {/* Notes List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isAdding && (
          <div className="flex flex-col space-y-1">
            <input 
              autoFocus
              className="text-sm px-2 py-1 border border-gray-400 rounded outline-none w-full"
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
          <div key={category.categoryId} className="group/folder mb-2">
            <div className="flex items-center space-x-2 text-sm text-gray-800 cursor-pointer hover:bg-black/5 px-1 py-0.5 -mx-1 rounded transition-colors group/item" title={category.categoryName || '미분류'}>
              <div className="w-3.5 h-3.5 bg-gray-300 rounded-sm shrink-0 flex items-center justify-center">
                
              </div>
              
              <div className="flex-1 min-w-0">
                {editingId === category.categoryId ? (
                  <input 
                    autoFocus
                    className="text-xs px-1 border border-gray-400 rounded outline-none w-full"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleUpdateCategory(category.categoryId!);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    onBlur={() => setEditingId(null)}
                  />
                ) : (
                  <span className="font-medium text-xs truncate block">
                    {category.categoryName}
                  </span>
                )}
              </div>
              
              {/* Hover Actions */}
              <div className="hidden group-hover/item:flex items-center space-x-1 shrink-0 text-[10px]">
                <button 
                  onClick={(e) => { e.stopPropagation(); onCreateNoteInCategory(category.categoryId); }}
                  className="text-gray-500 hover:text-black hover:bg-gray-300 rounded px-1 transition-colors"
                  title="이 폴더에 새 노트 만들기"
                >
                  📝
                </button>
                {editingId !== category.categoryId && (
                  <>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setEditName(category.categoryName || ''); setEditingId(category.categoryId!); }}
                      className="text-gray-500 hover:text-black hover:bg-gray-300 rounded px-1 transition-colors"
                      title="이름 변경"
                    >
                      ✏️
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteCategory(category.categoryId!, category.categoryName!); }}
                      className="text-gray-500 hover:text-red-600 hover:bg-gray-300 rounded px-1 transition-colors"
                      title="삭제"
                    >
                      🗑️
                    </button>
                  </>
                )}
              </div>
            </div>
            
            <div className="ml-5 mt-1.5 flex flex-col space-y-1 text-xs text-gray-700">
              {category.notes.map(note => (
                <div 
                  key={note.noteId}
                  className="group/note flex items-center justify-between cursor-pointer hover:bg-black/5 px-2 py-0.5 -mx-2 rounded transition-colors"
                  onClick={() => onNoteSelect(note.noteId.toString())}
                >
                  <span className="truncate flex-1 flex items-center before:content-['📄'] before:mr-1.5 before:text-[10px]" title={note.title}>
                    {note.title.length > 15 ? note.title.substring(0, 15) + '...' : note.title}
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); onDeleteNote(note.noteId, note.title); }}
                    className="hidden group-hover/note:flex items-center text-gray-400 hover:text-red-500 hover:bg-black/10 rounded px-1 -mr-1 transition-colors text-xs"
                    title="노트 삭제"
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Uncategorized Notes (rendered at root level without folder wrap) */}
        {uncategorizedNotes.length > 0 && (
          <div className="mt-4 flex flex-col space-y-1 text-xs text-gray-700 border-t border-gray-300 pt-2">
            <span className="text-[10px] text-gray-500 font-semibold mb-1 px-1">미분류 노트</span>
            {uncategorizedNotes.map(note => (
              <div 
                key={note.noteId}
                className="group/note flex items-center justify-between cursor-pointer hover:bg-black/5 px-2 py-1 -mx-2 rounded transition-colors"
                onClick={() => onNoteSelect(note.noteId.toString())}
              >
                <span className="truncate flex-1 flex items-center before:content-['📄'] before:mr-1.5 before:text-[10px]" title={note.title}>
                  {note.title.length > 15 ? note.title.substring(0, 15) + '...' : note.title}
                </span>
                <button 
                  onClick={(e) => { e.stopPropagation(); onDeleteNote(note.noteId, note.title); }}
                  className="hidden group-hover/note:flex items-center text-gray-400 hover:text-red-500 hover:bg-black/10 rounded px-1 -mr-1 transition-colors text-xs"
                  title="노트 삭제"
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer / Settings Pin */}
      <div className="p-4 flex items-center justify-between border-t border-gray-300 mt-auto">
        <button className="text-gray-600 hover:text-black transition-colors" title="설정">
           <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        </button>
        {isOpen && (
          <button 
            onClick={handleLogoutClick}
            className="text-gray-600 hover:text-red-600 transition-colors text-xs font-semibold px-2 py-1 rounded hover:bg-black/5" 
            title="로그아웃"
          >
             로그아웃 🚪
          </button>
        )}
      </div>
      </div>
    </div>
  );
};

export default WorkspaceSidebar;
