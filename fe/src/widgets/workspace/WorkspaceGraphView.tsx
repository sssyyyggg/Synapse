import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Planet } from 'react-planet';
import BigBangTransition from '@/shared/components/BigBangTransition';
import { useSettingsStore } from '@/shared/store/settingsStore';
import { getClusterColor } from '@/shared/utils/colorUtils';

// Types for D3 simulation
interface GraphNodeData {
  id: string; // Backend personal graph node identity, currently noteId-based
  noteId: string | null;
  title: string;
  isCore?: boolean;
  clusterId?: number | null;
  visibility?: string;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  noteId: string | null;
  title: string;
  isCore?: boolean;
  colorType?: 'cyan' | 'orange';
  isNew?: boolean;
  clusterId?: number | null;
  visibility?: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  type?: 'AUTO' | 'MANUAL' | 'CANDIDATE'; // 👈 추가된 속성 (엣지 색상용)
}

interface PersistedNodePosition {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
}

interface WorkspaceGraphViewProps {
  nodesData: GraphNodeData[];
  edgesData?: { sourceNoteId: number; targetNoteId: number; type?: 'AUTO' | 'MANUAL' | 'CANDIDATE' }[]; // 👈 type 추가  
  onNoteSelect: (noteId: string, title?: string, options?: { isCtrl?: boolean, shouldFocusGraph?: boolean, shouldOpenEditor?: boolean } | boolean) => void;
  onOpenEditor?: (noteId: string, title?: string) => void;
  selectedNodeId: string | null;
  focusEvent?: { id: string, timestamp: number } | null;
  onNodeFocus: (nodeId: string | null) => void;
  onDeleteNode?: (noteId: string, title?: string) => void;
  onToggleVisibility?: (noteId: number, currentVis: string) => Promise<void>;
  isMultiSelectMode: boolean;
  multiSelectedNodeIds: string[];
  setIsMultiSelectMode: (val: boolean) => void;
  setMultiSelectedNodeIds: (ids: string[] | ((prev: string[]) => string[])) => void;
  showOrbitMenu?: boolean;
  onShowRelated: (noteId: string, x?: number, y?: number, prefetchedData?: any) => void;
  isLLMAnalyzing?: boolean;
  positionStorageKey?: string;
}

const WorkspaceGraphView: React.FC<WorkspaceGraphViewProps> = ({
  nodesData, edgesData = [], onNoteSelect, onOpenEditor, onShowRelated,
  selectedNodeId, focusEvent, onNodeFocus, onDeleteNode, onToggleVisibility,
  isMultiSelectMode, multiSelectedNodeIds, setIsMultiSelectMode, setMultiSelectedNodeIds,
  showOrbitMenu = false, // 💡 추가됨
  isLLMAnalyzing = false,
  positionStorageKey
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const planetWrapperRef = useRef<HTMLDivElement>(null);

  const [isUpdatingVisibility, setIsUpdatingVisibility] = useState(false);

  // Refs for tracking state inside D3 events without triggering re-renders
  const isMultiSelectModeRef = useRef(isMultiSelectMode);
  const onNoteSelectRef = useRef(onNoteSelect);
  const multiSelectedNodeIdsRef = useRef(multiSelectedNodeIds);

  // 💡 상태 초기화 로직 통합
  const resetGraphState = () => {
    selectedNodeRef.current = null;
    setMultiSelectedNodeIds([]);
    setIsMultiSelectMode(false);
    onNodeFocus(null);
  };

  // 💡 전역 설정 상태에서 선 밝기(linkOpacity) 및 폰트 크기 레벨 가져오기
  const { repulsionStrength, enableEffects, linkOpacity, nodeFontSizeLevel } = useSettingsStore();

  useEffect(() => {
    isMultiSelectModeRef.current = isMultiSelectMode;
  }, [isMultiSelectMode]);

  useEffect(() => {
    onNoteSelectRef.current = onNoteSelect;
  }, [onNoteSelect]);

  useEffect(() => {
    multiSelectedNodeIdsRef.current = multiSelectedNodeIds;
  }, [multiSelectedNodeIds]);

  const svgSelectionRef = useRef<any>(null);
  const zoomBehaviorRef = useRef<any>(null);
  const simulationRef = useRef<d3.Simulation<GraphNode, undefined> | null>(null);
  const persistedPositionsRef = useRef<Record<string, PersistedNodePosition>>({});
  const lastPersistedAtRef = useRef(0);

  const [bigBangState, setBigBangState] = useState<{
    phase: 'hidden' | 'gathering' | 'exploding' | 'scattering',
    x?: number,
    y?: number,
    localX?: number,
    localY?: number,
    nodeId?: string,
    prefetchedData?: any
  }>({ phase: 'hidden' });

  const handleShowRelatedClick = (nodeId: string) => {
    if (isLLMAnalyzing) return;
    if (selectedNodeRef.current && transformRef.current && containerRef.current && svgSelectionRef.current && zoomBehaviorRef.current) {
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;
      const rect = containerRef.current.getBoundingClientRect();

      const nodeX = selectedNodeRef.current.x!;
      const nodeY = selectedNodeRef.current.y!;
      const currentK = transformRef.current.k;

      // Calculate Target Translate to bring the node to the exact center of viewport
      const centerTx = (width / 2) - nodeX * currentK;
      const centerTy = (height / 2) - nodeY * currentK;

      // 💡 [최적화] 사이드바 전환 애니메이션 가동 전 시뮬레이션 즉시 중지 (CPU 점유율 확보)
      if (simulationRef.current) {
        simulationRef.current.stop();
      }

      // Hide planet menu instantly so it doesn't distract
      onNodeFocus(null);

      // 💡 빅뱅 애니메이션 150배 확대를 위해 일시적으로 줌 제한 해제
      zoomBehaviorRef.current.scaleExtent([0.1, 200]);

      // 1. Move the node to the absolute center of the screen smoothly
      // Pause pointer events to heavily optimize rendering load during complex animation
      svgSelectionRef.current
        .style('pointer-events', 'none')
        .transition()
        .duration(600)
        .ease(d3.easeCubicOut)
        .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(centerTx, centerTy).scale(currentK))
        .on('end', () => {
          // 2. Play the original extreme zoom & bigbang transition from the centered position
          const scale = 150;
          const centerX = width / 2;
          const centerY = height / 2;

          svgSelectionRef.current
            .transition()
            .duration(1900)
            .ease(d3.easeExpIn)
            .call(zoomBehaviorRef.current.scaleTo, scale, [centerX, centerY]);

          // Only transition the color to white so it seamlessly blends with the next core node.
          d3.select(containerRef.current)
            .select(`.node-circle-${nodeId}`)
            .transition()
            .duration(1900)
            .ease(d3.easeExpIn)
            .attr('fill', '#ffffff')
            // 💡 글로우는 항상 켜두지만, 토글에 따라 다른 효과 적용(여기선 그대로 글로우 적용)
            .attr('filter', 'url(#glow-core)');

          // Fade out the node's title text so the camera doesn't zoom into giant text
          d3.select(containerRef.current)
            .select(`.node-text-${nodeId}`)
            .transition()
            .duration(1200)
            .style('opacity', 0);

          // Trigger the BigBangTransition gathering phase exactly at the screen center
          setBigBangState({
            phase: 'gathering',
            x: rect.left + centerX,
            y: rect.top + centerY,
            localX: centerX,
            localY: centerY,
            nodeId
          });

          // Begin fetching related notes safely during the gathering animation
          import('@/shared/api/graph').then(({ expandGraph }) => {
            expandGraph({ baseNoteId: Number(nodeId) }).then(res => {
              if (res.success && res.data && res.data.nodes?.length > 0) {
                // Success: Explode and pass data
                setBigBangState(prev => ({ ...prev, phase: 'exploding', prefetchedData: res.data }));
              } else {
                // Failure: Scatter and return
                setBigBangState(prev => ({ ...prev, phase: 'scattering' }));
                zoomBehaviorRef.current.scaleExtent([0.1, 2.5]);
              }
            }).catch(() => {
              setBigBangState(prev => ({ ...prev, phase: 'scattering' }));
              zoomBehaviorRef.current.scaleExtent([0.1, 2.5]);
            });
          });
        });
    }
  };

  // Refs to mutably track exact coordinates without React re-renders
  const selectedNodeRef = useRef<GraphNode | null>(null);
  const transformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);

  // Rebuild the SVG when node identity or render-relevant metadata changes.
  const nodesHash = React.useMemo(
    () => nodesData.map(n => `${n.id}:${n.title}:${n.clusterId ?? 'null'}:${n.visibility ?? 'PRIVATE'}:${n.isCore ? 'core' : 'node'}`).join(','),
    [nodesData]
  );
  const edgesHash = React.useMemo(
    () => edgesData.map(e => `${e.sourceNoteId}-${e.targetNoteId}-${e.type ?? 'AUTO'}`).join(','),
    [edgesData]
  );

  const isInitialRender = useRef(true);

  const persistNodePositions = React.useCallback((nodes: GraphNode[]) => {
    const nextPositions: Record<string, PersistedNodePosition> = {};

    nodes.forEach((node) => {
      if (node.x === undefined || node.y === undefined) return;
      nextPositions[node.id] = {
        x: node.x,
        y: node.y,
        vx: node.vx ?? 0,
        vy: node.vy ?? 0,
      };
    });

    persistedPositionsRef.current = nextPositions;

    if (!positionStorageKey || typeof window === 'undefined') return;

    try {
      window.localStorage.setItem(positionStorageKey, JSON.stringify(nextPositions));
      lastPersistedAtRef.current = Date.now();
    } catch {
      // Keep in-memory positions only when storage is unavailable.
    }
  }, [positionStorageKey]);

  useEffect(() => {
    if (!positionStorageKey || typeof window === 'undefined') {
      persistedPositionsRef.current = {};
      return;
    }

    try {
      const raw = window.localStorage.getItem(positionStorageKey);
      persistedPositionsRef.current = raw ? JSON.parse(raw) : {};
    } catch {
      persistedPositionsRef.current = {};
    }
  }, [positionStorageKey]);

  // Safety sync for node deletion or external reset
  useEffect(() => {
    if (!selectedNodeId) {
      selectedNodeRef.current = null;
    }
  }, [selectedNodeId]);

  // Sync incoming selectedNodeId with internal selection state and trigger camera move
  useEffect(() => {
    if (!simulationRef.current || !containerRef.current || !svgSelectionRef.current || !zoomBehaviorRef.current) return;

    if (selectedNodeId && selectedNodeId !== 'graph') {
      const node = simulationRef.current.nodes().find(n => n.noteId === selectedNodeId || n.id === selectedNodeId);
      if (node && node.x !== undefined && node.y !== undefined && !node.isCore) {
        // Only select internally if not in multi-select mode
        if (!isMultiSelectModeRef.current) {
          selectedNodeRef.current = node;
          // 부모(WorkspacePage)와 동일하게 실제 noteId를 다중 선택 목록에 세팅하여 temp- ID 덮어쓰기 방지
          const targetId = node.noteId || node.id;
          setMultiSelectedNodeIds([targetId]);

          // Explicitly update PlanetWrapper immediately to show it during the transition
          setTimeout(() => {
            if (planetWrapperRef.current && selectedNodeRef.current === node && transformRef.current) {
              const sx = transformRef.current.applyX(node.x!);
              const sy = transformRef.current.applyY(node.y!);
              planetWrapperRef.current.style.left = `${sx - 25}px`;
              planetWrapperRef.current.style.top = `${sy - 25}px`;
              planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
            }
          }, 0);
        }
      }
    } else if (!selectedNodeId) {
      // Deselect
      selectedNodeRef.current = null;
    }
  }, [selectedNodeId, nodesHash]);


  // Sync incoming focusEvent to trigger camera move (Panning)
  useEffect(() => {
    if (!simulationRef.current || !containerRef.current || !svgSelectionRef.current || !zoomBehaviorRef.current) return;
    if (!focusEvent) return;

    const targetNodeId = focusEvent.id;
    if (targetNodeId !== 'graph') {
      const node = simulationRef.current.nodes().find(n => n.noteId === targetNodeId || n.id === targetNodeId);
      if (node && node.x !== undefined && node.y !== undefined && !node.isCore) {
        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;
        const targetK = transformRef.current?.k || 0.8; // Maintain current zoom level, or default 0.8

        const centerTx = (width / 2) - node.x * targetK;
        const centerTy = (height / 2) - node.y * targetK;

        svgSelectionRef.current
          .transition()
          .duration(800)
          .ease(d3.easeCubicOut)
          .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(centerTx, centerTy).scale(targetK));
      }
    }
  }, [focusEvent]);

  // 💡 컴포넌트 언마운트 시 상태 초기화 (다른 화면 이동 대응)
  useEffect(() => {
    return () => {
      resetGraphState();
    };
  }, []);


  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // Preserve old node positions and velocities
    const oldNodesMap = new Map<string, GraphNode>();
    Object.entries(persistedPositionsRef.current).forEach(([id, position]) => {
      oldNodesMap.set(id, {
        id,
        noteId: null,
        title: '',
        x: position.x,
        y: position.y,
        vx: position.vx ?? 0,
        vy: position.vy ?? 0,
      });
    });
    if (simulationRef.current) {
      simulationRef.current.nodes().forEach(oldNode => {
        oldNodesMap.set(oldNode.id, oldNode);
      });
    }

    // Clear previous SVG if any (for hot reloading or data sync)
    d3.select(containerRef.current).select("svg").remove();

    // Calculate cluster center for new nodes to prevent sudden shifting
    let sumX = 0, sumY = 0, count = 0;
    oldNodesMap.forEach(n => {
      if (n.x !== undefined && n.y !== undefined) {
        sumX += n.x; sumY += n.y; count++;
      }
    });
    const cx = count > 0 ? sumX / count : width / 2;
    const cy = count > 0 ? sumY / count : height / 2;

    // Prepare data
    const nodes: GraphNode[] = nodesData.map((data, idx) => {
      const oldNode = oldNodesMap.get(data.id);
      return {
        id: data.id,
        noteId: data.noteId,
        title: data.title,
        isCore: data.isCore,
        clusterId: data.clusterId, // 👈 데이터 매핑 추가
        colorType: idx % 2 === 0 ? 'cyan' : 'orange',
        isNew: isInitialRender.current ? false : !oldNode,
        visibility: data.visibility,
        // Restore previous positions so graph doesn't reshuffle
        // New nodes spawn near the existing cluster center with slight random offset
        x: oldNode ? oldNode.x : (cx + (Math.random() - 0.5) * 30),
        y: oldNode ? oldNode.y : (cy + (Math.random() - 0.5) * 30),
        vx: oldNode ? oldNode.vx : 0,
        vy: oldNode ? oldNode.vy : 0,
      };
    });

    // 💡 재렌더링 후에도 궤도(Planet)가 따라오도록 selectedNodeRef 동기화
    if (selectedNodeId) {
      const newNode = nodes.find(n => n.noteId === selectedNodeId || n.id === selectedNodeId);
      if (newNode) {
        selectedNodeRef.current = newNode;
      }
    }

    // Connect links based on backend edge data
    const noteIdToGraphId = new Map<string, string>();
    const validNodeIds = new Set<string>(); // 💡 [추가] 유효한 노드 검증용 Set

    nodes.forEach(node => {
      validNodeIds.add(node.id);
      if (node.noteId) {
        noteIdToGraphId.set(node.noteId, node.id);
      }
    });

    // 💡 [핵심 버그 픽스] 노드보다 선이 먼저 도착하는 유령 간선 에러 방어막 적용
    const links: GraphLink[] = edgesData
      .map(edge => ({
        source: noteIdToGraphId.get(edge.sourceNoteId.toString()) ?? edge.sourceNoteId.toString(),
        target: noteIdToGraphId.get(edge.targetNoteId.toString()) ?? edge.targetNoteId.toString(),
        type: edge.type // 👈 엣지 타입 추가
      }))
      .filter(link => validNodeIds.has(link.source as string) && validNodeIds.has(link.target as string));

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', [0, 0, width, height]);

    // Define Glow Filters
    const defs = svg.append("defs");

    // 💡 3. 성능을 위해 feMergeNode 계층을 1겹으로 줄인 후광(Glow)
    const createGlow = (id: string, stdDeviation: string = "25") => {
      const filter = defs.append("filter").attr("id", id).attr("x", "-400%").attr("y", "-400%").attr("width", "900%").attr("height", "900%");
      filter.append("feGaussianBlur").attr("stdDeviation", stdDeviation).attr("result", "coloredBlur");
      const feMerge = filter.append("feMerge");
      feMerge.append("feMergeNode").attr("in", "coloredBlur");
      feMerge.append("feMergeNode").attr("in", "coloredBlur");
      feMerge.append("feMergeNode").attr("in", "coloredBlur"); // 💡 5겹 중첩으로 극한의 밝기 구현
      feMerge.append("feMergeNode").attr("in", "SourceGraphic");
    };
    createGlow("glow-core", "25");
    createGlow("glow-cyan", "15");
    createGlow("glow-orange", "15");
    createGlow("glow-selected", "30"); // 선택 시 더 강렬하게

    // 💡 클러스터 아이디별 동적 후광(Glow) 생성 (1겹으로 최적화)
    nodes.forEach(n => {
      if (n.clusterId != null) {
        const glowId = `glow-cluster-${n.clusterId}`;
        if (defs.select(`#${glowId}`).empty()) {
          const filter = defs.append("filter").attr("id", glowId).attr("x", "-400%").attr("y", "-400%").attr("width", "900%").attr("height", "900%");
          filter.append("feGaussianBlur").attr("stdDeviation", "20").attr("result", "coloredBlur");
          filter.append("feFlood").attr("flood-color", getClusterColor(n.clusterId)).attr("result", "glowColor");
          filter.append("feComposite").attr("in", "glowColor").attr("in2", "coloredBlur").attr("operator", "in").attr("result", "coloredBlur");

          const feMerge = filter.append("feMerge");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "SourceGraphic");
        }
      }
    });

    // 💡 [새로운 효과] enableEffects가 켜져 있을 때 진짜 별처럼 보이게 하는 방사형 그라데이션(Radial Gradient)
    if (enableEffects) {
      nodes.forEach(n => {
        const gradId = `star-grad-${n.clusterId ?? 'default'}`;
        if (defs.select(`#${gradId}`).empty()) {
          const color = getClusterColor(n.clusterId);
          const gradient = defs.append("radialGradient")
            .attr("id", gradId)
            .attr("cx", "50%")
            .attr("cy", "50%")
            .attr("r", "50%");

          // 중앙은 하얗게 타오르고
          gradient.append("stop").attr("offset", "0%").attr("stop-color", "#ffffff");
          gradient.append("stop").attr("offset", "5%").attr("stop-color", "#ffffff");
          // 중간은 클러스터 색상
          gradient.append("stop").attr("offset", "35%").attr("stop-color", color);
          // 바깥쪽은 색상이 퍼지면서 투명해짐
          gradient.append("stop").attr("offset", "100%").attr("stop-color", "rgba(0,0,0,0)");
        }
      });
    }

    // Zoom container
    const g = svg.append('g');

    let zoomRafId: number | null = null; // 💡 [메모리 누수 최적화] 줌 이벤트 프레임 취소용

    // Setup Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 2.5])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
        transformRef.current = event.transform;

        // 💡 1. 줌아웃 시 제목 숨기기 (완벽한 쓰로틀링으로 DOM 렉 최소화)
        const currentScale = event.transform.k;
        if (zoomRafId) cancelAnimationFrame(zoomRafId);
        zoomRafId = requestAnimationFrame(() => {
          g.selectAll('.node-text')
            .style('opacity', currentScale < 0.6 ? 0 : 1)
            .style('transition', 'opacity 0.2s ease');
        });

        // Update planet position if it's open
        if (planetWrapperRef.current && selectedNodeRef.current) {
          const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
          const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
          planetWrapperRef.current.style.left = `${sx - 25}px`;
          planetWrapperRef.current.style.top = `${sy - 25}px`;
          planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
        }
      });

    // Type casting because D3 typings for events can be strict
    svg.call(zoom as any);

    // Restore previous zoom/pan state seamlessly
    if (transformRef.current && transformRef.current !== d3.zoomIdentity) {
      svg.call(zoom.transform as any, transformRef.current);
    }

    svgSelectionRef.current = svg;
    zoomBehaviorRef.current = zoom;

    // Setup Simulation (초기 렌더링 시에는 현재 설정된 repulsionStrength 사용)
    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .alpha(0.3) // Start gently to prevent violent explosion of existing nodes
      .alphaDecay(0.05) // 💡 [최적화] 시뮬레이션 조기 안정화 (연산 시간 단축)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(Math.abs(repulsionStrength) * 0.3).strength(0.3)) // Pull connected nodes
      .force('charge', d3.forceManyBody().strength(repulsionStrength).theta(1.5)) // 💡 [최적화] Barnes-Hut 근사치 향상 (연산량 O(N log N) 개선)
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.03))
      .force('y', d3.forceY(height / 2).strength(0.03))
      .force('collide', d3.forceCollide<GraphNode>().radius(50));

    // Draw Links (💡 엣지 타입에 따른 색상 및 점선 적용)
    const link = g.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('class', 'link-item') // 👈 하이라이트 로직을 위해 클래스 추가
      .attr('stroke', '#ccd4df')
      .style('stroke-opacity', linkOpacity) // 💡 수정됨: 초기 렌더링 시 전역 설정의 밝기로 렌더링
      .attr('stroke-width', (d) => d.type === 'AUTO' ? 2 : 1.5)
      .attr('stroke-dasharray', (d) => d.type === 'MANUAL' ? '5,5' : 'none')
      .attr('x1', d => (d.source as GraphNode).x!)
      .attr('y1', d => (d.source as GraphNode).y!)
      .attr('x2', d => (d.target as GraphNode).x!)
      .attr('y2', d => (d.target as GraphNode).y!);

    // Draw Nodes
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .attr('class', 'cursor-pointer node-group')
      .attr('transform', d => `translate(${d.x},${d.y})`)
      .call(drag(simulation) as any);

    // Selection Bubble (Behind the main circle, creates the cyan glowing aura)
    node.append('circle')
      .attr('class', d => `selection-bubble selection-bubble-${d.id}`)
      .attr('r', 0) // start small
      .attr('fill', 'rgba(56, 189, 248, 0.15)') // Light sky blue fill
      .attr('stroke', '#38bdf8') // Bright sky blue outline
      .attr('stroke-width', 4)
      // 글로우 효과는 항상 유지
      .attr('filter', 'url(#glow-selected)')
      .style('opacity', 0)
      .style('pointer-events', 'none');


    // 👇 1. 빛 파장(Flare) 이펙트 (새 노드 전용)
    node.filter((d: any) => d.isNew)
      .append('circle')
      .attr('r', 0)
      .attr('fill', 'transparent')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 4)
      .style('opacity', 1)
      .style('pointer-events', 'none')
      .transition()
      .duration(1200)
      .ease(d3.easeCircleOut)
      .attr('r', 100)
      .style('opacity', 0)
      .attr('stroke-width', 0)
      .remove();

    // 💡 [클릭 범위 확장] 투명한 Hitbox 추가!
    node.append('circle')
      .attr('class', 'hitbox-circle')
      // 실제 크기보다 2.5배 넉넉하게 설정 (코어 65, 일반 30)
      .attr('r', (d: any) => d.isCore ? 65 : 30)
      .attr('fill', 'transparent')
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        if (d.isCore) return; // Ignore click on core

        const targetId = d.noteId || d.id;
        // Delegate: Single select (toggle), Multi-select, and FocusEvent issuing are handled by parent
        if (onNoteSelectRef.current) {
          onNoteSelectRef.current(targetId, d.title, event.ctrlKey || event.metaKey);
        }
      });

    // 👇 2. Node Circles 본체
    const nodeCircles = node.append('circle')
      .attr('class', d => `node-circle node-circle-${d.id}`)
      .attr('r', (d: any) => d.isNew ? 0 : (d.isCore ? 35 : 12))
      .attr('fill', d => {
        if (d.isCore) return '#ffffff';
        // 💡 1 & 2. enableEffects가 켜져 있으면 방사형 그라데이션 적용, 꺼져 있으면 단색 클러스터 색상 적용
        if (enableEffects) {
          return `url(#star-grad-${d.clusterId ?? 'default'})`;
        } else {
          return getClusterColor(d.clusterId);
        }
      })
      .attr('filter', d => {
        // 💡 후광(Glow)은 항상 유지 (이펙트 설정과 무관)
        if (!enableEffects) return 'none';
        if (d.isCore) return 'url(#glow-core)';
        if (d.clusterId != null) return `url(#glow-cluster-${d.clusterId})`;
        return d.colorType === 'cyan' ? 'url(#glow-cyan)' : 'url(#glow-orange)';
      })
      // 💡 테두리(stroke) 완전히 제거 (빛의 덩어리처럼 보이게)
      .attr('stroke-width', 0)
      // 💡 [변경] 실제 그려지는 원은 클릭 이벤트를 무시하고 Hitbox에게 위임
      .style('pointer-events', 'none');

    // 👇 3. 새 노드 본체 통통 튀며 등장(Bounce)하는 애니메이션
    nodeCircles.filter((d: any) => d.isNew)
      .transition()
      .duration(500)
      .ease(d3.easeExpOut)
      .attr('r', (d: any) => d.isCore ? 45 : 22)
      .attr('fill', '#ffffff')
      .transition()
      .duration(700)
      .ease(d3.easeBounceOut)
      .attr('r', (d: any) => d.isCore ? 35 : 12)
      .attr('fill', (d: any) => {
        if (d.isCore) return '#ffffff';
        // 등장 시에도 설정에 따라 색상/그라데이션 유지
        if (enableEffects) {
          return `url(#star-grad-${d.clusterId ?? 'default'})`;
        } else {
          return getClusterColor(d.clusterId);
        }
      });

    // Node Labels
    node.append('text')
      .attr('class', d => `node-text node-text-${d.id}`) // 💡 줌아웃 시 숨기기 위해 클래스 추가
      .attr('dy', d => {
        const level = nodeFontSizeLevel || 2;
        if (level === 1) return d.isCore ? 60 : 32;
        if (level === 3) return d.isCore ? 100 : 65;
        if (level === 4) return d.isCore ? 150 : 95;
        return d.isCore ? 78 : 43; // Lv.2 (Default)
      })
      .attr('text-anchor', 'middle')
      .text(d => d.title.length > 15 ? d.title.substring(0, 15) + '...' : d.title)
      .attr('fill', '#cbd5e1') // slate-300
      .style('font-size', d => {
        const level = nodeFontSizeLevel || 2;
        if (level === 1) return d.isCore ? '17px' : '15px';
        if (level === 3) return d.isCore ? '38px' : '34px';
        if (level === 4) return d.isCore ? '60px' : '52px';
        return d.isCore ? '23px' : '21px'; // Lv.2 (Default)
      })
      .attr('font-weight', d => d.isCore ? '700' : '400')
      .attr('letter-spacing', '0.5px')
      .style('opacity', transformRef.current.k < 0.6 ? 0 : 1)
      .style('user-select', 'none') // 👈 드래그/선택 방지 추가
      .style('pointer-events', 'none');

    svg.on('click', (event) => {
      if (event.target === svg.node()) {
        resetGraphState();
      }
    });

    // 💡 [최적화] 렌더링 부하를 절반으로 줄이는 Tick 스로틀링
    let tickCount = 0;

    // Tick update
    simulation.on('tick', () => {
      tickCount++;
      // 홀수 프레임 스킵 (단, 거의 멈춘 상태(alpha < 0.05)에서는 모두 그려서 정확한 위치 보장)
      if (tickCount % 2 !== 0 && simulation.alpha() > 0.05) return;

      link
        .attr('x1', d => (d.source as GraphNode).x!)
        .attr('y1', d => (d.source as GraphNode).y!)
        .attr('x2', d => (d.target as GraphNode).x!)
        .attr('y2', d => (d.target as GraphNode).y!);

      node
        .attr('transform', d => `translate(${d.x},${d.y})`);

      const now = Date.now();
      if (now - lastPersistedAtRef.current > 400) {
        persistNodePositions(nodes);
      }

      // Update Planet wrapper silently without re-renders
      if (selectedNodeRef.current && planetWrapperRef.current) {
        const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
        const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
        planetWrapperRef.current.style.left = `${sx - 25}px`;
        planetWrapperRef.current.style.top = `${sy - 25}px`;
        planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
      }
    });

    // Handle container resize (e.g. sidebar toggle)
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries.length || !containerRef.current) return;
      const { width: newWidth, height: newHeight } = entries[0].contentRect;

      // Update SVG viewBox to prevent scaling distortion
      svg.attr('viewBox', [0, 0, newWidth, newHeight]);

      // Update force centers so graph glides to new center
      simulation.force('center', d3.forceCenter(newWidth / 2, newHeight / 2));
      simulation.force('x', d3.forceX(newWidth / 2).strength(0.03));
      simulation.force('y', d3.forceY(newHeight / 2).strength(0.03));

      // Gently restart simulation if it was stopped
      if (simulation.alpha() < 0.1) {
        simulation.alpha(0.3).restart();
      }

      // Immediately sync orbit position during resize frame
      if (selectedNodeRef.current && planetWrapperRef.current) {
        const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
        const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
        planetWrapperRef.current.style.left = `${sx - 25}px`;
        planetWrapperRef.current.style.top = `${sy - 25}px`;
        planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
      }
    });

    resizeObserver.observe(containerRef.current);

    // Save simulation instance to extract positions on next update
    simulationRef.current = simulation;

    if (nodesData.length > 0) {
      isInitialRender.current = false;
    }

    // Cleanup
    return () => {
      persistNodePositions(simulation.nodes());
      resizeObserver.disconnect();
      simulation.on('tick', null); // 💡 [메모리 누수 최적화] 좀비 리스너 제거
      simulation.stop();
    };
  }, [nodesHash, edgesHash, enableEffects, linkOpacity, nodeFontSizeLevel]); // 💡 nodeFontSizeLevel 의존성 추가

  // 💡 실시간 척력(중력) 업데이트 (그래프 리렌더링 없이 부드럽게 간격만 조절)
  useEffect(() => {
    if (simulationRef.current) {
      // 1. 척력 업데이트 (최적화 옵션 theta 1.5 유지)
      simulationRef.current.force('charge', d3.forceManyBody().strength(repulsionStrength).theta(1.5));

      // 2. 💡 엣지 길이 실시간 업데이트
      const linkForce = simulationRef.current.force('link') as d3.ForceLink<GraphNode, GraphLink>;
      if (linkForce) {
        linkForce.distance(Math.abs(repulsionStrength) * 0.3); // 척력이 세지면 선도 같이 길어짐
      }

      // 부드럽게 다시 자리 잡기 시작
      simulationRef.current.alpha(0.3).restart();
    }
  }, [repulsionStrength]);

  // repulsionStrength useEffect preserves here

  // 💡 [핵심] 노드 글꼴 크기 실시간 강제 동기화 (useLayoutEffect를 통한 즉각 반영)
  React.useLayoutEffect(() => {
    if (!containerRef.current) return;
    const svg = d3.select(containerRef.current).select('svg');
    if (svg.empty()) return;

    // 단계별 폰트 스타일 강제 업데이트 (transition 없이 즉시 적용)
    svg.selectAll('.node-text')
      .style('font-size', (d: any) => {
        const level = nodeFontSizeLevel || 2;
        if (level === 1) return d.isCore ? '17px' : '15px';
        if (level === 3) return d.isCore ? '38px' : '34px';
        if (level === 4) return d.isCore ? '60px' : '52px';
        return d.isCore ? '23px' : '21px';
      })
      .attr('dy', (d: any) => {
        // 이미 궤도 메뉴를 위해 밀려난 상태라면 그 위치 유지(또는 비례해서 재조정)
        const isSel = d.id === selectedNodeId || (d.noteId && d.noteId === selectedNodeId);
        if (isSel && !isMultiSelectMode) {
          // 글씨가 커질수록 더 아래로 밀어줌
          const level = nodeFontSizeLevel || 2;
          if (level >= 3) return d.isCore ? 160 : 130;
          return d.isCore ? 150 : 120;
        }

        const level = nodeFontSizeLevel || 2;
        if (level === 1) return d.isCore ? 60 : 32;
        if (level === 3) return d.isCore ? 100 : 75;
        if (level === 4) return d.isCore ? 150 : 120;
        return d.isCore ? 78 : 43; // Lv.2
      });
  }, [nodeFontSizeLevel, selectedNodeId, isMultiSelectMode]);

  // Sync D3 visual selection state smoothly without re-rendering SVG
  useEffect(() => {
    if (!containerRef.current) return;

    const isSelected = !!selectedNodeId && !isMultiSelectMode;
    const neighbors = new Set<string>();

    if (isSelected) {
      edgesData.forEach(edge => {
        const sNoteId = edge.sourceNoteId.toString();
        const tNoteId = edge.targetNoteId.toString();

        if (sNoteId === selectedNodeId || tNoteId === selectedNodeId) {
          const neighborNoteId = sNoteId === selectedNodeId ? tNoteId : sNoteId;
          // Map back to the exact graph ID (id) using nodesData
          const neighborNode = nodesData.find(n => n.noteId === neighborNoteId);
          if (neighborNode) {
            neighbors.add(neighborNode.id);
          }
        }
      });
    }

    const svg = d3.select(containerRef.current);

    // 1. Update the glowing blue aura behind nodes
    svg.selectAll('.selection-bubble')
      .transition()
      .duration(300)
      .ease(d3.easeBackOut.overshoot(1.5)) // Bouncy pop-out effect
      .style('opacity', (d: any) => {
        if (d.isCore) return 0;
        const targetId = d.noteId || d.id;
        const isSel = isMultiSelectMode
          ? multiSelectedNodeIds.includes(targetId)
          : selectedNodeId === targetId;
        return isSel ? 1 : 0;
      })
      .attr('r', (d: any) => {
        if (d.isCore) return 0;
        const targetId = d.noteId || d.id;
        const isSel = isMultiSelectMode
          ? multiSelectedNodeIds.includes(targetId)
          : selectedNodeId === targetId;
        return isSel ? 22 : 0; // Expand from center natively
      });

    // 2. Highlight selected node + neighbors, dim others
    svg.selectAll('.node-group')
      .transition()
      .duration(300)
      .style('opacity', (d: any) => {
        if (!isSelected) return 1;
        // Robust ID check to handle both stable graph IDs and temp IDs
        const isSel = d.id === selectedNodeId || (d.noteId && d.noteId === selectedNodeId);
        const isTarget = isSel || neighbors.has(d.id);
        return isTarget ? 1 : 0.15;
      });

    // 3. Highlight connected links, dim others
    svg.selectAll('.link-item')
      .transition()
      .duration(300)
      .style('stroke-opacity', (d: any) => {
        if (!isSelected) return linkOpacity; // 💡 수정됨: 하드코딩된 0.6 대신 전역 상태(linkOpacity) 반환!
        const sId = (d.source as any).id || d.source;
        const tId = (d.target as any).id || d.target;

        // Check if either side matches the selected node's graph ID or business ID
        const isRelated = sId === selectedNodeId || tId === selectedNodeId ||
          (d.source as any).noteId === selectedNodeId ||
          (d.target as any).noteId === selectedNodeId;

        return isRelated ? 1 : 0.05;
      })
      .attr('stroke-width', (d: any) => {
        if (!isSelected) return 1.5;
        const sId = (d.source as any).id || d.source;
        const tId = (d.target as any).id || d.target;
        const isRelated = sId === selectedNodeId || tId === selectedNodeId ||
          (d.source as any).noteId === selectedNodeId ||
          (d.target as any).noteId === selectedNodeId;
        return isRelated ? 3 : 1;
      });


  }, [isMultiSelectMode, multiSelectedNodeIds, selectedNodeId, nodesHash, edgesHash, linkOpacity]); // 💡 수정됨: 의존성 배열에 linkOpacity 추가

  // 💡 [추가] 초기 렌더링 이후 플래그를 변경하여 이후에 추가되는 노드들이 '신규'로 판별되게 합니다.
  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
    }
  }, [nodesHash]);

  // Drag behavior generator
  function drag(simulation: d3.Simulation<GraphNode, undefined>) {
    return d3.drag<SVGGElement, GraphNode>()
      .on('start', (event) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      })
      .on('drag', (event) => {
        event.subject.fx = event.x;
        event.subject.fy = event.y;

        // Use selectedNodeRef instead of selectedNodeId to avoid React stale closure bug inside D3 boundary
        if (selectedNodeRef.current && selectedNodeRef.current.id === event.subject.id && planetWrapperRef.current) {
          const sx = transformRef.current.applyX(event.x);
          const sy = transformRef.current.applyY(event.y);
          planetWrapperRef.current.style.left = `${sx - 25}px`;
          planetWrapperRef.current.style.top = `${sy - 25}px`;
          planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
        }
      })
      .on('end', (event) => {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
        persistNodePositions(simulation.nodes());
      });
  }



  return (
    <div className="w-full h-full relative bg-transparent overflow-hidden">
      {/* Container for SVG */}
      <div ref={containerRef} className="w-full h-full absolute inset-0 z-0"></div>

      {/* Planet Menu for the currently selected node */}
      {selectedNodeId && selectedNodeRef.current && !isMultiSelectMode && (
        <div
          key={selectedNodeId}
          ref={planetWrapperRef}
          className="absolute pointer-events-auto origin-center"
          style={{
            left: 0,
            top: 0,
            width: '65px',
            height: '65px',
            transform: `scale(${transformRef.current?.k || 1})`,
            userSelect: 'none',
            WebkitUserDrag: 'none',
            display: showOrbitMenu ? 'block' : 'none'
          } as React.CSSProperties}
        >
          {(() => {
            // 💡 최신 nodesData에서 현재 선택된 노드의 최신 상태를 가져옴 (visibility 동기화용)
            const selectedNodeData = nodesData.find(n => n.id === (selectedNodeRef.current?.id || selectedNodeId));
            const isPrivate = selectedNodeData?.visibility === 'PRIVATE';

            const handleToggleVisibilityInternal = async () => {
              if (isUpdatingVisibility) return;

              if (!selectedNodeData || !selectedNodeData.noteId || !onToggleVisibility) return;
              setIsUpdatingVisibility(true);
              try {
                await onToggleVisibility(Number(selectedNodeData.noteId), selectedNodeData.visibility || 'PRIVATE');
              } finally {
                setIsUpdatingVisibility(false);
              }
            };

            return (
              <Planet
                centerContent={
                  <div
                    className="w-[50px] h-[50px] rounded-full opacity-0 cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      resetGraphState();
                    }}
                  />
                }
                open={true}
                hideOrbit={false}
                orbitRadius={80}
                bounceOnClose
                rotation={105}
                bounceDirection="BOTTOM"
              >
                {/* Actions */}
                <button
                  className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
                  title="에디터 열기"
                  onClick={() => {
                    if (selectedNodeRef.current && selectedNodeRef.current.noteId) {
                      if (onOpenEditor) onOpenEditor(selectedNodeRef.current.noteId, selectedNodeRef.current.title);
                      else onNoteSelect(selectedNodeRef.current.noteId);
                    }
                  }}
                >
                  <span className="text-[21px]">📝</span>
                </button>

                {/* Visibility Toggle (Replaces Info) */}
                <button
                  className={`w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center transition-all 
                    ${(isUpdatingVisibility || isLLMAnalyzing) ? 'opacity-30 cursor-not-allowed' : 'hover:scale-110 hover:bg-slate-800 hover:border-blue-400'} 
                    ${isPrivate ? 'text-amber-500' : 'text-blue-400'}`}
                  title={isLLMAnalyzing ? "AI 분석 중에는 변경할 수 없습니다" : (isPrivate ? "공개로 전환" : "비공개로 전환")}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleVisibilityInternal();
                  }}
                  disabled={isUpdatingVisibility || isLLMAnalyzing}
                >
                  {isPrivate ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  )}
                </button>

                <button
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isPrivate || isLLMAnalyzing
                    ? 'bg-slate-800 border border-slate-600 text-slate-500 cursor-not-allowed opacity-30'
                    : 'bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] hover:bg-slate-800 hover:border-blue-400 hover:scale-110 text-slate-200'
                    }`}
                  title={isLLMAnalyzing ? "AI 분석 중에는 연관 탐색을 할 수 없습니다" : (isPrivate ? '비공개 노드는 연관 탐색을 할 수 없습니다' : '연관 탐색')}
                  onClick={(e) => {
                    if (isPrivate || isLLMAnalyzing) {
                      e.preventDefault();
                      return;
                    }
                    handleShowRelatedClick(selectedNodeId!);
                  }}
                  disabled={isPrivate || isLLMAnalyzing}
                >
                  <span className="text-[21px]">🌐</span>
                </button>

                <button
                  className={`w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center transition-all 
                    ${isLLMAnalyzing ? 'opacity-30 cursor-not-allowed' : 'hover:bg-red-900/50 hover:border-red-500 hover:scale-110 text-red-400'}`}
                  title={isLLMAnalyzing ? "AI 분석 중에는 삭제할 수 없습니다" : "삭제"}
                  onClick={() => {
                    if (isLLMAnalyzing) return;
                    if (selectedNodeRef.current && selectedNodeRef.current.noteId && onDeleteNode) {
                      onDeleteNode(selectedNodeRef.current.noteId, selectedNodeRef.current.title);
                    }
                  }}
                  disabled={isLLMAnalyzing}
                >
                  <span className="text-[21px]">🗑️</span>
                </button>

                {/* Multi Select */}
                <button
                  className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
                  title="다중 선택"
                  onClick={() => {
                    setIsMultiSelectMode(true);
                    onNodeFocus(null);
                  }}
                >
                  <span className="text-[21px]">☑️</span>
                </button>
              </Planet>
            );
          })()}
        </div>
      )}

      {/* Big Bang Transition Overlay */}
      {bigBangState.phase !== 'hidden' && (
        <BigBangTransition
          phase={bigBangState.phase}
          originX={bigBangState.x}
          originY={bigBangState.y}
          onAnimationTriggerNavigate={() => {
            if (bigBangState.nodeId) {
              onShowRelated(bigBangState.nodeId, bigBangState.localX, bigBangState.localY, bigBangState.prefetchedData);
              selectedNodeRef.current = null;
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

export default WorkspaceGraphView;
