import React from 'react';

import type { FolderNode, Note } from '../../shared/mocks/workspaceData';

interface WorkspaceSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  folders: FolderNode[];
  notes: Note[];
  onNoteSelect: (noteId: string) => void;
}

const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({ isOpen, onToggle, folders, notes, onNoteSelect }) => {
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
      <div className="px-4 py-1.5 bg-[#e5e5e5] text-xs font-semibold text-gray-800 border-y border-gray-300 shadow-sm">
        Notes
      </div>

      {/* Notes List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {folders.map(folder => (
          <div key={folder.id}>
            <div className="flex items-center space-x-2 text-sm text-gray-800 cursor-pointer hover:bg-black/5 px-1 -mx-1 rounded transition-colors" title={folder.name}>
              <div className="w-3.5 h-3.5 bg-gray-300 rounded-sm shrink-0"></div>
              <span className="font-medium text-xs truncate">{folder.name}</span>
            </div>
            
            {/* Child items (notes and subfolders could go here, for now just notes mapping to this folder) */}
            <div className="ml-5 mt-1.5 flex flex-col space-y-1 text-xs text-gray-700">
              {notes.filter(n => n.folderId === folder.id || (folder.children && folder.children.some((c: FolderNode) => c.id === n.folderId))).map(note => (
                 <span 
                   key={note.id} 
                   onClick={() => onNoteSelect(note.id)}
                   className="cursor-pointer hover:text-black py-0.5 truncate flex items-center before:content-['📄'] before:mr-1.5 before:text-[10px]"
                   title={note.title}
                 >
                   {note.title}
                 </span>
              ))}
              
              {/* Optional mapping of hardcoded children if strictly following the mock tree, simplified above for ease of view */}
            </div>
          </div>
        ))}
      </div>

      {/* Footer / Settings Pin */}
      <div className="p-4 flex items-center justify-start border-t border-gray-300 mt-auto">
        <button className="text-gray-600 hover:text-black transition-colors">
           <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
        </button>
      </div>
      </div>
    </div>
  );
};

export default WorkspaceSidebar;
