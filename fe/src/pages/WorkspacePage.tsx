import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import WorkspaceSidebar from '../widgets/workspace/WorkspaceSidebar';
import WorkspaceTabBar from '../widgets/workspace/WorkspaceTabBar';
import WorkspaceGraphView from '../widgets/workspace/WorkspaceGraphView';
import WorkspaceEditorView from '../widgets/workspace/WorkspaceEditorView';
import RelatedNotesGraphView from '../widgets/workspace/RelatedNotesGraphView';

import { getCategoryNotes } from '../shared/api/category';
import { createNote, getNote, updateNote, deleteNote, type NoteResponse } from '../shared/api/note';
import { getPersonalGraph, connectNotes } from '../shared/api/graph';
import { useConfirmStore } from '../shared/store/confirmStore';
import { useAuthStore } from '../shared/store/authStore';
import { getUserIdFromToken } from '../shared/utils/jwt';
import { useAlertStore } from '../shared/store/alertStore';

const WorkspacePage = () => {
  const queryClient = useQueryClient();
  const token = useAuthStore(state => state.accessToken);
  const userId = getUserIdFromToken(token);
  const showAlert = useAlertStore(state => state.showAlert);

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('graph');
  const [editorMode, setEditorMode] = useState<'hidden' | 'side' | 'full'>('hidden');
  const [openNoteIds, setOpenNoteIds] = useState<string[]>([]);
  const [relatedNodeState, setRelatedNodeState] = useState<{ id: string, x?: number, y?: number } | null>(null);
  const [flashingNodeId, setFlashingNodeId] = useState<string | null>(null);
  const [expandedNotesData, setExpandedNotesData] = useState<{ core?: any, publicNotes?: any[] } | null>(null);

  const [openNotesData, setOpenNotesData] = useState<Record<string, NoteResponse>>({});

  // 1. Fetch Categories via React Query
  const { data: categoryData } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategoryNotes,
  });
  const categories = categoryData?.success ? categoryData.data : [];

  // 2. Fetch Personal Graph via React Query
  const { data: graphData } = useQuery({
    queryKey: ['personalGraph', userId],
    queryFn: () => getPersonalGraph(userId!),
    enabled: !!userId,
  });

  const graphNodes = graphData?.success ? graphData.data.nodes : [];
  const graphEdges = graphData?.success ? graphData.data.edges : [];

  // ------------------------------------------------------------------
  // 💡 [Antigravity 핵심 수정] D3 노드 및 간선 정합성 로직
  // ------------------------------------------------------------------

  const nodesForGraph: { id: string, noteId: string | null, title: string, isCore?: boolean }[] = [];

  // 1. 백엔드 응답(graphNodes)에서 노드 리스트 생성 (noteId 우선순위 적용)
  (graphNodes || []).forEach((gn: any) => {
    if (!gn) return;

    // 💡 [Goal Description 반영] noteId -> nodeId -> id 순으로 ID 확정
    const gId = gn.noteId ?? gn.nodeId ?? gn.id;

    if (gId !== undefined && gId !== null) {
      nodesForGraph.push({
        id: gId.toString(),
        noteId: (gn.noteId ?? gId).toString(),
        title: gn.title || 'Core Node',
        isCore: gn.isCore || false
      });
    }
  });

  // 2. 카테고리 내 노트 중 그래프에 없는 녀석들 추가 (Safety Check)
  (categories || []).flatMap((cat: any) => cat?.notes || []).forEach((note: any) => {
    if (!note) return;
    const nId = note.noteId ?? note.id;
    if (nId === undefined || nId === null) return;

    const exists = nodesForGraph.some(n => n.noteId === nId.toString());
    if (!exists) {
      nodesForGraph.push({
        id: `temp-${nId}`,
        noteId: nId.toString(),
        title: note.title,
        isCore: false
      });
    }
  });

  // 3. 🛡️ [NPE 방어막] 유효한 노드 ID만 가진 선(Edge)만 필터링 (D3 폭발 방지)
  const validNodeIdSet = new Set(nodesForGraph.map(n => n.id));
  const safeEdges = (graphEdges || []).filter((edge: any) => {
    const sourceId = (edge.note1Id ?? edge.source)?.toString();
    const targetId = (edge.note2Id ?? edge.target)?.toString();
    return validNodeIdSet.has(sourceId) && validNodeIdSet.has(targetId);
  });

  // ------------------------------------------------------------------

  const getNoteTitle = (noteId: string) => {
    if (openNotesData[noteId]) return openNotesData[noteId].title || '새 노트';
    for (const cat of categories) {
      const found = cat.notes.find((n: any) => (n.noteId ?? n.id)?.toString() === noteId);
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

  const handleNoteSelect = async (noteIdStr: string) => {
    if (!openNoteIds.includes(noteIdStr)) {
      setOpenNoteIds(prev => [...prev, noteIdStr]);
    }
    handleTabSelect(noteIdStr);

    if (!openNotesData[noteIdStr]) {
      try {
        const res = await getNote(Number(noteIdStr));
        if (res.success) {
          setOpenNotesData(prev => ({ ...prev, [noteIdStr]: res.data }));
        }
      } catch (e) {
        console.error('Failed to fetch note detail', e);
      }
    }
  };

  const handleTabClose = (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const isDraft = openNotesData[tabId] && openNotesData[tabId].noteId < 0;
    if (isDraft) {
      setOpenNotesData(prev => {
        const newData = { ...prev };
        delete newData[tabId];
        return newData;
      });
    }
    setOpenNoteIds(prev => prev.filter(id => id !== tabId));
    if (activeTab === tabId) handleTabSelect('graph');
  };

  const handleToggleEditorFullWidth = () => setEditorMode(prev => prev === 'full' ? 'side' : 'full');

  const handleCloseEditor = () => {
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

  const createNoteMutation = useMutation({
    mutationFn: createNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const updateNoteMutation = useMutation({
    mutationFn: (variables: { noteId: number, title: string, content: string }) =>
      updateNote(variables.noteId, { title: variables.title, content: variables.content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const deleteNoteMutation = useMutation({
    mutationFn: deleteNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const handleSaveNote = async (noteId: number, title: string, content: string) => {
    try {
      if (noteId < 0) {
        const draftNote = openNotesData[noteId.toString()];
        const res = await createNoteMutation.mutateAsync({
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
          if (activeTab === noteId.toString()) setActiveTab(newIdStr);
          setFlashingNodeId(newIdStr);
          setTimeout(() => setFlashingNodeId(null), 1000);
        }
      } else {
        const res = await updateNoteMutation.mutateAsync({ noteId, title, content });
        if (res.success) {
          setOpenNotesData(prev => ({ ...prev, [noteId]: res.data }));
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
      await deleteNoteMutation.mutateAsync(noteId);
      const strId = noteId.toString();
      setOpenNoteIds(prev => prev.filter(id => id !== strId));
      if (activeTab === strId) handleTabSelect('graph');
    } catch (e) {
      console.error('Failed to delete note', e);
    }
  };

  const handleCreateNoteInCategory = async (categoryId: number | null) => {
    const tempId = -Date.now();
    const tempNote: NoteResponse = {
      noteId: tempId, title: '', content: '', categoryId, visibility: 'PRIVATE',
      isCore: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    setOpenNotesData(prev => ({ ...prev, [tempId.toString()]: tempNote }));
    setOpenNoteIds(prev => [...prev, tempId.toString()]);
    handleTabSelect(tempId.toString());
  };

  const manualConnectMutation = useMutation({
    mutationFn: (variables: { source: number, target: number }) =>
      connectNotes(userId!, {
        noteId1: variables.source,
        noteId2: variables.target,
        type: 'CONNECT'
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
      showAlert('노트가 수동으로 연결되었습니다.', 'success');
    },
    onError: () => showAlert('노트 연결에 실패했습니다.', 'error')
  });

  const handleManualConnect = (selectedNodeIds: string[]) => {
    if (!userId || selectedNodeIds.length < 2) {
      showAlert('연결할 2개 이상의 노트를 선택해주세요.', 'error');
      return;
    }
    const source = Number(selectedNodeIds[0]);
    for (let i = 1; i < selectedNodeIds.length; i++) {
      const target = Number(selectedNodeIds[i]);
      if (!isNaN(source) && !isNaN(target)) manualConnectMutation.mutate({ source, target });
    }
  };

  const handleLLMComplete = async (prompt: string, answer: string, sourceNodeIds: string[]) => {
    try {
      const res = await createNoteMutation.mutateAsync({
        title: prompt.length > 50 ? prompt.substring(0, 50) + '...' : prompt,
        content: answer, categoryId: null
      });
      if (res.success) {
        const newNoteIdStr = res.data.noteId.toString();
        showAlert('AI 답변을 바탕으로 새 노트가 생성되었습니다.', 'success');
        if (sourceNodeIds.length > 0 && userId) {
          sourceNodeIds.forEach(sourceIdStr => {
            const source = Number(sourceIdStr);
            const target = Number(newNoteIdStr);
            if (!isNaN(source) && !isNaN(target)) manualConnectMutation.mutate({ source, target });
          });
        }
      }
    } catch (e) {
      console.error('Failed to create note from LLM response', e);
      showAlert('AI 답변 기반 노트 생성에 실패했습니다.', 'error');
    }
  };

  const sidebarCategories = relatedNodeState && expandedNotesData
    ? [
      { categoryId: -1, categoryName: 'Core Note', notes: expandedNotesData.core ? [expandedNotesData.core] : [] },
      { categoryId: -2, categoryName: 'Discovered Notes', notes: expandedNotesData.publicNotes || [] }
    ]
    : categories;

  return (
    <div className="w-full h-screen flex bg-gradient-to-br from-[#030712] via-[#0f172a] to-[#1e1b4b] text-slate-200 overflow-hidden relative">
      <WorkspaceSidebar
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        categories={sidebarCategories as any}
        isExpandedView={!!relatedNodeState}
        onNoteSelect={handleNoteSelect}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: ['categories'] })}
        onCreateNoteInCategory={handleCreateNoteInCategory}
        onDeleteNote={async (noteId, title) => {
          const confirmed = await useConfirmStore.getState().showConfirm(`'${title}' 노트를 정말 삭제하시겠습니까?`);
          if (confirmed) handleDeleteNote(noteId);
        }}
      />

      <div className="flex-1 flex flex-col bg-transparent overflow-hidden relative h-full">
        <WorkspaceTabBar tabs={tabs} activeTab={activeTab} onTabSelect={handleTabSelect} onTabClose={handleTabClose} />

        <div className="flex-1 bg-transparent overflow-hidden relative h-full w-full">
          {editorMode !== 'full' && (
            <div className="w-full h-full absolute inset-0 z-0">
              {relatedNodeState ? (
                <RelatedNotesGraphView
                  nodeId={relatedNodeState.id} originX={relatedNodeState.x} originY={relatedNodeState.y}
                  onBack={() => { setRelatedNodeState(null); setExpandedNotesData(null); }}
                  onDataLoaded={(core, publicNotes) => setExpandedNotesData({ core, publicNotes })}
                  onNoteSelect={handleNoteSelect}
                />
              ) : (
                <WorkspaceGraphView
                  nodesData={nodesForGraph}
                  edgesData={safeEdges} // 💡 필터링된 안전한 간선 데이터 전달
                  onNoteSelect={handleNoteSelect}
                  onShowRelated={(nodeId, x, y) => setRelatedNodeState({ id: nodeId, x, y })}
                  flashingNodeId={flashingNodeId}
                  onManualConnect={handleManualConnect}
                  onLLMComplete={handleLLMComplete}
                />
              )}
            </div>
          )}

          <WorkspaceEditorView
            mode={editorMode} onToggleFullWidth={handleToggleEditorFullWidth} onCloseEditor={handleCloseEditor}
            note={currentNote} onSaveNote={handleSaveNote} onDeleteNote={handleDeleteNote}
          />
        </div>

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