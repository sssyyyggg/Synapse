import React, { useState, useRef, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import Link from '@tiptap/extension-link';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import './WorkspaceEditorView.css';

import type { Note } from '../../shared/mocks/workspaceData';

interface WorkspaceEditorViewProps {
  mode: 'hidden' | 'side' | 'full';
  onToggleFullWidth: () => void;
  onCloseEditor: () => void;
  note?: Note;
}

const WorkspaceEditorView: React.FC<WorkspaceEditorViewProps> = ({ mode, onToggleFullWidth, onCloseEditor, note }) => {
  const [width, setWidth] = useState(500); // Initial side mode width
  const isResizing = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Markdown,
      Link.configure({ openOnClick: false }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: note?.content || '',
    onUpdate: ({ editor }) => {
      // Mock save logic (Now saves as native markdown instead of HTML)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      console.log('Markdown updated:', (editor.storage as any).markdown.getMarkdown());
    },
  });

  // Sync editor content when current note switches
  useEffect(() => {
    if (editor && note) {
      editor.commands.setContent(note.content, { emitUpdate: false });
    }
  }, [note?.id, editor]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      
      // Calculate new width based on mouse position
      // The Editor is on the right, so its width is the total window width minus the mouse X position.
      const newWidth = window.innerWidth - e.clientX;
      
      // Add generous limits
      if (newWidth > 300 && newWidth < window.innerWidth - 100) {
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

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  const isHidden = mode === 'hidden';
  const isFull = mode === 'full';
  
  // Custom style for dynamic width and slide out animation
  const viewStyle: React.CSSProperties = { 
    width: isFull ? '100%' : `${width}px`,
    transform: isHidden ? 'translateX(100%)' : 'translateX(0)',
    opacity: isHidden ? 0 : 1, // Optional fade
    pointerEvents: isHidden ? 'none' : 'auto'
  };

  return (
    <div 
      className={`absolute right-0 top-0 bottom-0 z-50 h-full bg-white flex shrink-0 border-l border-gray-200 shadow-2xl ${!isResizing.current ? 'transition-all duration-500 ease-out' : 'transition-none'}`}
      style={viewStyle}
    >
      {/* Resizer Handle */}
      {!isFull && (
        <div 
          className="w-2 h-full cursor-col-resize hover:bg-stellar-blue/50 active:bg-stellar-blue absolute left-0 top-0 z-50 transition-colors"
          onMouseDown={(e) => {
            e.preventDefault(); // Prevent text selection
            isResizing.current = true;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none'; // Further prevent text selection globally
          }}
        />
      )}
      
      {/* Main Container relative for resizer absolute positioning */}
      <div className="flex-1 flex flex-col h-full relative overflow-hidden w-full">
      {/* Header Controls */}
      <div className="flex justify-between items-center p-4 border-b border-gray-100 text-gray-400">
        <div className="flex space-x-2">
          {!isFull && (
            <button onClick={onCloseEditor} className="p-1 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors" title="Close Editor">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
            </button>
          )}
          <button onClick={onToggleFullWidth} className="p-1 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors" title={isFull ? 'Collapse Editor' : 'Expand Editor'}>
            {isFull ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
            )}
          </button>
        </div>
        <div>
          <button className="p-1 hover:text-gray-700 hover:bg-gray-100 rounded transition-colors" title="Download">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          </button>
        </div>
      </div>

      {/* Editor Content Area */}
      {note ? (
        <div className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto p-8 lg:p-12">
          <input 
            type="text" 
            defaultValue={note.title} 
            className="w-full text-4xl lg:text-5xl font-bold text-black mb-4 focus:outline-none placeholder-gray-300 bg-transparent"
          />
          
          <div className="text-sm text-gray-500 mb-8 font-medium">
            {note.date}
          </div>
          
          <div className="flex flex-wrap gap-2 mb-8">
            {note.tags.map((tag, idx) => (
              <span key={idx} className="px-2.5 py-1 bg-[#404040] text-gray-100 text-xs rounded flex items-center space-x-1.5 shadow-sm">
                <span>{tag}</span>
                <button className="text-gray-400 hover:text-white focus:outline-none">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </span>
            ))}
          </div>

          <hr className="border-gray-300 mb-8" />

          {/* Markdown Content */}
          <div className="w-full h-full min-h-[500px]">
             <EditorContent editor={editor} />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400">
           노트를 선택해주세요.
        </div>
      )}
     </div>
    </div>
  );
};

export default WorkspaceEditorView;
