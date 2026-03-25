import React, { useState, useRef, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from 'tiptap-markdown';
import Link from '@tiptap/extension-link';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import './WorkspaceEditorView.css';
import Placeholder from '@tiptap/extension-placeholder';
import { useConfirmStore } from '../../shared/store/confirmStore';

import type { NoteResponse } from '../../shared/api/note';

interface WorkspaceEditorViewProps {
  mode: 'hidden' | 'side' | 'full';
  onToggleFullWidth: () => void;
  onCloseEditor: () => void;
  note?: NoteResponse | null;
  onSaveNote: (noteId: number, title: string, content: string) => void;
  onDeleteNote?: (noteId: number) => void;
}

const WorkspaceEditorView: React.FC<WorkspaceEditorViewProps> = ({ mode, onToggleFullWidth, onCloseEditor, note, onSaveNote, onDeleteNote }) => {
  const [width, setWidth] = useState(500); // Initial side mode width
  const isResizing = useRef(false);

  // Local state for auto-save
  const [localTitle, setLocalTitle] = useState('');
  const [localContent, setLocalContent] = useState('');

  const editor = useEditor({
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
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const markdown = (editor.storage as any).markdown.getMarkdown();
      setLocalContent(markdown);
    },
  });

  // Sync editor and local state when current note switches
  useEffect(() => {
    if (note) {
      setLocalTitle(note.title);
      setLocalContent(note.content);
      if (editor && editor.getText() !== note.content && !editor.isFocused) {
        editor.commands.setContent(note.content, { emitUpdate: false });
      }
    }
  }, [note?.noteId, editor]);

  // Check for unsaved changes
  const hasChanges = note ? (localTitle !== note.title || localContent !== note.content) : false;


  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const newWidth = window.innerWidth - e.clientX;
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

  const viewStyle: React.CSSProperties = {
    width: isFull ? '100%' : `${width}px`,
    transform: isHidden ? 'translateX(100%)' : 'translateX(0)',
    opacity: isHidden ? 0 : 1,
    pointerEvents: isHidden ? 'none' : 'auto'
  };

  const handleClose = async () => {
    if (hasChanges) {
      const confirmed = await useConfirmStore.getState().showConfirm(
        "저장되지 않은 변경 사항이 있습니다. \n정말 에디터를 닫으시겠습니까?"
      );
      if (!confirmed) return;
    }
    onCloseEditor();
  };

  return (
    <div
      className={`absolute right-0 top-0 bottom-0 z-50 h-full bg-[#0d121f]/95 backdrop-blur-md flex shrink-0 border-l border-white/10 shadow-2xl ${!isResizing.current ? 'transition-all duration-500 ease-out' : 'transition-none'}`}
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
            {hasChanges && note && (
              <button
                onClick={() => onSaveNote(note.noteId, localTitle, localContent)}
                className="px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/40 text-blue-400 border border-blue-500/50 rounded shadow-[0_0_15px_rgba(59,130,246,0.2)] transition-all text-xs font-semibold flex items-center"
                title="Save Changes"
              >
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                저장하기
              </button>
            )}
            {onDeleteNote && note && (
              <button
                onClick={async () => {
                  const confirmed = await useConfirmStore.getState().showConfirm("이 노트를 삭제하시겠습니까?");
                  if (confirmed) {
                    onDeleteNote(note.noteId);
                  }
                }}
                className="p-1.5 hover:text-red-400 hover:bg-white/10 rounded transition-colors"
                title="Delete Note"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            )}
          </div>
        </div>

        {/* Editor Content Area */}
        {note ? (
          <div className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto p-8 lg:p-12 custom-scrollbar">
            <input
              type="text"
              value={localTitle}
              onChange={(e) => setLocalTitle(e.target.value)}
              className="w-full text-4xl lg:text-5xl font-bold text-slate-100 mb-4 focus:outline-none placeholder-slate-700 bg-transparent tracking-tight"
              placeholder="제목 없는 문서"
            />

            <div className="text-sm text-slate-500 mb-8 font-light">
              최근 수정: {new Date(note.updatedAt).toLocaleString()}
            </div>

            <hr className="border-white/10 mb-8" />

            {/* Markdown Content */}
            <div className="w-full h-full min-h-[500px]">
              <EditorContent editor={editor} />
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
