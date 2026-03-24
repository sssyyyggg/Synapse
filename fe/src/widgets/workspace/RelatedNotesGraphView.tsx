import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import StarryBackground from '../../shared/components/StarryBackground';
import { expandGraph, appendExpandedNotes } from '../../shared/api/graph';

interface RelatedNotesGraphViewProps {
  nodeId: string;
  originX?: number;
  originY?: number;
  onBack: () => void;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  isCenter: boolean;
  title: string;
  colorType?: 'cyan' | 'orange';
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}

const RelatedNotesGraphView: React.FC<RelatedNotesGraphViewProps> = ({ nodeId, originX, originY, onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedNodeIds, setSelectedNodeIds] = useState<number[]>([]);
  const [isAppending, setIsAppending] = useState<boolean>(false);

  useEffect(() => {
    if (!containerRef.current) return;

    let simulation: d3.Simulation<GraphNode, undefined> | null = null;
    
    setLoading(true);
    // Fetch data from backend API
    expandGraph({ baseNoteId: Number(nodeId) })
      .then(res => {
        const responseData = res.data;
        // Data format check
        if (!responseData || !responseData.nodes || responseData.nodes.length === 0) {
           console.error("No node data returned");
           setLoading(false);
           return;
        }

        const width = containerRef.current!.clientWidth;
        const height = containerRef.current!.clientHeight;

        const cx = originX !== undefined ? originX : (width / 2);
        const cy = originY !== undefined ? originY : (height / 2);

        d3.select(containerRef.current!).select("svg").remove();

        // Convert API Response to D3 Format
        const nodes: GraphNode[] = responseData.nodes.map((n, i) => ({
          id: n.noteId.toString(),
          isCenter: n.noteId.toString() === nodeId,
          title: n.title,
          colorType: i % 2 === 0 ? 'cyan' : 'orange',
          ...(n.noteId.toString() === nodeId && { fx: cx, fy: cy })
        }));

        const links: GraphLink[] = responseData.edges.map((e) => ({
          source: e.sourceNodeId.toString(),
          target: e.targetNodeId.toString()
        }));

        const svg = d3.select(containerRef.current!)
          .append('svg')
          .attr('width', '100%')
          .attr('height', '100%')
          .attr('viewBox', [0, 0, width, height]);

        // Filters
        const defs = svg.append("defs");
        const createGlow = (id: string, stdDeviation: string = "8") => {
          const filter = defs.append("filter").attr("id", id).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%");
          filter.append("feGaussianBlur").attr("stdDeviation", stdDeviation).attr("result", "coloredBlur");
          const feMerge = filter.append("feMerge");
          feMerge.append("feMergeNode").attr("in", "coloredBlur");
          feMerge.append("feMergeNode").attr("in", "SourceGraphic");
        };
        
        createGlow("glow-core", "15");
        createGlow("glow-cyan", "8");
        createGlow("glow-orange", "8");
        createGlow("glow-selected", "12");

        const g = svg.append('g');

        const zoom = d3.zoom<SVGSVGElement, unknown>()
          .scaleExtent([0.1, 200])
          .on('zoom', (event) => {
            g.attr('transform', event.transform);
          });
          
        svg.call(zoom as any);

        const targetScale = 0.45;
        const targetTx = (width / 2) - targetScale * cx;
        const targetTy = (height / 2) - targetScale * cy;

        if (originX !== undefined && originY !== undefined) {
          const startScale = 150;
          const startTx = originX - startScale * cx;
          const startTy = originY - startScale * cy;

          svg.call(zoom.transform as any, d3.zoomIdentity.translate(startTx, startTy).scale(startScale));
          svg.transition()
             .duration(1200)
             .ease(d3.easeExpOut)
             .call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale));
        } else {
          svg.call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale));
        }

        simulation = d3.forceSimulation<GraphNode>(nodes)
          .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(220))
          .force('charge', d3.forceManyBody().strength(-400))
          .force('collide', d3.forceCollide().radius(d => (d as GraphNode).isCenter ? 75 : 40));

        const link = g.append('g')
          .attr('stroke', '#475569')
          .attr('stroke-opacity', 0.6)
          .selectAll('line')
          .data(links)
          .join('line')
          .attr('stroke-width', 1.5);

        const node = g.append('g')
          .selectAll('g')
          .data(nodes)
          .join('g')
            .attr('class', 'cursor-pointer node-group')
            .call(drag(simulation) as any)
            .on('mouseover', function(_event, d) {
              if (!d.isCenter) d3.select(this).select('.public-title').style('opacity', 1);
            })
            .on('mouseout', function(_event, d) {
              if (!d.isCenter) d3.select(this).select('.public-title').style('opacity', 0);
            })
            .on('click', function(event, d) {
              if (d.isCenter) return;
              event.stopPropagation();
              const numId = Number(d.id);
              
              setSelectedNodeIds(prev => {
                const isSelected = prev.includes(numId);
                const next = isSelected ? prev.filter(id => id !== numId) : [...prev, numId];
                
                // Update styling immediately
                d3.select(this)
                  .select('.selection-ring')
                  .transition()
                  .duration(200)
                  .style('opacity', isSelected ? 0 : 1);
                  
                return next;
              });
            });

        const centerGroup = node.filter(d => d.isCenter);
        centerGroup.append('circle')
          .attr('r', 45)
          .attr('fill', '#ffffff')
          .attr('filter', 'url(#glow-core)')
          .attr('stroke', 'rgba(255,255,255,0.8)')
          .attr('stroke-width', 0);

        centerGroup.append('text')
          .attr('dy', 70)
          .attr('text-anchor', 'middle')
          .text(d => d.title)
          .attr('fill', '#ffffff')
          .attr('font-size', '15px')
          .attr('font-weight', '700')
          .attr('letter-spacing', '1px');

        const publicGroup = node.filter(d => !d.isCenter);
        
        // Selection Ring (invisible initially)
        publicGroup.append('circle')
          .attr('class', 'selection-ring')
          .attr('r', 24)
          .attr('fill', 'rgba(56, 189, 248, 0.15)')
          .attr('stroke', '#38bdf8')
          .attr('stroke-width', 3)
          .attr('filter', 'url(#glow-selected)')
          .style('opacity', 0)
          .style('pointer-events', 'none');

        publicGroup.append('circle')
          .attr('r', 16)
          .attr('fill', d => d.colorType === 'cyan' ? '#67e8f9' : '#fdba74')
          .attr('filter', d => d.colorType === 'cyan' ? 'url(#glow-cyan)' : 'url(#glow-orange)')
          .attr('stroke', '#ffffff')
          .attr('stroke-width', 1.5);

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

        simulation.on('tick', () => {
          link
            .attr('x1', d => ((d.source as unknown) as GraphNode).x!)
            .attr('y1', d => ((d.source as unknown) as GraphNode).y!)
            .attr('x2', d => ((d.target as unknown) as GraphNode).x!)
            .attr('y2', d => ((d.target as unknown) as GraphNode).y!);

          node.attr('transform', d => `translate(${d.x},${d.y})`);
        });

        setLoading(false);
      })
      .catch(err => {
        console.error("Expand graph error:", err);
        setLoading(false);
      });

    return () => {
      if (simulation) simulation.stop();
    };
  }, [nodeId, originX, originY]);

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
      // Go back to the workspace explicitly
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
      
      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f172a]/80 backdrop-blur-sm">
          <div className="text-cyan-400 text-xl font-bold animate-pulse tracking-widest">
            CALCULATING BIGBANG...
          </div>
        </div>
      )}

      {/* Sci-Fi Back Button */}
      <div className="absolute top-6 left-6 z-20 pointer-events-auto">
        <button 
          onClick={onBack}
          className="w-12 h-12 rounded-full border border-cyan-400/50 bg-[#0f172a]/80 shadow-[0_0_15px_rgba(34,211,238,0.3)] flex items-center justify-center hover:bg-[#1e293b] hover:shadow-[0_0_25px_rgba(34,211,238,0.5)] transition-all hover:scale-105 group"
        >
          <svg className="w-6 h-6 text-cyan-400 group-hover:text-cyan-200 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      </div>

      {/* Append Action Button */}
      {selectedNodeIds.length > 0 && !loading && (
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
