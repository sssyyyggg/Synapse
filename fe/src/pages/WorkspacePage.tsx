import { useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import WorkspaceSidebar from '../widgets/workspace/WorkspaceSidebar';
import WorkspaceTabBar from '../widgets/workspace/WorkspaceTabBar';
import WorkspaceGraphView from '../widgets/workspace/WorkspaceGraphView';
import WorkspaceEditorView from '../widgets/workspace/WorkspaceEditorView';
import RelatedNotesGraphView from '../widgets/workspace/RelatedNotesGraphView';
import GlobalSearchBar from '../widgets/workspace/GlobalSearchBar';
import LLMBottomPanel from '../widgets/workspace/LLMBottomPanel';
import BigBangTransition from '../shared/components/BigBangTransition';

import { getCategoryNotes } from '../shared/api/category';
import { createNote, getNote, updateNote, deleteNote, deleteNotes, updateNoteVisibility, updateNoteCategory, appendPublicNote, type NoteResponse } from '../shared/api/note';
import { getPersonalGraph, connectNotes, disconnectNotes } from '../shared/api/graph';
import { useConfirmStore } from '../shared/store/confirmStore';
import { useAuthStore } from '../shared/store/authStore';
import { getUserIdFromToken } from '../shared/utils/jwt';
import { useAlertStore } from '../shared/store/alertStore';
import { type NotesAnswerResult } from '../shared/api/llm';

const WorkspacePage = () => {
  const queryClient = useQueryClient();
  const token = useAuthStore(state => state.accessToken);
  const userId = getUserIdFromToken(token);
  const showAlert = useAlertStore(state => state.showAlert);
  const categoryQueryKey = ['categories', userId];

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('graph');
  const [editorMode, setEditorMode] = useState<'hidden' | 'side' | 'full'>('hidden');
  const [openNoteIds, setOpenNoteIds] = useState<string[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showOrbitMenu, setShowOrbitMenu] = useState(false);
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [multiSelectedNodeIds, setMultiSelectedNodeIds] = useState<string[]>([]);
  const [relatedNodeState, setRelatedNodeState] = useState<{ id: string, x?: number, y?: number, prefetchedData?: any } | null>(null);
  
  // 💡 [최적화] 전역 빅뱅 상태 (페이지 전환 중에도 애니메이션 완주를 위해 상위로 이동)
  const [bigBangState, setBigBangState] = useState<{
    phase: 'hidden' | 'gathering' | 'exploding' | 'scattering',
    x?: number,
    y?: number,
    localX?: number,
    localY?: number,
    nodeId?: string,
    prefetchedData?: any
  }>({ phase: 'hidden' });
  const [expandedNodes, setExpandedNodes] = useState<{ core: any, others: any[] } | null>(null);
  const [focusEvent, setFocusEvent] = useState<{ id: string, timestamp: number } | null>(null);
  const [isSendingLLM, setIsSendingLLM] = useState(false);
  const noteDetailRequestSeqRef = useRef(0);
  const latestNoteDetailRequestRef = useRef<Record<string, number>>({});
  const isRelatedGraphMode = !!relatedNodeState;

  const [openNotesData, setOpenNotesData] = useState<Record<string, NoteResponse>>({});
  const [originalNotesData, setOriginalNotesData] = useState<Record<string, NoteResponse>>({});

  // 1. Fetch Categories via React Query
  const { data: categoryData } = useQuery({
    queryKey: categoryQueryKey,
    queryFn: getCategoryNotes,
    enabled: !!userId,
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

  // Helper to find note visibility from fetched categories or cached data
  const getNoteVisibility = (noteId: string): 'PUBLIC' | 'PRIVATE' => {
    // 1순위: openNotesData (에디터 열려있을 때의 최신 상태 우선)
    if (noteId in openNotesData) return (openNotesData[noteId].visibility as 'PUBLIC' | 'PRIVATE') || 'PRIVATE';

    // 2순위: categories 캐시 (단일 진실 공급원 fallback)
    for (const cat of categories) {
      const found = cat.notes.find((n: any) => n.noteId.toString() === noteId);
      if (found?.visibility) return found.visibility as 'PUBLIC' | 'PRIVATE';
    }

    return 'PRIVATE';
  };

  // Helper to find note title from fetched categories or cached data
  const getNoteTitle = (noteId: string): string => {
    if (openNotesData[noteId]) return openNotesData[noteId].title || '새 노트';
    const targetId = Number(noteId);
    for (const cat of categories) {
      const found = cat.notes.find((n: any) => Number(n.noteId) === targetId);
      if (found) return found.title || '새 노트';
    }
    return 'Loading...';
  };

  const getNoteCategoryId = (noteId: string): number | null => {
    const targetId = Number(noteId);
    // Search in original categories source
    for (const cat of categories) {
      if (cat.notes.some((n: any) => Number(n.noteId) === targetId)) {
        return cat.categoryId;
      }
    }
    return null;
  };


  // 💡 사이드바를 동적으로 재구성합니다.
  const sidebarCategories: any[] = useMemo(() => {
    // 1. 확장 뷰(Expand) 모드일 때 (연관 연구원 노트 등)
    if (relatedNodeState && expandedNodes) {
      return [
        {
          categoryId: -1,
          categoryName: '핵심 케어 노트',
          notes: expandedNodes.core ? [{
            noteId: expandedNodes.core.noteId,
            title: expandedNodes.core.title,
            visibility: 'PUBLIC' as const,
            categoryId: -1,
            authorName: '나'
          }] : []
        },
        {
          categoryId: -2,
          categoryName: '연관 연구원 노트',
          notes: expandedNodes.others.map(n => ({
            noteId: n.noteId,
            title: n.title,
            visibility: 'PUBLIC' as const,
            categoryId: -2,
            authorName: n.authorId ? `연구원 ${n.authorId}` : '알 수 없음'
          }))
        }
      ];
    }

    // 💡 [추약] 카테고리 ID 비교를 위한 안전한 함수
    const isSameCategory = (id1: any, id2: any) => {
      // 숫자/문자열 상관없이 비교, 둘 다 null/undefined 면 같음으로 처리
      if (id1 === id2) return true;
      const norm1 = (id1 === null || id1 === undefined) ? null : Number(id1);
      const norm2 = (id2 === null || id2 === undefined) ? null : Number(id2);
      
      // Number(null)은 0이므로, 실제 null인 경우와 0인 경우를 엄격히 분리하여 비교
      const isActuallyNull1 = (id1 === null || id1 === undefined);
      const isActuallyNull2 = (id2 === null || id2 === undefined);
      
      if (isActuallyNull1 || isActuallyNull2) return isActuallyNull1 === isActuallyNull2;
      return norm1 === norm2;
    };

    // 2. 일반 워크스페이스 모드: 드래프트(openNotesData)의 카테고리 설정에 따라 실시간 위치를 반영합니다.
    const allDraftNotes = Object.values(openNotesData);
    const serverCategories = categories;

    // 서버 카테고리들에 속한 노트들을 매핑하고 드래프트와 병합
    const mappedCategories = serverCategories.map((cat: any) => {
      const catId = cat.categoryId;
      
      const draftNotesInThisCat = allDraftNotes.filter(n => isSameCategory(n.categoryId, catId));
      const serverNotesStillInThisCat = cat.notes.filter((sn: any) => {
        const draftId = sn.noteId.toString();
        const draft = openNotesData[draftId];
        // 드래프트에 없거나, 드래프트상 수동으로 지정된 카테고리가 현재 이 폴더와 같은 경우 유지
        return !draft || isSameCategory(draft.categoryId, catId);
      });

      const mergedNotesMap = new Map();
      serverNotesStillInThisCat.forEach((n: any) => mergedNotesMap.set(n.noteId, { ...n, visibility: getNoteVisibility(n.noteId.toString()) }));
      draftNotesInThisCat.forEach((n: any) => mergedNotesMap.set(n.noteId, { ...n }));

      return {
        ...cat,
        notes: Array.from(mergedNotesMap.values()).map(n => ({
          ...n,
          title: getNoteTitle(n.noteId.toString())
        }))
      };
    });

    // 만약 서버 데이터에 'null'(미분류) 폴더가 아예 없는 경우 가상 추가
    const hasUncategorizedInServer = serverCategories.some((c: any) => c.categoryId === null);
    const draftUncategorizedNotes = allDraftNotes.filter(n => isSameCategory(n.categoryId, null));
    
    if (!hasUncategorizedInServer && draftUncategorizedNotes.length > 0) {
      const mergedUncategorizedMap = new Map();
      draftUncategorizedNotes.forEach((n: any) => mergedUncategorizedMap.set(n.noteId, { ...n, title: getNoteTitle(n.noteId.toString()) }));
      
      mappedCategories.push({
        categoryId: null,
        categoryName: '미분류',
        notes: Array.from(mergedUncategorizedMap.values())
      });
    }

    return mappedCategories;
  }, [relatedNodeState, expandedNodes, categories, openNotesData]);

  // Prepare nodes for GraphView using backend note IDs as stable graph IDs.
  // 💡 [개선] nodesForGraph를 useMemo로 관리하여 데이터 일관성을 확보하고 불필요한 재생성을 방지합니다.
  const nodesForGraph = useMemo(() => {
    const nodes: { id: string, noteId: string | null, title: string, isCore?: boolean, clusterId?: number | null, visibility?: string }[] = [];

    // 1. 서버에서 가져온 공식 그래프 노드 추가
    graphNodes.forEach((gn: any) => {
      nodes.push({
        id: gn.noteId.toString(),
        noteId: gn.noteId.toString(),
        title: gn.title || 'Core Node',
        isCore: gn.isCore || false,
        clusterId: gn.clusterId,
        visibility: gn.isCore ? 'PUBLIC' : getNoteVisibility(gn.noteId.toString())
      });
    });

    // 2. 서버 데이터에 아직 반영되지 않은 드래프트/카테고리 노드 보완 (저장 직후 대응)
    sidebarCategories.flatMap((cat: any) => cat.notes).forEach((note: any) => {
      // 저장되지 않은 임시 노트(음수 ID)는 그래프 렌더링 대상에서 제외
      if (note.noteId < 0) return;

      const exists = nodes.some(n => n.noteId === note.noteId.toString());
      if (!exists) {
        nodes.push({
          id: `temp-${note.noteId}`, // D3 unlinked node용 임시 ID
          noteId: note.noteId.toString(),
          title: note.title,
          isCore: false,
          clusterId: null,
          visibility: note.visibility
        });
      }
    });

    return nodes;
  }, [graphNodes, sidebarCategories]);




  const tabs = [
    { id: 'graph', label: 'Graph' },
    ...openNoteIds.map(id => {
      const title = getNoteTitle(id);
      return { id, label: title.length > 10 ? title.substring(0, 10) + '...' : title };
    })
  ];

  const closeRelatedGraph = () => {
    setRelatedNodeState(null);
    setExpandedNodes(null);
    setSelectedNodeId(null);
    setMultiSelectedNodeIds([]);
  };

  const handleTabSelect = (tabId: string) => {
    setActiveTab(tabId);
    if (tabId === 'graph') {
      setEditorMode('hidden');
    } else {
      setEditorMode(editorMode === 'full' ? 'full' : 'side');
    }
  };

  const handleShowRelatedGraph = (nodeId: string, x?: number, y?: number, prefetchedData?: any) => {
    setActiveTab('graph');
    setEditorMode('hidden');
    setShowOrbitMenu(false);
    setRelatedNodeState({ id: nodeId, x, y, prefetchedData });
  };

  const LOADING_NOTE_CONTENT = ''; 
  // 💡 [수정] 빈 문자열로 로딩하여 깜빡임 제거

  const handleNoteOpen = async (noteIdStr: string, title?: string, explicitCategoryId?: number | null) => {
    const cachedNote = openNotesData[noteIdStr];

    // 💡 [추가] 이미 에디터에 열려 있더라도 카테고리 정보가 어긋나 있다면 즉시 교정하여 사이드바 정렬을 올바르게 맞춥니다.
    const isSameCategoryInDraft = (draftCat: any, targetCat: any) => {
      if (draftCat === targetCat) return true;
      const n1 = (draftCat === null || draftCat === undefined) ? null : Number(draftCat);
      const n2 = (targetCat === null || targetCat === undefined) ? null : Number(targetCat);
      return n1 === n2;
    };

    if (cachedNote && explicitCategoryId !== undefined && !isSameCategoryInDraft(cachedNote.categoryId, explicitCategoryId)) {
      setOpenNotesData(prev => ({
        ...prev,
        [noteIdStr]: { ...prev[noteIdStr], categoryId: explicitCategoryId }
      }));
    }

    if (!openNoteIds.includes(noteIdStr)) {
      setOpenNoteIds(prev => [...prev, noteIdStr]);
    }
    // 전환: 에디터를 열면 해당 탭을 활성 상태로 만듦
    setActiveTab(noteIdStr);

    // 만약 제목 정보가 있다면, API 로딩 전이라도 탭 바와 에디터에 즉시 표시되도록 임시 데이터 주입
    if (title && !openNotesData[noteIdStr]) {
      // 💡 확장 그래프 모드인 경우 authorId를 찾아서 함께 주입 (읽기 전용 모드 조기 적용을 위해)
      let placeholderAuthorId: number | undefined = undefined;
      if (expandedNodes) {
        const foundNode = [expandedNodes.core, ...expandedNodes.others].find(n => n?.noteId.toString() === noteIdStr);
        if (foundNode) placeholderAuthorId = foundNode.authorId;
      }

      const placeholderNote: NoteResponse = {
        noteId: Number(noteIdStr),
        title: title,
        content: LOADING_NOTE_CONTENT,
        categoryId: explicitCategoryId !== undefined ? explicitCategoryId : getNoteCategoryId(noteIdStr),
        visibility: getNoteVisibility(noteIdStr),
        isCore: false,
        authorId: placeholderAuthorId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setOpenNotesData(prev => ({ ...prev, [noteIdStr]: placeholderNote }));
    }

    handleTabSelect(noteIdStr);

    if (!cachedNote || cachedNote.content === LOADING_NOTE_CONTENT) {
      const requestId = ++noteDetailRequestSeqRef.current;
      latestNoteDetailRequestRef.current[noteIdStr] = requestId;

      try {
        const res = await getNote(Number(noteIdStr));
        if (res.success && latestNoteDetailRequestRef.current[noteIdStr] === requestId) {
          // 💡 [수정] 서버 데이터에서 카테고리 정보가 누락된 경우, 현재 에디터가 알고 있는 정보를 보존하거나 보완합니다.
          const finalNoteData = { ...res.data };
          if (finalNoteData.categoryId === undefined || finalNoteData.categoryId === null) {
            // 만약 서버에서 null을 줬지만, 사실 우리가 이 노트의 카테고리를 이미 알고 있다면 (사이드바 정보 등)
            const backupId = getNoteCategoryId(noteIdStr);
            if (backupId !== null) finalNoteData.categoryId = backupId;
          }

          setOpenNotesData(prev => ({ ...prev, [noteIdStr]: finalNoteData }));
          setOriginalNotesData(prev => ({ ...prev, [noteIdStr]: finalNoteData }));
        }
      } catch (e: any) {
        console.error('Failed to fetch note detail', e);

        // Handle unauthorized or not found as non-loading states
        const errorMsg = e?.message || '노트 정보를 불러오지 못했습니다.';
        showAlert(errorMsg, 'error');

        // IF it was a placeholder note (from related graph), remove it from tabs to avoid stuck state
        if (cachedNote?.content === LOADING_NOTE_CONTENT || !cachedNote) {
          setOpenNoteIds(prev => prev.filter(id => id !== noteIdStr));
          setOpenNotesData(prev => {
            const next = { ...prev };
            delete next[noteIdStr];
            return next;
          });
          if (activeTab === noteIdStr) {
            handleTabSelect('graph');
          }
        }
      }
    }
  };

  const handleNoteSelect = async (noteIdStr: string, title?: string, options: { isCtrl?: boolean, shouldFocusGraph?: boolean, shouldOpenEditor?: boolean, categoryId?: number | null } | boolean = {}) => {
    setFocusEvent({ id: noteIdStr, timestamp: Date.now() });

    // Normalize options
    const optObj = typeof options === 'boolean' ? { isCtrl: options, shouldFocusGraph: true, shouldOpenEditor: false, categoryId: undefined } : options;
    const isCtrl = optObj.isCtrl ?? false;
    const shouldFocus = optObj.shouldFocusGraph ?? true;
    const shouldOpen = optObj.shouldOpenEditor ?? (typeof options === 'boolean' ? false : true);
    const categoryId = optObj.categoryId;

    if (isMultiSelectMode || isCtrl) {
      setMultiSelectedNodeIds(prev => {
        if (prev.includes(noteIdStr)) {
          return prev.filter(id => id !== noteIdStr);
        } else {
          return [...prev, noteIdStr];
        }
      });
      return;
    }

    if (shouldFocus) {
      setSelectedNodeId(noteIdStr);
      setShowOrbitMenu(!shouldOpen); // 에디터가 열릴 때(사이드바/검색)는 궤도 메뉴 숨김
      setMultiSelectedNodeIds([noteIdStr]); // 단일 선택 시에도 하이라이트를 위해 리스트 업데이트
    } else {
      // 💡 검색창 등에서 선택한 경우 기존 궤도 메뉴가 남지 않도록 선택 해제
      setSelectedNodeId(null);
      setMultiSelectedNodeIds([]);
    }

    // Only attempt to open the editor if explicitly requested
    if (shouldOpen) {
      await handleNoteOpen(noteIdStr, title, categoryId);
    }
  };

  const handleTabClose = async (tabId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    const current = openNotesData[tabId];
    const original = originalNotesData[tabId];

    // Check for differences or if it's a new unsaved note
    const hasChanges = current && original && (current.title !== original.title || current.content !== original.content || current.categoryId !== original.categoryId);
    const isNewDraft = current && current.noteId < 0;

    // 다른 사람의 노트(Read-only)인 경우 확인창 생략
    const isReadOnly = original ? (original.authorId !== undefined && original.authorId !== null && original.authorId !== userId) : false;

    // 내용이 있는 새 노트인지 체크
    const isNewDraftWithContent = isNewDraft && (current.title.trim() !== '' || current.content.trim() !== '');

    if (!isReadOnly && (hasChanges || isNewDraftWithContent)) {
      const confirmed = await useConfirmStore.getState().showConfirm(
        "저장되지 않은 변경 사항이 있습니다. \n정말 이 탭을 닫으시겠습니까?"
      );
      if (!confirmed) return;
    }

    // 💡 [메모리 누수 최적화] 탭을 닫으면 메모리에서도 확실하게 삭제 (Draft 여부 무관)
    setOpenNotesData(prev => {
      const newData = { ...prev };
      delete newData[tabId];
      return newData;
    });
    setOriginalNotesData(prev => {
      const newData = { ...prev };
      delete newData[tabId];
      return newData;
    });

    setOpenNoteIds(prev => prev.filter(id => id !== tabId));
    if (activeTab === tabId) {
      handleTabSelect('graph');
    }
  };

  const handleToggleEditorFullWidth = () => {
    setEditorMode(prev => prev === 'full' ? 'side' : 'full');
  };

  const handleCloseEditor = () => {
    if (activeTab !== 'graph') {
      const tabId = activeTab;

      // 1. 💡 [메모리 누수 최적화] 탭을 닫으면 메모리에서도 확실하게 삭제 (Draft 여부 무관)
      setOpenNotesData(prev => {
        const newData = { ...prev };
        delete newData[tabId];
        return newData;
      });
      setOriginalNotesData(prev => {
        const newData = { ...prev };
        delete newData[tabId];
        return newData;
      });

      // 2. 탭 목록에서 제거
      setOpenNoteIds(prev => prev.filter(id => id !== tabId));

      // 3. 그래프 뷰로 전환
      handleTabSelect('graph');
    }

    // 4. 에디터 숨기기
    setEditorMode('hidden');
  };


  const handleAppendComplete = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: categoryQueryKey }),
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] }),
    ]);
  };

  const handleUpdateDraft = (noteId: number, title: string, content: string, categoryId?: number | null, visibility?: 'PUBLIC' | 'PRIVATE') => {
    const idStr = noteId.toString();
    setOpenNotesData(prev => {
      const current = prev[idStr];
      if (!current) return prev;

      // 💡 [수정] 기존 데이터와 병합하여 카테고리 등 메타데이터 유실 방지
      const updatedNote = { ...current, title, content };
      
      if (categoryId !== undefined) updatedNote.categoryId = categoryId;
      if (visibility !== undefined) updatedNote.visibility = visibility;

      if (
        current.title === updatedNote.title &&
        current.content === updatedNote.content &&
        current.categoryId === updatedNote.categoryId &&
        current.visibility === updatedNote.visibility
      ) {
        return prev;
      }

      return { ...prev, [idStr]: updatedNote };
    });
  };

  // Mutations for Notes -> Smartly invalidates cache
  const createNoteMutation = useMutation({
    mutationFn: createNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const updateNoteMutation = useMutation({
    mutationFn: (variables: { noteId: number, title: string, content: string }) =>
      updateNote(variables.noteId, { title: variables.title, content: variables.content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const deleteNoteMutation = useMutation({
    mutationFn: deleteNote,
    onMutate: async (deletedNoteId) => {
      await queryClient.cancelQueries({ queryKey: ['personalGraph', userId] });
      await queryClient.cancelQueries({ queryKey: categoryQueryKey });

      const previousGraph = queryClient.getQueryData(['personalGraph', userId]);
      const previousCategories = queryClient.getQueryData(categoryQueryKey);

      queryClient.setQueryData(['personalGraph', userId], (old: any) => {
        if (!old || !old.data) return old;
        return {
          ...old,
          data: {
            ...old.data,
            nodes: old.data.nodes.filter((n: any) => n.noteId !== deletedNoteId),
            edges: old.data.edges.filter((e: any) => e.sourceNoteId !== deletedNoteId && e.targetNoteId !== deletedNoteId)
          }
        };
      });

      queryClient.setQueryData(categoryQueryKey, (old: any) => {
        if (!old || !old.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((cat: any) => ({
            ...cat,
            notes: cat.notes.filter((n: any) => n.noteId !== deletedNoteId)
          }))
        };
      });

      return { previousGraph, previousCategories };
    },
    onError: (_err, _deletedNoteId, context) => {
      if (context?.previousGraph) {
        queryClient.setQueryData(['personalGraph', userId], context.previousGraph);
      }
      if (context?.previousCategories) {
        queryClient.setQueryData(categoryQueryKey, context.previousCategories);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const updateNoteVisibilityMutation = useMutation({
    mutationFn: (variables: { noteId: number, visibility: 'PUBLIC' | 'PRIVATE' }) =>
      updateNoteVisibility(variables.noteId, { visibility: variables.visibility }),
    onMutate: async (variables) => {
      const strId = variables.noteId.toString();

      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: categoryQueryKey });
      await queryClient.cancelQueries({ queryKey: ['personalGraph', userId] });

      const prevCategories = queryClient.getQueryData(categoryQueryKey);
      const prevGraph = queryClient.getQueryData(['personalGraph', userId]);

      // Optimistically update categories
      queryClient.setQueryData(categoryQueryKey, (old: any) => {
        if (!old || !old.data || !Array.isArray(old.data)) return old;
        return {
          ...old,
          data: old.data.map((cat: any) => ({
            ...cat,
            notes: cat.notes.map((n: any) =>
              n.noteId === variables.noteId ? { ...n, visibility: variables.visibility } : n
            )
          }))
        };
      });

      // Also update openNotesData if it's open in editor
      if (strId in openNotesData) {
        setOpenNotesData(prev => ({
          ...prev,
          [strId]: { ...prev[strId], visibility: variables.visibility }
        }));
      }
      return { prevCategories, prevGraph };
    },
    onSuccess: (_data, variables) => {
      const strId = variables.noteId.toString();
      // 💡 즉시 저장이 성공하면 '원본 데이터'도 동기화하여 저장 버튼을 숨깁니다.
      if (strId in originalNotesData) {
        setOriginalNotesData(prev => ({
          ...prev,
          [strId]: { ...prev[strId], visibility: variables.visibility }
        }));
      }
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    },
    onError: (_err, _variables, context) => {
      if (context?.prevCategories) queryClient.setQueryData(categoryQueryKey, context.prevCategories);
      if (context?.prevGraph) queryClient.setQueryData(['personalGraph', userId], context.prevGraph);
      showAlert('공개 범위 변경에 실패했습니다.', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    }
  });

  const updateNoteCategoryMutation = useMutation({
    mutationFn: (variables: { noteId: number, categoryId: number | null }) =>
      updateNoteCategory(variables.noteId, { categoryId: variables.categoryId }),
    onMutate: async (variables) => {
      const strId = variables.noteId.toString();
      
      await queryClient.cancelQueries({ queryKey: categoryQueryKey });
      const prevCategories = queryClient.getQueryData(categoryQueryKey);

      if (strId in openNotesData) {
        setOpenNotesData(prev => ({
          ...prev,
          [strId]: { ...prev[strId], categoryId: variables.categoryId }
        }));
      }
      return { prevCategories };
    },
    onSuccess: (_data, variables) => {
      const strId = variables.noteId.toString();
      // 💡 즉시 저장이 성공하면 '원본 데이터'도 동기화하여 저장 버튼을 숨깁니다.
      if (strId in originalNotesData) {
        setOriginalNotesData(prev => ({
          ...prev,
          [strId]: { ...prev[strId], categoryId: variables.categoryId }
        }));
      }
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
    },
    onError: (_err, _variables, context) => {
      if (context?.prevCategories) queryClient.setQueryData(categoryQueryKey, context.prevCategories);
      showAlert('카테고리 이동에 실패했습니다.', 'error');
    }
  });



  const bulkDeleteNotesMutation = useMutation({
    mutationFn: (noteIds: number[]) => deleteNotes({ noteIds }),
    onMutate: async (deletedNoteIds) => {
      await queryClient.cancelQueries({ queryKey: ['personalGraph', userId] });
      await queryClient.cancelQueries({ queryKey: categoryQueryKey });

      const previousGraph = queryClient.getQueryData(['personalGraph', userId]);
      const previousCategories = queryClient.getQueryData(categoryQueryKey);

      queryClient.setQueryData(['personalGraph', userId], (old: any) => {
        if (!old || !old.data) return old;
        const deletedSet = new Set(deletedNoteIds);
        return {
          ...old,
          data: {
            ...old.data,
            nodes: old.data.nodes.filter((n: any) => !deletedSet.has(n.noteId)),
            edges: old.data.edges.filter((e: any) => !deletedSet.has(e.sourceNoteId) && !deletedSet.has(e.targetNoteId))
          }
        };
      });

      queryClient.setQueryData(categoryQueryKey, (old: any) => {
        if (!old || !old.data || !Array.isArray(old.data)) return old;
        const deletedSet = new Set(deletedNoteIds);
        return {
          ...old,
          data: old.data.map((cat: any) => ({
            ...cat,
            notes: cat.notes.filter((n: any) => !deletedSet.has(n.noteId))
          }))
        };
      });

      return { previousGraph, previousCategories };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
      showAlert('선택한 노트를 삭제했습니다.', 'success');
    },
    onError: (_err, _deletedNoteIds, context) => {
      if (context?.previousGraph) {
        queryClient.setQueryData(['personalGraph', userId], context.previousGraph);
      }
      if (context?.previousCategories) {
        queryClient.setQueryData(categoryQueryKey, context.previousCategories);
      }
      showAlert('선택한 노트를 삭제하지 못했습니다.', 'error');
    }
  });

  const handleSaveNote = async (noteId: number, title: string, content: string) => {
    // 💡 제목만 입력하고 저장할 경우를 위해, 비어있는 내용(또는 HTML 빈 태그)에 대한 기본값 처리
    const finalContent = content.replace(/<[^>]*>/g, '').trim() === '' ? '<p>&nbsp;</p>' : content;
    
    try {
      if (noteId < 0) {
        const draftNote = openNotesData[noteId.toString()];
        const res = await createNoteMutation.mutateAsync({
          title: title.trim(),
          content: finalContent,
          categoryId: draftNote.categoryId,
          visibility: draftNote.visibility as 'PUBLIC' | 'PRIVATE'
        });

        if (res.success) {
          const newIdStr = res.data.noteId.toString();

          setOpenNotesData(prev => ({
            ...prev,
            [newIdStr]: { ...prev[noteId.toString()], ...res.data }
          }));
          setOriginalNotesData(prev => ({
            ...prev,
            [newIdStr]: { ...prev[noteId.toString()], ...res.data }
          }));
          
          // 기존 템플릿 데이터 삭제
          setOpenNotesData(prev => {
            const next = { ...prev };
            delete next[noteId.toString()];
            return next;
          });
          setOriginalNotesData(prev => {
            const next = { ...prev };
            delete next[noteId.toString()];
            return next;
          });

          setOpenNoteIds(prev => prev.map(id => id === noteId.toString() ? newIdStr : id));
          if (activeTab === noteId.toString()) {
            setActiveTab(newIdStr);
          }

          // 💡 [추가] 신규 노드가 생성되는 순간, 해당 노드로 화면 중심 이동(Panning) 트리거
          setTimeout(() => {
            setFocusEvent({ id: newIdStr, timestamp: Date.now() });
          }, 100);

        }
      } else {
        const res = await updateNoteMutation.mutateAsync({ noteId, title: title.trim(), content: finalContent });
        if (res.success) {
          // 💡 [근본적인 해결] 서버 응답(res.data)으로 전체를 덮어쓰지 않고, 
          // 기존 우리가 가진 정보(categoryId 등) 위에 바뀐 본문만 얹어서 병합(Merge)합니다.
          const idStr = noteId.toString();
          setOpenNotesData(prev => ({ 
            ...prev, 
            [idStr]: { ...prev[idStr], ...res.data } 
          }));
          setOriginalNotesData(prev => ({ 
            ...prev, 
            [idStr]: { ...prev[idStr], ...res.data } 
          }));
        }
      }
    } catch (e) {
      console.error('Failed to save note', e);
      showAlert('노트를 저장하는 데 실패했습니다. 내용을 확인해 주세요.', 'error');
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    if (isSendingLLM) {
      showAlert('AI 분석 중에는 노트를 삭제할 수 없습니다.', 'warning');
      return;
    }
    try {
      await deleteNoteMutation.mutateAsync(noteId);
      const strId = noteId.toString();
      setOpenNoteIds(prev => prev.filter(id => id !== strId));

      setOpenNotesData(prev => {
        const newData = { ...prev };
        delete newData[strId];
        return newData;
      });

      setOriginalNotesData(prev => {
        const newData = { ...prev };
        delete newData[strId];
        return newData;
      });

      if (activeTab === strId) handleTabSelect('graph');
      if (selectedNodeId === strId) setSelectedNodeId(null);

      showAlert('노트가 삭제되었습니다.', 'success');
    } catch (e) {
      console.error('Failed to delete note', e);
      showAlert('노트 삭제에 실패했습니다.', 'error');
    }
  };

  const handleBulkDeleteNotes = async (noteIds: string[]) => {
    if (isSendingLLM) {
      showAlert('AI 분석 중에는 노트를 삭제할 수 없습니다.', 'warning');
      return;
    }
    const numericNoteIds = noteIds
      .map(id => Number(id))
      .filter(id => !Number.isNaN(id));

    if (numericNoteIds.length === 0) {
      return;
    }

    const confirmed = await useConfirmStore.getState().showConfirm(
      `선택한 노트 ${numericNoteIds.length}개를 삭제하시겠습니까?`
    );

    if (!confirmed) {
      return;
    }

    const deletedIdSet = new Set(numericNoteIds.map(id => id.toString()));
    const previousOpenNoteIds = openNoteIds;
    const previousOpenNotesData = openNotesData;
    const previousOriginalNotesData = originalNotesData;
    const previousSelectedNodeId = selectedNodeId;
    const previousActiveTab = activeTab;
    const previousEditorMode = editorMode;
    const previousRelatedNodeState = relatedNodeState;
    const previousExpandedNodes = expandedNodes;

    setOpenNoteIds(prev => prev.filter(id => !deletedIdSet.has(id)));
    setOpenNotesData(prev => {
      const next = { ...prev };
      deletedIdSet.forEach(id => {
        delete next[id];
      });
      return next;
    });
    setOriginalNotesData(prev => {
      const next = { ...prev };
      deletedIdSet.forEach(id => {
        delete next[id];
      });
      return next;
    });
    if (selectedNodeId && deletedIdSet.has(selectedNodeId)) {
      setSelectedNodeId(null);
    }
    if (relatedNodeState && deletedIdSet.has(relatedNodeState.id)) {
      closeRelatedGraph();
    }
    if (activeTab !== 'graph' && deletedIdSet.has(activeTab)) {
      setActiveTab('graph');
      setEditorMode('hidden');
    }

    try {
      await bulkDeleteNotesMutation.mutateAsync(numericNoteIds);
    } catch (e) {
      setOpenNoteIds(previousOpenNoteIds);
      setOpenNotesData(previousOpenNotesData);
      setOriginalNotesData(previousOriginalNotesData);
      setSelectedNodeId(previousSelectedNodeId);
      setActiveTab(previousActiveTab);
      setEditorMode(previousEditorMode);
      setRelatedNodeState(previousRelatedNodeState);
      setExpandedNodes(previousExpandedNodes);
      console.error('Failed to bulk delete notes', e);
    }
  };

  const handleCreateNoteInCategory = async (categoryId: number | null) => {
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

  // Manual Connection handling
  const manualConnectMutation = useMutation({
    mutationFn: (variables: { source: number, target: number }) =>
      connectNotes(userId!, {
        noteId1: variables.source,
        noteId2: variables.target,
        type: 'CONNECT'
      }),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['personalGraph', userId] });

      const previousGraph = queryClient.getQueryData(['personalGraph', userId]);
      const source = Math.min(variables.source, variables.target);
      const target = Math.max(variables.source, variables.target);

      queryClient.setQueryData(['personalGraph', userId], (old: any) => {
        if (!old || !old.data) return old;

        const exists = old.data.edges.some((edge: any) => {
          const edgeSource = Math.min(edge.sourceNoteId, edge.targetNoteId);
          const edgeTarget = Math.max(edge.sourceNoteId, edge.targetNoteId);
          return edgeSource === source && edgeTarget === target;
        });

        if (exists) {
          return old;
        }

        return {
          ...old,
          data: {
            ...old.data,
            edges: [
              ...old.data.edges,
              {
                edgeId: null,
                sourceNoteId: source,
                targetNoteId: target,
                similarity: null,
                type: 'MANUAL',
              },
            ],
          },
        };
      });

      return { previousGraph };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
      showAlert('노트가 수동으로 연결되었습니다.', 'success');
    },
    onError: (_err, _variables, context) => {
      if (context?.previousGraph) {
        queryClient.setQueryData(['personalGraph', userId], context.previousGraph);
      }
      if (context?.previousGraph) {
        queryClient.setQueryData(['personalGraph', userId], context.previousGraph);
      }
      showAlert('노트 연결에 실패했습니다.', 'error');
    }
  });

  const handleManualConnect = (selectedNodeIds: string[]) => {
    if (!userId || selectedNodeIds.length < 2) {
      showAlert('연결할 2개 이상의 노트를 선택해주세요.', 'error');
      return;
    }
    // Connect the first node to the rest sequentially or pairwise
    const source = Number(selectedNodeIds[0]);
    for (let i = 1; i < selectedNodeIds.length; i++) {
      const target = Number(selectedNodeIds[i]);
      if (!isNaN(source) && !isNaN(target)) {
        manualConnectMutation.mutate({ source, target });
      }
    }
  };

  const manualDisconnectMutation = useMutation({
    mutationFn: (variables: { source: number, target: number }) =>
      disconnectNotes(userId!, {
        noteId1: variables.source,
        noteId2: variables.target,
        type: 'DISCONNECT'
      }),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['personalGraph', userId] });

      const previousGraph = queryClient.getQueryData(['personalGraph', userId]);
      const source = Math.min(variables.source, variables.target);
      const target = Math.max(variables.source, variables.target);

      queryClient.setQueryData(['personalGraph', userId], (old: any) => {
        if (!old || !old.data) return old;

        return {
          ...old,
          data: {
            ...old.data,
            edges: old.data.edges.filter((edge: any) => {
              const edgeSource = Math.min(edge.sourceNoteId, edge.targetNoteId);
              const edgeTarget = Math.max(edge.sourceNoteId, edge.targetNoteId);
              return !(edgeSource === source && edgeTarget === target);
            }),
          },
        };
      });

      return { previousGraph };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
      showAlert('노트 연결이 해제되었습니다.', 'success');
    },
    onError: (_err, _variables, context) => {
      if (context?.previousGraph) {
        queryClient.setQueryData(['personalGraph', userId], context.previousGraph);
      }
      showAlert('노트 연결 해제에 실패했습니다.', 'error');
    }
  });

  const handleManualDisconnect = (selectedNodeIds: string[]) => {
    if (!userId || selectedNodeIds.length < 2) return;
    const source = Number(selectedNodeIds[0]);
    for (let i = 1; i < selectedNodeIds.length; i++) {
      const target = Number(selectedNodeIds[i]);
      if (!isNaN(source) && !isNaN(target)) {
        manualDisconnectMutation.mutate({ source, target });
      }
    }
  };

  const appendNoteMutation = useMutation({
    mutationFn: (noteId: number) => appendPublicNote(noteId),
    onSuccess: () => {
      showAlert('노트가 내 워크스페이스로 복제되었습니다.', 'success');
      queryClient.invalidateQueries({ queryKey: categoryQueryKey });
      queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] });
    },
    onError: (error: any) => {
      showAlert(error.message || '노트 가져오기에 실패했습니다.', 'error');
    }
  });

  const handleLLMComplete = async (result: NotesAnswerResult, sourceNodeIds: string[]) => {
    try {
      // 1. 직접 API 호출 (Mutation의 자동 invalidation에 의한 깜빡임 방지)
      const res = await createNote({
        title: (result.title?.trim() 
          ? (result.title.trim().length > 50 ? result.title.trim().substring(0, 47) + '...' : result.title.trim()) 
          : 'AI 생성 노트'),
        content: result.answer,
        categoryId: null,
        visibility: 'PRIVATE'
      });

      if (res.success) {
        const newNoteIdStr = res.data.noteId.toString();
        const newNoteData = res.data;

        // 2. 에디터 데이터 즉시 바인딩 (Stale State 방지 위해 setOpenNotesData 사용)
        setOpenNotesData(prev => ({ ...prev, [newNoteIdStr]: newNoteData }));
        setOriginalNotesData(prev => ({ ...prev, [newNoteIdStr]: newNoteData }));
        
        // 3. 탭 추가 및 활성화 (Functional update 적용으로 Stale 이슈 해결)
        setOpenNoteIds(prev => prev.includes(newNoteIdStr) ? prev : [...prev, newNoteIdStr]);
        setActiveTab(newNoteIdStr);
        setEditorMode(prev => (prev === 'hidden' ? 'side' : prev));

        showAlert('AI 답변을 바탕으로 새 노트가 생성되었습니다.', 'success');

        // 4. 연관 노트들과의 연결을 병렬로 처리 (Network Blast 방지)
        if (sourceNodeIds.length > 0 && userId) {
          const connectPromises = sourceNodeIds
            .map(id => Number(id))
            .filter(id => !isNaN(id))
            .map(sourceId => connectNotes(userId, {
              noteId1: sourceId,
              noteId2: res.data.noteId,
              type: 'CONNECT'
            }));
          
          await Promise.allSettled(connectPromises);
        }

        // 5. 모든 작업 완료 후 딱 한 번만 쿼리 무효화 (Layout Shift/깜빡임 방지)
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: categoryQueryKey }),
          queryClient.invalidateQueries({ queryKey: ['personalGraph', userId] }),
        ]);
      }
    } catch (e) {
      console.error('Failed to create note from LLM response', e);
      showAlert('AI 답변 기반 노트 생성에 실패했습니다.', 'error');
    }
  };

  const validSelectedNoteIds = useMemo(() => {
    if (isMultiSelectMode) {
      return multiSelectedNodeIds;
    }
    return selectedNodeId ? [selectedNodeId] : [];
  }, [isMultiSelectMode, multiSelectedNodeIds, selectedNodeId]);

  const activeNoteDraft = activeTab !== 'graph' ? openNotesData[activeTab] || null : null;
  const activeNoteOriginal = activeTab !== 'graph' ? originalNotesData[activeTab] || null : null;

  // Calculate if current note is modified
  const isModified = useMemo(() => {
    if (!activeNoteDraft || !activeNoteOriginal) return false;
    
    const draftTitle = (activeNoteDraft.title || '').trim();
    const originalTitle = (activeNoteOriginal.title || '').trim();

    // 💡 HTML 정규화: 태그 포맷 차이 및 가상 공백(&nbsp;) 등으로 인한 오탐지 방지
    const normalize = (html: string) => {
      if (!html) return '';

      // 1. DOMParser를 사용하여 부하가 적은 방식으로 HTML 구조 정규화 (브라우저 표준 활용)
      // 실무적으로 가장 확실한 방법은 텍스트 노드와 마크업 노드의 구조적 일치 확인
      const doc = new DOMParser().parseFromString(html, 'text/html');
      
      // 2. 가상 공백(&nbsp;)을 일반 공백으로 치환하고 연속된 공백 줄이기
      let text = doc.body.textContent || '';
      text = text.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      
      // 3. 만약 실질적 텍스트가 전혀 없다면(공백 포함) 빈 값으로 수렴
      if (!text) return '';

      // 4. 일반적인 비교를 위해 HTML 문자열 정규화 (태그 사이 공백 제거, 소문자화 등)
      return doc.body.innerHTML
        .replace(/\r\n/g, '\n')
        .replace(/&nbsp;/g, ' ')
        .replace(/>\s+</g, '><') // 태그 사이의 의미 없는 공백 제거
        .trim();
    };

    const draftContent = normalize(activeNoteDraft.content);
    const originalContent = normalize(activeNoteOriginal.content);
    
    return draftTitle !== originalTitle || draftContent !== originalContent;
  }, [activeNoteDraft, activeNoteOriginal]);

  const isNewNote = activeNoteDraft ? activeNoteDraft.noteId < 0 : false;

  // Checking if the note belongs to another user
  const isReadOnlyNote = useMemo(() => {
    // 1. 이미 데이터가 로드된 경우 (원본 데이터 기반 판단)
    if (activeNoteOriginal) {
      return activeNoteOriginal.authorId !== undefined && activeNoteOriginal.authorId !== null && activeNoteOriginal.authorId !== userId;
    }
    // 2. 로딩 중인 경우 (placeholder의 authorId 기반 판단)
    if (activeNoteDraft) {
      return activeNoteDraft.authorId !== undefined && activeNoteDraft.authorId !== null && activeNoteDraft.authorId !== userId;
    }
    return false;
  }, [activeNoteOriginal, activeNoteDraft, userId]);

  return (
    <div className="flex h-screen w-screen bg-[#020617] text-slate-200 overflow-hidden relative font-sans selection:bg-cyan-500/30 selection:text-cyan-200 select-none">
      <WorkspaceSidebar
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        categories={sidebarCategories}
        onNoteSelect={handleNoteSelect}
        onOpenEditor={handleNoteOpen}
        onRefresh={() => queryClient.invalidateQueries({ queryKey: categoryQueryKey })}
        onCreateNoteInCategory={handleCreateNoteInCategory}
        selectedNodeId={selectedNodeId}
        focusEvent={focusEvent}
        isMultiSelectMode={isMultiSelectMode}
        multiSelectedNodeIds={multiSelectedNodeIds}
        isLLMAnalyzing={isSendingLLM}
        onDeleteNote={async (noteId: number, title: string) => {
          const confirmed = await useConfirmStore.getState().showConfirm(`'${title}' 노트를 정말 삭제하시겠습니까?`);
          if (confirmed) {
            handleDeleteNote(noteId);
          }
        }}
        onToggleVisibility={(noteId: number, currentVis: string) => {
          const nextVis = currentVis === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
          updateNoteVisibilityMutation.mutate({ noteId, visibility: nextVis });
        }}
      />



      <div className="flex-1 flex flex-col bg-transparent overflow-hidden relative h-full">
        <WorkspaceTabBar
          tabs={tabs}
          activeTab={activeTab}
          onTabSelect={handleTabSelect}
          onTabClose={handleTabClose}
        />

        {!isRelatedGraphMode && (
          <GlobalSearchBar
            onNoteSelect={handleNoteSelect}
            onAppend={(noteId) => appendNoteMutation.mutate(noteId)}
          />
        )}

        <div className="flex-1 bg-transparent overflow-hidden relative h-full w-full">
          {editorMode !== 'full' && (
            <div className="w-full h-full absolute inset-0 z-0">
              {relatedNodeState ? (
                <RelatedNotesGraphView
                  nodeId={relatedNodeState.id}
                  originX={relatedNodeState.x}
                  originY={relatedNodeState.y}
                  prefetchedData={relatedNodeState.prefetchedData}
                  onAppendComplete={handleAppendComplete}
                  onBack={closeRelatedGraph}
                  onNoteSelect={handleNoteSelect}
                  onDataLoaded={(core, others) => setExpandedNodes({ core, others })}
                  selectedNodeId={selectedNodeId}
                  focusEvent={focusEvent}
                  isMultiSelectMode={isMultiSelectMode}
                  multiSelectedNodeIds={multiSelectedNodeIds}
                  isLLMAnalyzing={isSendingLLM}
                  setIsMultiSelectMode={setIsMultiSelectMode}
                  setMultiSelectedNodeIds={setMultiSelectedNodeIds}
                />
              ) : (
                 <WorkspaceGraphView
                  nodesData={nodesForGraph}
                  edgesData={graphEdges} // 💡 엣지 데이터는 graphEdges 그대로 들어갑니다 (type 속성 이미 포함됨)
                  onNoteSelect={handleNoteSelect}
                  onOpenEditor={handleNoteOpen}
                  onBigBangStateChange={(state: any) => setBigBangState(prev => ({ ...prev, ...state }))}
                  selectedNodeId={selectedNodeId}
                  showOrbitMenu={showOrbitMenu}
                  focusEvent={focusEvent}
                  isMultiSelectMode={isMultiSelectMode}
                  multiSelectedNodeIds={multiSelectedNodeIds}
                  setIsMultiSelectMode={setIsMultiSelectMode}
                  setMultiSelectedNodeIds={setMultiSelectedNodeIds}
                  onNodeFocus={setSelectedNodeId}
                  onDeleteNode={async (noteIdStr, title) => {
                    const confirmed = await useConfirmStore.getState().showConfirm(`'${title}' 노트를 정말 삭제하시겠습니까?`);
                    if (confirmed) {
                      handleDeleteNote(Number(noteIdStr));
                    }
                  }}
                  onToggleVisibility={async (noteId, currentVis) => {
                    const nextVis = currentVis === 'PUBLIC' ? 'PRIVATE' : 'PUBLIC';
                    await updateNoteVisibilityMutation.mutateAsync({ noteId, visibility: nextVis });
                  }}
                  isLLMAnalyzing={isSendingLLM}
                />
              )}
            </div>
          )}

          {editorMode !== 'full' && isRelatedGraphMode && (
            <div className="absolute top-4 left-4 z-20 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-3 rounded-[18px] border border-cyan-400/20 bg-[#07111f]/88 px-3.5 py-2.5 shadow-[0_10px_24px_rgba(2,12,27,0.34)] backdrop-blur-md">
                <div className="pr-1">
                  <p className="text-[15px] font-semibold tracking-[-0.03em] text-cyan-100 sm:text-base">
                    연관 노트 탐색
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={closeRelatedGraph}
                    className="rounded-full border border-cyan-400/45 bg-cyan-400/10 px-3.5 py-1.5 text-[13px] font-semibold tracking-[-0.02em] text-cyan-50 shadow-[inset_0_0_0_1px_rgba(125,211,252,0.1)] transition hover:border-cyan-300 hover:bg-cyan-400/16"
                  >
                    내 워크스페이스로
                  </button>
                </div>
              </div>
            </div>
          )}

          <LLMBottomPanel
            isVisible={(!!selectedNodeId || isMultiSelectMode) && !isRelatedGraphMode}
            isMultiSelectMode={isMultiSelectMode}
            selectedNodeIds={validSelectedNoteIds}
            onDeleteAll={() => {
              if (validSelectedNoteIds.length > 0) {
                handleBulkDeleteNotes(validSelectedNoteIds);
              }
            }}
            onManualConnect={() => handleManualConnect(validSelectedNoteIds)}
            onManualDisconnect={() => handleManualDisconnect(validSelectedNoteIds)}
            existingEdges={graphEdges}
            onClearAll={() => setMultiSelectedNodeIds([])}
            onCancelMode={() => {
              setSelectedNodeId(null);
              setMultiSelectedNodeIds([]);
              setIsMultiSelectMode(false);
            }}
            onSendComplete={(result) => {
              handleLLMComplete(result, validSelectedNoteIds);
              setSelectedNodeId(null);
              setMultiSelectedNodeIds([]);
              setIsMultiSelectMode(false);
            }}
            isSending={isSendingLLM}
            setIsSending={setIsSendingLLM}
            editorMode={editorMode}
            editorWidth={520} // 기본값 유지, 필요 시 상태 연동 가능
          />

          <WorkspaceEditorView
            key={`${activeTab}-${editorMode}`}
            mode={editorMode}
            onToggleFullWidth={handleToggleEditorFullWidth}
            onCloseEditor={handleCloseEditor}
            note={activeNoteDraft}
            isDirty={isModified || (isNewNote && (activeNoteDraft?.title.trim() !== '' || activeNoteDraft?.content.trim() !== ''))}
            isReadOnly={isReadOnlyNote}
            isLLMAnalyzing={isSendingLLM}
            onUpdateDraft={handleUpdateDraft}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            onUpdateCategory={(noteId, categoryId) => updateNoteCategoryMutation.mutate({ noteId, categoryId })}
            onUpdateVisibility={(noteId, visibility) => updateNoteVisibilityMutation.mutate({ noteId, visibility })}
          />
        </div>

        {editorMode !== 'full' && !isRelatedGraphMode && (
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

      {/* 💡 [최적화] 전역 빅뱅 트랜지션 오버레이 (뷰가 바뀌어도 끝까지 유지됨) */}
      {bigBangState.phase !== 'hidden' && (
        <BigBangTransition
          phase={bigBangState.phase}
          originX={bigBangState.x}
          originY={bigBangState.y}
          onAnimationTriggerNavigate={() => {
            if (bigBangState.nodeId) {
              handleShowRelatedGraph(bigBangState.nodeId, bigBangState.localX, bigBangState.localY, bigBangState.prefetchedData);
            }
          }}
          onAnimationComplete={() => {
            setBigBangState({ phase: 'hidden' });
          }}
        />
      )}
    </div>
  );
};

export default WorkspacePage;
