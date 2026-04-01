import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Planet } from 'react-planet';
import StarryBackground from '../../shared/components/StarryBackground';
import { expandGraph, appendExpandedNotes } from '../../shared/api/graph';
import { useSettingsStore } from '@/shared/store/settingsStore'; // 💡 전역 설정 임포트

interface RelatedNotesGraphViewProps {
  nodeId: string;
  originX?: number;
  originY?: number;
  prefetchedData?: any; // Added to avoid white screen loading
  onBack: () => void;
  onAppendComplete?: () => void;
  onDataLoaded?: (core: any, publicNotes: any[]) => void;
  onNoteSelect?: (noteId: string, title?: string) => void;
  selectedNodeId: string | null;
  focusEvent?: { id: string, timestamp: number } | null;
  isMultiSelectMode: boolean;
  multiSelectedNodeIds: string[];
  setIsMultiSelectMode: (val: boolean) => void;
  setMultiSelectedNodeIds: (ids: string[] | ((prev: string[]) => string[])) => void;
  isLLMAnalyzing?: boolean;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  isCenter: boolean;
  title: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}

const RelatedNotesGraphView: React.FC<RelatedNotesGraphViewProps> = ({
  nodeId, originX, originY, prefetchedData, onBack, onAppendComplete, onDataLoaded, onNoteSelect,
  selectedNodeId: propsSelectedNodeId, focusEvent, isMultiSelectMode, multiSelectedNodeIds,
  setIsMultiSelectMode, setMultiSelectedNodeIds, isLLMAnalyzing = false
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const planetWrapperRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [isAppending, setIsAppending] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeTitle, setSelectedNodeTitle] = useState<string>('');

  // Refs for D3 tracking without stale closures
  const isMultiSelectModeRef = useRef<boolean>(isMultiSelectMode);
  const selectedNodeRef = useRef<GraphNode | null>(null);
  const transformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const svgSelectionRef = useRef<any>(null);
  const zoomBehaviorRef = useRef<any>(null);

  // 💡 [버그 픽스] 설정 변경 시 물리 엔진 재시작에 필요한 참조 추가
  const simulationRef = useRef<d3.Simulation<GraphNode, undefined> | null>(null);

  // 💡 첫 렌더링(애니메이션) 여부 판별용 Ref 추가
  const isInitialRender = useRef<boolean>(true);

  // 💡 SVG 효과 토글 및 선 밝기, 노드 폰트 크기 상태 가져오기
  const { repulsionStrength, enableEffects, linkOpacity, nodeFontSizeLevel } = useSettingsStore();

  // 💡 확장 뷰 전용 신비로운 오로라 색상
  const NEW_NODE_COLOR = '#00f2fe';

  // Sync internal selectedNodeId with prop (from Sidebar/Search)
  useEffect(() => {
    if (!simulationRef.current) return;

    if (propsSelectedNodeId) {
      const node = simulationRef.current.nodes().find(n => n.id === propsSelectedNodeId);
      if (node && !node.isCenter) {
        if (!isMultiSelectMode) {
          selectedNodeRef.current = node;
          setSelectedNodeId(node.id);
          setSelectedNodeTitle(node.title);
          setMultiSelectedNodeIds([node.id]);

          // Update planet position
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
    } else {
      setSelectedNodeId(null);
      selectedNodeRef.current = null;
    }
  }, [propsSelectedNodeId, isMultiSelectMode, setMultiSelectedNodeIds]);

  // Sync focusEvent for camera panning
  useEffect(() => {
    if (!simulationRef.current || !containerRef.current || !svgSelectionRef.current) return;
    if (!focusEvent) return;

    const targetId = focusEvent.id;
    const node = simulationRef.current.nodes().find(n => n.id === targetId);
    if (node && node.x !== undefined && node.y !== undefined && !node.isCenter) {
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;
      const targetK = transformRef.current?.k || 0.45;

      const centerTx = (width / 2) - node.x * targetK;
      const centerTy = (height / 2) - node.y * targetK;

      svgSelectionRef.current
        .transition()
        .duration(800)
        .ease(d3.easeCubicOut)
        .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(centerTx, centerTy).scale(targetK));
    }
  }, [focusEvent]);

  useEffect(() => {
    isMultiSelectModeRef.current = isMultiSelectMode;
  }, [isMultiSelectMode]);

  useEffect(() => {
    if (!containerRef.current) return;

    let simulation: d3.Simulation<GraphNode, undefined> | null = null;
    let currentResizeObserver: ResizeObserver | null = null;

    const initGraph = async () => {
      setLoading(true);
      try {
        const container = containerRef.current;
        if (!container) return;
        let responseData = prefetchedData;
        if (!responseData) {
          const res = await expandGraph({ baseNoteId: Number(nodeId) });
          responseData = res.data;
        }

        if (!responseData || !responseData.nodes || responseData.nodes.length === 0) {
          console.error("No node data returned");
          setLoading(false);
          return;
        }

        if (onDataLoaded) {
          const validNodes = responseData.nodes.filter((n: any) => n && n.noteId != null);
          const coreNode = validNodes.find((n: any) => n.noteId.toString() === nodeId);
          const pubNodes = validNodes.filter((n: any) => n.noteId.toString() !== nodeId);
          onDataLoaded(coreNode, pubNodes);
        }

        const width = container.clientWidth;
        const height = container.clientHeight;

        const cx = originX !== undefined ? originX : (width / 2);
        const cy = originY !== undefined ? originY : (height / 2);

        // 💡 [버그 픽스] 설정 변경 시 노드들이 중앙에서 다시 폭발하며 줌아웃되는 현상을 막기 위해 이전 좌표 저장
        const oldNodesMap = new Map<string, GraphNode>();
        if (simulationRef.current) {
          simulationRef.current.nodes().forEach((oldNode: GraphNode) => {
            oldNodesMap.set(oldNode.id, oldNode);
          });
        }

        d3.select(container).select("svg").remove();

        const nodes: GraphNode[] = (responseData.nodes || [])
          .filter((n: any) => n && n.noteId != null)
          .map((n: any) => {
            const idStr = n.noteId.toString();
            const isCenter = idStr === nodeId;
            const oldNode = oldNodesMap.get(idStr);

            return {
              id: idStr,
              isCenter,
              title: n.title,
              // 💡 이전 좌표가 있으면 유지하여 폭발(줌아웃) 현상 방지
              x: oldNode ? oldNode.x : (isCenter ? cx : cx + (Math.random() - 0.5) * 30),
              y: oldNode ? oldNode.y : (isCenter ? cy : cy + (Math.random() - 0.5) * 30),
              vx: oldNode ? oldNode.vx : 0,
              vy: oldNode ? oldNode.vy : 0,
              ...(isCenter && { fx: cx, fy: cy })
            };
          });

        // 💡 [수정] 재렌더링 후에도 궤도가 따라오도록 selectedNodeRef 동기화
        if (propsSelectedNodeId || selectedNodeId) {
          const targetId = propsSelectedNodeId || selectedNodeId;
          const newNode = nodes.find(n => n.id === targetId);
          if (newNode) {
            selectedNodeRef.current = newNode;
          }
        }

        const nodeIdSet = new Set(nodes.map(n => n.id));

        const links: GraphLink[] = (responseData.edges || [])
          .map((e: any) => {
            const s = (e.fromNoteId ?? e.sourceNoteId ?? e.note1Id ?? e.source)?.toString();
            const t = (e.toNoteId ?? e.targetNoteId ?? e.note2Id ?? e.target)?.toString();
            return { source: s, target: t };
          })
          .filter((link: GraphLink) => {
            const sId = typeof link.source === 'string' ? link.source : (link.source as any).id;
            const tId = typeof link.target === 'string' ? link.target : (link.target as any).id;
            return !!sId && !!tId && nodeIdSet.has(sId) && nodeIdSet.has(tId);
          });

        const svg = d3.select(container)
          .append('svg')
          .attr('width', '100%')
          .attr('height', '100%')
          .attr('viewBox', [0, 0, width, height]);

        svgSelectionRef.current = svg;
        const defs = svg.append("defs");

        // 💡 1. 렌더링 성능을 위해 feMergeNode 깊이 최소화
        const createGlow = (id: string, stdDeviation: string = "25") => {
          const filter = defs.append("filter").attr("id", id).attr("x", "-400%").attr("y", "-400%").attr("width", "900%").attr("height", "900%");
          filter.append("feGaussianBlur").attr("stdDeviation", stdDeviation).attr("result", "coloredBlur");
          const feMerge = filter.append("feMerge");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "SourceGraphic");
        };

        createGlow("glow-core", "25");
        createGlow("glow-selected", "30");

        // 주변 노드용 오로라 글로우
        if (defs.select(`#glow-public`).empty()) {
          const filter = defs.append("filter").attr("id", "glow-public").attr("x", "-400%").attr("y", "-400%").attr("width", "900%").attr("height", "900%");
          filter.append("feGaussianBlur").attr("stdDeviation", "20").attr("result", "coloredBlur");
          filter.append("feFlood").attr("flood-color", NEW_NODE_COLOR).attr("result", "glowColor");
          filter.append("feComposite").attr("in", "glowColor").attr("in2", "coloredBlur").attr("operator", "in").attr("result", "coloredBlur");

          const feMerge = filter.append("feMerge");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "coloredBlur"); // 중첩
          feMerge.append("feMergeNode").attr("in", "SourceGraphic");
        }

        // 💡 2. 진짜 별 같은 방사형 그라데이션 (은은한 중심부)
        if (enableEffects) {
          const gradId = "star-grad-public";
          if (defs.select(`#${gradId}`).empty()) {
            const gradient = defs.append("radialGradient")
              .attr("id", gradId)
              .attr("cx", "50%")
              .attr("cy", "50%")
              .attr("r", "50%");

            gradient.append("stop").attr("offset", "0%").attr("stop-color", "#ffffff");
            gradient.append("stop").attr("offset", "5%").attr("stop-color", "#ffffff");
            gradient.append("stop").attr("offset", "35%").attr("stop-color", NEW_NODE_COLOR);
            gradient.append("stop").attr("offset", "100%").attr("stop-color", "rgba(0,0,0,0)");
          }
        }

        const g = svg.append('g');

        let zoomRafId: number | null = null; // 💡 [메모리 누수 최적화] 프레임 취소용

        const zoom = d3.zoom<SVGSVGElement, unknown>()
          .scaleExtent([0.1, 4])
          .on('zoom', (event) => {
            g.attr('transform', event.transform);
            transformRef.current = event.transform;

            // 💡 줌아웃 시 글자 숨김 통일 (확실한 스케줄링 취소를 통한 쓰로틀링 적용)
            const currentScale = event.transform.k;
            if (zoomRafId) cancelAnimationFrame(zoomRafId);
            zoomRafId = requestAnimationFrame(() => {
              g.selectAll('.public-title')
                .style('opacity', currentScale < 0.6 ? 0 : 1);
              g.selectAll('.core-title')
                .style('opacity', currentScale < 0.6 ? 0 : 1);
            });

            if (planetWrapperRef.current && selectedNodeRef.current) {
              const sx = event.transform.applyX(selectedNodeRef.current.x!);
              const sy = event.transform.applyY(selectedNodeRef.current.y!);
              planetWrapperRef.current.style.left = `${sx - 25}px`;
              planetWrapperRef.current.style.top = `${sy - 25}px`;
              planetWrapperRef.current.style.transform = `scale(${event.transform.k})`;
            }
          });

        svg.call(zoom as any);
        zoomBehaviorRef.current = zoom;

        const targetScale = 0.45;
        const targetTx = (width / 2) - targetScale * cx;
        const targetTy = (height / 2) - targetScale * cy;

        // 💡 [수정] 설정 변경 시 줌 초기화/애니메이션 재발동 방지 처리
        if (isInitialRender.current && originX !== undefined && originY !== undefined) {
          const startScale = 150;
          const startTx = originX - startScale * cx;
          const startTy = originY - startScale * cy;

          // 처음 접속 시에만 빅뱅 축소 애니메이션 재생
          svg.call(zoom.transform as any, d3.zoomIdentity.translate(startTx, startTy).scale(startScale));
          svg.transition()
            .duration(1200)
            .ease(d3.easeExpOut)
            .call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale))
            .on('end', () => {
              zoom.scaleExtent([0.1, 4]); // 애니메이션 끝난 후 4배 제한
            });

          isInitialRender.current = false; // 첫 렌더링 마킹 완료
        } else {
          // 설정 변경 등 리렌더링 시 기존 줌/이동 위치 완벽하게 복구
          if (transformRef.current && transformRef.current !== d3.zoomIdentity) {
            svg.call(zoom.transform as any, transformRef.current);
          } else {
            svg.call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale));
          }
          zoom.scaleExtent([0.1, 4]);
        }

        simulation = d3.forceSimulation<GraphNode>(nodes)
          .alphaDecay(0.05) // 💡 [최적화] 시뮬레이션 조기 안정화
          .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(Math.abs(repulsionStrength) * 0.3))
          .force('charge', d3.forceManyBody().strength(repulsionStrength).theta(1.5)) // 💡 [최적화] Barnes-Hut 오차 범위 완화
          .force('collide', d3.forceCollide().radius((d: any) => (d as GraphNode).isCenter ? 50 : 40));

        // 💡 엣지 색상 밝기 상향 및 전역 투명도 적용 (점선/실선 유지)
        const link = g.append('g')
          .attr('class', 'graph-link-group')
          .attr('stroke', '#ccd4df') // 💡 점선 기본 밝기 상향 (가시성 증가)
          .selectAll('line')
          .data(links)
          .join('line')
          .attr('stroke-dasharray', '5,5') // 주변 노드와의 연결이므로 점선으로 통일
          .attr('stroke-width', 1.5)
          .style('stroke-opacity', linkOpacity); // 💡 초기 렌더링 투명도 연동

        const node = g.append('g')
          .selectAll('g')
          .data(nodes)
          .join('g')
          .attr('class', 'cursor-pointer node-group')
          .call(drag(simulation) as any)
          .on('mouseover', function (_event, d: GraphNode) {
            if (!d.isCenter && transformRef.current.k >= 0.6) {
              d3.select(this).select('.public-title').style('opacity', 1);
            }
          })
          .on('mouseout', function (_event, d: GraphNode) {
            if (!d.isCenter) d3.select(this).select('.public-title').style('opacity', 0);
          })
          .on('click', function (event, d: GraphNode) {
            if (d.isCenter) return;
            event.stopPropagation();

            if (isMultiSelectMode) {
              setMultiSelectedNodeIds(prev => {
                const isSelected = prev.includes(d.id);
                const next = isSelected ? prev.filter(id => id !== d.id) : [...prev, d.id];
                return next;
              });
            } else {
              selectedNodeRef.current = d;
              setSelectedNodeId(d.id);
              setSelectedNodeTitle(d.title);
              setMultiSelectedNodeIds([d.id]);

              // 💡 카메라 Panning (이동) 로직 추가
              if (container && svgSelectionRef.current && zoom) {
                const width = container.clientWidth;
                const height = container.clientHeight;
                const targetK = transformRef.current.k;

                const centerTx = (width / 2) - d.x! * targetK;
                const centerTy = (height / 2) - d.y! * targetK;

                svgSelectionRef.current
                  .transition()
                  .duration(800)
                  .ease(d3.easeCubicOut)
                  .call(zoom.transform as any, d3.zoomIdentity.translate(centerTx, centerTy).scale(targetK));
              }

              setTimeout(() => {
                if (planetWrapperRef.current && transformRef.current) {
                  const sx = transformRef.current.applyX(d.x!);
                  const sy = transformRef.current.applyY(d.y!);
                  planetWrapperRef.current.style.left = `${sx - 25}px`;
                  planetWrapperRef.current.style.top = `${sy - 25}px`;
                  planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
                }
              }, 0);
            }
          });

        svg.on('click', () => {
          selectedNodeRef.current = null;
          setSelectedNodeId(null);
          setIsMultiSelectMode(false);
          setMultiSelectedNodeIds([]);
        });

        // 💡 중심 노드 렌더링 (하얗게, 테두리 제거)
        const centerGroup = node.filter(d => d.isCenter);
        centerGroup.append('circle')
          .attr('class', 'hitbox-circle')
          .attr('r', 40)
          .attr('fill', 'transparent')
          .style('cursor', 'pointer');

        centerGroup.append('circle')
          .attr('class', 'core-node-circle')
          .attr('r', 28)
          .attr('fill', '#ffffff')
          .attr('filter', enableEffects ? 'url(#glow-core)' : 'none')
          .attr('stroke-width', 0) // 테두리 없음
          .style('pointer-events', 'none');

        centerGroup.append('text')
          .attr('class', 'core-title')
          .attr('dy', () => {
            const level = nodeFontSizeLevel || 2;
            if (level === 1) return 60;
            if (level === 3) return 100;
            if (level === 4) return 150;
            return 60; // Lv.2
          })
          .attr('text-anchor', 'middle')
          .text(d => d.title.length > 15 ? d.title.substring(0, 15) + '...' : d.title)
          .attr('fill', '#ffffff')
          .style('font-size', () => {
            const level = nodeFontSizeLevel || 2;
            if (level === 1) return '17px';
            if (level === 3) return '38px';
            if (level === 4) return '60px';
            return '23px'; // Lv.2
          })
          .attr('font-weight', '700')
          .attr('letter-spacing', '1px')
          .style('transition', 'opacity 0.2s ease-in-out');

        // 💡 주변 노드 렌더링 (오로라 색상, 그라데이션, 테두리 제거)
        const publicGroup = node.filter(d => !d.isCenter);

        // [추가] 주변 노드 투명 Hitbox (반경 35)
        publicGroup.append('circle')
          .attr('class', 'hitbox-circle')
          .attr('r', 35)
          .attr('fill', 'transparent')
          .style('cursor', 'pointer');

        publicGroup.append('circle')
          .attr('class', d => `selection-ring selection-ring-${d.id}`)
          .attr('r', 24)
          .attr('fill', 'rgba(56, 189, 248, 0.15)')
          .attr('stroke', '#38bdf8')
          .attr('stroke-width', 3)
          .attr('filter', enableEffects ? 'url(#glow-selected)' : 'none')
          .style('opacity', 0)
          .style('pointer-events', 'none');

        publicGroup.append('circle')
          .attr('r', 16)
          .attr('fill', enableEffects ? 'url(#star-grad-public)' : NEW_NODE_COLOR)
          .attr('filter', enableEffects ? 'url(#glow-public)' : 'none')
          .attr('stroke-width', 0); // 테두리 없음

        publicGroup.append('text')
          .attr('class', 'public-title')
          .attr('dy', () => {
            const level = nodeFontSizeLevel || 2;
            if (level === 1) return 32;
            if (level === 3) return 75;
            if (level === 4) return 110;
            return 48; // Lv.2
          })
          .attr('text-anchor', 'middle')
          .text(d => d.title.length > 15 ? d.title.substring(0, 15) + '...' : d.title)
          .attr('fill', '#cbd5e1')
          .style('font-size', () => {
            const level = nodeFontSizeLevel || 2;
            if (level === 1) return '15px';
            if (level === 3) return '34px';
            if (level === 4) return '52px';
            return '21px'; // Lv.2
          })
          .attr('font-weight', '600')
          .attr('letter-spacing', '0.5px')
          .style('opacity', 0)
          .style('transition', 'opacity 0.2s ease-in-out');

        // 💡 [최적화] 렌더링 부하를 절반으로 줄이는 Tick 스로틀링
        let tickCount = 0;

        simulation.on('tick', () => {
          tickCount++;
          // 홀수 프레임 스킵 (거의 멈췄을 땐 스킵 해제)
          if (tickCount % 2 !== 0 && simulation!.alpha() > 0.05) return;

          link
            .attr('x1', d => ((d.source as unknown) as GraphNode).x!)
            .attr('y1', d => ((d.source as unknown) as GraphNode).y!)
            .attr('x2', d => ((d.target as unknown) as GraphNode).x!)
            .attr('y2', d => ((d.target as unknown) as GraphNode).y!);

          node.attr('transform', d => `translate(${d.x},${d.y})`);

          if (selectedNodeRef.current && planetWrapperRef.current) {
            const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
            const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
            planetWrapperRef.current.style.left = `${sx - 25}px`;
            planetWrapperRef.current.style.top = `${sy - 25}px`;
            planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
          }
        });

        // 💡 [추가] 리사이즈 대응: 사이드바 개폐 등으로 컨테이너 크기 변할 때 궤도 메뉴 위치 보정
        const resizeObserver = new ResizeObserver((entries) => {
          if (!entries.length || !container) return;
          const { width: w, height: h } = entries[0].contentRect;

          // SVG viewBox 업데이트로 왜곡 방지
          svg.attr('viewBox', [0, 0, w, h]);

          if (simulationRef.current) {
            simulationRef.current.force('center', d3.forceCenter(w / 2, h / 2));
            // 리사이즈 시에는 시뮬레이션을 좀 더 강하게 다시 시작하여 중앙으로 모이게 함
            simulationRef.current.alpha(0.3).restart();
          }

          // 궤도 메뉴 실시간 재배치 (리사이즈 프레임 동기화)
          if (planetWrapperRef.current && selectedNodeRef.current && transformRef.current) {
            const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
            const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
            planetWrapperRef.current.style.left = `${sx - 25}px`;
            planetWrapperRef.current.style.top = `${sy - 25}px`;
            planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
          }
        });
        resizeObserver.observe(container);
        currentResizeObserver = resizeObserver;

        simulationRef.current = simulation;
        setLoading(false);
      } catch (err) {
        console.error("Expand graph error:", err);
        setLoading(false);
      }
    };

    initGraph();

    return () => {
      if (currentResizeObserver) currentResizeObserver.disconnect();
      if (simulationRef.current) {
        simulationRef.current.on('tick', null); // 💡 [메모리 누수 최적화] 좀비 리스너 제거
        simulationRef.current.stop();
      }
    };
  }, [nodeId, originX, originY, prefetchedData]); // 💡 의존성 배열 유지 (리렌더 방지)

  // 💡 [수정] 실시간 선 밝기 업데이트 로직 (전체 렌더링 없이 DOM 속성만 조작)

  useEffect(() => {
    if (!containerRef.current) return;
    const svg = d3.select(containerRef.current);

    svg.selectAll('.core-node-circle')
      .attr('filter', enableEffects ? 'url(#glow-core)' : 'none');

    svg.selectAll('.public-node-circle')
      .attr('fill', enableEffects ? 'url(#star-grad-public)' : NEW_NODE_COLOR)
      .attr('filter', enableEffects ? 'url(#glow-public)' : 'none');

    svg.selectAll('.selection-ring')
      .attr('filter', enableEffects ? 'url(#glow-selected)' : 'none');
  }, [enableEffects]);

  // 💡 [추가] 실시간 척력(repulsionStrength) 업데이트 로직
  useEffect(() => {
    if (simulationRef.current) {
      // 1. 척력 업데이트
      simulationRef.current.force('charge', d3.forceManyBody().strength(repulsionStrength).theta(1.5));

      // 2. 💡 엣지 길이 실시간 업데이트 (개인 워크스페이스와 로직 동기화)
      const linkForce = simulationRef.current.force('link') as d3.ForceLink<GraphNode, GraphLink>;
      if (linkForce) {
        linkForce.distance(Math.abs(repulsionStrength) * 0.3); // 척력이 세지면 선도 같이 길어짐
      }

      // 3. 💡 강력한 자극을 주어 즉시 역동적으로 반응 (Alpha 상향)
      simulationRef.current.alpha(0.3).restart();
    }
  }, [repulsionStrength]);

  useEffect(() => {
    if (containerRef.current) {
      d3.select(containerRef.current)
        .selectAll('line')
        .style('stroke-opacity', linkOpacity);
    }
  }, [linkOpacity]);

  // Sync D3 visual selection smoothly
  useEffect(() => {
    if (!containerRef.current) return;

    const isSelected = !!selectedNodeId && !isMultiSelectMode;
    const neighbors = new Set<string>();

    if (isSelected) {
      // Find neighbors from links data
      const svg = d3.select(containerRef.current);
      const links = svg.selectAll<SVGLineElement, GraphLink>('line').data();

      links.forEach(link => {
        const sId = (link.source as any).id || link.source;
        const tId = (link.target as any).id || link.target;
        if (sId === selectedNodeId || tId === selectedNodeId) {
          neighbors.add(sId === selectedNodeId ? tId : sId);
        }
      });
    }

    const svg = d3.select(containerRef.current);

    // 1. Update selection ring (expanding aura)
    svg.selectAll('.selection-ring')
      .transition()
      .duration(300)
      .ease(d3.easeBackOut.overshoot(1.5))
      .style('opacity', (d: any) => {
        if (!d || d.isCenter) return 0;
        const isSel = isMultiSelectMode
          ? multiSelectedNodeIds.includes(d.id)
          : selectedNodeId === d.id;
        return isSel ? 1 : 0;
      })
      .attr('r', (d: any) => {
        if (!d || d.isCenter) return 0;
        const isSel = isMultiSelectMode
          ? multiSelectedNodeIds.includes(d.id)
          : selectedNodeId === d.id;
        return isSel ? 24 : 0;
      });

    // 2. Highlight selected node + neighbors, dim others
    svg.selectAll('.node-group')
      .transition()
      .duration(300)
      .style('opacity', (d: any) => {
        if (!isSelected) return 1;
        const isSel = d.id === selectedNodeId;
        const isNeighbor = neighbors.has(d.id);
        return (isSel || isNeighbor) ? 1 : 0.15;
      });

    // 3. Highlight connected links, dim others
    svg.selectAll('line')
      .transition()
      .duration(300)
      .style('stroke-opacity', (d: any) => {
        if (!isSelected) return linkOpacity;
        const sId = (d.source as any).id || d.source;
        const tId = (d.target as any).id || d.target;
        const isRelated = sId === selectedNodeId || tId === selectedNodeId;
        return isRelated ? 1 : 0.05;
      })
      .attr('stroke-width', (d: any) => {
        if (!isSelected) return 1.5;
        const sId = (d.source as any).id || d.source;
        const tId = (d.target as any).id || d.target;
        const isRelated = sId === selectedNodeId || tId === selectedNodeId;
        return isRelated ? 3 : 1;
      });

  }, [isMultiSelectMode, multiSelectedNodeIds, selectedNodeId, linkOpacity, nodeFontSizeLevel]);

  // 💡 [핵심] 노드 글꼴 크기 실시간 강제 동기화 (useLayoutEffect를 통한 즉각 반영)
  React.useLayoutEffect(() => {
    if (!containerRef.current) return;
    const svg = d3.select(containerRef.current).select('svg');
    if (svg.empty()) return;

    // 1. 센터 노드 폰트 업데이트
    svg.selectAll('.core-title')
      .style('font-size', () => {
        const level = nodeFontSizeLevel || 2;
        if (level === 1) return '17px';
        if (level === 3) return '38px';
        if (level === 4) return '60px';
        return '23px'; // Lv.2
      })
      .attr('dy', (d: any) => {
        const isSel = d.id === selectedNodeId;
        if (isSel && !isMultiSelectMode) {
          const level = nodeFontSizeLevel || 2;
          if (level >= 3) return 160;
          return 130;
        }

        const level = nodeFontSizeLevel || 2;
        if (level === 1) return 60;
        if (level === 3) return 100;
        if (level === 4) return 150;
        return 60; // Lv.2
      });

    // 2. 주변 노드 폰트 업데이트
    svg.selectAll('.public-title')
      .style('font-size', () => {
        const level = nodeFontSizeLevel || 2;
        if (level === 1) return '15px';
        if (level === 3) return '34px';
        if (level === 4) return '52px';
        return '21px'; // Lv.2
      })
      .attr('dy', (d: any) => {
        const isSel = d.id === selectedNodeId;
        if (isSel && !isMultiSelectMode) {
          const level = nodeFontSizeLevel || 2;
          if (level >= 3) return 150;
          return 120;
        }

        const level = nodeFontSizeLevel || 2;
        if (level === 1) return 32;
        if (level === 3) return 75;
        if (level === 4) return 110;
        return 48; // Lv.2
      });
  }, [nodeFontSizeLevel, selectedNodeId, isMultiSelectMode]);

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
      });
  }

  const handleAppend = async () => {
    if (multiSelectedNodeIds.length === 0) return;
    setIsAppending(true);
    try {
      const numericNodeIds = multiSelectedNodeIds.map(Number).filter(n => !isNaN(n));
      await appendExpandedNotes({ baseNoteId: Number(nodeId), targetNoteIds: numericNodeIds });
      await onAppendComplete?.();
      onBack();
    } catch (e) {
      console.error(e);
      alert('편입 중 오류가 발생했습니다.');
    } finally {
      setIsAppending(false);
    }
  };

  return (
    <div className="w-full h-full relative overflow-hidden bg-transparent flex flex-col items-center">
      <StarryBackground />

      <div ref={containerRef} className="w-full h-full absolute inset-0 z-10"></div>

      {/* Planet Menu for the active selected node */}
      {selectedNodeId && !isMultiSelectMode && (
        <div
          key={selectedNodeId}
          ref={planetWrapperRef}
          className="absolute pointer-events-auto origin-center z-20"
          style={{
            width: '65px',
            height: '65px',
            transform: `scale(${transformRef.current.k})`,
          }}
        >
          <Planet
            centerContent={<div className="w-[50px] h-[50px] rounded-full opacity-0" />}
            open={true}
            hideOrbit={false}
            orbitRadius={60}
            bounceOnClose
            rotation={105}
            bounceDirection="BOTTOM"
          >
            <button
              className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
              title="노트 상세보기"
              onClick={() => {
                if (onNoteSelect) onNoteSelect(selectedNodeId, selectedNodeTitle);
              }}
            >
              <span className="text-[21px]">📝</span>
            </button>
            <button
              className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
              title="다중 선택"
              onClick={() => setIsMultiSelectMode(true)}
            >
              <span className="text-[21px]">☑️</span>
            </button>
          </Planet>
        </div>
      )}

      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f172a]/80 backdrop-blur-sm">
          <div className="text-cyan-400 text-[26px] font-bold animate-pulse tracking-widest">
            빅뱅 계산 중...
          </div>
        </div>
      )}

      {isMultiSelectMode && multiSelectedNodeIds.length > 0 && !loading && (
        <div className="absolute bottom-10 z-20 pointer-events-auto animate-bounce-in">
          <button
            onClick={handleAppend}
            disabled={isAppending}
            className={`px-8 py-3 rounded-full border ${isAppending ? 'bg-slate-700 border-slate-500' : 'bg-[#0f172a]/90 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.4)] hover:bg-[#1e293b] hover:shadow-[0_0_25px_rgba(34,211,238,0.6)]'} text-cyan-300 font-bold tracking-wide transition-all`}
          >
            {isAppending ? '추가 중...' : `노트 ${multiSelectedNodeIds.length}개를 내 워크스페이스에 추가`}
          </button>
        </div>
      )}
    </div>
  );
};

export default RelatedNotesGraphView;