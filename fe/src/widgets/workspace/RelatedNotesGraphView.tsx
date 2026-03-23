import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { DUMMY_NOTES } from '../../shared/mocks/workspaceData';
import StarryBackground from '../../shared/components/StarryBackground';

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

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    const cx = originX !== undefined ? originX : (width / 2);
    const cy = originY !== undefined ? originY : (height / 2);

    d3.select(containerRef.current).select("svg").remove();

    // Generate dummy data
    const centerNote = DUMMY_NOTES.find(n => n.id === nodeId);
    const centerTitle = centerNote ? centerNote.title : 'SELECTED CORE';
    const nodes: GraphNode[] = [{ 
      id: nodeId, 
      isCenter: true, 
      title: centerTitle,
      fx: cx,
      fy: cy
    }];
    for (let i = 1; i <= 25; i++) {
       nodes.push({ id: `rel-${i}`, isCenter: false, title: `Public Note ${i}`, colorType: i % 2 === 0 ? 'cyan' : 'orange' });
    }

    const links: GraphLink[] = [];
    
    // 1. Nodes 1~15: Directly connected to the center
    for (let i = 1; i <= 15; i++) {
      links.push({ source: `rel-${i}`, target: nodeId });
    }
    
    // 2. Cross links between direct neighbors
    links.push({ source: 'rel-1', target: 'rel-2' });
    links.push({ source: 'rel-3', target: 'rel-4' });
    links.push({ source: 'rel-5', target: 'rel-6' });
    
    // 3. Nodes 16~25: Indirectly connected (center -> A -> B)
    links.push({ source: 'rel-16', target: 'rel-1' });
    links.push({ source: 'rel-17', target: 'rel-2' });
    links.push({ source: 'rel-18', target: 'rel-5' });
    links.push({ source: 'rel-19', target: 'rel-7' });
    links.push({ source: 'rel-20', target: 'rel-19' }); // 3 depth
    links.push({ source: 'rel-21', target: 'rel-10' });
    links.push({ source: 'rel-22', target: 'rel-11' });
    links.push({ source: 'rel-23', target: 'rel-12' });
    links.push({ source: 'rel-24', target: 'rel-16' });
    links.push({ source: 'rel-25', target: 'rel-24' });

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', [0, 0, width, height]);

    // Define Glow Filters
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

    const g = svg.append('g');

    // Setup Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 200])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
      
    svg.call(zoom as any);

    const targetScale = 0.45; // final zoom level
    const targetTx = (width / 2) - targetScale * cx;
    const targetTy = (height / 2) - targetScale * cy;

    if (originX !== undefined && originY !== undefined) {
      // Start extremely zoomed in at the exact screen coordinates of the flash
      const startScale = 150;
      const startTx = originX - startScale * cx;
      const startTy = originY - startScale * cy;

      svg.call(zoom.transform as any, d3.zoomIdentity.translate(startTx, startTy).scale(startScale));

      // Dramatic zoom OUT synced with the fading white flash (1200ms duration)
      svg.transition()
         .duration(1200)
         .ease(d3.easeExpOut)
         .call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale));
    } else {
      // Standard mount (navigated from elsewhere)
      svg.call(zoom.transform as any, d3.zoomIdentity.translate(targetTx, targetTy).scale(targetScale));
    }

    // Setup Simulation Setup
    // Use larger link distance and stronger repulsive charge to spread nodes out
    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(220))
      .force('charge', d3.forceManyBody().strength(-400))
      // Removed forceCenter to prevent tug-of-war with fixed core node
      .force('collide', d3.forceCollide().radius(d => (d as GraphNode).isCenter ? 75 : 40));

    // Draw Links
    const link = g.append('g')
      .attr('stroke', '#475569') // slate-600
      .attr('stroke-opacity', 0.6)
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke-width', 1.5);

    // Draw Nodes
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
        .attr('class', 'cursor-pointer node-group')
        .call(drag(simulation) as any)
        .on('mouseover', function(_event, d) {
          if (!d.isCenter) {
            d3.select(this).select('.public-title').style('opacity', 1);
          }
        })
        .on('mouseout', function(_event, d) {
          if (!d.isCenter) {
            d3.select(this).select('.public-title').style('opacity', 0);
          }
        });

    // ===== Center Node Elements =====
    const centerGroup = node.filter(d => d.isCenter);
    centerGroup.append('circle')
      .attr('r', 45)
      .attr('fill', '#ffffff')
      .attr('filter', 'url(#glow-core)')
      .attr('stroke', 'rgba(255,255,255,0.8)')
      .attr('stroke-width', 0);

    centerGroup.append('text')
      .attr('dy', 70) // below the circle
      .attr('text-anchor', 'middle')
      .text(d => d.title)
      .attr('fill', '#ffffff')
      .attr('font-size', '15px')
      .attr('font-weight', '700')
      .attr('letter-spacing', '1px');

    // ===== Public Node Elements (Circles) =====
    const publicGroup = node.filter(d => !d.isCenter);
    
    publicGroup.append('circle')
      .attr('r', 16)
      .attr('fill', d => d.colorType === 'cyan' ? '#67e8f9' : '#fdba74')
      .attr('filter', d => d.colorType === 'cyan' ? 'url(#glow-cyan)' : 'url(#glow-orange)')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.5);

    // Public node titles (shown on hover)
    publicGroup.append('text')
      .attr('class', 'public-title')
      .attr('dy', 35) // Below the circle
      .attr('text-anchor', 'middle')
      .text(d => d.title.length > 20 ? d.title.substring(0, 20) + '...' : d.title)
      .attr('fill', '#cbd5e1') // slate-300
      .attr('font-size', '12px')
      .attr('font-weight', '600')
      .attr('letter-spacing', '0.5px')
      .style('opacity', 0)
      .style('transition', 'opacity 0.2s ease-in-out');

    // Tick update
    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as GraphNode).x!)
        .attr('y1', d => (d.source as GraphNode).y!)
        .attr('x2', d => (d.target as GraphNode).x!)
        .attr('y2', d => (d.target as GraphNode).y!);

      node
        .attr('transform', d => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [nodeId]);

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

  return (
    <div className="w-full h-full relative overflow-hidden bg-transparent">
      {/* Dynamic Starry Canvas Background */}
      <StarryBackground />

      {/* Container for SVG */}
      <div ref={containerRef} className="w-full h-full absolute inset-0 z-10"></div>
      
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
    </div>
  );
};

export default RelatedNotesGraphView;
