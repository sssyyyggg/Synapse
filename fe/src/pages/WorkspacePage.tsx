import { useState, useEffect } from 'react';
import WorkspaceSidebar from '../widgets/workspace/WorkspaceSidebar';
import WorkspaceTabBar from '../widgets/workspace/WorkspaceTabBar';
import WorkspaceGraphView from '../widgets/workspace/WorkspaceGraphView';
import WorkspaceEditorView from '../widgets/workspace/WorkspaceEditorView';
import RelatedNotesGraphView from '../widgets/workspace/RelatedNotesGraphView';
import LLMInsightsSidebar from '../widgets/workspace/LLMInsightsSidebar';
import { getCategoryNotes, type CategoryNoteResponse } from '../shared/api/category';
import { createNote, getNote, updateNote, deleteNote, type NoteResponse } from '../shared/api/note';
import { useConfirmStore } from '../shared/store/confirmStore';

const WorkspacePage = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('graph');
  const [editorMode, setEditorMode] = useState<'hidden' | 'side' | 'full'>('hidden');
  const [openNoteIds, setOpenNoteIds] = useState<string[]>([]);
  const [relatedNodeState, setRelatedNodeState] = useState<{ id: string, x?: number, y?: number } | null>(null);
  const [flashingNodeId, setFlashingNodeId] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryNoteResponse[]>([]);
  const [openNotesData, setOpenNotesData] = useState<Record<string, NoteResponse>>({});

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const res = await getCategoryNotes();
      if (res.success) {
        setCategories(res.data);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  // Helper to find note title from fetched categories or cached data
  const getNoteTitle = (noteId: string) => {
    if (openNotesData[noteId]) return openNotesData[noteId].title || '새 노트';
    for (const cat of categories) {
      const found = cat.notes.find(n => n.noteId.toString() === noteId);
      if (found) return found.title || '새 노트';
    }
    return 'Loading...';
  };

  const tabs = [
    { id: 'graph', label: 'Graph' },
    ...openNoteIds.map(id => {
      const title = getNoteTitle(id);
      return { id, label: title.length > 10 ? title.substring(0, 10) + '...' : title };
    })
  ];

  const handleTabSelect = (tabId: string) => {
    setActiveTab(tabId);
    if (tabId === 'graph') {
      setEditorMode('hidden');
    } else {
      setEditorMode(editorMode === 'full' ? 'full' : 'side');
    }
  };

  const handleNoteSelect = async (noteId: string) => {
    if (!openNoteIds.includes(noteId)) {
      setOpenNoteIds(prev => [...prev, noteId]);
    }
    handleTabSelect(noteId);

    if (!openNotesData[noteId]) {
      try {
        const res = await getNote(Number(noteId));
        if (res.success) {
          setOpenNotesData(prev => ({ ...prev, [noteId]: res.data }));
        }
      } catch (e) {
        console.error('Failed to fetch note detail', e);
      }
    }
  };

  const handleTabClose = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // 임시 노트(Draft)인 상태에서 탭을 닫으면 메모리에서도 삭제
    const isDraft = openNotesData[tabId] && openNotesData[tabId].noteId < 0;
    if (isDraft) {
      setOpenNotesData(prev => {
        const newData = { ...prev };
        delete newData[tabId];
        return newData;
      });
    }

    setOpenNoteIds(prev => prev.filter(id => id !== tabId));
    if (activeTab === tabId) {
      handleTabSelect('graph');
    }
  };

  const handleToggleEditorFullWidth = () => {
    setEditorMode(prev => prev === 'full' ? 'side' : 'full');
  };

  const handleCloseEditor = () => {
    // 임시 노트(Draft)인 상태에서 '>>' 버튼 등을 눌러 에디터를 닫으면 해당 탭을 완전히 삭제
    if (activeTab !== 'graph') {
      const currentNote = openNotesData[activeTab];
      if (currentNote && currentNote.noteId < 0) {
        setOpenNoteIds(prev => prev.filter(id => id !== activeTab));
        setOpenNotesData(prev => {
          const newData = { ...prev };
          delete newData[activeTab];
          return newData;
        });
        setActiveTab('graph');
      }
    }
    setEditorMode('hidden');
  };

  const currentNote = activeTab !== 'graph' ? openNotesData[activeTab] || null : null;

  const handleSaveNote = async (noteId: number, title: string, content: string) => {
    try {
      if (noteId < 0) {
        // 임시 노트(Draft)인 경우 -> 새 노트 생성 API 호출
        const draftNote = openNotesData[noteId.toString()];
        const res = await createNote({
          title,
          content,
          categoryId: draftNote.categoryId
        });
        
        if (res.success) {
          const newIdStr = res.data.noteId.toString();
          
          setOpenNotesData(prev => {
            const newData = { ...prev };
            delete newData[noteId.toString()];
            newData[newIdStr] = res.data;
            return newData;
          });
          
          setOpenNoteIds(prev => prev.map(id => id === noteId.toString() ? newIdStr : id));
          if (activeTab === noteId.toString()) {
            setActiveTab(newIdStr);
          }
          
          fetchCategories();
          
          setFlashingNodeId(newIdStr);
          setTimeout(() => setFlashingNodeId(null), 1000);
        }
      } else {
        // 기존 노트인 경우 -> 수정 API 호출
        const res = await updateNote(noteId, { title, content });
        if (res.success) {
          setOpenNotesData(prev => ({ ...prev, [noteId]: res.data }));
          fetchCategories(); // Refresh sidebar titles
          
          // Trigger flash effect
          setFlashingNodeId(noteId.toString());
          setTimeout(() => setFlashingNodeId(null), 1000);
        }
      }
    } catch (e) {
      console.error('Failed to save note', e);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      await deleteNote(noteId);
      const strId = noteId.toString();
      setOpenNoteIds(prev => prev.filter(id => id !== strId));
      if (activeTab === strId) handleTabSelect('graph');
      fetchCategories();
    } catch (e) {
      console.error('Failed to delete note', e);
    }
  };

  const handleCreateNoteInCategory = async (categoryId: number | null) => {
    // 백엔드 요청 없이 프론트엔드 단에만 임시 노트를 생성
    const tempId = -Date.now();
    const tempNote: NoteResponse = {
      noteId: tempId,
      title: '',
      content: '',
      categoryId: categoryId,
      visibility: 'PRIVATE',
      isCore: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    setOpenNotesData(prev => ({ ...prev, [tempId.toString()]: tempNote }));
    setOpenNoteIds(prev => [...prev, tempId.toString()]);
    handleTabSelect(tempId.toString());
  };

  return (
    <div className="w-full h-screen flex bg-gradient-to-br from-[#030712] via-[#0f172a] to-[#1e1b4b] text-slate-200 overflow-hidden relative">
      {/* Sidebar */}
      <WorkspaceSidebar
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        categories={categories}
        onNoteSelect={handleNoteSelect}
        onRefresh={fetchCategories}
        onCreateNoteInCategory={handleCreateNoteInCategory}
        onDeleteNote={async (noteId, title) => {
          const confirmed = await useConfirmStore.getState().showConfirm(`'${title}' 노트를 정말 삭제하시겠습니까?`);
          if (confirmed) {
            handleDeleteNote(noteId);
          }
        }}
      />

      {/* Main Area */}
      <div className="flex-1 flex flex-col bg-transparent overflow-hidden relative h-full">
        {/* Tab Bar */}
        <WorkspaceTabBar
          tabs={tabs}
          activeTab={activeTab}
          onTabSelect={handleTabSelect}
          onTabClose={handleTabClose}
        />

        {/* Content Area */}
        <div className="flex-1 bg-transparent overflow-hidden relative h-full w-full">
          {editorMode !== 'full' && (
            <div className="w-full h-full absolute inset-0 z-0">
              {relatedNodeState ? (
                <RelatedNotesGraphView
                  nodeId={relatedNodeState.id}
                  originX={relatedNodeState.x}
                  originY={relatedNodeState.y}
                  onBack={() => setRelatedNodeState(null)}
                />
              ) : (
                <WorkspaceGraphView
                  nodesData={categories.flatMap(cat => cat.notes)}
                  onNoteSelect={handleNoteSelect}
                  onShowRelated={(nodeId, x, y) => setRelatedNodeState({ id: nodeId, x, y })}
                  flashingNodeId={flashingNodeId}
                />
              )}
              {/* Right Sidebar Mockup (Only shows when no full editor is open) */}
              <LLMInsightsSidebar />
            </div>
          )}

          {/* Editor View */}
          <WorkspaceEditorView
            mode={editorMode}
            onToggleFullWidth={handleToggleEditorFullWidth}
            onCloseEditor={handleCloseEditor}
            note={currentNote}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
          />
        </div>

        {/* Floating Action Button (bottom right corner for creating uncategorized notes) */}
        {editorMode !== 'full' && (
          <div className="absolute bottom-8 right-8 z-20 pointer-events-auto">
            <button
              onClick={() => handleCreateNoteInCategory(null)}
              title="새 노트 고안하기"
              className="w-14 h-14 rounded-full bg-blue-600/80 backdrop-blur-md flex items-center justify-center shadow-[0_0_15px_rgba(37,99,235,0.5)] border border-blue-400/50 hover:bg-blue-500 hover:scale-105 transition-all focus:outline-none"
            >
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkspacePage;
