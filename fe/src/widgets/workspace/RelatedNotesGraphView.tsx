import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Planet } from 'react-planet';
import StarryBackground from '../../shared/components/StarryBackground';
import { expandGraph, appendExpandedNotes } from '../../shared/api/graph';
import { useSettingsStore } from '@/shared/store/settingsStore'; 

interface RelatedNotesGraphViewProps {
  nodeId: string;
  originX?: number;
  originY?: number;
  prefetchedData?: any; 
  onBack: () => void;
  onAppendComplete?: () => void;
  onDataLoaded?: (core: any, publicNotes: any[]) => void;
  onNoteSelect?: (noteId: string, title?: string) => void;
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

const RelatedNotesGraphView: React.FC<RelatedNotesGraphViewProps> = ({ nodeId, originX, originY, prefetchedData, onBack, onAppendComplete, onDataLoaded, onNoteSelect }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const planetWrapperRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [selectedNodeIds, setSelectedNodeIds] = useState<number[]>([]);
  const [isAppending, setIsAppending] = useState<boolean>(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeTitle, setSelectedNodeTitle] = useState<string>('');
  const [isMultiSelectMode, setIsMultiSelectMode] = useState<boolean>(false);

  const isMultiSelectModeRef = useRef<boolean>(isMultiSelectMode);
  const selectedNodeRef = useRef<GraphNode | null>(null);
  const transformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  const svgSelectionRef = useRef<any>(null);

  const simulationRef = useRef<d3.Simulation<GraphNode, undefined> | null>(null);
  const isInitialRender = useRef<boolean>(true);

  // 💡 SVG 효과 토글 및 선 밝기 상태 가져오기
  const { enableEffects, linkOpacity } = useSettingsStore();

  const NEW_NODE_COLOR = '#00f2fe'; 

  useEffect(() => {
    isMultiSelectModeRef.current = isMultiSelectMode;
  }, [isMultiSelectMode]);

  useEffect(() => {
    if (!containerRef.current) return;

    let simulation: d3.Simulation<GraphNode, undefined> | null = null;
    
    const initGraph = async () => {
      setLoading(true);
      try {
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

        const width = containerRef.current!.clientWidth;
        const height = containerRef.current!.clientHeight;

        const cx = originX !== undefined ? originX : (width / 2);
        const cy = originY !== undefined ? originY : (height / 2);

        const oldNodesMap = new Map<string, GraphNode>();
        if (simulationRef.current) {
          simulationRef.current.nodes().forEach(oldNode => {
            oldNodesMap.set(oldNode.id, oldNode);
          });
        }

        d3.select(containerRef.current!).select("svg").remove();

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
              x: oldNode ? oldNode.x : (isCenter ? cx : cx + (Math.random() - 0.5) * 30),
              y: oldNode ? oldNode.y : (isCenter ? cy : cy + (Math.random() - 0.5) * 30),
              vx: oldNode ? oldNode.vx : 0,
              vy: oldNode ? oldNode.vy : 0,
              ...(isCenter && { fx: cx, fy: cy })
            };
          });
        
        const nodeIdSet = new Set(nodes.map(n => n.id));

        const links: GraphLink[] = (responseData.edges || [])
          .map((e: any) => {
            const s = (e.fromNoteId ?? e.sourceNoteId ?? e.note1Id ?? e.source)?.toString();
            const t = (e.toNoteId ?? e.targetNoteId ?? e.note2Id ?? e.target)?.toString();
            return { source: s, target: t };
          })
          .filter(link => {
            return link.source && link.target && nodeIdSet.has(link.source as string) && nodeIdSet.has(link.target as string);
          });

        const svg = d3.select(containerRef.current!)
          .append('svg')
          .attr('width', '100%')
          .attr('height', '100%')
          .attr('viewBox', [0, 0, width, height]);

        svgSelectionRef.current = svg;
        const defs = svg.append("defs");

        const createGlow = (id: string, stdDeviation: string = "12") => {
          const filter = defs.append("filter").attr("id", id).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%");
          filter.append("feGaussianBlur").attr("stdDeviation", stdDeviation).attr("result", "coloredBlur");
          const feMerge = filter.append("feMerge");
          feMerge.append("feMergeNode").attr("in", "coloredBlur"); 
          feMerge.append("feMergeNode").attr("in", "SourceGraphic");
        };
        
        createGlow("glow-core", "12");
        createGlow("glow-selected", "12");

        if (defs.select(`#glow-public`).empty()) {
          const filter = defs.append("filter").attr("id", "glow-public").attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%");
          filter.append("feGaussianBlur").attr("stdDeviation", "12").attr("result", "coloredBlur");
          filter.append("feFlood").attr("flood-color", NEW_NODE_COLOR).attr("result", "glowColor");
          filter.append("feComposite").attr("in", "glowColor").attr("in2", "coloredBlur").attr("operator", "in").attr("result", "coloredBlur");
          
          const feMerge = filter.append("feMerge");
          feMerge.append("feMergeNode").attr("in", "coloredBlur"); 
          feMerge.append("feMergeNode").attr("in", "SourceGraphic");
        }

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

        const g = svg.append('g');

        let zoomRafId: number | null = null; 

        const zoom = d3.zoom<SVGSVGElement, unknown>()
          .scaleExtent([0.1, 4])
          .on('zoom', (event) => {
            g.attr('transform', event.transform);
            transformRef.current = event.transform;

            const currentScale = event.transform.k;
            if (zoomRafId) cancelAnimationFrame(zoomRafId);
            zoomRafId = requestAnimationFrame(() => {
              g.selectAll('.public-title')
                .style('opacity', currentScale < 0.6 ? 0 : 1);
              g.selectAll('.core-title')
                .style('opacity', currentScale < 0.6 ? 0 : 1);
            });

            if (planetWrapperRef.current && selectedNodeRef.current) {
              const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
              const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
              planetWrapperRef.current.style.left = `${sx - 25}px`;
              planetWrapperRef.current.style.top = `${sy - 25}px`;
              planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
            }
          });
          
        svg.call(zoom as any);

        const targetScale = 0.45;
        const targetTx = (width / 2) - targetScale * cx;
        const targetTy = (height / 2) - targetScale * cy;

        if (isInitialRender.current && originX !== undefined && originY !== undefined) {
          const startScale = 150;
          const startTx = originX - startScale * cx;
          const startTy = originY - startScale * cy;

          svg.call(zoom.transform as any, d3.zoomIdentity.translate(startTx, startTy).scale(startScale));
          svg.transition()
             .duration(1200)
             .ease(d3.easeExpOut)
             .call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale))
             .on('end', () => {
               zoom.scaleExtent([0.1, 4]); 
             });
             
          isInitialRender.current = false; 
        } else {
          if (transformRef.current && transformRef.current !== d3.zoomIdentity) {
            svg.call(zoom.transform as any, transformRef.current);
          } else {
            svg.call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale));
          }
          zoom.scaleExtent([0.1, 4]);
        }

        simulation = d3.forceSimulation<GraphNode>(nodes)
          .alphaDecay(0.05) 
          .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(220))
          .force('charge', d3.forceManyBody().strength(-400).theta(1.5)) 
          .force('collide', d3.forceCollide().radius(d => (d as GraphNode).isCenter ? 75 : 40));

        const link = g.append('g')
          .attr('stroke', '#ccd4df') 
          .selectAll('line')
          .data(links)
          .join('line')
          .attr('stroke-dasharray', '5,5') 
          .attr('stroke-width', 1.5)
          .style('stroke-opacity', linkOpacity); 

        const node = g.append('g')
          .selectAll('g')
          .data(nodes)
          .join('g')
            .attr('class', 'cursor-pointer node-group')
            .call(drag(simulation) as any)
            .on('mouseover', function(_event, d) {
              if (!d.isCenter && transformRef.current.k >= 0.6) {
                d3.select(this).select('.public-title').style('opacity', 1);
              }
            })
            .on('mouseout', function(_event, d) {
              if (!d.isCenter) d3.select(this).select('.public-title').style('opacity', 0);
            })
            .on('click', function(event, d) {
              if (d.isCenter) return;
              event.stopPropagation();
              
              const numId = Number(d.id);
              if (isMultiSelectModeRef.current) {
                setSelectedNodeIds(prev => {
                  const isSelected = prev.includes(numId);
                  const next = isSelected ? prev.filter(id => id !== numId) : [...prev, numId];
                  return next;
                });
              } else {
                selectedNodeRef.current = d;
                setSelectedNodeId(d.id);
                setSelectedNodeTitle(d.title);
                setSelectedNodeIds([numId]);
                
                setTimeout(() => {
                  if (planetWrapperRef.current) {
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
          setSelectedNodeIds([]);
        });

        const centerGroup = node.filter(d => d.isCenter);
        centerGroup.append('circle')
          .attr('class', 'core-circle') // 💡 식별용 클래스 추가
          .attr('r', 45)
          .attr('fill', '#ffffff')
          .attr('stroke-width', 0); 

        centerGroup.append('text')
          .attr('class', 'core-title')
          .attr('dy', 70)
          .attr('text-anchor', 'middle')
          .text(d => d.title)
          .attr('fill', '#ffffff')
          .attr('font-size', '15px')
          .attr('font-weight', '700')
          .attr('letter-spacing', '1px')
          .style('transition', 'opacity 0.2s ease-in-out');

        const publicGroup = node.filter(d => !d.isCenter);
        
        publicGroup.append('circle')
          .attr('class', d => `selection-ring selection-ring-${d.id}`)
          .attr('r', 24)
          .attr('fill', 'rgba(56, 189, 248, 0.15)')
          .attr('stroke', '#38bdf8')
          .attr('stroke-width', 3)
          .style('opacity', 0)
          .style('pointer-events', 'none');

        publicGroup.append('circle')
          .attr('class', 'public-circle') // 💡 식별용 클래스 추가
          .attr('r', 16)
          .attr('stroke-width', 0); 

        publicGroup.append('text')
          .attr('class', 'public-title')
          .attr('dy', 35)
          .attr('text-anchor', 'middle')
          .text(d => d.title.length > 20 ? d.title.substring(0, 20) + '...' : d.title)
          .attr('fill', '#cbd5e1')
          .attr('font-size', '12px')
          .attr('font-weight', '600')
          .attr('letter-spacing', '0.5px')
          .style('opacity', 0)
          .style('transition', 'opacity 0.2s ease-in-out');

        let tickCount = 0;

        simulation.on('tick', () => {
          tickCount++;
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

        simulationRef.current = simulation;
        setLoading(false);
      } catch (err) {
        console.error("Expand graph error:", err);
        setLoading(false);
      }
    };
    initGraph();

    return () => {
      if (simulationRef.current) {
        simulationRef.current.on('tick', null); 
        simulationRef.current.stop();
      }
    };
  // 💡 [핵심 수정] SVG 파괴를 막기 위해 enableEffects, linkOpacity 의존성 제거
  }, [nodeId, originX, originY, prefetchedData]); 

  // 💡 [핵심 수정] 실시간 시각 효과(Glow & Gradient) 독립 업데이트 훅
  useEffect(() => {
    if (!containerRef.current) return;
    const svg = d3.select(containerRef.current);
    
    svg.selectAll('.core-circle')
       .attr('filter', enableEffects ? 'url(#glow-core)' : 'none');
       
    svg.selectAll('.public-circle')
       .attr('fill', enableEffects ? 'url(#star-grad-public)' : NEW_NODE_COLOR)
       .attr('filter', enableEffects ? 'url(#glow-public)' : 'none');

    // selection-ring은 class를 선택하기 편하게 
    svg.selectAll('.selection-ring')
       .attr('filter', enableEffects ? 'url(#glow-selected)' : 'none');
  }, [enableEffects]);

  // 💡 [핵심 수정] 실시간 선 밝기(Opacity) 독립 업데이트 훅
  useEffect(() => {
    if (containerRef.current) {
      d3.select(containerRef.current)
        .selectAll('line')
        .style('stroke-opacity', linkOpacity);
    }
  }, [linkOpacity]);

  useEffect(() => {
    if (!containerRef.current) return;
    d3.select(containerRef.current)
      .selectAll('.selection-ring')
      .transition()
      .duration(200)
      .style('opacity', (d: any) => {
        if (!d || d.isCenter) return 0;
        const numId = Number(d.id);
        const isSelected = isMultiSelectMode 
          ? selectedNodeIds.includes(numId)
          : selectedNodeId === d.id;
        return isSelected ? 1 : 0;
      });
  }, [isMultiSelectMode, selectedNodeIds, selectedNodeId]);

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
    if (selectedNodeIds.length === 0) return;
    setIsAppending(true);
    try {
      await appendExpandedNotes({ baseNoteId: Number(nodeId), targetNoteIds: selectedNodeIds });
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
             width: '50px',
             height: '50px',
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
                <span className="text-[16px]">📝</span>
              </button>
              <button 
                className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
                title="다중 선택"
                onClick={() => setIsMultiSelectMode(true)}
              >
                <span className="text-[16px]">☑️</span>
              </button>
           </Planet>
         </div>
      )}

      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f172a]/80 backdrop-blur-sm">
          <div className="text-cyan-400 text-xl font-bold animate-pulse tracking-widest">
            CALCULATING BIGBANG...
          </div>
        </div>
      )}

      <div className="absolute top-6 left-6 z-20 pointer-events-auto flex items-center gap-3">
        <button 
          onClick={onBack}
          className="w-12 h-12 rounded-full border border-cyan-400/50 bg-[#0f172a]/80 shadow-[0_0_15px_rgba(34,211,238,0.3)] flex items-center justify-center hover:bg-[#1e293b] hover:shadow-[0_0_25px_rgba(34,211,238,0.5)] transition-all hover:scale-105 group"
          title="돌아가기"
        >
          <svg className="w-6 h-6 text-cyan-400 group-hover:text-cyan-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        {isMultiSelectMode && (
          <button 
            onClick={() => {
               setIsMultiSelectMode(false);
               setSelectedNodeIds([]);
               setSelectedNodeId(null);
               selectedNodeRef.current = null;
            }}
            className="w-auto h-12 px-4 rounded-full border border-slate-400/50 bg-[#0f172a]/80 flex items-center justify-center hover:bg-[#1e293b] transition-all group"
            title="선택 해제"
          >
            <span className="text-slate-300 font-bold text-sm">CANCEL MULTIPLE SELECT</span>
          </button>
        )}
      </div>

      {isMultiSelectMode && selectedNodeIds.length > 0 && !loading && (
        <div className="absolute bottom-10 z-20 pointer-events-auto animate-bounce-in">
          <button 
            onClick={handleAppend}
            disabled={isAppending}
            className={`px-8 py-3 rounded-full border ${isAppending ? 'bg-slate-700 border-slate-500' : 'bg-[#0f172a]/90 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.4)] hover:bg-[#1e293b] hover:shadow-[0_0_25px_rgba(34,211,238,0.6)]'} text-cyan-300 font-bold tracking-wide transition-all`}
          >
            {isAppending ? 'APPENDING...' : `APPEND ${selectedNodeIds.length} NOTES TO WORKSPACE`}
          </button>
        </div>
      )}
    </div>
  );
};

export default RelatedNotesGraphView;