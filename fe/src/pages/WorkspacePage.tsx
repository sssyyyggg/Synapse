import React, { useState } from 'react';
import WorkspaceSidebar from '../widgets/workspace/WorkspaceSidebar';
import WorkspaceTabBar from '../widgets/workspace/WorkspaceTabBar';
import WorkspaceGraphView from '../widgets/workspace/WorkspaceGraphView';
import WorkspaceEditorView from '../widgets/workspace/WorkspaceEditorView';
import { DUMMY_FOLDERS, DUMMY_NOTES } from '../shared/mocks/workspaceData';

const WorkspacePage = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('graph');
  const [editorMode, setEditorMode] = useState<'hidden' | 'side' | 'full'>('hidden');
  const [openNoteIds, setOpenNoteIds] = useState<string[]>([]);
  
  // Combine Graph tab with dynamically opened note tabs
  const tabs = [
    { id: 'graph', label: 'Graph' },
    ...openNoteIds.map(id => {
      const note = DUMMY_NOTES.find(n => n.id === id);
      return { id, label: note ? note.title.substring(0, 10) + '...' : id };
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

  const handleNoteSelect = (noteId: string) => {
    if (!openNoteIds.includes(noteId)) {
      setOpenNoteIds(prev => [...prev, noteId]);
    }
    handleTabSelect(noteId);
  };

  const handleToggleEditorFullWidth = () => {
    setEditorMode(prev => prev === 'full' ? 'side' : 'full');
  };

  return (
    <div className="w-full h-screen flex bg-space-dark text-gray-900 overflow-hidden">
      {/* Sidebar */}
      <WorkspaceSidebar 
        isOpen={isSidebarOpen} 
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)} 
        folders={DUMMY_FOLDERS}
        notes={DUMMY_NOTES}
        onNoteSelect={handleNoteSelect}
      />

      {/* Main Area */}
      <div className="flex-1 flex flex-col bg-[#e0e0e0] overflow-hidden relative shadow-sm h-full">
        {/* Tab Bar */}
        <WorkspaceTabBar 
          tabs={tabs} 
          activeTab={activeTab} 
          onTabSelect={handleTabSelect} 
        />

        {/* Content Area */}
        <div className="flex-1 flex bg-white overflow-hidden shadow-inner relative h-full">
           {/* Graph View (Hidden when editor is full) */}
           {editorMode !== 'full' && (
             <div className="transition-all duration-300 flex-1 overflow-hidden min-w-[300px] h-full">
               <WorkspaceGraphView onNoteSelect={handleNoteSelect} />
             </div>
           )}

           {/* Editor View */}
           {/* Pass the currently selected note so it can display correct contents */}
           <WorkspaceEditorView 
             mode={editorMode} 
             onToggleFullWidth={handleToggleEditorFullWidth} 
             note={DUMMY_NOTES.find(n => n.id === activeTab)}
           />
        </div>
      </div>
    </div>
  );
};

export default WorkspacePage;
